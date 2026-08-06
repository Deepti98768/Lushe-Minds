"""LUSHE MINDS — LM PLUS subscription (₹399 / month, 30-day access).

One-time Razorpay checkout (no recurring mandate). On successful verification we
set `subscription.status='active'` and `expires_at_iso = now + 30d`. If the user
already has an active sub, the new payment EXTENDS from the current expiry.

Benefits when active:
  - 20% off LM CONSULT sessions (applied in bookings.py)
  - 10% off LM Store purchases (applied in store.py)
  - "LM PLUS" badge on forum posts (applied in forum.py)
"""
from __future__ import annotations

import logging
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Callable, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict

from auth import require_user
import razorpay_client as rzp

logger = logging.getLogger(__name__)

LM_PLUS_PRICE_PAISE = 399 * 100  # ₹399
LM_PLUS_PERIOD_DAYS = 30
LM_PLUS_PLAN_ID = "lm_plus_monthly"

CONSULT_DISCOUNT_PCT = 20
STORE_DISCOUNT_PCT = 15


def _now_utc() -> datetime:
    return datetime.now(timezone.utc)


def _iso(dt: datetime) -> str:
    return dt.isoformat()


def _parse_iso(s: str) -> datetime:
    dt = datetime.fromisoformat(s.replace("Z", "+00:00"))
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt


def _empty_sub() -> dict[str, Any]:
    return {
        "status": "none",
        "plan": None,
        "started_at_iso": None,
        "expires_at_iso": None,
        "razorpay_order_id": None,
    }


def _hydrate_status(sub: Optional[dict[str, Any]]) -> dict[str, Any]:
    """Normalise the persisted sub blob + auto-expire when past `expires_at_iso`."""
    if not sub or not sub.get("expires_at_iso"):
        return {**_empty_sub(), "days_remaining": 0, "is_active": False}
    try:
        expires = _parse_iso(sub["expires_at_iso"])
    except Exception:
        return {**_empty_sub(), "days_remaining": 0, "is_active": False}
    now = _now_utc()
    if expires <= now:
        return {
            **sub,
            "status": "expired",
            "days_remaining": 0,
            "is_active": False,
        }
    delta = expires - now
    return {
        **sub,
        "status": "active",
        "days_remaining": max(0, int(delta.total_seconds() // 86400)),
        "is_active": True,
    }


async def is_lm_plus_active(db, user_id: str) -> bool:
    u = await db.users.find_one({"id": user_id}, {"_id": 0, "subscription": 1})
    if not u:
        return False
    return _hydrate_status(u.get("subscription")).get("is_active", False)


def consult_discount_paise(base_paise: int) -> int:
    return round(int(base_paise) * CONSULT_DISCOUNT_PCT / 100)


def store_discount_paise(base_paise: int) -> int:
    return round(int(base_paise) * STORE_DISCOUNT_PCT / 100)


# ---------------- Pydantic I/O ----------------


class VerifyIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str


# ---------------- Router ----------------


def build_subscription_router(db_getter: Callable[[], Any]) -> APIRouter:
    router = APIRouter(prefix="/subscription", tags=["subscription"])

    @router.get("/me")
    async def sub_me(user: dict = Depends(require_user)):
        db = db_getter()
        u = await db.users.find_one({"id": user["id"]}, {"_id": 0, "subscription": 1})
        return {"subscription": _hydrate_status((u or {}).get("subscription"))}

    @router.post("/create-order")
    async def create_order(user: dict = Depends(require_user)):
        if user.get("role") != "client":
            raise HTTPException(status_code=403, detail="Only client accounts can subscribe")
        try:
            order = rzp.create_order(
                amount_paise=LM_PLUS_PRICE_PAISE,
                receipt=f"lmplus-{user['id'][:24]}",
                notes={"user_id": user["id"], "plan": LM_PLUS_PLAN_ID},
            )
        except Exception as e:
            logger.exception("Razorpay LM PLUS order creation failed: %s", e)
            raise HTTPException(status_code=502, detail="Payment provider unavailable") from e

        # Stash the pending order_id on the user's sub blob (idempotent).
        db = db_getter()
        await db.users.update_one(
            {"id": user["id"]},
            {"$set": {"subscription.pending_razorpay_order_id": order["id"], "subscription.plan": LM_PLUS_PLAN_ID}},
        )
        return {
            "razorpay": {
                "key_id": rzp.public_key_id(),
                "order_id": order["id"],
                "amount_paise": LM_PLUS_PRICE_PAISE,
                "currency": "INR",
                "is_dev_mode": rzp.is_dev_mode(),
                "prefill": {
                    "name": (user.get("first_name") or "") + (
                        " " + user["last_name"] if user.get("last_name") else ""
                    ),
                    "email": user.get("email") or "",
                    "contact": user.get("phone") or "",
                },
            }
        }

    @router.post("/verify-payment")
    async def verify_payment(payload: VerifyIn, user: dict = Depends(require_user)):
        ok = rzp.verify_signature(
            order_id=payload.razorpay_order_id,
            payment_id=payload.razorpay_payment_id,
            signature=payload.razorpay_signature,
        )
        if not ok:
            raise HTTPException(status_code=400, detail="Signature verification failed")

        db = db_getter()
        u = await db.users.find_one({"id": user["id"]}, {"_id": 0, "subscription": 1})
        prev = _hydrate_status((u or {}).get("subscription"))

        now = _now_utc()
        if prev.get("is_active") and prev.get("expires_at_iso"):
            # Extend from current expiry.
            base = _parse_iso(prev["expires_at_iso"])
            new_expires = base + timedelta(days=LM_PLUS_PERIOD_DAYS)
            started = prev.get("started_at_iso") or _iso(now)
        else:
            new_expires = now + timedelta(days=LM_PLUS_PERIOD_DAYS)
            started = _iso(now)

        new_sub = {
            "status": "active",
            "plan": LM_PLUS_PLAN_ID,
            "is_recurring": True,
            "started_at_iso": started,
            "expires_at_iso": _iso(new_expires),
            "razorpay_order_id": payload.razorpay_order_id,
            "razorpay_payment_id": payload.razorpay_payment_id,
            "last_payment_at_iso": _iso(now),
        }
        await db.users.update_one({"id": user["id"]}, {"$set": {"subscription": new_sub}})
        return {"subscription": _hydrate_status(new_sub)}

    return router
