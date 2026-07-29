"""LUSHE MINDS Phase 5 — Reviews & Ratings.

One review per booking. Client-owned. Editable within 7 days of first
creation. Public rating summaries (avg + distribution) are exposed for the
therapist listing/detail screens.
"""
from __future__ import annotations

import logging
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Callable, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field

from auth import require_user

logger = logging.getLogger(__name__)

REVIEW_EDIT_DAYS = 7
POST_WINDOW_MIN = 15  # ends when scheduled_at + duration + 15min


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _iso(dt: datetime) -> str:
    return dt.isoformat()


def _parse_iso(s: str) -> datetime:
    dt = datetime.fromisoformat(s.replace("Z", "+00:00"))
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt


class ReviewIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    booking_id: str
    stars: int = Field(..., ge=1, le=5)
    text: Optional[str] = Field(default=None, max_length=500)


class ReviewPatchIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    stars: Optional[int] = Field(default=None, ge=1, le=5)
    text: Optional[str] = Field(default=None, max_length=500)


async def rating_summary_for(db, therapist_profile_id: str) -> dict:
    """Aggregate {avg_stars, count, distribution} for a therapist."""
    pipeline = [
        {"$match": {"therapist_profile_id": therapist_profile_id}},
        {"$group": {"_id": "$stars", "n": {"$sum": 1}}},
    ]
    dist = {"1": 0, "2": 0, "3": 0, "4": 0, "5": 0}
    total = 0
    total_stars = 0
    async for row in db.reviews.aggregate(pipeline):
        s = int(row["_id"])
        n = int(row["n"])
        dist[str(s)] = n
        total += n
        total_stars += s * n
    avg = round(total_stars / total, 1) if total > 0 else 0.0
    return {"avg_stars": avg, "count": total, "distribution": dist}


async def _booking_eligible(booking: dict) -> bool:
    """Booking is eligible for review once the session window ends."""
    if booking["status"] == "completed":
        return True
    try:
        scheduled = _parse_iso(booking["scheduled_at_iso"])
        ended = scheduled + timedelta(minutes=int(booking["duration_min"]) + POST_WINDOW_MIN)
        return _now() >= ended
    except Exception:
        return False


def build_reviews_router(db_getter: Callable[[], Any]) -> APIRouter:
    router = APIRouter(prefix="", tags=["reviews"])
    _db = db_getter

    async def _get_booking(bid: str) -> dict:
        db = _db()
        b = await db.bookings.find_one({"id": bid}, {"_id": 0})
        if not b:
            raise HTTPException(status_code=404, detail="Booking not found")
        return b

    async def _mask_name(db, user_id: str) -> str:
        u = await db.users.find_one({"id": user_id}, {"_id": 0, "first_name": 1})
        first = ((u or {}).get("first_name") or "").strip()
        return f"{first[0].upper()}." if first else "A."

    @router.post("/reviews")
    async def create_review(payload: ReviewIn, user: dict = Depends(require_user)):
        if user.get("role") != "client":
            raise HTTPException(status_code=403, detail="Only clients can leave reviews")
        db = _db()
        b = await _get_booking(payload.booking_id)
        if b["user_id"] != user["id"]:
            raise HTTPException(status_code=403, detail="Not your booking")
        if not await _booking_eligible(b):
            raise HTTPException(
                status_code=400,
                detail="You can rate this session once it's over.",
            )
        existing = await db.reviews.find_one({"booking_id": payload.booking_id}, {"_id": 0})
        if existing:
            raise HTTPException(status_code=409, detail="You've already reviewed this session.")

        now_iso = _iso(_now())
        doc = {
            "id": str(uuid.uuid4()),
            "booking_id": payload.booking_id,
            "client_user_id": user["id"],
            "therapist_profile_id": b["therapist_id"],
            "stars": int(payload.stars),
            "text": (payload.text or "").strip() or None,
            "created_at_iso": now_iso,
            "updated_at_iso": now_iso,
        }
        await db.reviews.insert_one(dict(doc))
        # Lazy completion — flip confirmed → completed for old bookings.
        if b["status"] == "confirmed":
            await db.bookings.update_one(
                {"id": b["id"]},
                {"$set": {"status": "completed", "updated_at_iso": now_iso}},
            )
        return doc

    @router.patch("/reviews/{booking_id}")
    async def update_review(
        booking_id: str, payload: ReviewPatchIn, user: dict = Depends(require_user)
    ):
        db = _db()
        r = await db.reviews.find_one({"booking_id": booking_id}, {"_id": 0})
        if not r:
            raise HTTPException(status_code=404, detail="Review not found")
        if r["client_user_id"] != user["id"]:
            raise HTTPException(status_code=403, detail="Not your review")
        created = _parse_iso(r["created_at_iso"])
        if _now() > created + timedelta(days=REVIEW_EDIT_DAYS):
            raise HTTPException(
                status_code=400,
                detail=f"Reviews can only be edited within {REVIEW_EDIT_DAYS} days.",
            )
        upd: dict[str, Any] = {"updated_at_iso": _iso(_now())}
        if payload.stars is not None:
            upd["stars"] = int(payload.stars)
        if payload.text is not None:
            upd["text"] = (payload.text or "").strip() or None
        await db.reviews.update_one({"booking_id": booking_id}, {"$set": upd})
        return await db.reviews.find_one({"booking_id": booking_id}, {"_id": 0})

    @router.get("/reviews/mine")
    async def my_reviews(user: dict = Depends(require_user)):
        db = _db()
        rows = (
            await db.reviews.find({"client_user_id": user["id"]}, {"_id": 0})
            .sort("created_at_iso", -1)
            .to_list(200)
        )
        return {"reviews": rows}

    @router.get("/reviews/booking/{booking_id}")
    async def review_by_booking(booking_id: str, user: dict = Depends(require_user)):
        db = _db()
        b = await _get_booking(booking_id)
        is_client = b["user_id"] == user["id"]
        is_therapist = (
            user.get("role") == "therapist"
            and user.get("therapist_id") == b["therapist_id"]
        )
        if not (is_client or is_therapist):
            raise HTTPException(status_code=404, detail="Review not found")
        r = await db.reviews.find_one({"booking_id": booking_id}, {"_id": 0})
        if not r:
            raise HTTPException(status_code=404, detail="Review not found")
        return r

    @router.get("/therapists/{therapist_profile_id}/reviews")
    async def therapist_reviews(
        therapist_profile_id: str,
        limit: int = Query(20, ge=1, le=100),
        before: Optional[str] = Query(None),
    ):
        db = _db()
        q: dict[str, Any] = {"therapist_profile_id": therapist_profile_id}
        if before:
            q["created_at_iso"] = {"$lt": before}
        rows = (
            await db.reviews.find(q, {"_id": 0})
            .sort("created_at_iso", -1)
            .limit(limit)
            .to_list(limit)
        )
        # Mask client names
        out = []
        for r in rows:
            mask = await _mask_name(db, r["client_user_id"])
            out.append(
                {
                    "stars": r["stars"],
                    "text": r.get("text"),
                    "created_at_iso": r["created_at_iso"],
                    "client_first_name_masked": mask,
                }
            )
        return {"reviews": out}

    @router.get("/therapists/{therapist_profile_id}/rating-summary")
    async def therapist_rating_summary(therapist_profile_id: str):
        return await rating_summary_for(_db(), therapist_profile_id)

    return router


async def ensure_review_indexes(db) -> None:
    await db.reviews.create_index("booking_id", unique=True)
    await db.reviews.create_index("therapist_profile_id")
    await db.reviews.create_index("client_user_id")
