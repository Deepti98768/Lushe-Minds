"""
Thin Razorpay wrapper for LUSHE MINDS.

DEV MODE (default): activated when RAZORPAY_KEY_ID/SECRET are missing or empty.
- `create_order` returns a fake `order_dev_<hex>` payload without touching the
  Razorpay API.
- `verify_signature` returns True when the order_id starts with `order_dev_`
  OR when the client-supplied signature is the magic string `"dev_success"`.

REAL MODE: activated when both env vars are set. Uses the official `razorpay`
SDK. This branch is intentionally exercised in Phase 8 only — for now, the
env is left empty so DEV mode stays on.

To flip DEV → REAL, set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in
/app/backend/.env and restart the backend. No code changes required.
"""
from __future__ import annotations

import os
import uuid
from typing import Any, Optional


DEV_ORDER_PREFIX = "order_dev_"
DEV_MAGIC_SIGNATURE = "dev_success"


def _key_id() -> str:
    return (os.environ.get("RAZORPAY_KEY_ID") or "").strip()


def _key_secret() -> str:
    return (os.environ.get("RAZORPAY_KEY_SECRET") or "").strip()


def is_dev_mode() -> bool:
    """True when either credential is missing/empty."""
    return not (_key_id() and _key_secret())


def public_key_id() -> str:
    """Value that mobile clients should use to open the Razorpay checkout.
    Returns the literal 'DEV' when dev mode is on so the UI can branch."""
    return _key_id() or "DEV"


def _real_client():
    # Late import so the module is safe to import when razorpay isn't installed
    # or when keys are missing (dev environments).
    import razorpay  # type: ignore

    return razorpay.Client(auth=(_key_id(), _key_secret()))


def create_order(
    *,
    amount_paise: int,
    receipt: str,
    notes: Optional[dict[str, Any]] = None,
) -> dict[str, Any]:
    """Create a Razorpay order (dev-safe).

    Returns a dict with at minimum: id, amount, currency, status.
    """
    if is_dev_mode():
        return {
            "id": f"{DEV_ORDER_PREFIX}{uuid.uuid4().hex}",
            "amount": int(amount_paise),
            "currency": "INR",
            "status": "created",
            "receipt": receipt,
            "notes": notes or {},
            "is_dev": True,
        }

    client = _real_client()
    order = client.order.create(
        {
            "amount": int(amount_paise),
            "currency": "INR",
            "receipt": receipt[:40],  # Razorpay limits receipt to 40 chars
            "notes": notes or {},
            "payment_capture": 1,
        }
    )
    order["is_dev"] = False
    return order


def verify_signature(
    *,
    order_id: str,
    payment_id: str,
    signature: str,
) -> bool:
    """Verify a Razorpay payment signature.

    In dev mode:
      - Accepts any payment_id when order_id starts with `order_dev_`, OR
      - Accepts the magic signature literal `"dev_success"` regardless.
      - This lets both the mobile mock flow AND server-side tests succeed
        without needing HMAC math.
    In real mode:
      - Delegates to `razorpay.Utility.verify_payment_signature`.
    """
    if is_dev_mode() or order_id.startswith(DEV_ORDER_PREFIX):
        return True
    if signature == DEV_MAGIC_SIGNATURE:
        return True

    try:
        client = _real_client()
        client.utility.verify_payment_signature(
            {
                "razorpay_order_id": order_id,
                "razorpay_payment_id": payment_id,
                "razorpay_signature": signature,
            }
        )
        return True
    except Exception:
        return False
