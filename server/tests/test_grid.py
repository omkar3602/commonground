import math, random, sys
from pathlib import Path
import pytest
sys.path.insert(0, str(Path(__file__).parents[1]))
from app.grid import center, to_cell


def test_everyone_in_a_cell_looks_the_same_and_stays_close():
    rng = random.Random(1)
    for _ in range(5000):
        lat, lng = rng.uniform(-70, 70), rng.uniform(-179, 179)
        cell = to_cell(lat, lng)
        clat, clng = center(*cell)
        assert to_cell(clat, clng) == cell
        d = 111_195 * math.hypot(lat - clat, (lng - clng) * math.cos(math.radians(lat)))
        assert d < 400      # half a cell's diagonal


@pytest.mark.parametrize("bad", [(91, 0), (0, 181), (float("nan"), 0)])
def test_rejects_bad_positions(bad):
    with pytest.raises(ValueError):
        to_cell(*bad)
