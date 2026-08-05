"""LUSHE MINDS Phase 2A — Booking backend.

All bookings are 'scheduled' (no instant sessions in this phase). Payments run
through Razorpay in DEV mode by default; see /app/backend/razorpay_client.py
for the switch to real mode.

Cancellation policy: free cancel up to 2 hours before scheduled_at; after that
cancellation is allowed but flagged with refund_amount_paise=0.
"""
from __future__ import annotations

import logging
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Callable, Literal, Optional
from urllib.parse import quote

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field

from auth import require_user
from admin_gate import require_owner_admin
from pricing import get_price_paise, service_display
import razorpay_client as rzp
from chat import upsert_thread_for_booking, close_thread_for_booking, compute_window, window_status
from subscription import is_lm_plus_active, consult_discount_paise

logger = logging.getLogger(__name__)

IST = timezone(timedelta(hours=5, minutes=30))
CANCEL_FREE_HOURS = 2.0
MIN_LEAD_MINUTES = 15  # slot must start >= 15 min from now
SLOT_LOCK_STATUSES = ("pending_payment", "confirmed", "in_progress")

Mode = Literal["chat", "voice", "video"]
Duration = Literal[15, 30, 45, 60]
BookingStatus = Literal[
    "pending_payment",
    "confirmed",
    "in_progress",
    "completed",
    "cancelled",
    "payment_failed",
    "refunded",
]
Weekday = Literal["mon", "tue", "wed", "thu", "fri", "sat", "sun"]
WEEKDAYS: list[Weekday] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]

# ----------- Pydantic I/O -----------


class BookingCreateIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    therapist_id: str
    service_id: str
    duration_min: Duration
    mode: Mode
    scheduled_at_iso: str  # exact slot start-time (ISO 8601 w/ offset)
    scheduled_tz: str = "Asia/Kolkata"
    notes_by_client: Optional[str] = Field(default=None, max_length=2000)


class VerifyPaymentIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str


class CancelIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    reason: Optional[str] = Field(default=None, max_length=500)
    by_therapist: bool = False


class RescheduleIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    new_scheduled_at_iso: str


# ----------- Helpers -----------


def _now_utc() -> datetime:
    return datetime.now(timezone.utc)


def _iso(dt: datetime) -> str:
    return dt.isoformat()


def _parse_iso(s: str) -> datetime:
    """Parse an ISO 8601 datetime. Assume UTC if no tz is present."""
    try:
        dt = datetime.fromisoformat(s.replace("Z", "+00:00"))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=f"Invalid ISO datetime: {s!r}") from e
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt


def _weekday_key(dt_ist: datetime) -> Weekday:
    return WEEKDAYS[dt_ist.weekday()]


def _enrich(booking: dict, therapist_lookup: dict[str, dict]) -> dict:
    disp = service_display(booking["service_id"])
    t = therapist_lookup.get(booking["therapist_id"], {})
    scheduled = _parse_iso(booking["scheduled_at_iso"])
    hours_ahead = (scheduled - _now_utc()).total_seconds() / 3600
    can_change = (
        booking["status"] in ("confirmed", "pending_payment")
        and hours_ahead >= CANCEL_FREE_HOURS
    )
    inr = booking["amount_paise"] // 100
    return {
        **booking,
        "service_title": disp["title"],
        "service_emoji": disp["emoji"],
        "therapist_name": t.get("name", booking["therapist_id"]),
        "therapist_emoji": t.get("emoji_avatar", ""),
        "amount_inr_display": f"₹{inr:,}",
        "can_cancel": booking["status"] in ("confirmed", "pending_payment"),
        "can_reschedule": can_change,
    }


async def _therapist_lookup(db) -> dict[str, dict]:
    docs = await db.therapists.find({}, {"_id": 0}).to_list(50)
    return {d["id"]: d for d in docs}


async def _client_name_lookup(db, user_ids: list[str]) -> dict[str, dict]:
    """Return {user_id: {'first_name', 'last_initial'}} — used by therapist view."""
    if not user_ids:
        return {}
    out: dict[str, dict] = {}
    async for u in db.users.find(
        {"id": {"$in": list(set(user_ids))}}, {"_id": 0, "id": 1, "first_name": 1, "last_name": 1}
    ):
        ln = (u.get("last_name") or "").strip()
        out[u["id"]] = {
            "first_name": (u.get("first_name") or "").strip() or "Client",
            "last_initial": (ln[0].upper() + ".") if ln else "",
        }
    return out


async def _load_availability(db, therapist_id: str) -> dict:
    doc = await db.therapist_availability.find_one({"therapist_id": therapist_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Availability not configured for therapist")
    return doc


async def _slot_conflicts(
    db,
    therapist_id: str,
    start_utc: datetime,
    duration_min: int,
    exclude_booking_id: Optional[str] = None,
    buffer_min: int = 0,
) -> bool:
    """Return True if there's any overlapping active booking for this therapist.

    A `buffer_min` on either side is treated as blocked-out (mimics a real
    therapist's required gap between sessions).
    """
    end_utc = start_utc + timedelta(minutes=duration_min)
    # Extend the candidate window by buffer on both sides.
    candidate_start = start_utc - timedelta(minutes=buffer_min)
    candidate_end = end_utc + timedelta(minutes=buffer_min)

    # Fetch active bookings on the same UTC day and check overlap in Python.
    # This keeps the query simple and avoids materialising per-booking end_iso.
    day_start = (start_utc - timedelta(days=1)).isoformat()
    day_end = (start_utc + timedelta(days=1)).isoformat()

    q: dict[str, Any] = {
        "therapist_id": therapist_id,
        "status": {"$in": list(SLOT_LOCK_STATUSES)},
        "scheduled_at_iso": {"$gte": day_start, "$lte": day_end},
    }
    if exclude_booking_id:
        q["id"] = {"$ne": exclude_booking_id}

    async for b in db.bookings.find(q, {"_id": 0}):
        b_start = _parse_iso(b["scheduled_at_iso"])
        b_end = b_start + timedelta(minutes=int(b["duration_min"]))
        # Overlap check with buffer: [candidate_start, candidate_end) intersects [b_start, b_end)
        if candidate_start < b_end and b_start < candidate_end:
            return True
    return False


def _minutes(hhmm: str) -> int:
    hh, mm = hhmm.split(":")
    return int(hh) * 60 + int(mm)


# ----------- Router -----------


def build_bookings_router(db_getter: Callable[[], Any]) -> APIRouter:
    router = APIRouter(prefix="", tags=["bookings"])
    _db = db_getter

    # ---- availability ----
    @router.get("/therapists/{therapist_id}/availability")
    async def availability(
        therapist_id: str,
        date: str = Query(..., description="YYYY-MM-DD in the therapist's TZ (IST)"),
        duration_min: int = Query(..., ge=15, le=60),
    ):
        if duration_min not in (15, 30, 45, 60):
            raise HTTPException(status_code=400, detail="duration_min must be 15/30/45/60")
        try:
            day = datetime.strptime(date, "%Y-%m-%d").date()
        except ValueError as e:
            raise HTTPException(status_code=400, detail="date must be YYYY-MM-DD") from e

        db = _db()
        avail = await _load_availability(db, therapist_id)
        blackout_dates = set(avail.get("blackout_dates") or [])
        if date in blackout_dates or not avail.get("is_active", True):
            return {
                "therapist_id": therapist_id,
                "date": date,
                "timezone": avail.get("timezone", "Asia/Kolkata"),
                "duration_min": duration_min,
                "slots": [],
            }

        # Build slots in IST, then translate to UTC for comparison.
        day_start_ist = datetime(day.year, day.month, day.day, 0, 0, tzinfo=IST)
        wd = WEEKDAYS[day_start_ist.weekday()]
        windows: list[dict] = avail["weekly_schedule"].get(wd, [])
        gran = int(avail.get("slot_granularity_min", 30))
        buffer_min = int(avail.get("buffer_between_sessions_min", 0))
        now_utc = _now_utc()
        cutoff_utc = now_utc + timedelta(minutes=MIN_LEAD_MINUTES)

        slots: list[dict] = []
        for w in windows:
            w_start = _minutes(w["start"])
            w_end = _minutes(w["end"])
            # walk candidate start-times in the window
            cursor = w_start
            while cursor + duration_min <= w_end:
                start_ist = day_start_ist + timedelta(minutes=cursor)
                start_utc = start_ist.astimezone(timezone.utc)
                if start_utc >= cutoff_utc:
                    if not await _slot_conflicts(
                        db, therapist_id, start_utc, duration_min, buffer_min=buffer_min
                    ):
                        h = start_ist.hour
                        m = start_ist.minute
                        suffix = "AM" if h < 12 else "PM"
                        h12 = h % 12 or 12
                        label = f"{h12}:{m:02d} {suffix}"
                        slots.append({"start_iso": start_ist.isoformat(), "label": label})
                cursor += gran

        return {
            "therapist_id": therapist_id,
            "date": date,
            "timezone": avail.get("timezone", "Asia/Kolkata"),
            "duration_min": duration_min,
            "slots": slots,
        }

    # Alias for spec-compat: /available-slots?date=YYYY-MM-DD (defaults to 30min)
    @router.get("/therapists/{therapist_id}/available-slots")
    async def available_slots_alias(
        therapist_id: str,
        date: str = Query(..., description="YYYY-MM-DD in the therapist's TZ (IST)"),
        duration_min: int = Query(30, ge=15, le=60),
    ):
        # Delegate to the primary handler (avoids duplicated logic).
        return await availability(therapist_id=therapist_id, date=date, duration_min=duration_min)

    # Public read of raw availability config (weekly template + blackouts).
    @router.get("/therapists/{therapist_id}/availability-config")
    async def get_availability_config(therapist_id: str):
        db = _db()
        doc = await db.therapist_availability.find_one(
            {"therapist_id": therapist_id}, {"_id": 0}
        )
        if not doc:
            # Default empty config, so admin UI can start editing without a 404.
            return {
                "therapist_id": therapist_id,
                "timezone": "Asia/Kolkata",
                "weekly_schedule": {wd: [] for wd in WEEKDAYS},
                "slot_granularity_min": 30,
                "buffer_between_sessions_min": 0,
                "blackout_dates": [],
                "is_active": True,
            }
        # Ensure new fields exist for legacy docs.
        doc.setdefault("blackout_dates", [])
        doc.setdefault("buffer_between_sessions_min", 0)
        doc.setdefault("slot_granularity_min", 30)
        doc.setdefault("is_active", True)
        return doc

    # Deepthi-only: update the config.
    @router.put("/therapists/{therapist_id}/availability")
    async def put_availability(
        therapist_id: str,
        payload: dict,
        _admin: dict = Depends(require_owner_admin),
    ):
        db = _db()
        # Verify therapist exists.
        t = await db.therapists.find_one({"id": therapist_id}, {"_id": 0, "id": 1})
        if not t:
            raise HTTPException(status_code=404, detail="Therapist not found")

        weekly = payload.get("weekly_schedule") or {}
        if not isinstance(weekly, dict):
            raise HTTPException(status_code=400, detail="weekly_schedule must be an object")
        cleaned_weekly: dict[str, list[dict]] = {}
        for wd in WEEKDAYS:
            ranges = weekly.get(wd, [])
            if not isinstance(ranges, list):
                raise HTTPException(status_code=400, detail=f"weekly_schedule.{wd} must be a list")
            cleaned: list[dict] = []
            for r in ranges:
                if not isinstance(r, dict):
                    continue
                s = str(r.get("start", "")).strip()
                e = str(r.get("end", "")).strip()
                if not s or not e:
                    continue
                # Basic HH:MM validation
                try:
                    _minutes(s); _minutes(e)
                except Exception as exc:
                    raise HTTPException(
                        status_code=400,
                        detail=f"Invalid time in {wd}: {s} - {e}",
                    ) from exc
                cleaned.append({"start": s, "end": e})
            cleaned_weekly[wd] = cleaned

        blackout = payload.get("blackout_dates") or []
        if not isinstance(blackout, list):
            raise HTTPException(status_code=400, detail="blackout_dates must be a list")
        cleaned_blackout: list[str] = []
        for d in blackout:
            try:
                datetime.strptime(str(d), "%Y-%m-%d")
                cleaned_blackout.append(str(d))
            except Exception:
                continue

        buffer_min = int(payload.get("buffer_between_sessions_min", 0) or 0)
        if buffer_min < 0 or buffer_min > 120:
            raise HTTPException(status_code=400, detail="buffer_between_sessions_min out of range")

        doc = {
            "therapist_id": therapist_id,
            "timezone": payload.get("timezone", "Asia/Kolkata"),
            "weekly_schedule": cleaned_weekly,
            "slot_granularity_min": int(payload.get("slot_granularity_min", 30) or 30),
            "buffer_between_sessions_min": buffer_min,
            "blackout_dates": cleaned_blackout,
            "is_active": bool(payload.get("is_active", True)),
            "updated_at_iso": _iso(_now_utc()),
        }
        await db.therapist_availability.update_one(
            {"therapist_id": therapist_id},
            {"$set": doc},
            upsert=True,
        )
        saved = await db.therapist_availability.find_one(
            {"therapist_id": therapist_id}, {"_id": 0}
        )
        return {"availability": saved}

    # ---- create booking ----
    @router.post("/bookings")
    async def create_booking(payload: BookingCreateIn, user: dict = Depends(require_user)):
        db = _db()
        # Clients only — therapists shouldn't book their own service tree.
        if user.get("role") != "client":
            raise HTTPException(status_code=403, detail="Only client accounts can create bookings")

        # Validate therapist + service exist
        t_doc = await db.therapists.find_one({"id": payload.therapist_id}, {"_id": 0})
        if not t_doc:
            raise HTTPException(status_code=404, detail="Therapist not found")

        try:
            base_paise = get_price_paise(
                payload.service_id, int(payload.duration_min), payload.mode
            )
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e)) from e

        # LM PLUS: 20% off before Razorpay order creation.
        lm_plus_active = await is_lm_plus_active(db, user["id"])
        subscription_discount_paise = consult_discount_paise(base_paise) if lm_plus_active else 0
        amount_paise = int(base_paise) - int(subscription_discount_paise)

        start_utc = _parse_iso(payload.scheduled_at_iso)
        now = _now_utc()
        if start_utc < now + timedelta(minutes=MIN_LEAD_MINUTES):
            raise HTTPException(
                status_code=400,
                detail=f"scheduled_at_iso must be at least {MIN_LEAD_MINUTES} minutes from now",
            )

        # Availability must confirm the slot fits inside a working window.
        avail = await _load_availability(db, payload.therapist_id)
        start_ist = start_utc.astimezone(IST)
        blackout_dates = set(avail.get("blackout_dates") or [])
        if start_ist.date().isoformat() in blackout_dates:
            raise HTTPException(status_code=400, detail="Therapist is unavailable on this date")
        wd = WEEKDAYS[start_ist.weekday()]
        windows = avail["weekly_schedule"].get(wd, [])
        slot_start_min = start_ist.hour * 60 + start_ist.minute
        slot_end_min = slot_start_min + int(payload.duration_min)
        inside_window = any(
            _minutes(w["start"]) <= slot_start_min and slot_end_min <= _minutes(w["end"])
            for w in windows
        )
        if not inside_window:
            raise HTTPException(status_code=400, detail="Slot is outside therapist availability window")

        if await _slot_conflicts(
            db,
            payload.therapist_id,
            start_utc,
            int(payload.duration_min),
            buffer_min=int(avail.get("buffer_between_sessions_min", 0)),
        ):
            raise HTTPException(status_code=409, detail="Slot just got taken. Please pick another.")

        booking_id = str(uuid.uuid4())
        now_iso = _iso(now)
        booking = {
            "id": booking_id,
            "user_id": user["id"],
            "therapist_id": payload.therapist_id,
            "service_id": payload.service_id,
            "duration_min": int(payload.duration_min),
            "mode": payload.mode,
            "base_amount_paise": int(base_paise),
            "subscription_discount_paise": int(subscription_discount_paise),
            "lm_plus_at_booking": bool(lm_plus_active),
            "amount_paise": amount_paise,
            "currency": "INR",
            "scheduled_at_iso": payload.scheduled_at_iso,
            "scheduled_tz": payload.scheduled_tz or "Asia/Kolkata",
            "status": "pending_payment",
            "razorpay_order_id": None,
            "razorpay_payment_id": None,
            "razorpay_signature": None,
            "cancelled_at_iso": None,
            "cancellation_reason": None,
            "refund_amount_paise": None,
            "notes_by_client": (payload.notes_by_client or "").strip() or None,
            "created_at_iso": now_iso,
            "updated_at_iso": now_iso,
        }

        try:
            order = rzp.create_order(
                amount_paise=amount_paise,
                receipt=booking_id[:40],
                notes={
                    "booking_id": booking_id,
                    "user_id": user["id"],
                    "therapist_id": payload.therapist_id,
                    "service_id": payload.service_id,
                },
            )
        except Exception as e:
            logger.exception("Razorpay order creation failed: %s", e)
            raise HTTPException(status_code=502, detail="Payment provider unavailable") from e

        booking["razorpay_order_id"] = order["id"]
        await db.bookings.insert_one(dict(booking))

        prefill = {
            "name": (user.get("first_name") or "") + (
                " " + user["last_name"] if user.get("last_name") else ""
            ),
            "email": user.get("email") or "",
            "contact": user.get("phone") or "",
        }

        therapist_lookup = {t_doc["id"]: t_doc}
        return {
            "booking": _enrich({k: v for k, v in booking.items() if k != "_id"}, therapist_lookup),
            "razorpay": {
                "key_id": rzp.public_key_id(),
                "order_id": order["id"],
                "amount_paise": amount_paise,
                "currency": "INR",
                "prefill": prefill,
                "is_dev_mode": rzp.is_dev_mode(),
            },
        }

    # ---- verify payment ----
    @router.post("/bookings/{booking_id}/verify-payment")
    async def verify_payment(
        booking_id: str, payload: VerifyPaymentIn, user: dict = Depends(require_user)
    ):
        db = _db()
        b = await db.bookings.find_one({"id": booking_id}, {"_id": 0})
        if not b:
            raise HTTPException(status_code=404, detail="Booking not found")
        if b["user_id"] != user["id"]:
            raise HTTPException(status_code=403, detail="Not your booking")
        if b["status"] != "pending_payment":
            raise HTTPException(status_code=400, detail=f"Booking is {b['status']}")
        if b["razorpay_order_id"] != payload.razorpay_order_id:
            raise HTTPException(status_code=400, detail="Order id mismatch")

        ok = rzp.verify_signature(
            order_id=payload.razorpay_order_id,
            payment_id=payload.razorpay_payment_id,
            signature=payload.razorpay_signature,
        )
        now_iso = _iso(_now_utc())
        if not ok:
            await db.bookings.update_one(
                {"id": booking_id},
                {"$set": {"status": "payment_failed", "updated_at_iso": now_iso}},
            )
            raise HTTPException(status_code=400, detail="Signature verification failed")

        # Look up the therapist's current platform_fee_percentage so we can
        # snapshot fee math on the booking at time of confirmation.
        ther_doc = await db.therapists.find_one({"id": b["therapist_id"]}, {"_id": 0, "platform_fee_percentage": 1})
        fee_pct = float((ther_doc or {}).get("platform_fee_percentage", 30.0))
        gross = int(b["amount_paise"])
        platform_fee_paise = round(gross * fee_pct / 100)
        gateway_fee_estimate_paise = round(gross * 0.0236)
        therapist_payout_paise = gross - platform_fee_paise - gateway_fee_estimate_paise

        await db.bookings.update_one(
            {"id": booking_id},
            {
                "$set": {
                    "razorpay_payment_id": payload.razorpay_payment_id,
                    "razorpay_signature": payload.razorpay_signature,
                    "status": "confirmed",
                    "platform_fee_percentage": fee_pct,
                    "platform_fee_paise": platform_fee_paise,
                    "gateway_fee_estimate_paise": gateway_fee_estimate_paise,
                    "therapist_payout_paise": therapist_payout_paise,
                    "updated_at_iso": now_iso,
                }
            },
        )
        updated = await db.bookings.find_one({"id": booking_id}, {"_id": 0})
        # Chat: auto-create thread for chat-mode bookings on confirmation.
        if updated and updated.get("mode") == "chat":
            try:
                await upsert_thread_for_booking(db, updated)
            except Exception as e:
                logger.exception("chat thread upsert failed: %s", e)
        therapist_lookup = await _therapist_lookup(db)
        return {"booking": _enrich(updated, therapist_lookup)}

    # ---- list bookings ----
    @router.get("/bookings")
    async def list_bookings(
        user: dict = Depends(require_user),
        role_view: Literal["client", "therapist"] = Query("client"),
        tab: Optional[Literal["upcoming", "past", "cancelled"]] = None,
    ):
        db = _db()
        if role_view == "therapist":
            if user.get("role") != "therapist" or not user.get("therapist_id"):
                raise HTTPException(status_code=403, detail="Therapist view is not available for this account")
            q: dict[str, Any] = {"therapist_id": user["therapist_id"]}
        else:
            q = {"user_id": user["id"]}

        now_iso = _iso(_now_utc())
        if tab == "upcoming":
            q["status"] = {"$in": ["confirmed", "in_progress"]}
            q["scheduled_at_iso"] = {"$gte": now_iso}
        elif tab == "past":
            q["$or"] = [
                {"status": "completed"},
                {"status": "confirmed", "scheduled_at_iso": {"$lt": now_iso}},
            ]
        elif tab == "cancelled":
            q["status"] = {"$in": ["cancelled", "payment_failed"]}

        docs = await db.bookings.find(q, {"_id": 0}).sort("scheduled_at_iso", -1).to_list(200)
        therapist_lookup = await _therapist_lookup(db)
        enriched = [_enrich(d, therapist_lookup) for d in docs]
        if role_view == "therapist":
            client_lookup = await _client_name_lookup(db, [d["user_id"] for d in docs])
            for row in enriched:
                cl = client_lookup.get(row["user_id"], {"first_name": "Client", "last_initial": ""})
                masked = cl["first_name"]
                if cl["last_initial"]:
                    masked = f"{masked} {cl['last_initial']}"
                row["client_display_name"] = masked
        return {"bookings": enriched}

    # ---- get single booking ----
    @router.get("/bookings/upcoming/next")
    async def next_upcoming(user: dict = Depends(require_user)):
        """Return the client's single next confirmed booking (or null).

        Kept ABOVE `/bookings/{booking_id}` so `upcoming` isn't captured as an id.
        """
        db = _db()
        now_iso = _iso(_now_utc())
        b = await db.bookings.find_one(
            {
                "user_id": user["id"],
                "status": {"$in": ["confirmed", "in_progress"]},
                "scheduled_at_iso": {"$gte": now_iso},
            },
            {"_id": 0},
            sort=[("scheduled_at_iso", 1)],
        )
        if not b:
            return {"booking": None}
        therapist_lookup = await _therapist_lookup(db)
        return {"booking": _enrich(b, therapist_lookup)}

    @router.get("/bookings/{booking_id}")
    async def get_booking(booking_id: str, user: dict = Depends(require_user)):
        db = _db()
        b = await db.bookings.find_one({"id": booking_id}, {"_id": 0})
        if not b:
            raise HTTPException(status_code=404, detail="Booking not found")
        is_client = b["user_id"] == user["id"]
        is_therapist = (
            user.get("role") == "therapist"
            and user.get("therapist_id") == b["therapist_id"]
        )
        if not (is_client or is_therapist):
            # Treat unauthorized access the same as not-found so the mobile
            # client has a single 404 path.
            raise HTTPException(status_code=404, detail="Booking not found")
        therapist_lookup = await _therapist_lookup(db)
        return {"booking": _enrich(b, therapist_lookup)}

    # ---- cancel ----
    @router.post("/bookings/{booking_id}/cancel")
    async def cancel_booking(
        booking_id: str, payload: CancelIn, user: dict = Depends(require_user)
    ):
        db = _db()
        b = await db.bookings.find_one({"id": booking_id}, {"_id": 0})
        if not b:
            raise HTTPException(status_code=404, detail="Booking not found")
        is_client = b["user_id"] == user["id"]
        is_therapist = (
            user.get("role") == "therapist"
            and user.get("therapist_id") == b["therapist_id"]
        )
        if not (is_client or is_therapist):
            raise HTTPException(status_code=403, detail="Not your booking")
        if b["status"] not in ("confirmed", "pending_payment"):
            raise HTTPException(status_code=400, detail=f"Cannot cancel a {b['status']} booking")

        scheduled = _parse_iso(b["scheduled_at_iso"])
        hours_before = (scheduled - _now_utc()).total_seconds() / 3600
        # Therapist-initiated cancellations ALWAYS grant a full refund — the
        # client should never be penalised for the specialist's cancellation.
        by_therapist = bool(is_therapist and payload.by_therapist)
        if by_therapist:
            refund = int(b["amount_paise"])
            reason_stored = f"therapist_reject: {(payload.reason or '').strip()}".rstrip(": ")
        else:
            refund = int(b["amount_paise"]) if hours_before >= CANCEL_FREE_HOURS else 0
            reason_stored = (payload.reason or "").strip() or None
        now_iso = _iso(_now_utc())
        await db.bookings.update_one(
            {"id": booking_id},
            {
                "$set": {
                    "status": "cancelled",
                    "cancelled_at_iso": now_iso,
                    "cancellation_reason": reason_stored,
                    "refund_amount_paise": refund,
                    "updated_at_iso": now_iso,
                }
            },
        )
        # Chat: close the thread window immediately if it exists. Broadcast a
        # `window` event so any open chat UI reflects the closure live.
        if b.get("mode") == "chat":
            try:
                await close_thread_for_booking(db, booking_id)
                # Best-effort WS broadcast to any active listeners.
                try:
                    from chat import MANAGER as _CM
                    await _CM.broadcast(
                        booking_id,
                        {"type": "window", "status": "closed", "seconds_until_open": 0, "seconds_until_close": 0},
                    )
                except Exception:
                    pass
            except Exception as e:
                logger.exception("chat thread close failed: %s", e)
        updated = await db.bookings.find_one({"id": booking_id}, {"_id": 0})
        therapist_lookup = await _therapist_lookup(db)
        return {"booking": _enrich(updated, therapist_lookup)}

    # ---- reschedule ----
    @router.post("/bookings/{booking_id}/reschedule")
    async def reschedule_booking(
        booking_id: str, payload: RescheduleIn, user: dict = Depends(require_user)
    ):
        db = _db()
        b = await db.bookings.find_one({"id": booking_id}, {"_id": 0})
        if not b:
            raise HTTPException(status_code=404, detail="Booking not found")
        if b["user_id"] != user["id"]:
            raise HTTPException(status_code=403, detail="Only the client can reschedule")
        if b["status"] != "confirmed":
            raise HTTPException(status_code=400, detail=f"Cannot reschedule a {b['status']} booking")

        old_start = _parse_iso(b["scheduled_at_iso"])
        old_hours = (old_start - _now_utc()).total_seconds() / 3600
        if old_hours < CANCEL_FREE_HOURS:
            raise HTTPException(
                status_code=400,
                detail=f"Reschedule window closed ({CANCEL_FREE_HOURS}h before session)",
            )

        new_start = _parse_iso(payload.new_scheduled_at_iso)
        if new_start < _now_utc() + timedelta(minutes=MIN_LEAD_MINUTES):
            raise HTTPException(
                status_code=400,
                detail=f"New slot must be at least {MIN_LEAD_MINUTES} minutes in the future",
            )

        # New slot must be inside a working window.
        avail = await _load_availability(db, b["therapist_id"])
        start_ist = new_start.astimezone(IST)
        wd = WEEKDAYS[start_ist.weekday()]
        windows = avail["weekly_schedule"].get(wd, [])
        slot_start_min = start_ist.hour * 60 + start_ist.minute
        slot_end_min = slot_start_min + int(b["duration_min"])
        inside_window = any(
            _minutes(w["start"]) <= slot_start_min and slot_end_min <= _minutes(w["end"])
            for w in windows
        )
        if not inside_window:
            raise HTTPException(status_code=400, detail="New slot is outside therapist availability window")

        if await _slot_conflicts(
            db,
            b["therapist_id"],
            new_start,
            int(b["duration_min"]),
            exclude_booking_id=booking_id,
        ):
            raise HTTPException(status_code=409, detail="Slot just got taken. Please pick another.")

        now_iso = _iso(_now_utc())
        await db.bookings.update_one(
            {"id": booking_id},
            {
                "$set": {
                    "scheduled_at_iso": payload.new_scheduled_at_iso,
                    "updated_at_iso": now_iso,
                }
            },
        )
        # Chat: refresh window on the existing thread (idempotent).
        if b.get("mode") == "chat":
            try:
                updated_for_thread = await db.bookings.find_one({"id": booking_id}, {"_id": 0})
                if updated_for_thread:
                    await upsert_thread_for_booking(db, updated_for_thread)
            except Exception as e:
                logger.exception("chat thread reschedule update failed: %s", e)
        updated = await db.bookings.find_one({"id": booking_id}, {"_id": 0})
        therapist_lookup = await _therapist_lookup(db)
        return {"booking": _enrich(updated, therapist_lookup)}

    # ---- session url (voice/video call room) ----
    @router.get("/bookings/{booking_id}/session-url")
    async def session_url(booking_id: str, user: dict = Depends(require_user)):
        db = _db()
        b = await db.bookings.find_one({"id": booking_id}, {"_id": 0})
        if not b:
            raise HTTPException(status_code=404, detail="Booking not found")
        is_client = b["user_id"] == user["id"]
        is_therapist = (
            user.get("role") == "therapist"
            and user.get("therapist_id") == b["therapist_id"]
        )
        if not (is_client or is_therapist):
            raise HTTPException(status_code=403, detail="Not a participant in this session")
        if b.get("mode") not in ("voice", "video"):
            raise HTTPException(
                status_code=400,
                detail="Session URL is only available for confirmed voice or video bookings.",
            )
        if b.get("status") != "confirmed":
            raise HTTPException(status_code=400, detail=f"Booking is {b['status']}")

        # Compute window in the same way the chat window is computed.
        opens_iso, closes_iso = compute_window(b["scheduled_at_iso"], int(b["duration_min"]))
        st, until_open, until_close = window_status(
            {"window_opens_at_iso": opens_iso, "window_closes_at_iso": closes_iso}
        )

        # Peer + self display name lookups.
        client_user = await db.users.find_one(
            {"id": b["user_id"]}, {"_id": 0, "first_name": 1, "last_name": 1}
        )
        therapist_user = await db.users.find_one(
            {"role": "therapist", "therapist_id": b["therapist_id"]},
            {"_id": 0, "first_name": 1, "last_name": 1},
        )
        client_first = ((client_user or {}).get("first_name") or "Client").strip() or "Client"
        therapist_last = ((therapist_user or {}).get("last_name") or "").strip()
        therapist_first = ((therapist_user or {}).get("first_name") or "Specialist").strip()
        therapist_disp = f"Dr. {therapist_last}" if therapist_last else f"Dr. {therapist_first}"

        if is_client:
            self_name, peer_name, peer_role = client_first, therapist_first, "therapist"
        else:
            self_name, peer_name, peer_role = therapist_disp, client_first, "client"

        # Build Jitsi URL only when the window is open.
        session_url_val: Optional[str] = None
        if st == "open":
            room = f"lushe-{b['id']}"
            common: dict[str, str] = {
                "config.disableDeepLinking": "true",
                "config.prejoinPageEnabled": "false",
                "config.startWithAudioMuted": "false",
                "config.disableInviteFunctions": "true",
                "config.enableWelcomePage": "false",
                "config.recordings.recordAudioAndVideo": "false",
                "userInfo.displayName": self_name,
            }
            if b["mode"] == "voice":
                common["config.startAudioOnly"] = "true"
                common["config.startWithVideoMuted"] = "true"
                common["config.toolbarButtons"] = '["microphone","tileview","hangup"]'
            else:
                common["config.startAudioOnly"] = "false"
                common["config.startWithVideoMuted"] = "false"
                common["config.toolbarButtons"] = '["microphone","camera","tileview","hangup"]'
            fragment = "&".join(f"{k}={quote(v, safe='')}" for k, v in common.items())
            session_url_val = f"https://meet.jit.si/{room}#{fragment}"

        return {
            "window_status": st,
            "seconds_until_open": until_open if st == "not_yet" else 0,
            "seconds_until_close": until_close,
            "session_url": session_url_val,
            "peer_first_name": peer_name,
            "peer_role": peer_role,
            "self_display_name": self_name,
        }

    # ---- therapist earnings ----
    @router.get("/therapist/earnings")
    async def therapist_earnings(
        period: Literal["this_week", "this_month", "all_time"] = "this_month",
        user: dict = Depends(require_user),
    ):
        if user.get("role") != "therapist" or not user.get("therapist_id"):
            raise HTTPException(status_code=403, detail="Therapist accounts only")
        db = _db()
        now = _now_utc()
        q: dict[str, Any] = {
            "therapist_id": user["therapist_id"],
            "status": {"$in": ["confirmed", "completed"]},
        }
        if period == "this_week":
            start = now - timedelta(days=now.weekday())
            start = start.replace(hour=0, minute=0, second=0, microsecond=0)
            q["scheduled_at_iso"] = {"$gte": _iso(start)}
        elif period == "this_month":
            start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
            q["scheduled_at_iso"] = {"$gte": _iso(start)}
        # all_time → no date filter
        rows = await db.bookings.find(
            q,
            {"_id": 0, "amount_paise": 1, "platform_fee_paise": 1,
             "gateway_fee_estimate_paise": 1, "therapist_payout_paise": 1},
        ).to_list(2000)

        def sum_field(fld: str) -> int:
            return int(sum((r.get(fld) or 0) for r in rows))

        gross = sum_field("amount_paise")
        # Bookings confirmed BEFORE we snapshotted fees won't have the fields —
        # compute on the fly using the therapist's current fee percentage.
        ther_doc = await db.therapists.find_one({"id": user["therapist_id"]}, {"_id": 0, "platform_fee_percentage": 1})
        fee_pct_now = float((ther_doc or {}).get("platform_fee_percentage", 30.0))
        platform_fee = sum_field("platform_fee_paise")
        gateway_fee = sum_field("gateway_fee_estimate_paise")
        net_payout = sum_field("therapist_payout_paise")
        # Backfill totals for any legacy rows missing the fields.
        legacy_gross = sum(int(r.get("amount_paise") or 0) for r in rows if not r.get("platform_fee_paise") and not r.get("therapist_payout_paise"))
        if legacy_gross:
            legacy_platform = round(legacy_gross * fee_pct_now / 100)
            legacy_gateway = round(legacy_gross * 0.0236)
            platform_fee += legacy_platform
            gateway_fee += legacy_gateway
            net_payout += legacy_gross - legacy_platform - legacy_gateway

        def rupee(paise: int) -> str:
            n = paise / 100
            return f"₹{int(n):,}" if n == int(n) else f"₹{n:,.2f}"

        return {
            "period": period,
            "sessions_count": len(rows),
            "gross_paise": gross,
            "platform_fee_paise": platform_fee,
            "gateway_fee_paise": gateway_fee,
            "net_payout_paise": net_payout,
            "display": {
                "gross": rupee(gross),
                "fee": rupee(platform_fee),
                "gateway": rupee(gateway_fee),
                "net": rupee(net_payout),
            },
        }

    return router


async def ensure_booking_indexes(db) -> None:
    await db.bookings.create_index("user_id")
    await db.bookings.create_index("therapist_id")
    await db.bookings.create_index("status")
    await db.bookings.create_index([("therapist_id", 1), ("scheduled_at_iso", 1)])


# ----------- Availability seed -----------


AVAILABILITY_SEEDS: list[dict[str, Any]] = [
    {
        "therapist_id": "deepthi_santosh",
        "timezone": "Asia/Kolkata",
        "weekly_schedule": {
            "mon": [{"start": "09:00", "end": "21:00"}],
            "tue": [{"start": "09:00", "end": "21:00"}],
            "wed": [{"start": "09:00", "end": "21:00"}],
            "thu": [{"start": "09:00", "end": "21:00"}],
            "fri": [{"start": "09:00", "end": "21:00"}],
            "sat": [{"start": "09:00", "end": "21:00"}],
            "sun": [{"start": "09:00", "end": "21:00"}],
        },
        "slot_granularity_min": 30,
        "buffer_between_sessions_min": 0,
        "is_active": True,
    },
    {
        "therapist_id": "dr_p_anuradha",
        "timezone": "Asia/Kolkata",
        "weekly_schedule": {
            "mon": [{"start": "09:00", "end": "21:00"}],
            "tue": [{"start": "09:00", "end": "21:00"}],
            "wed": [{"start": "09:00", "end": "21:00"}],
            "thu": [{"start": "09:00", "end": "21:00"}],
            "fri": [{"start": "09:00", "end": "21:00"}],
            "sat": [{"start": "09:00", "end": "21:00"}],
            "sun": [{"start": "09:00", "end": "21:00"}],
        },
        "slot_granularity_min": 30,
        "buffer_between_sessions_min": 0,
        "is_active": True,
    },
]


async def seed_therapist_availability(db) -> list[str]:
    """Idempotent seed — one availability doc per therapist."""
    created: list[str] = []
    for spec in AVAILABILITY_SEEDS:
        existing = await db.therapist_availability.find_one(
            {"therapist_id": spec["therapist_id"]}, {"_id": 0, "therapist_id": 1}
        )
        if not existing:
            await db.therapist_availability.insert_one(dict(spec))
            created.append(spec["therapist_id"])
    return created
