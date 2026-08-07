"""LUSHE MINDS — Forgot Password (Mock-email OTP flow).

Public flow:
  1. POST /auth/forgot-password/request  {email}
     -> Generates 6-digit OTP, hashes+stores it, LOGS plaintext prominently.
     -> In dev mode (RAZORPAY_TEST_MODE or DEV_MODE=1) also returns `dev_otp`.

  2. POST /auth/forgot-password/verify   {email, otp}
     -> Verifies + marks used, returns short-lived reset_token (JWT, 10min TTL).

  3. POST /auth/forgot-password/reset    {reset_token, new_password}
     -> Validates password rules, updates hash, invalidates OTP.

Password rules (also usable on signup):
  - min 8 chars, at least 1 digit, at least 1 special char (!@#$%^&*()_+-=)
"""
from __future__ import annotations

import hashlib
import logging
import os
import random
import re
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Callable

import jwt
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, EmailStr, Field

from auth import (
    JWT_ALGORITHM,
    _jwt_secret,
    hash_password,
)

logger = logging.getLogger("lm.forgot_password")

RESET_TOKEN_TTL_MIN = 10
OTP_TTL_MIN = 15

_SPECIAL_CHARS = set("!@#$%^&*()_+-=")


def _is_dev_mode() -> bool:
    return (
        os.environ.get("DEV_MODE", "").strip() == "1"
        or os.environ.get("RAZORPAY_TEST_MODE", "").strip().lower() in ("1", "true", "yes")
        or (os.environ.get("RAZORPAY_KEY_ID", "").startswith("rzp_test_"))
    )


def validate_password_rules(pw: str) -> str | None:
    """Return an error message if `pw` doesn't meet rules, else None."""
    if not isinstance(pw, str) or len(pw) < 8:
        return "Password must be at least 8 characters."
    if not any(c.isdigit() for c in pw):
        return "Password must include at least 1 number."
    if not any(c in _SPECIAL_CHARS for c in pw):
        return "Password must include at least 1 special character (!@#$%^&*()_+-=)."
    return None


def _hash_otp(code: str) -> str:
    return hashlib.sha256(code.encode("utf-8")).hexdigest()


def _now() -> datetime:
    return datetime.now(timezone.utc)


class ForgotRequestIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    email: EmailStr


class ForgotVerifyIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    email: EmailStr
    otp: str = Field(min_length=4, max_length=8)


class ForgotResetIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    reset_token: str
    new_password: str = Field(min_length=1, max_length=200)


def _sign_reset_token(user_id: str, otp_id: str) -> str:
    payload = {
        "sub": user_id,
        "otp_id": otp_id,
        "purpose": "password_reset",
        "iat": _now(),
        "exp": _now() + timedelta(minutes=RESET_TOKEN_TTL_MIN),
    }
    return jwt.encode(payload, _jwt_secret(), algorithm=JWT_ALGORITHM)


def _decode_reset_token(token: str) -> dict:
    try:
        payload = jwt.decode(token, _jwt_secret(), algorithms=[JWT_ALGORITHM])
    except jwt.ExpiredSignatureError as e:
        raise HTTPException(status_code=400, detail="Reset link has expired. Please start over.") from e
    except jwt.PyJWTError as e:
        raise HTTPException(status_code=400, detail="Invalid reset token.") from e
    if payload.get("purpose") != "password_reset":
        raise HTTPException(status_code=400, detail="Invalid reset token.")
    return payload


async def ensure_indexes(db) -> None:
    await db.password_reset_tokens.create_index("user_id")
    await db.password_reset_tokens.create_index("expires_at", expireAfterSeconds=0)


def build_router(db_getter: Callable[[], Any]) -> APIRouter:
    router = APIRouter(prefix="/auth/forgot-password", tags=["auth"])
    _db = db_getter

    @router.post("/request")
    async def request_reset(payload: ForgotRequestIn):
        db = _db()
        email = payload.email.lower()
        user = await db.users.find_one({"email": email}, {"_id": 0, "id": 1, "email": 1})

        # For security, don't reveal if the email exists. Always return success.
        # But if the user does exist, generate + log the OTP.
        response: dict[str, Any] = {"ok": True, "message": "If this email is registered, a reset code has been sent."}

        if user:
            code = f"{random.randint(0, 999999):06d}"
            otp_id = str(uuid.uuid4())
            expires_at = _now() + timedelta(minutes=OTP_TTL_MIN)
            # Invalidate any prior open OTPs for this user.
            await db.password_reset_tokens.update_many(
                {"user_id": user["id"], "used": False},
                {"$set": {"used": True, "invalidated_at": _now()}},
            )
            await db.password_reset_tokens.insert_one({
                "id": otp_id,
                "user_id": user["id"],
                "email": email,
                "otp_hash": _hash_otp(code),
                "expires_at": expires_at,
                "used": False,
                "created_at": _now(),
            })
            # Log the OTP prominently — Deepthi can retrieve manually.
            banner = "=" * 60
            logger.warning(
                "\n%s\n[FORGOT PASSWORD] %s → OTP %s (valid %d min)\n%s",
                banner, email, code, OTP_TTL_MIN, banner,
            )
            print(f"\n{banner}\n[FORGOT PASSWORD] {email} -> OTP {code} (valid {OTP_TTL_MIN} min)\n{banner}", flush=True)
            if _is_dev_mode():
                response["dev_otp"] = code
                response["dev_message"] = "Dev mode: OTP included in response for testing."
        else:
            # Still log a note so admin can see attempts on non-existent emails.
            logger.info("[FORGOT PASSWORD] request for unknown email: %s", email)

        return response

    @router.post("/verify")
    async def verify_otp(payload: ForgotVerifyIn):
        db = _db()
        email = payload.email.lower()
        user = await db.users.find_one({"email": email}, {"_id": 0, "id": 1})
        if not user:
            raise HTTPException(status_code=400, detail="Invalid code.")
        rec = await db.password_reset_tokens.find_one(
            {"user_id": user["id"], "used": False},
            {"_id": 0},
            sort=[("created_at", -1)],
        )
        if not rec:
            raise HTTPException(status_code=400, detail="Invalid or expired code.")
        exp = rec.get("expires_at")
        if isinstance(exp, datetime) and exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)
        if not exp or exp < _now():
            raise HTTPException(status_code=400, detail="Code has expired. Please request a new one.")
        if rec.get("otp_hash") != _hash_otp(payload.otp):
            raise HTTPException(status_code=400, detail="Invalid code.")

        reset_token = _sign_reset_token(user["id"], rec["id"])
        return {"ok": True, "reset_token": reset_token, "expires_in_min": RESET_TOKEN_TTL_MIN}

    @router.post("/reset")
    async def reset_password(payload: ForgotResetIn):
        # 1) Validate password rules.
        err = validate_password_rules(payload.new_password)
        if err:
            raise HTTPException(status_code=400, detail=err)
        # 2) Verify reset token.
        claims = _decode_reset_token(payload.reset_token)
        user_id = claims["sub"]
        otp_id = claims.get("otp_id")

        db = _db()
        user = await db.users.find_one({"id": user_id}, {"_id": 0, "id": 1, "email": 1})
        if not user:
            raise HTTPException(status_code=400, detail="Account not found.")
        rec = await db.password_reset_tokens.find_one(
            {"id": otp_id, "user_id": user_id, "used": False},
            {"_id": 0, "id": 1},
        )
        if not rec:
            raise HTTPException(status_code=400, detail="Reset code already used or expired.")

        # 3) Update password + mark OTP consumed.
        new_hash = hash_password(payload.new_password)
        await db.users.update_one(
            {"id": user_id},
            {"$set": {"password_hash": new_hash, "password_updated_at": _now().isoformat()}},
        )
        await db.password_reset_tokens.update_one(
            {"id": otp_id},
            {"$set": {"used": True, "used_at": _now()}},
        )
        logger.info("[FORGOT PASSWORD] password reset OK for %s", user.get("email"))
        return {"ok": True, "message": "Password updated. You can sign in now."}

    return router
