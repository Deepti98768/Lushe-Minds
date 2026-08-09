"""LUSHE MINDS authentication.

Adapted for Expo mobile app: Bearer-only JWT (HS256, 30-day TTL) using PyJWT +
bcrypt. Multi-provider: email/password, phone OTP (mock in dev with magic
`000000`), Google (with dev fallback endpoint when GOOGLE_CLIENT_ID is unset).
"""
from __future__ import annotations

import os
import uuid
import hashlib
import logging
import random
import re
from datetime import datetime, timedelta, timezone
from typing import Any, Literal, Optional

import bcrypt
import jwt
from fastapi import APIRouter, Depends, Header, HTTPException, Request
from motor.motor_asyncio import AsyncIOMotorDatabase
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

logger = logging.getLogger("lm.auth")

# ---------- Config ----------
JWT_ALGORITHM = "HS256"


def _jwt_secret() -> str:
    v = os.environ.get("JWT_SECRET")
    if not v:
        raise RuntimeError("JWT_SECRET is not configured")
    return v


def _jwt_ttl_days() -> int:
    try:
        return int(os.environ.get("JWT_TTL_DAYS", "30"))
    except ValueError:
        return 30


def _google_client_id() -> Optional[str]:
    v = os.environ.get("GOOGLE_CLIENT_ID", "").strip()
    return v or None


# ---------- Utilities ----------
Role = Literal["client", "therapist"]


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode("utf-8"), hashed.encode("utf-8"))
    except (ValueError, TypeError):
        return False


def create_jwt(user_id: str) -> str:
    payload = {
        "sub": user_id,
        "iat": datetime.now(timezone.utc),
        "exp": datetime.now(timezone.utc) + timedelta(days=_jwt_ttl_days()),
    }
    return jwt.encode(payload, _jwt_secret(), algorithm=JWT_ALGORITHM)


def decode_jwt(token: str) -> dict:
    return jwt.decode(token, _jwt_secret(), algorithms=[JWT_ALGORITHM])


PHONE_RE = re.compile(r"^\+\d{8,15}$")


def normalise_phone(raw: str) -> str:
    s = (raw or "").strip().replace(" ", "").replace("-", "")
    if not s:
        raise ValueError("phone required")
    # 10-digit Indian number → prefix +91
    if s.isdigit() and len(s) == 10:
        s = "+91" + s
    if not PHONE_RE.match(s):
        raise ValueError("phone must be E.164 (e.g. +919876543210)")
    return s


def _hash_otp(code: str) -> str:
    return hashlib.sha256(code.encode("utf-8")).hexdigest()


def _public_user(doc: dict) -> dict:
    return {
        "id": doc["id"],
        "email": doc.get("email"),
        "phone": doc.get("phone"),
        "google_sub": doc.get("google_sub"),
        "role": doc.get("role", "client"),
        "first_name": doc.get("first_name") or "",
        "last_name": doc.get("last_name"),
        "city": doc.get("city"),
        "dob": doc.get("dob"),
        "interest_area": doc.get("interest_area"),
        "therapist_id": doc.get("therapist_id"),
        "created_at": doc.get("created_at"),
    }


# Soft, non-clinical interest area — used purely for personalization.
InterestArea = Literal["parenting", "relationships", "personal_wellness"]


# ---------- Dependencies ----------
async def _get_user_by_id(db, user_id: str) -> Optional[dict]:
    return await db.users.find_one({"id": user_id}, {"_id": 0})


def _extract_bearer(authorization: Optional[str]) -> Optional[str]:
    if not authorization:
        return None
    parts = authorization.split()
    if len(parts) == 2 and parts[0].lower() == "bearer":
        return parts[1]
    return None


async def optional_user(request: Request, authorization: Optional[str] = Header(default=None)) -> Optional[dict]:
    """Returns user dict if a valid Bearer token is provided, else None."""
    token = _extract_bearer(authorization)
    if not token:
        return None
    try:
        payload = decode_jwt(token)
    except jwt.PyJWTError:
        return None
    db = request.app.state.db
    return await _get_user_by_id(db, payload.get("sub"))


async def require_user(request: Request, authorization: Optional[str] = Header(default=None)) -> dict:
    user = await optional_user(request, authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return user


# ---------- Startup ----------
async def ensure_indexes(db) -> None:
    await db.users.create_index("id", unique=True)
    await db.users.create_index("email", unique=True, sparse=True)
    await db.users.create_index("phone", unique=True, sparse=True)
    await db.users.create_index("google_sub", unique=True, sparse=True)
    # otp_codes with TTL
    await db.otp_codes.create_index("phone")
    await db.otp_codes.create_index("expires_at", expireAfterSeconds=0)


# ---------- Pydantic ----------
class EmailSignupIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=200)
    first_name: str = Field(..., min_length=1, max_length=80)
    last_name: Optional[str] = Field(default=None, max_length=80)
    # role: ignored — always coerced to "client" server-side (see signup handler).
    role: Optional[Role] = None
    interest_area: Optional[InterestArea] = None
    device_id: Optional[str] = None


class EmailLoginIn(BaseModel):
    email: EmailStr
    password: str


class SendOtpIn(BaseModel):
    phone: str


class VerifyOtpIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    phone: str
    code: str = Field(..., min_length=4, max_length=8)
    first_name: Optional[str] = Field(default=None, max_length=80)
    last_name: Optional[str] = Field(default=None, max_length=80)
    # role: ignored — always coerced to "client" server-side.
    role: Optional[Role] = None
    interest_area: Optional[InterestArea] = None
    device_id: Optional[str] = None


class GoogleIn(BaseModel):
    id_token: str
    # role: ignored — always coerced to "client" server-side.
    role: Optional[Role] = None
    interest_area: Optional[InterestArea] = None
    device_id: Optional[str] = None


class DevGoogleIn(BaseModel):
    email: EmailStr
    first_name: str = Field(..., min_length=1, max_length=80)
    last_name: Optional[str] = None
    # role: ignored — always coerced to "client" server-side.
    role: Optional[Role] = None
    interest_area: Optional[InterestArea] = None
    device_id: Optional[str] = None


class GoogleSessionIn(BaseModel):
    """Emergent-managed Google OAuth session exchange payload."""

    model_config = ConfigDict(extra="ignore")
    session_id: str = Field(..., min_length=8, max_length=512)
    device_id: Optional[str] = None
    interest_area: Optional[InterestArea] = None


class ProfilePatchIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    first_name: Optional[str] = Field(default=None, min_length=1, max_length=80)
    last_name: Optional[str] = Field(default=None, max_length=80)
    city: Optional[str] = Field(default=None, max_length=80)
    dob: Optional[str] = None  # YYYY-MM-DD
    interest_area: Optional[InterestArea] = None

    @field_validator("dob")
    @classmethod
    def _valid_dob(cls, v: Optional[str]) -> Optional[str]:
        if v is None or v == "":
            return None
        try:
            datetime.strptime(v, "%Y-%m-%d")
        except ValueError as e:
            raise ValueError("dob must be YYYY-MM-DD") from e
        return v


class LinkDeviceIn(BaseModel):
    device_id: str = Field(..., min_length=4, max_length=128)


# ---------- Helpers ----------
def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


async def _create_user(
    db,
    *,
    email: Optional[str] = None,
    phone: Optional[str] = None,
    google_sub: Optional[str] = None,
    password_hash: Optional[str] = None,
    first_name: str,
    last_name: Optional[str] = None,
    role: Role = "client",
    therapist_id: Optional[str] = None,
    interest_area: Optional[str] = None,
    device_id: Optional[str] = None,
) -> dict:
    doc: dict[str, Any] = {
        "id": str(uuid.uuid4()),
        "role": role,
        "first_name": first_name,
        "last_name": last_name,
        "therapist_id": therapist_id,
        "interest_area": interest_area,
        "device_ids": [device_id] if device_id else [],
        "created_at": _now_iso(),
        "last_login_at": _now_iso(),
    }
    # Sparse unique indexes only skip MISSING fields, not null. Omit these keys
    # from the document entirely when not set.
    if email:
        doc["email"] = email.lower()
    if phone:
        doc["phone"] = phone
    if google_sub:
        doc["google_sub"] = google_sub
    if password_hash:
        doc["password_hash"] = password_hash
    await db.users.insert_one(doc)
    return doc


async def _touch_login(db, user_id: str, device_id: Optional[str] = None) -> None:
    upd: dict[str, Any] = {"$set": {"last_login_at": _now_iso()}}
    if device_id:
        upd["$addToSet"] = {"device_ids": device_id}
    await db.users.update_one({"id": user_id}, upd)


async def _link_device_to_user(db, user_id: str, device_id: str) -> dict[str, int]:
    """Attach device_id + retroactively tag prior anonymous rows."""
    await db.users.update_one({"id": user_id}, {"$addToSet": {"device_ids": device_id}})
    counts: dict[str, int] = {}
    for coll in ("mood_logs", "gratitude_entries", "daily_reactions", "kindness_completions"):
        res = await db[coll].update_many(
            {"device_id": device_id, "user_id": {"$exists": False}},
            {"$set": {"user_id": user_id}},
        )
        counts[coll] = res.modified_count
    return counts


# ---------- Router ----------
def build_auth_router(db_getter) -> APIRouter:
    """
    db_getter: callable returning the AsyncIOMotorDatabase (allows late binding).
    """
    router = APIRouter(prefix="/auth", tags=["auth"])

    def _db() -> AsyncIOMotorDatabase:
        return db_getter()

    # ----- Email -----
    @router.post("/email/signup")
    async def email_signup(payload: EmailSignupIn):
        db = _db()
        # Enforce strong password rules (also enforced on password reset).
        from forgot_password import validate_password_rules
        err = validate_password_rules(payload.password)
        if err:
            raise HTTPException(status_code=400, detail=err)
        email = payload.email.lower()
        if await db.users.find_one({"email": email}):
            raise HTTPException(status_code=409, detail="Email already registered")
        # SECURITY: signup always creates a client. Therapist accounts are
        # seed/admin-provisioned only — any client-supplied role is ignored.
        user = await _create_user(
            db,
            email=email,
            password_hash=hash_password(payload.password),
            first_name=payload.first_name.strip(),
            last_name=(payload.last_name or "").strip() or None,
            role="client",
            interest_area=payload.interest_area,
            device_id=payload.device_id,
        )
        if payload.device_id:
            await _link_device_to_user(db, user["id"], payload.device_id)
        return {"token": create_jwt(user["id"]), "user": _public_user(user), "is_new_user": True}

    @router.post("/email/login")
    async def email_login(payload: EmailLoginIn):
        db = _db()
        u = await db.users.find_one({"email": payload.email.lower()})
        if not u or not u.get("password_hash") or not verify_password(payload.password, u["password_hash"]):
            raise HTTPException(status_code=401, detail="Invalid email or password")
        await _touch_login(db, u["id"])
        return {"token": create_jwt(u["id"]), "user": _public_user(u)}

    # ----- Phone OTP (mock) -----
    @router.post("/phone/send-otp")
    async def phone_send_otp(payload: SendOtpIn):
        db = _db()
        try:
            phone = normalise_phone(payload.phone)
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e)) from e
        code = f"{random.randint(0, 999999):06d}"
        expires_at = datetime.now(timezone.utc) + timedelta(minutes=5)
        await db.otp_codes.update_one(
            {"phone": phone},
            {
                "$set": {
                    "phone": phone,
                    "code_hash": _hash_otp(code),
                    "expires_at": expires_at,
                    "created_at": datetime.now(timezone.utc),
                    "consumed": False,
                }
            },
            upsert=True,
        )
        # DEV MODE: log plaintext OTP so we can grab it from logs during demo
        logger.info("[DEV OTP] %s → %s (valid 5 min; magic code 000000 also works)", phone, code)
        print(f"[DEV OTP] {phone} → {code} (valid 5 min; magic 000000)", flush=True)
        return {"ok": True, "dev_hint": "check server logs OR use 000000"}

    @router.post("/phone/verify-otp")
    async def phone_verify_otp(payload: VerifyOtpIn):
        db = _db()
        try:
            phone = normalise_phone(payload.phone)
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e)) from e

        magic = payload.code == "000000"
        ok = magic
        if not ok:
            try:
                rec = await db.otp_codes.find_one({"phone": phone, "consumed": False})
                if rec and rec.get("expires_at") and rec["expires_at"] > datetime.now(timezone.utc):
                    if rec.get("code_hash") == _hash_otp(payload.code):
                        ok = True
                        await db.otp_codes.update_one({"_id": rec["_id"]}, {"$set": {"consumed": True}})
            except HTTPException:
                raise
            except Exception:  # noqa: BLE001
                # Any unexpected lookup failure is treated as an invalid code — never surface a 500 here.
                ok = False
        if not ok:
            raise HTTPException(status_code=401, detail="Invalid or expired code")

        user = await db.users.find_one({"phone": phone}, {"_id": 0})
        is_new_user = False
        if not user:
            # SECURITY: OTP signup always creates a client — therapist role is
            # never inferred from a phone-first flow.
            user = await _create_user(
                db,
                phone=phone,
                first_name=(payload.first_name or "There").strip() or "There",
                last_name=(payload.last_name or "").strip() or None,
                role="client",
                interest_area=payload.interest_area,
                device_id=payload.device_id,
            )
            is_new_user = True
        else:
            await _touch_login(db, user["id"], payload.device_id)
        if payload.device_id and not is_new_user:
            await _link_device_to_user(db, user["id"], payload.device_id)
        return {"token": create_jwt(user["id"]), "user": _public_user(user), "is_new_user": is_new_user}

    # ----- Google (Emergent-managed OAuth) -----
    @router.post("/google/session")
    async def google_session_exchange(payload: GoogleSessionIn):
        """Exchange an Emergent-managed OAuth `session_id` for an app JWT.

        Called by the mobile client after `WebBrowser.openAuthSessionAsync`
        returns a `session_id`. We verify it server-side with Emergent, then
        upsert the user (by email) and mint our normal Bearer JWT.
        """
        import httpx  # local import — dev-only path shouldn't slow cold start

        sid = (payload.session_id or "").strip()
        if not sid:
            raise HTTPException(status_code=400, detail="Missing Google session id. Please try Continue with Google again.")

        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                r = await client.get(
                    "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
                    headers={"X-Session-ID": sid},
                )
        except httpx.HTTPError as e:
            logger.warning("Emergent OAuth reachability error for session_id=%s: %s", sid[:8], e)
            # Return 503 (not 502) — the ingress uses 502 as its own generic
            # bad-gateway response, and we want the client to be able to
            # distinguish transient upstream failures from our own outages.
            raise HTTPException(
                status_code=503,
                detail="Google sign-in is temporarily unavailable. Please try again in a moment.",
            ) from e

        if r.status_code != 200:
            logger.info(
                "Emergent OAuth session verification failed: status=%s session_id=%s body=%s",
                r.status_code, sid[:8], (r.text or "")[:200],
            )
            raise HTTPException(status_code=401, detail="Google session expired. Please sign in again.")

        try:
            data = r.json()
        except ValueError as e:
            logger.warning("Emergent OAuth returned non-JSON body for session_id=%s", sid[:8])
            raise HTTPException(
                status_code=503,
                detail="Google sign-in is temporarily unavailable. Please try again in a moment.",
            ) from e

        email = (data.get("email") or "").strip().lower()
        google_sub = str(data.get("id") or "").strip()
        full_name = (data.get("name") or "").strip()
        if not email or not google_sub:
            raise HTTPException(status_code=400, detail="Google session missing email/id")

        # Split name into first/last (best-effort — Emergent gives one `name`).
        parts = full_name.split(None, 1) if full_name else ["", ""]
        first_name = (parts[0] or email.split("@")[0]).strip() or "Friend"
        last_name = (parts[1] if len(parts) > 1 else "").strip() or None

        db = _db()
        # Prefer google_sub → then existing email.
        user = await db.users.find_one({"google_sub": google_sub}, {"_id": 0})
        if not user:
            user = await db.users.find_one({"email": email}, {"_id": 0})
            if user and not user.get("google_sub"):
                await db.users.update_one(
                    {"id": user["id"]},
                    {"$set": {"google_sub": google_sub, "auth_provider": "google"}},
                )
                user["google_sub"] = google_sub

        is_new_user = False
        if not user:
            user = await _create_user(
                db,
                email=email,
                google_sub=google_sub,
                first_name=first_name,
                last_name=last_name,
                role="client",
                interest_area=payload.interest_area,
                device_id=payload.device_id,
            )
            await db.users.update_one({"id": user["id"]}, {"$set": {"auth_provider": "google"}})
            is_new_user = True
        else:
            await _touch_login(db, user["id"], payload.device_id)
        if payload.device_id and not is_new_user:
            await _link_device_to_user(db, user["id"], payload.device_id)

        return {
            "token": create_jwt(user["id"]),
            "user": _public_user(user),
            "is_new_user": is_new_user,
        }

    # ----- Google (legacy id_token flow — kept for backward compat) -----
    @router.post("/google")
    async def google_signin(payload: GoogleIn):
        db = _db()
        client_id = _google_client_id()
        sub: Optional[str] = None
        email: Optional[str] = None
        first_name = "There"
        last_name: Optional[str] = None
        if client_id:
            # Production: verify against Google
            try:
                from google.oauth2 import id_token as gid_token  # type: ignore
                from google.auth.transport import requests as g_requests  # type: ignore
                claims = gid_token.verify_oauth2_token(payload.id_token, g_requests.Request(), client_id)
                sub = claims["sub"]
                email = (claims.get("email") or "").lower() or None
                first_name = claims.get("given_name") or "There"
                last_name = claims.get("family_name") or None
            except Exception as e:  # noqa: BLE001
                raise HTTPException(status_code=401, detail=f"Google verification failed: {e}") from e
        else:
            # DEV: decode without verification (self-issued tokens for local dev only)
            try:
                claims = jwt.decode(payload.id_token, options={"verify_signature": False, "verify_aud": False, "verify_exp": False})
                sub = claims.get("sub") or claims.get("email")
                email = (claims.get("email") or "").lower() or None
                first_name = claims.get("given_name") or claims.get("name") or "There"
            except Exception as e:  # noqa: BLE001
                raise HTTPException(status_code=400, detail=f"Could not decode dev id_token: {e}") from e

        if not sub:
            raise HTTPException(status_code=400, detail="Google token missing sub")

        user = await db.users.find_one({"google_sub": sub}, {"_id": 0})
        if not user and email:
            user = await db.users.find_one({"email": email}, {"_id": 0})
            if user and not user.get("google_sub"):
                await db.users.update_one({"id": user["id"]}, {"$set": {"google_sub": sub}})
        is_new_user = False
        if not user:
            # SECURITY: Google signup always creates a client.
            user = await _create_user(
                db,
                email=email,
                google_sub=sub,
                first_name=first_name,
                last_name=last_name,
                role="client",
                interest_area=payload.interest_area,
                device_id=payload.device_id,
            )
            is_new_user = True
        else:
            await _touch_login(db, user["id"], payload.device_id)
        if payload.device_id and not is_new_user:
            await _link_device_to_user(db, user["id"], payload.device_id)
        return {"token": create_jwt(user["id"]), "user": _public_user(user), "is_new_user": is_new_user}

    @router.post("/dev/google", deprecated=True)
    async def dev_google_signin(payload: DevGoogleIn):
        """DEV-only sign-in — DEPRECATED. Use POST /auth/google/session (Emergent-managed OAuth) instead.

        Only works while GOOGLE_CLIENT_ID is unset. Logs a deprecation warning
        on every call so we notice if it's still being invoked.
        """
        logger.warning(
            "[DEPRECATED] /auth/dev/google was called for email=%s — please migrate to /auth/google/session (Emergent OAuth).",
            payload.email,
        )
        if _google_client_id():
            raise HTTPException(status_code=404, detail="DEV Google is disabled when GOOGLE_CLIENT_ID is set")
        db = _db()
        email = payload.email.lower()
        user = await db.users.find_one({"email": email}, {"_id": 0})
        is_new_user = False
        if not user:
            # SECURITY: dev-google signup always creates a client.
            user = await _create_user(
                db,
                email=email,
                google_sub=f"dev-google-{email}",
                first_name=payload.first_name.strip(),
                last_name=(payload.last_name or "").strip() or None,
                role="client",
                interest_area=payload.interest_area,
                device_id=payload.device_id,
            )
            is_new_user = True
        else:
            await _touch_login(db, user["id"], payload.device_id)
        if payload.device_id and not is_new_user:
            await _link_device_to_user(db, user["id"], payload.device_id)
        return {"token": create_jwt(user["id"]), "user": _public_user(user), "is_new_user": is_new_user}

    # ----- Session -----
    @router.get("/me")
    async def me(user: dict = Depends(require_user)):
        return {"user": _public_user(user)}

    @router.patch("/me")
    async def patch_me(payload: ProfilePatchIn, user: dict = Depends(require_user)):
        db = _db()
        updates = {k: v for k, v in payload.model_dump(exclude_none=True).items()}
        if updates:
            await db.users.update_one({"id": user["id"]}, {"$set": updates})
            user = {**user, **updates}
        return {"user": _public_user(user)}

    @router.post("/logout")
    async def logout(user: Optional[dict] = Depends(optional_user)):
        # Stateless JWT — client just clears the token from secure-store.
        # Tolerant: succeed whether or not a Bearer token was supplied.
        return {"ok": True}

    @router.post("/link-device")
    async def link_device(payload: LinkDeviceIn, user: dict = Depends(require_user)):
        db = _db()
        counts = await _link_device_to_user(db, user["id"], payload.device_id)
        return {"ok": True, "migrated": counts}

    return router


# ---------- Seed therapist accounts ----------
THERAPIST_USER_SEEDS = [
    {
        "email": "deepthi@lushemindsapp.com",
        "password": "Lushe@2026",
        "first_name": "Deepthi",
        "last_name": "Santosh",
        "role": "therapist",
        "therapist_id": "deepthi_santosh",
    },
    {
        "email": "anuradha@lushemindsapp.com",
        "password": "Lushe@2026",
        "first_name": "Dr. P.",
        "last_name": "Anuradha",
        "role": "therapist",
        "therapist_id": "dr_p_anuradha",
    },
]


async def seed_therapist_users(db) -> list[str]:
    created: list[str] = []
    for spec in THERAPIST_USER_SEEDS:
        existing = await db.users.find_one({"email": spec["email"]})
        if existing:
            continue
        await _create_user(
            db,
            email=spec["email"],
            password_hash=hash_password(spec["password"]),
            first_name=spec["first_name"],
            last_name=spec["last_name"],
            role="therapist",  # type: ignore[arg-type]
            therapist_id=spec["therapist_id"],
        )
        created.append(spec["email"])
    return created
