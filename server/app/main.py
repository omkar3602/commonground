"""CommonGround API. The rules about who may see, wave at or write to whom live in db/functions.sql."""
import asyncio
import base64
import hashlib
import json
import logging
import os
import secrets
from contextlib import asynccontextmanager
from typing import Annotated, Literal
from uuid import UUID

import asyncpg
import httpx
import redis.asyncio as aioredis
from fastapi import Depends, FastAPI, Header, HTTPException, Query, Request, Response, WebSocket, WebSocketDisconnect
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field, StringConstraints, field_validator

from .grid import center
from .interests import clean, interest_ids
from .profile import clean_links, clean_photo

DB = os.environ.get("CG_DB", "postgresql://commonground@127.0.0.1:5433/commonground")
REDIS = os.environ.get("CG_REDIS", "redis://127.0.0.1:6390/0")
POOL = int(os.environ.get("CG_POOL", "10"))
SIGNUPS_PER_HOUR = int(os.environ.get("CG_SIGNUPS_PER_HOUR", "20"))
CHANNEL = "cg:push"
log = logging.getLogger("commonground")


async def _init(conn):
    await conn.set_type_codec("jsonb", encoder=json.dumps, decoder=json.loads, schema="pg_catalog")


async def _deliver(app):
    """Every server process hears every push and passes on those for people connected to it."""
    while True:
        try:
            async with app.state.redis.pubsub() as ps:
                await ps.subscribe(CHANNEL)
                async for msg in ps.listen():
                    if msg["type"] != "message":
                        continue
                    data = json.loads(msg["data"])
                    for ws in list(app.state.sockets.get(data["to"], ())):
                        try:
                            if data["event"]["type"] == "signed_out":
                                await ws.close(4401)
                            else:
                                await asyncio.wait_for(ws.send_json(data["event"]), 5)
                        except Exception:
                            app.state.sockets.get(data["to"], set()).discard(ws)
        except Exception:
            log.exception("push listener stopped, retrying")
            await asyncio.sleep(1)


async def _housekeeping(app):
    while True:
        try:
            async with app.state.pool.acquire() as db, db.transaction():
                if await db.fetchval("SELECT pg_try_advisory_xact_lock(7002)"):   # one process at a time
                    await db.execute("DELETE FROM presence WHERE expires_at < now()")
                    await db.execute("SELECT refresh_weights()")
        except Exception:
            log.exception("housekeeping failed")
        await asyncio.sleep(300)


@asynccontextmanager
async def lifespan(app):
    app.state.pool = await asyncpg.create_pool(DB, min_size=2, max_size=POOL, init=_init, server_settings={"jit": "off"})
    app.state.redis = aioredis.from_url(REDIS, decode_responses=True)
    app.state.sockets = {}
    tasks = [asyncio.create_task(_deliver(app)), asyncio.create_task(_housekeeping(app))]
    yield
    for t in tasks:
        t.cancel()
    await asyncio.gather(*tasks, return_exceptions=True)
    await app.state.redis.aclose()
    await app.state.pool.close()


app = FastAPI(title="CommonGround", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=os.environ.get("CG_ORIGINS", "http://localhost:8081").split(","),
                   allow_methods=["*"], allow_headers=["*"])


@app.exception_handler(RequestValidationError)
async def _invalid(_, e: RequestValidationError):
    """Our own messages are written for people; the library's aren't."""
    first = e.errors()[0]
    own = first["type"] == "value_error"
    return JSONResponse({"detail": first["msg"].removeprefix("Value error, ") if own else "Something isn’t filled in right"}, 422)


@app.exception_handler(asyncpg.NoDataFoundError)
async def _not_available(*_):
    # Same answer for blocked, gone and out of range, so nobody can tell they were blocked.
    return JSONResponse({"detail": "not available"}, 404)


def _hash(token: str) -> bytes:
    return hashlib.sha256(token.encode()).digest()


async def user_id(request: Request, authorization: Annotated[str, Header()] = "") -> UUID:
    uid = await request.app.state.pool.fetchval(
        "SELECT id FROM users WHERE token_hash = $1", _hash(authorization.removeprefix("Bearer ")))
    if uid is None:
        raise HTTPException(401, "sign in again")
    return uid


Me = Annotated[UUID, Depends(user_id)]


async def limit(what: str, who, most: int, seconds: int = 3600):
    key = f"cg:limit:{what}:{who}"
    async with app.state.redis.pipeline() as p:
        _, n = await p.set(key, 0, ex=seconds, nx=True).incr(key).execute()
    if n > most:
        raise HTTPException(429, "too many, try again later")


# What a notification says. Deliberately vague: names and message text never leave the server through Expo.
NOTICE = {"wave": "Someone nearby waved at you", "match": "You have a new match", "message": "You have a new message"}
EXPO = "https://exp.host/--/api/v2/push/send"


async def push(to, event: dict):
    await app.state.redis.publish(CHANNEL, json.dumps({"to": str(to), "event": event}, default=str))
    if event["type"] in NOTICE and not await app.state.redis.exists(f"cg:online:{to}"):
        asyncio.create_task(_notify(to, event["type"]))


async def _notify(to, kind):
    """A phone notification for someone not connected right now. Failures are logged, never raised."""
    token = await app.state.pool.fetchval("SELECT push_token FROM users WHERE id = $1", to)
    if not token or os.environ.get("CG_PUSH") == "off":
        return
    try:
        async with httpx.AsyncClient(timeout=10) as http:
            r = await http.post(EXPO, json={"to": token, "title": "CommonGround", "body": NOTICE[kind], "sound": "default", "data": {"type": kind}})
        if r.json().get("data", {}).get("details", {}).get("error") == "DeviceNotRegistered":
            await app.state.pool.execute("UPDATE users SET push_token = NULL WHERE id = $1 AND push_token = $2", to, token)
    except Exception:
        log.warning("push notification failed", exc_info=True)


Text = lambda n: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=n)]  # noqa: E731


class Profile(BaseModel):
    name: Text(40)
    bio: Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)] = ""
    interests: list[str] = Field(min_length=1, max_length=20)
    links: dict[str, str] = Field({}, max_length=7)

    @field_validator("interests")
    @classmethod
    def _clean(cls, v):
        v = list(dict.fromkeys(clean(x) for x in v))
        if any(not 2 <= len(x) <= 40 for x in v):
            raise ValueError("Each interest needs 2 to 40 characters")
        return v

    @field_validator("links")
    @classmethod
    def _links(cls, v):
        return clean_links(v)


class SignUp(Profile):
    adult: Literal[True]      # "I am 18 or older"


class Photo(BaseModel):
    image: str = Field(max_length=8_000_000)      # base64


class Presence(BaseModel):
    cell_row: int
    cell_col: int
    minutes: int = Field(60, ge=5, le=240)


class NewEvent(BaseModel):
    name: Text(80)
    hours: int = Field(6, ge=1, le=72)


class Join(BaseModel):
    code: Text(12)


class Message(BaseModel):
    body: Text(2000)


class Report(BaseModel):
    reason: Text(500)


async def _set_interests(db, uid, names):
    ids = await interest_ids(db, names)
    await db.execute("DELETE FROM user_interests WHERE user_id = $1", uid)
    await db.executemany("INSERT INTO user_interests VALUES ($1, $2)", [(uid, i) for i in ids])


@app.get("/health")
async def health():
    await app.state.pool.fetchval("SELECT 1")
    await app.state.redis.ping()
    return {"ok": True}


@app.post("/signup", status_code=201)
async def sign_up(body: SignUp, request: Request):
    await limit("signup", request.client.host, SIGNUPS_PER_HOUR)
    token = secrets.token_urlsafe(32)      # only its hash is stored
    async with app.state.pool.acquire() as db, db.transaction():
        uid = await db.fetchval("INSERT INTO users (name, bio, token_hash, links, adult_confirmed_at) VALUES ($1, $2, $3, $4, now()) RETURNING id",
                                body.name, body.bio, _hash(token), body.links)
        await _set_interests(db, uid, body.interests)
    return {"id": uid, "token": token}


@app.get("/me")
async def get_me(me: Me):
    return dict(await app.state.pool.fetchrow(
        """SELECT u.id, u.name, u.bio, u.links, (SELECT id FROM photos WHERE user_id = u.id) AS photo_id,
                  (SELECT coalesce(array_agg(i.name ORDER BY i.name), '{}') FROM user_interests ui JOIN interests i ON i.id = ui.interest_id
                   WHERE ui.user_id = u.id) AS interests,
                  (SELECT expires_at FROM presence p WHERE p.user_id = u.id AND expires_at > now()) AS visible_until
           FROM users u WHERE u.id = $1""", me))


@app.put("/me", status_code=204)
async def edit_me(body: Profile, me: Me):
    await limit("edit", me, 30)
    async with app.state.pool.acquire() as db, db.transaction():
        await db.execute("UPDATE users SET name = $2, bio = $3, links = $4 WHERE id = $1", me, body.name, body.bio, body.links)
        await _set_interests(db, me, body.interests)


@app.put("/me/photo")
async def set_photo(body: Photo, me: Me):
    await limit("photo", me, 20)
    try:
        jpeg = await asyncio.to_thread(lambda: clean_photo(base64.b64decode(body.image)))
    except ValueError as e:
        raise HTTPException(422, str(e))
    async with app.state.pool.acquire() as db, db.transaction():
        await db.execute("DELETE FROM photos WHERE user_id = $1", me)
        return {"photo_id": await db.fetchval("INSERT INTO photos (user_id, jpeg) VALUES ($1, $2) RETURNING id", me, jpeg)}


@app.delete("/me/photo", status_code=204)
async def remove_photo(me: Me):
    await app.state.pool.execute("DELETE FROM photos WHERE user_id = $1", me)


@app.get("/photos/{photo_id}")
async def photo(photo_id: UUID):
    """The random id is the key: it's only handed to people allowed to see the profile."""
    jpeg = await app.state.pool.fetchval("SELECT jpeg FROM photos WHERE id = $1", photo_id)
    if jpeg is None:
        raise HTTPException(404, "not available")
    return Response(jpeg, media_type="image/jpeg", headers={"Cache-Control": "private, max-age=3600"})


class PushToken(BaseModel):
    token: str | None = Field(default=None, max_length=200, pattern=r"^Expo(nent)?PushToken\[[A-Za-z0-9_-]+\]$")


@app.put("/me/push", status_code=204)
async def set_push(body: PushToken, me: Me):
    """The phone's Expo push token; null turns notifications off."""
    await app.state.pool.execute("UPDATE users SET push_token = $2 WHERE id = $1", me, body.token)


@app.delete("/me", status_code=204)
async def delete_me(me: Me):
    await app.state.pool.execute("DELETE FROM users WHERE id = $1", me)
    await push(me, {"type": "signed_out"})


@app.put("/presence")
async def appear(body: Presence, me: Me):
    try:
        lat, lng = center(body.cell_row, body.cell_col)
    except ValueError:
        raise HTTPException(422, "no such area")
    old = await app.state.pool.fetchrow("SELECT cell_row, cell_col FROM presence WHERE user_id = $1", me)
    if old is None or tuple(old) != (body.cell_row, body.cell_col):
        await limit("move", me, 30)        # slows down anyone hopping around the map to find people
    until = await app.state.pool.fetchval(
        """INSERT INTO presence VALUES ($1, $2, $3, $4, $5, now() + $6 * interval '1 minute')
           ON CONFLICT (user_id) DO UPDATE SET cell_row = excluded.cell_row, cell_col = excluded.cell_col,
               lat = excluded.lat, lng = excluded.lng, expires_at = excluded.expires_at
           RETURNING expires_at""", me, body.cell_row, body.cell_col, lat, lng, body.minutes)
    return {"visible_until": until}


@app.delete("/presence", status_code=204)
async def disappear(me: Me):
    # Kept as expired rather than deleted, so switching off and on doesn't get around the move limit.
    await app.state.pool.execute("UPDATE presence SET expires_at = now() WHERE user_id = $1", me)


@app.get("/nearby")
async def nearby(me: Me, radius_m: Annotated[int, Query(ge=500, le=5000)] = 2000):
    return [dict(r) for r in await app.state.pool.fetch("SELECT * FROM nearby($1, $2, 30)", me, radius_m)]


@app.post("/events", status_code=201)
async def create_event(body: NewEvent, me: Me):
    await limit("event", me, 10)
    code = "".join(secrets.choice("ABCDEFGHJKMNPQRSTUVWXYZ23456789") for _ in range(8))
    async with app.state.pool.acquire() as db, db.transaction():
        ev = await db.fetchrow("""INSERT INTO events (code, name, created_by, ends_at) VALUES ($1, $2, $3, now() + $4 * interval '1 hour')
                                  RETURNING id, code, name, ends_at""", code, body.name, me, body.hours)
        await db.execute("INSERT INTO event_members VALUES ($1, $2)", ev["id"], me)
    return dict(ev)


@app.post("/events/join")
async def join_event(body: Join, me: Me):
    await limit("join", me, 20)            # stops guessing codes
    ev = await app.state.pool.fetchrow("SELECT id, code, name, ends_at FROM events WHERE code = $1 AND ends_at > now()", body.code.upper())
    if ev is None:
        raise HTTPException(404, "no event with that code")
    await app.state.pool.execute("INSERT INTO event_members VALUES ($1, $2) ON CONFLICT DO NOTHING", ev["id"], me)
    return dict(ev)


@app.get("/events")
async def my_events(me: Me):
    return [dict(r) for r in await app.state.pool.fetch(
        """SELECT e.id, e.code, e.name, e.ends_at FROM events e JOIN event_members m ON m.event_id = e.id
           WHERE m.user_id = $1 AND e.ends_at > now() ORDER BY e.ends_at""", me)]


@app.get("/events/{event_id}/people")
async def people_at_event(event_id: UUID, me: Me):
    return [dict(r) for r in await app.state.pool.fetch("SELECT * FROM event_people($1, $2, 30)", me, event_id)]


@app.delete("/events/{event_id}/me", status_code=204)
async def leave_event(event_id: UUID, me: Me):
    await app.state.pool.execute("DELETE FROM event_members WHERE event_id = $1 AND user_id = $2", event_id, me)


@app.post("/people/{other}/wave")
async def wave(other: UUID, me: Me):
    if other == me:
        raise HTTPException(422, "that's you")
    await limit("wave", me, 40)
    match_id = await app.state.pool.fetchval("SELECT wave($1, $2)", me, other)
    if match_id:
        for who in (me, other):
            await push(who, {"type": "match", "match_id": match_id})
    else:
        await push(other, {"type": "wave"})
    return {"match_id": match_id}


@app.get("/waves")
async def waves(me: Me):
    """People who waved at me and whom I haven't waved back at."""
    return [dict(r) for r in await app.state.pool.fetch(
        """SELECT u.id AS user_id, u.name, u.bio, (SELECT id FROM photos WHERE user_id = u.id) AS photo_id, coalesce(s.score, 0) AS score, coalesce(s.shared, '[]') AS shared
           FROM waves w JOIN users u ON u.id = w.from_user
           LEFT JOIN score_people($1, (SELECT array_agg(from_user) FROM waves WHERE to_user = $1)) s ON s.user_id = u.id
           WHERE w.to_user = $1 AND NOT EXISTS (SELECT 1 FROM waves b WHERE b.from_user = $1 AND b.to_user = w.from_user)
           ORDER BY w.created_at DESC LIMIT 100""", me)]


@app.get("/matches")
async def matches(me: Me):
    return [dict(r) for r in await app.state.pool.fetch(
        """SELECT m.id, u.id AS user_id, u.name, u.bio, u.links, (SELECT id FROM photos WHERE user_id = u.id) AS photo_id, l.body AS last_message, coalesce(l.created_at, m.created_at) AS active_at
           FROM matches m JOIN users u ON u.id = CASE WHEN m.user_a = $1 THEN m.user_b ELSE m.user_a END
           LEFT JOIN LATERAL (SELECT body, created_at FROM messages WHERE match_id = m.id ORDER BY id DESC LIMIT 1) l ON true
           WHERE $1 IN (m.user_a, m.user_b) ORDER BY active_at DESC LIMIT 100""", me)]


@app.get("/matches/{match_id}/messages")
async def messages(match_id: UUID, me: Me, before: int | None = None):
    if not await app.state.pool.fetchval("SELECT 1 FROM matches WHERE id = $1 AND $2 IN (user_a, user_b)", match_id, me):
        raise HTTPException(404, "not available")
    rows = await app.state.pool.fetch(
        """SELECT id, sender, body, created_at FROM messages WHERE match_id = $1 AND ($2::bigint IS NULL OR id < $2)
           ORDER BY id DESC LIMIT 50""", match_id, before)
    return [dict(r) for r in reversed(rows)]


@app.post("/matches/{match_id}/messages", status_code=201)
async def send(match_id: UUID, body: Message, me: Me):
    await limit("message", me, 60, 60)
    row = await app.state.pool.fetchrow(
        """WITH sent AS MATERIALIZED (SELECT send_message($1, $2, $3) AS id)
           SELECT sent.id, now() AS created_at, user_a, user_b FROM sent, matches m WHERE m.id = $2""", me, match_id, body.body)
    msg = {"id": row["id"], "match_id": match_id, "sender": me, "body": body.body, "created_at": row["created_at"]}
    for who in (row["user_a"], row["user_b"]):
        await push(who, {"type": "message", **msg})
    return msg


async def _block(me, other):
    if other == me:
        raise HTTPException(422, "that's you")
    try:
        await app.state.pool.execute("SELECT block_user($1, $2)", me, other)
    except asyncpg.ForeignKeyViolationError:
        raise HTTPException(404, "not available")


@app.post("/people/{other}/block", status_code=204)
async def block(other: UUID, me: Me):
    await _block(me, other)


@app.post("/people/{other}/report", status_code=204)
async def report(other: UUID, body: Report, me: Me):
    await limit("report", me, 20)
    await _block(me, other)
    await app.state.pool.execute("INSERT INTO reports (reporter, reported, reason) VALUES ($1, $2, $3)", me, other, body.reason)


@app.websocket("/ws")
async def live(ws: WebSocket):
    """Server to phone only. The token comes in the first message, so it never ends up in a logged URL."""
    await ws.accept()
    try:
        first = await asyncio.wait_for(ws.receive_json(), 10)
        uid = await app.state.pool.fetchval("SELECT id FROM users WHERE token_hash = $1", _hash(str(first["token"])))
    except WebSocketDisconnect:
        return
    except Exception:
        uid = None
    if uid is None:
        await ws.close(4401)
        return
    mine = app.state.sockets.setdefault(str(uid), set())
    mine.add(ws)

    async def online():          # tells every server process this person has the app open, so no phone notification is needed
        while True:
            await app.state.redis.set(f"cg:online:{uid}", 1, ex=90)
            await asyncio.sleep(30)
    beat = asyncio.create_task(online())
    try:
        await ws.send_json({"type": "ready"})
        while True:
            await ws.receive_text()
    except (WebSocketDisconnect, RuntimeError):
        pass
    finally:
        beat.cancel()
        mine.discard(ws)
        if not mine:
            await app.state.redis.delete(f"cg:online:{uid}")
        if not mine and app.state.sockets.get(str(uid)) is mine:
            del app.state.sockets[str(uid)]
