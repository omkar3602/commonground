"""Adds new interests and works out once which existing ones mean nearly the same."""
import asyncio

import numpy as np

from .embed import embed

# scripts/calibrate.py: on the labelled pairs, 0.6 accepts no wrong pair and finds about half the similar ones.
SIMILAR = 0.6


def clean(name: str) -> str:
    return " ".join(name.lower().split())


async def interest_ids(db, names: list[str]) -> list[int]:
    """Ids for the names, creating any that are new. Call inside a transaction."""
    have = {r["name"]: r["id"] for r in await db.fetch("SELECT id, name FROM interests WHERE name = ANY($1)", names)}
    new = [n for n in names if n not in have]
    if new:
        vecs = dict(zip(new, await asyncio.to_thread(embed, new)))
        # One at a time, so two new interests added together are still compared with each other.
        await db.execute("SELECT pg_advisory_xact_lock(7001)")
        for name in new:
            row = await db.fetchrow(
                """INSERT INTO interests (name, embedding, weight)
                   VALUES ($1, $2, ln(1 + (SELECT count(*) FROM users) / 2.0)::real + 0.1)
                   ON CONFLICT (name) DO NOTHING RETURNING id""", name, vecs[name].tobytes())
            if row is None:   # added by someone else a moment ago
                have[name] = await db.fetchval("SELECT id FROM interests WHERE name = $1", name)
                continue
            have[name] = row["id"]
            rows = await db.fetch("SELECT id, embedding FROM interests WHERE embedding IS NOT NULL")
            sims = np.stack([np.frombuffer(r["embedding"], np.float32) for r in rows]) @ vecs[name]
            pairs = [(row["id"], r["id"], 1.0 if r["id"] == row["id"] else min(float(s), 1.0))
                     for r, s in zip(rows, sims) if s >= SIMILAR or r["id"] == row["id"]]
            pairs += [(b, a, s) for a, b, s in pairs if a != b]
            await db.executemany("INSERT INTO interest_similarity VALUES ($1, $2, $3) ON CONFLICT DO NOTHING", pairs)
    return [have[n] for n in names]
