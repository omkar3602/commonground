"""Two server processes, real Postgres and Redis: one full meeting from sign-up to block."""
import asyncio, json, os, subprocess, sys, time
from pathlib import Path

import httpx, pytest, websockets

ROOT = Path(__file__).parents[2]
sys.path.insert(0, str(ROOT / "server"))
from app.grid import to_cell  # noqa: E402

A, B = "http://127.0.0.1:8101", "http://127.0.0.1:8102"
PG = ["-h", "127.0.0.1", "-p", "5433", "-U", "commonground"]
BIN = os.environ.get("PG_BIN", "/opt/homebrew/opt/postgresql@17/bin")


@pytest.fixture(scope="module")
def servers():
    subprocess.run([f"{BIN}/dropdb", *PG, "--if-exists", "--force", "commonground_test"], check=True)
    subprocess.run([ROOT / "scripts/db.sh", "load", "commonground_test"], check=True, capture_output=True)
    subprocess.run([ROOT / ".local/bin/redis-cli", "-p", "6390", "-n", "15", "flushdb"], check=True, capture_output=True)
    env = {**os.environ, "CG_DB": "postgresql://commonground@127.0.0.1:5433/commonground_test", "CG_REDIS": "redis://127.0.0.1:6390/15"}
    procs = [subprocess.Popen([sys.executable, "-m", "uvicorn", "app.main:app", "--app-dir", str(ROOT / "server"),
                               "--port", u[-4:], "--log-level", "warning"], env=env) for u in (A, B)]
    try:
        for u in (A, B):
            for _ in range(100):
                try:
                    if httpx.get(u + "/health").status_code == 200:
                        break
                except httpx.HTTPError:
                    time.sleep(0.1)
            else:
                raise RuntimeError("server didn't start")
        yield
    finally:
        for p in procs:
            p.terminate()
            p.wait(10)


def person(base, name, interests, at=None):
    r = httpx.post(base + "/signup", json={"name": name, "interests": interests, "adult": True})
    assert r.status_code == 201, r.text
    c = httpx.Client(base_url=base, headers={"Authorization": "Bearer " + r.json()["token"]})
    c.uid, c.token = r.json()["id"], r.json()["token"]
    if at:
        row, col = to_cell(*at)
        assert c.put("/presence", json={"cell_row": row, "cell_col": col}).status_code == 200
    return c


async def _listen(base, token):
    ws = await websockets.connect(base.replace("http", "ws") + "/ws")
    await ws.send(json.dumps({"token": token}))
    assert json.loads(await ws.recv())["type"] == "ready"
    return ws


def test_meeting_from_sign_up_to_block(servers):
    ann = person(A, "Ann", ["Bouldering", "Chess"], (40.7300, -73.9900))
    bo = person(B, "Bo", ["rock climbing"], (40.7330, -73.9950))
    person(A, "Cy", ["knitting"], (40.7300, -73.9900))
    person(A, "Di", ["chess"], (41.5, -73.99))

    found = ann.get("/nearby").json()
    assert [p["name"] for p in found] == ["Bo"]
    assert found[0]["shared"] == [{"yours": "bouldering", "theirs": "rock climbing"}]
    assert "lat" not in json.dumps(found) and "cell" not in json.dumps(found)

    async def meet():
        ws = await _listen(B, bo.token)                        # Bo is connected to the other process
        nxt = lambda: asyncio.wait_for(ws.recv(), 5)           # noqa: E731
        assert (await asyncio.to_thread(ann.post, f"/people/{bo.uid}/wave")).json() == {"match_id": None}
        assert json.loads(await nxt())["type"] == "wave"
        assert [w["name"] for w in bo.get("/waves").json()] == ["Ann"]
        mid = (await asyncio.to_thread(bo.post, f"/people/{ann.uid}/wave")).json()["match_id"]
        assert json.loads(await nxt()) == {"type": "match", "match_id": mid}
        await asyncio.to_thread(ann.post, f"/matches/{mid}/messages", json={"body": "Climb on Friday?"})
        assert json.loads(await nxt())["body"] == "Climb on Friday?"
        await ws.close()
        return mid

    mid = asyncio.run(meet())
    assert [m["last_message"] for m in bo.get("/matches").json()] == ["Climb on Friday?"]
    assert bo.post(f"/people/{ann.uid}/block").status_code == 204
    assert ann.get("/matches").json() == [] and ann.get("/nearby").json() == []
    assert ann.get(f"/matches/{mid}/messages").status_code == 404
    assert ann.post(f"/people/{bo.uid}/wave").status_code == 404


def test_event_and_leaving(servers):
    host, guest, outsider = person(A, "Host", ["film photography"]), person(B, "Guest", ["photography"]), person(A, "Out", ["photography"])
    ev = host.post("/events", json={"name": "Photo walk"}).json()
    assert guest.post("/events/join", json={"code": ev["code"].lower()}).status_code == 200
    assert [p["name"] for p in host.get(f"/events/{ev['id']}/people").json()] == ["Guest"]
    assert outsider.get(f"/events/{ev['id']}/people").json() == []
    assert outsider.post(f"/people/{host.uid}/wave").status_code == 404
    assert guest.delete("/me").status_code == 204 and guest.get("/me").status_code == 401
    assert host.get(f"/events/{ev['id']}/people").json() == []


def test_limits_and_bad_input(servers):
    p, target = person(A, "Max", ["tea"], (40.73, -73.99)), person(A, "Target", ["tea"], (40.73, -73.99))
    codes = [p.post(f"/people/{target.uid}/wave").status_code for _ in range(41)]
    assert codes[:40] == [200] * 40 and codes[40] == 429
    assert httpx.post(A + "/signup", json={"name": "Kid", "interests": ["tea"], "adult": False}).status_code == 422
    assert p.put("/presence", json={"cell_row": 99999, "cell_col": 0}).status_code == 422
    assert httpx.get(A + "/nearby").status_code == 401
