"""Rough-location grid.

The phone turns its position into a cell about 500 m across and sends only the cell.
Distances are measured between cell centres, so repeated queries from different spots
can never narrow a person down further than their cell.
"""
import math

CELL_DEG = 0.005          # cell height in degrees of latitude, about 556 m
M_PER_DEG = 111_195.0
MAX_ROW = round(90 / CELL_DEG)


def _col_deg(row: int) -> float:
    """Cell width in degrees of longitude, so cells stay about as wide as they are tall."""
    lat = (row + 0.5) * CELL_DEG
    return CELL_DEG / max(math.cos(math.radians(lat)), 0.01)


def to_cell(lat: float, lng: float) -> tuple[int, int]:
    if not (-90 <= lat <= 90 and -180 <= lng <= 180):
        raise ValueError("latitude or longitude out of range")
    row = min(math.floor(lat / CELL_DEG), MAX_ROW - 1)
    return row, math.floor(lng / _col_deg(row))


def center(row: int, col: int) -> tuple[float, float]:
    if not -MAX_ROW <= row < MAX_ROW:
        raise ValueError("row out of range")
    lng = (col + 0.5) * _col_deg(row)
    if abs(lng) > 181:
        raise ValueError("column out of range")
    return (row + 0.5) * CELL_DEG, lng
