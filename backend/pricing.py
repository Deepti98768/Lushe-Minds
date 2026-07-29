"""Server-side pricing lookup — the ONLY authority on booking amounts.

Booking creation must NEVER trust a client-supplied `amount_paise`. Instead
we look up the price from the same seeded services data and multiply by 100
to get paise.
"""
from __future__ import annotations

from typing import Literal

from seed import SERVICES

Mode = Literal["chat", "voice", "video"]
Duration = Literal[15, 30, 45, 60]

_DURATION_KEYS = {15: "15min", 30: "30min", 45: "45min", 60: "60min"}


def _services_index() -> dict:
    return {s["id"]: s for s in SERVICES}


def get_price_paise(service_id: str, duration_min: int, mode: str) -> int:
    """Return the price in paise (₹1 = 100 paise) for a (service, duration, mode)
    triple. Raises ValueError if any part of the triple is invalid.
    """
    svc = _services_index().get(service_id)
    if not svc:
        raise ValueError(f"Unknown service_id: {service_id!r}")

    dkey = _DURATION_KEYS.get(int(duration_min))
    if not dkey:
        raise ValueError(f"Unsupported duration_min: {duration_min!r}")

    row = svc["pricing"].get(dkey)
    if not row or mode not in row:
        raise ValueError(f"Unsupported mode {mode!r} for {service_id}/{dkey}")

    inr = int(row[mode])
    return inr * 100


def service_display(service_id: str) -> dict:
    """Return {'title', 'emoji'} for enrichment on booking responses."""
    svc = _services_index().get(service_id)
    if not svc:
        return {"title": service_id, "emoji": ""}
    title = svc.get("title") or service_id
    # Titles in seed start with an emoji + space. Split lightly.
    emoji = ""
    parts = title.split(" ", 1)
    if len(parts) == 2 and len(parts[0]) <= 4:
        emoji = parts[0]
    return {"title": title, "emoji": emoji}
