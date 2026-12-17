"""Adds new interests and works out once which existing ones mean nearly the same."""
import asyncio
import json
from pathlib import Path

import numpy as np

from .embed import embed

# scripts/calibrate.py: on the labelled pairs, 0.6 accepts no wrong pair and finds about half the similar ones.
SIMILAR = 0.6

# Between two ready-made interests the hand-written relations decide, not the model: on specific hobbies it
# links "skateboarding" with "paddleboarding" and misses "bouldering" with "top-rope climbing".
RELATED = 0.7
_catalog = json.loads((Path(__file__).parent / "catalog.json").read_text())
READY_MADE = {i.lower() for g in _catalog["groups"] for i in g["items"]}
_related = {(a.lower(), b.lower()) for group in _catalog["related"] for a in group for b in group if a != b}


def similarity(a: str, b: str, model_score: float) -> float:
    """0 when the two don't count as similar."""
    if a == b:
        return 1.0
    if a in READY_MADE and b in READY_MADE:
        return RELATED if (a, b) in _related else 0.0
    return min(model_score, 1.0) if model_score >= SIMILAR else 0.0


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
            rows = await db.fetch("SELECT id, name, embedding FROM interests WHERE embedding IS NOT NULL")
            sims = np.stack([np.frombuffer(r["embedding"], np.float32) for r in rows]) @ vecs[name]
            pairs = [(row["id"], r["id"], s) for r, m in zip(rows, sims) if (s := similarity(name, r["name"], float(m)))]
            pairs += [(b, a, s) for a, b, s in pairs if a != b]
            await db.executemany("INSERT INTO interest_similarity VALUES ($1, $2, $3) ON CONFLICT DO NOTHING", pairs)
    return [have[n] for n in names]
