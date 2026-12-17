"""Score the labelled interest pairs and show precision and recall at each cutoff."""
import csv, sys
from pathlib import Path
root = Path(__file__).parents[1]
sys.path.insert(0, str(root / "server"))
from app.embed import embed

rows = list(csv.DictReader(open(root / "server/tests/interest_pairs.csv")))
va, vb = embed([r["a"] for r in rows]), embed([r["b"] for r in rows])
scored = sorted(((float(x @ y), int(r["similar"]), r["a"], r["b"]) for x, y, r in zip(va, vb, rows)), reverse=True)
for s, y, a, b in scored:
    print(f"{s:.2f} {'similar ' if y else 'different'} {a} / {b}")
for t in (0.35, 0.4, 0.45, 0.5, 0.55, 0.6):
    hit = [y for s, y, *_ in scored if s >= t]
    print(f"cutoff {t}: precision {sum(hit) / max(len(hit), 1):.2f}, recall {sum(hit) / sum(y for _, y, *_ in scored):.2f}")
