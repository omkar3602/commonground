# CommonGround

Meet people nearby, or at the same event, who share your interests. Chat opens only when both people wave.

**Status: in progress.** The database core works: rough-location grid, ranking, events, waves, matches, messages and
blocking. Still to come: meaning-based interest similarity from a language model, the HTTP and WebSocket API, rate
limits, and the phone app.

## How it works

- **Location:** positions are snapped to a cell about 500 m across, meant to happen on the phone, and distances are
  measured between cell centres. The schema has no field for an exact position. You only see others while you are
  visible yourself, and visibility lasts four hours at most.
- **Ranking:** each of your interests is paired with the closest one the other person has. Rare interests count more
  than common ones, and nearer people rank higher. Similar pairs are stored, so a search makes no model call.
- **Safety:** you can only wave at someone near you, at your event, or who waved first. Blocking removes the chat and
  hides both people from each other.

## Run the core

Needs PostgreSQL 17. It uses its own server on port 5433, with data in `.local/pg`.

```bash
./scripts/db.sh start
./scripts/db.sh load commonground
./scripts/db.sh psql -d commonground -v ON_ERROR_STOP=1 -f server/tests/rules.sql   # rolls back
python -m pytest server/tests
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
