# CommonGround

A phone app for meeting people nearby, or at the same event, who share your interests. Chat opens only when both
people wave.

**Status:** the API and app work end to end in a browser. Not yet tried on a real phone, and not deployed.

<p align="center">
  <img src="docs/welcome.png" width="250" alt="Sign-up screen">
  <img src="docs/nearby.png" width="250" alt="People nearby, each with the interests you share">
  <img src="docs/waves.png" width="250" alt="Someone who waved at you">
</p>

## Architecture

```mermaid
flowchart LR
  APP["Expo app<br>(iOS, Android, web)"] -->|REST: profile, nearby, waves| API1["FastAPI"]
  APP <-->|WebSocket: chat, heartbeat| API2["FastAPI<br>(any process)"]
  API1 & API2 --> PG[("Postgres 17<br>users, 500 m cells, interests,<br>waves, messages")]
  API1 & API2 <-->|pub/sub, rate limits, online| R[("Redis")]
  API1 --> ONNX["MiniLM (ONNX)<br>similar interests, once per new interest"]
  API1 -->|waves, messages| EXPO["Expo push service"] --> APP
```

## How it works

- **Location:** the phone turns its position into a cell about 500 m across and sends only the cell. Distances are
  measured between cell centres, and the database has no field for an exact position. You see others only while you
  are visible yourself, for four hours at most.
- **Interests:** people pick from 215 specific ready-made interests or add their own (up to 20). Which ready-made ones
  are related is written by hand in `server/app/catalog.json`, because the model is unreliable on specific hobbies: it
  links "skateboarding" with "paddleboarding" and misses "bouldering" with "top-rope climbing".
- **Matching by meaning, for interests people add:** a small language model (all-MiniLM-L6-v2, running in the API process) compares each new
  interest with the existing ones once, and similar pairs are stored. So "espresso tasting" finds "espresso", and a
  search makes no model call. Rare interests count more than common ones, and nearer people rank higher.
- **The similarity cutoff (0.6)** comes from 50 hand-labelled pairs (`scripts/calibrate.py`): it accepted no wrong
  pair and found 52% of the similar ones. Lower cutoffs let in "rock climbing / rock music". The set is small and was
  also used to pick the cutoff, so expect worse on new interests.
- **Photos and links:** photos are cropped and re-encoded on the server, which removes hidden data such as where they
  were taken. Links (Instagram, LinkedIn, X, GitHub, TikTok, YouTube, website) are stored as usernames, so a link can only
  go to that site, and others see them only after both people wave.
- **Live chat:** messages are saved in Postgres and pushed over WebSockets. Redis passes them between API processes,
  so two people can be connected to different ones.
- **Safety:** you can wave only at someone near you, at your event, or who waved first. Blocking removes the chat and
  hides both people from each other. Waves, moves, joins, messages and sign-ups are rate-limited.

The app uses the phone's own tab bar, navigation, sheets, colours (light and dark) and vibration, through Expo Router.

Stack: React Native (Expo), FastAPI, PostgreSQL 17, Redis, ONNX Runtime, k6.

## Run

Needs PostgreSQL 17, Node, a `.venv` with `server/requirements.lock`, `redis-server` and `redis-cli` in `.local/bin`,
and the model's `tokenizer.json` and `model_qint8_arm64.onnx` in `.local/model`. Postgres runs on port 5433 and Redis
on 6390, both only for this project.

```bash
./scripts/dev.sh          # then press w for the browser
./scripts/dev.sh phone    # then scan the QR code with a phone on the same Wi-Fi (Expo Go)
```

## Test

With Postgres and Redis running (`scripts/db.sh start`, `scripts/redis.sh start`):

```bash
.venv/bin/python -m pytest server/tests       # includes two API processes talking to each other
./scripts/db.sh psql -d commonground -v ON_ERROR_STOP=1 -f server/tests/rules.sql
(cd mobile && npm run check)
```

## Speed

`loadtest/seed.sql` puts 100,000 simulated, visible people in one city. `loadtest/api.js` (k6) acts as their phones:
75% look around (2 km, top 30), 20% update their visibility, 5% wave. Four API processes, Postgres, Redis and k6 all
shared one 8 GB M2 laptop, 45 seconds per rate, no failed requests:

| Requests/s | Nearby p50 | Nearby p95 | Nearby p99 |
|---|---|---|---|
| 52 | 20 ms | 34 ms | 38 ms |
| 104 | 20 ms | 36 ms | 167 ms |
| 154 | 26 ms | 575 ms | 1.2 s |

About 100 requests a second is the comfortable limit on this machine. The people are simulated, so this says nothing
about how good the matches are.

## Before real users

Accounts live on one phone and can't be recovered, age is self-declared, nobody reviews reports or interest names yet,
and push notifications haven't been tried on a real phone yet.
