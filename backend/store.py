"""LUSHE MINDS — LM STORE (digital products MVP).

Public: browse + buy. LM PLUS members get 10% off at order creation time.
Admin (therapist role): CRUD products + upload thumbnail images + view orders.
Digital delivery: on order confirmation we snapshot `product.digital_file_url`
onto the order; the mobile UI opens it via `Linking.openURL()`.
"""
from __future__ import annotations

import hashlib
import hmac
import logging
import mimetypes
import os
import secrets
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable, Literal, Optional

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from fastapi.responses import FileResponse, RedirectResponse
from pydantic import BaseModel, ConfigDict, Field

from auth import require_user, optional_user
import razorpay_client as rzp
from subscription import is_lm_plus_active, store_discount_paise
from admin_gate import require_owner_admin

# Signing key for stream tokens — pinned to the app's SECRET_KEY when set,
# else a random per-process fallback (loses persistence on restart, fine
# for a 1-hour TTL).
_STREAM_SIGN_KEY = (
    os.environ.get("STREAM_SIGN_KEY")
    or os.environ.get("SECRET_KEY")
    or secrets.token_urlsafe(32)
)


def _sign_stream_token(product_id: str, user_id: str, exp: int) -> str:
    payload = f"{product_id}:{user_id}:{exp}".encode()
    return hmac.new(_STREAM_SIGN_KEY.encode(), payload, hashlib.sha256).hexdigest()


def _constant_time_eq(a: str, b: str) -> bool:
    return hmac.compare_digest(a.encode(), b.encode())


def _guess_file_kind(url: str) -> str:
    u = (url or "").lower().split("?")[0]
    if any(u.endswith(x) for x in (".mp3", ".m4a", ".wav", ".ogg", ".aac")):
        return "audio"
    if any(u.endswith(x) for x in (".mp4", ".m4v", ".mov", ".webm")):
        return "video"
    if u.endswith(".pdf"):
        return "pdf"
    return "other"


def _absolute_url(path: str) -> str:
    base = os.environ.get("PUBLIC_API_BASE_URL") or ""
    if base:
        return base.rstrip("/") + path
    return path

logger = logging.getLogger(__name__)

STORE_UPLOADS_DIR = Path("/app/backend/uploads/store")
STORE_UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
ALLOWED_IMG_MIME = {"image/jpeg", "image/png", "image/webp"}
MAX_IMG_BYTES = 5 * 1024 * 1024

# Multi-kind upload matrix — used by /admin/upload-file (Deepthi-only).
# Extension → (kind, max_bytes)
_ALLOWED_UPLOADS: dict[str, tuple[str, int]] = {
    # Images
    ".jpg":  ("image",  10 * 1024 * 1024),
    ".jpeg": ("image",  10 * 1024 * 1024),
    ".png":  ("image",  10 * 1024 * 1024),
    ".webp": ("image",  10 * 1024 * 1024),
    # Audio
    ".mp3":  ("audio", 100 * 1024 * 1024),
    ".m4a":  ("audio", 100 * 1024 * 1024),
    ".aac":  ("audio", 100 * 1024 * 1024),
    ".wav":  ("audio", 100 * 1024 * 1024),
    # Video
    ".mp4":  ("video", 500 * 1024 * 1024),
    ".mov":  ("video", 500 * 1024 * 1024),
    ".m4v":  ("video", 500 * 1024 * 1024),
    # Docs
    ".pdf":  ("pdf",   50 * 1024 * 1024),
    ".epub": ("pdf",   50 * 1024 * 1024),
}


def _kind_from_ext(fname: str) -> Optional[str]:
    fname_lower = (fname or "").lower()
    for ext, (kind, _) in _ALLOWED_UPLOADS.items():
        if fname_lower.endswith(ext):
            return kind
    return None


def _now_utc() -> datetime:
    return datetime.now(timezone.utc)


def _iso(dt: datetime) -> str:
    return dt.isoformat()


# ---------------- Pydantic ----------------


class ProductIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    title: str = Field(min_length=1, max_length=140)
    description: str = Field(default="", max_length=4000)
    price_paise: int = Field(ge=100)  # min ₹1
    thumbnail_image_url: Optional[str] = None
    image_urls: Optional[list[str]] = None
    emoji: Optional[str] = Field(default=None, max_length=10)
    digital_file_url: str = Field(default="", min_length=0)
    content_url: Optional[str] = None
    content_type: Optional[Literal["audio", "video", "pdf", "image"]] = None
    is_active: bool = True
    category_id: Optional[str] = None
    available_from_iso: Optional[str] = None


class ProductPatch(BaseModel):
    model_config = ConfigDict(extra="ignore")
    title: Optional[str] = Field(default=None, max_length=140)
    description: Optional[str] = Field(default=None, max_length=4000)
    price_paise: Optional[int] = Field(default=None, ge=100)
    thumbnail_image_url: Optional[str] = None
    image_urls: Optional[list[str]] = None
    emoji: Optional[str] = Field(default=None, max_length=10)
    digital_file_url: Optional[str] = None
    content_url: Optional[str] = None
    content_type: Optional[Literal["audio", "video", "pdf", "image"]] = None
    is_active: Optional[bool] = None
    category_id: Optional[str] = None
    available_from_iso: Optional[str] = None


class OrderCreateIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    product_id: str


class OrderVerifyIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str


def _require_admin(user: dict) -> None:
    # DEPRECATED: only used as an old inline gate. Prefer require_owner_admin dependency.
    from admin_gate import is_owner_admin

    if not is_owner_admin(user):
        raise HTTPException(status_code=403, detail="Owner admin only")


def _rupee(paise: int) -> str:
    inr = int(paise) // 100
    return f"₹{inr:,}"


def _enrich_product(p: dict) -> dict:
    now = _iso(_now_utc())
    af = p.get("available_from_iso")
    is_early = bool(af and af > now)
    # Alias: `content_url` mirrors `digital_file_url` for the new upload flow.
    file_url = p.get("digital_file_url") or p.get("content_url") or ""
    content_type = p.get("content_type") or _guess_file_kind(file_url)
    return {
        **p,
        "content_url": file_url,
        "content_type": content_type,
        "price_display": _rupee(int(p.get("price_paise", 0))),
        "is_lm_plus_early_access": is_early,
    }


def _enrich_order(o: dict, product: Optional[dict] = None) -> dict:
    row = {
        **o,
        "amount_display": _rupee(int(o.get("amount_paise", 0))),
        "discount_display": _rupee(int(o.get("subscription_discount_paise", 0))),
    }
    if product:
        row["product_title"] = product.get("title", "")
        row["product_emoji"] = product.get("emoji", "")
        row["product_thumbnail_image_url"] = product.get("thumbnail_image_url")
    return row


# ---------------- Router ----------------


def build_store_router(db_getter: Callable[[], Any]) -> APIRouter:
    router = APIRouter(prefix="/store", tags=["store"])
    _db = db_getter

    # ----- Public product endpoints -----
    @router.get("/products")
    async def list_products(
        active_only: bool = Query(True),
        category_id: Optional[str] = Query(default=None),
        user: Optional[dict] = Depends(optional_user),
    ):
        q: dict[str, Any] = {"is_active": True} if active_only else {}
        if category_id:
            q["category_id"] = category_id
        rows = await _db().store_products.find(q, {"_id": 0}).sort("created_at_iso", -1).to_list(200)

        # LM Plus early-access filter: hide products whose `available_from_iso`
        # is still in the future — unless the requester is an active LM Plus
        # subscriber (or Deepthi).
        now_iso = _iso(_now_utc())
        is_owner = bool(user and (user.get("email") or "").lower() == "deepthi@lushemindsapp.com")
        lm_plus = False
        if user and not is_owner:
            try:
                lm_plus = await is_lm_plus_active(_db(), user.get("id") or "")
            except Exception:
                lm_plus = False
        privileged = is_owner or lm_plus

        def _visible(row: dict) -> bool:
            af = row.get("available_from_iso")
            if not af:
                return True
            return privileged or af <= now_iso

        rows = [r for r in rows if _visible(r)]
        return {"products": [_enrich_product(r) for r in rows]}

    @router.get("/products/{product_id}")
    async def get_product(product_id: str):
        p = await _db().store_products.find_one({"id": product_id}, {"_id": 0})
        if not p:
            raise HTTPException(status_code=404, detail="Product not found")
        return {"product": _enrich_product(p)}

    # ----- Order creation (LM PLUS discount applied) -----
    @router.post("/orders")
    async def create_order(payload: OrderCreateIn, user: dict = Depends(require_user)):
        if user.get("role") != "client":
            raise HTTPException(status_code=403, detail="Only client accounts can purchase")
        db = _db()
        p = await db.store_products.find_one({"id": payload.product_id, "is_active": True}, {"_id": 0})
        if not p:
            raise HTTPException(status_code=404, detail="Product unavailable")
        base_paise = int(p["price_paise"])
        lm_plus = await is_lm_plus_active(db, user["id"])
        discount = store_discount_paise(base_paise) if lm_plus else 0
        amount_paise = base_paise - discount

        try:
            order = rzp.create_order(
                amount_paise=amount_paise,
                receipt=f"store-{payload.product_id[:20]}",
                notes={"user_id": user["id"], "product_id": payload.product_id},
            )
        except Exception as e:
            logger.exception("Razorpay store order creation failed: %s", e)
            raise HTTPException(status_code=502, detail="Payment provider unavailable") from e

        oid = str(uuid.uuid4())
        now_iso = _iso(_now_utc())
        doc = {
            "id": oid,
            "user_id": user["id"],
            "product_id": payload.product_id,
            "base_amount_paise": base_paise,
            "subscription_discount_paise": discount,
            "lm_plus_at_purchase": bool(lm_plus),
            "amount_paise": amount_paise,
            "currency": "INR",
            "status": "pending_payment",
            "razorpay_order_id": order["id"],
            "razorpay_payment_id": None,
            "razorpay_signature": None,
            "digital_delivery_url": None,
            "created_at_iso": now_iso,
            "confirmed_at_iso": None,
        }
        await db.store_orders.insert_one(dict(doc))
        return {
            "order": _enrich_order({k: v for k, v in doc.items() if k != "_id"}, p),
            "razorpay": {
                "key_id": rzp.public_key_id(),
                "order_id": order["id"],
                "amount_paise": amount_paise,
                "currency": "INR",
                "is_dev_mode": rzp.is_dev_mode(),
                "prefill": {
                    "name": (user.get("first_name") or "")
                    + (" " + user["last_name"] if user.get("last_name") else ""),
                    "email": user.get("email") or "",
                    "contact": user.get("phone") or "",
                },
            },
        }

    @router.post("/orders/{order_id}/verify-payment")
    async def verify_order_payment(
        order_id: str, payload: OrderVerifyIn, user: dict = Depends(require_user)
    ):
        db = _db()
        o = await db.store_orders.find_one({"id": order_id}, {"_id": 0})
        if not o:
            raise HTTPException(status_code=404, detail="Order not found")
        if o["user_id"] != user["id"]:
            raise HTTPException(status_code=403, detail="Not your order")
        if o["status"] != "pending_payment":
            raise HTTPException(status_code=400, detail=f"Order is {o['status']}")
        if o["razorpay_order_id"] != payload.razorpay_order_id:
            raise HTTPException(status_code=400, detail="Order id mismatch")
        ok = rzp.verify_signature(
            order_id=payload.razorpay_order_id,
            payment_id=payload.razorpay_payment_id,
            signature=payload.razorpay_signature,
        )
        if not ok:
            raise HTTPException(status_code=400, detail="Signature verification failed")
        p = await db.store_products.find_one({"id": o["product_id"]}, {"_id": 0})
        now_iso = _iso(_now_utc())
        digital_url = (p or {}).get("digital_file_url") or ""
        await db.store_orders.update_one(
            {"id": order_id},
            {
                "$set": {
                    "status": "confirmed",
                    "razorpay_payment_id": payload.razorpay_payment_id,
                    "razorpay_signature": payload.razorpay_signature,
                    "digital_delivery_url": digital_url,
                    "confirmed_at_iso": now_iso,
                }
            },
        )
        updated = await db.store_orders.find_one({"id": order_id}, {"_id": 0})
        return {"order": _enrich_order(updated, p)}

    @router.get("/orders/mine")
    async def list_my_orders(user: dict = Depends(require_user)):
        db = _db()
        rows = (
            await db.store_orders.find({"user_id": user["id"]}, {"_id": 0})
            .sort("created_at_iso", -1)
            .to_list(200)
        )
        prod_ids = list({r["product_id"] for r in rows})
        products: dict[str, dict] = {}
        if prod_ids:
            async for p in db.store_products.find({"id": {"$in": prod_ids}}, {"_id": 0}):
                products[p["id"]] = p
        return {"orders": [_enrich_order(o, products.get(o["product_id"])) for o in rows]}

    # ----- Stream token (in-app playback) -----
    @router.get("/products/{product_id}/stream-token")
    async def stream_token(product_id: str, user: dict = Depends(require_user)):
        """Return a short-lived signed URL only if the user has a confirmed
        order for this product.

        We embed the URL + expiry directly in the response; the actual
        `/stream` endpoint below validates the signature.
        """
        db = _db()
        product = await db.store_products.find_one({"id": product_id}, {"_id": 0})
        if not product:
            raise HTTPException(status_code=404, detail="Product not found")
        order = await db.store_orders.find_one(
            {
                "user_id": user["id"],
                "product_id": product_id,
                "status": {"$in": ["confirmed", "fulfilled"]},
            },
            {"_id": 0, "id": 1},
        )
        # Owner (Deepthi) always has access — useful for previewing content she owns.
        is_owner = (user.get("email") or "").lower() == "deepthi@lushemindsapp.com"
        if not order and not is_owner:
            raise HTTPException(status_code=403, detail="Purchase required to play this product")
        ttl_seconds = 3600
        expires_at = int(_now_utc().timestamp()) + ttl_seconds
        signature = _sign_stream_token(product_id, user["id"], expires_at)
        # The signed URL points back to our /stream endpoint which verifies +
        # 302-redirects to the real file. The client can hand this straight to
        # expo-audio / expo-video / an in-app browser.
        base = _absolute_url(f"/api/store/products/{product_id}/stream")
        signed_url = f"{base}?token={signature}&exp={expires_at}&uid={user['id']}"
        return {
            "url": signed_url,
            "token": signature,
            "expires_at": expires_at,
            "file_kind": _guess_file_kind(product.get("digital_file_url") or ""),
            "thumbnail_url": product.get("thumbnail_image_url"),
        }

    @router.get("/products/{product_id}/stream")
    async def stream_redirect(product_id: str, token: str, exp: int, uid: str):
        db = _db()
        now = int(_now_utc().timestamp())
        if exp < now:
            raise HTTPException(status_code=403, detail="Stream token expired")
        expected = _sign_stream_token(product_id, uid, exp)
        if not _constant_time_eq(expected, token):
            raise HTTPException(status_code=403, detail="Invalid stream token")
        product = await db.store_products.find_one({"id": product_id}, {"_id": 0})
        if not product:
            raise HTTPException(status_code=404, detail="Product not found")
        file_url = product.get("content_url") or product.get("digital_file_url") or ""
        if not file_url:
            raise HTTPException(status_code=404, detail="No file attached")
        # Local uploads (/api/uploads/...) → serve via absolute URL so
        # native players can hit the packager preview host.
        if file_url.startswith("/"):
            file_url = _absolute_url(file_url)
        return RedirectResponse(url=file_url, status_code=302)

    # ----- Admin endpoints -----
    @router.post("/admin/products")
    async def admin_create_product(payload: ProductIn, user: dict = Depends(require_user)):
        _require_admin(user)
        db = _db()
        pid = str(uuid.uuid4())
        now_iso = _iso(_now_utc())
        data = payload.model_dump()
        # Mirror content_url <-> digital_file_url so old callers keep working.
        if data.get("content_url") and not data.get("digital_file_url"):
            data["digital_file_url"] = data["content_url"]
        if data.get("digital_file_url") and not data.get("content_url"):
            data["content_url"] = data["digital_file_url"]
        if not data.get("digital_file_url"):
            raise HTTPException(status_code=400, detail="Product content file is required.")
        # Auto-detect content_type when not supplied.
        if not data.get("content_type"):
            kind = _kind_from_ext(data["digital_file_url"]) or _guess_file_kind(data["digital_file_url"])
            if kind in ("audio", "video", "pdf", "image"):
                data["content_type"] = kind
        doc = {
            "id": pid,
            "created_by_user_id": user["id"],
            "created_at_iso": now_iso,
            "updated_at_iso": now_iso,
            **data,
        }
        await db.store_products.insert_one(dict(doc))
        return {"product": _enrich_product({k: v for k, v in doc.items() if k != "_id"})}

    @router.patch("/admin/products/{product_id}")
    async def admin_update_product(
        product_id: str, payload: ProductPatch, user: dict = Depends(require_user)
    ):
        _require_admin(user)
        db = _db()
        updates = {k: v for k, v in payload.model_dump(exclude_unset=True).items() if v is not None}
        # Mirror content_url <-> digital_file_url.
        if "content_url" in updates and "digital_file_url" not in updates:
            updates["digital_file_url"] = updates["content_url"]
        if "digital_file_url" in updates and "content_url" not in updates:
            updates["content_url"] = updates["digital_file_url"]
        if not updates:
            raise HTTPException(status_code=400, detail="No changes provided")
        updates["updated_at_iso"] = _iso(_now_utc())
        res = await db.store_products.update_one({"id": product_id}, {"$set": updates})
        if not res.matched_count:
            raise HTTPException(status_code=404, detail="Product not found")
        doc = await db.store_products.find_one({"id": product_id}, {"_id": 0})
        return {"product": _enrich_product(doc)}

    @router.delete("/admin/products/{product_id}")
    async def admin_soft_delete_product(product_id: str, user: dict = Depends(require_user)):
        _require_admin(user)
        db = _db()
        res = await db.store_products.update_one(
            {"id": product_id},
            {"$set": {"is_active": False, "updated_at_iso": _iso(_now_utc())}},
        )
        if not res.matched_count:
            raise HTTPException(status_code=404, detail="Product not found")
        return {"ok": True}

    @router.get("/admin/orders")
    async def admin_list_orders(user: dict = Depends(require_user)):
        _require_admin(user)
        db = _db()
        rows = (
            await db.store_orders.find({}, {"_id": 0})
            .sort("created_at_iso", -1)
            .to_list(500)
        )
        # Mask user identity: only first name + last initial.
        user_ids = list({r["user_id"] for r in rows})
        names: dict[str, str] = {}
        if user_ids:
            async for u in db.users.find(
                {"id": {"$in": user_ids}},
                {"_id": 0, "id": 1, "first_name": 1, "last_name": 1},
            ):
                first = (u.get("first_name") or "Client").strip()
                ln = (u.get("last_name") or "").strip()
                last_i = (ln[0].upper() + ".") if ln else ""
                names[u["id"]] = f"{first} {last_i}".strip()
        prod_ids = list({r["product_id"] for r in rows})
        products: dict[str, dict] = {}
        if prod_ids:
            async for p in db.store_products.find({"id": {"$in": prod_ids}}, {"_id": 0}):
                products[p["id"]] = p
        enriched = []
        for r in rows:
            row = _enrich_order(r, products.get(r["product_id"]))
            row["buyer_display_name"] = names.get(r["user_id"], "Client")
            enriched.append(row)
        return {"orders": enriched}

    @router.post("/admin/upload")
    async def admin_upload_image(
        file: UploadFile = File(...), user: dict = Depends(require_user)
    ):
        _require_admin(user)
        ct = (file.content_type or "").lower()
        if ct not in ALLOWED_IMG_MIME:
            raise HTTPException(status_code=400, detail=f"Unsupported content-type: {ct}")
        data = await file.read()
        if len(data) > MAX_IMG_BYTES:
            raise HTTPException(status_code=400, detail="Image too large (max 5 MB)")
        ext = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}[ct]
        fname = f"{uuid.uuid4().hex}.{ext}"
        fpath = STORE_UPLOADS_DIR / fname
        fpath.write_bytes(data)
        return {"image_url": f"/api/uploads/store/{fname}"}

    @router.post("/admin/upload-file")
    async def admin_upload_file(
        file: UploadFile = File(...), user: dict = Depends(require_user)
    ):
        """Multi-kind upload — Deepthi-only. Accepts images, audio, video, PDFs.

        Returns `{url, file_type, size, filename}`. `file_type` is one of
        `audio | video | pdf | image`.
        """
        _require_admin(user)
        orig_name = (file.filename or "upload").lower()
        # Pick allowed extension.
        ext = None
        for candidate, _spec in _ALLOWED_UPLOADS.items():
            if orig_name.endswith(candidate):
                ext = candidate
                break
        if not ext:
            raise HTTPException(
                status_code=400,
                detail=(
                    "Unsupported file type. Allowed: images (jpg/png/webp), "
                    "audio (mp3/m4a/aac/wav), video (mp4/mov/m4v), pdf/epub."
                ),
            )
        kind, max_bytes = _ALLOWED_UPLOADS[ext]
        data = await file.read()
        if len(data) > max_bytes:
            raise HTTPException(
                status_code=400,
                detail=f"File too large — {kind} max is {max_bytes // (1024 * 1024)} MB.",
            )
        # Normalize .epub → pdf kind for the client player fallback.
        stored_ext = ext.lstrip(".")
        fname = f"{uuid.uuid4().hex}.{stored_ext}"
        fpath = STORE_UPLOADS_DIR / fname
        fpath.write_bytes(data)
        return {
            "url": f"/api/uploads/store/{fname}",
            "file_type": kind,
            "size": len(data),
            "filename": file.filename or fname,
        }

    return router


def build_store_uploads_router() -> APIRouter:
    router = APIRouter(prefix="/uploads", tags=["uploads"])

    @router.get("/store/{filename}")
    async def get_store_image(filename: str):
        # Product thumbnails are public — anyone browsing the store may see them.
        if "/" in filename or ".." in filename:
            raise HTTPException(status_code=400, detail="Invalid filename")
        fpath = STORE_UPLOADS_DIR / filename
        if not fpath.is_file():
            raise HTTPException(status_code=404, detail="Not found")
        ctype, _ = mimetypes.guess_type(str(fpath))
        return FileResponse(
            path=str(fpath),
            media_type=ctype or "application/octet-stream",
            headers={"Cache-Control": "public, max-age=86400"},
        )

    return router


# ---------- Seed ----------
STORE_PRODUCT_SEEDS: list[dict[str, Any]] = [
    {
        "id": "the_warm_parent_handbook",
        "title": "The Warm Parent Handbook",
        "description": "A gentle, psychology-backed guide from Deepthi Santosh — everyday tools for calmer parenting.",
        "price_paise": 299 * 100,
        "emoji": "📗",
        "thumbnail_image_url": None,
        "digital_file_url": "https://drive.google.com/file/d/warm-parent-handbook-placeholder/view",
        "is_active": True,
    },
    {
        "id": "family_connection_comics_vol_1",
        "title": "Family Connection Comics Vol. 1",
        "description": "A cosy comic collection to read with your child — sparks conversation and warmth.",
        "price_paise": 149 * 100,
        "emoji": "📚",
        "thumbnail_image_url": None,
        "digital_file_url": "https://drive.google.com/file/d/family-connection-comics-vol-1-placeholder/view",
        "is_active": True,
    },
]


async def seed_store_products(db) -> list[str]:
    created: list[str] = []
    now_iso = _iso(_now_utc())
    for spec in STORE_PRODUCT_SEEDS:
        existing = await db.store_products.find_one({"id": spec["id"]}, {"_id": 0, "id": 1})
        if not existing:
            await db.store_products.insert_one(
                {**spec, "created_by_user_id": "system", "created_at_iso": now_iso, "updated_at_iso": now_iso}
            )
            created.append(spec["id"])
    return created


async def ensure_store_indexes(db) -> None:
    await db.store_products.create_index("is_active")
    await db.store_orders.create_index("user_id")
    await db.store_orders.create_index("product_id")
    await db.store_orders.create_index("status")


async def migrate_content_fields(db) -> int:
    """Idempotent: backfill `content_url` + `content_type` on existing products.

    Runs on startup — safe to run multiple times.
    """
    updated = 0
    async for p in db.store_products.find(
        {"$or": [{"content_url": {"$exists": False}}, {"content_type": {"$exists": False}}]},
        {"_id": 0, "id": 1, "digital_file_url": 1, "content_url": 1, "content_type": 1},
    ):
        set_fields: dict = {}
        file_url = p.get("content_url") or p.get("digital_file_url") or ""
        if file_url and not p.get("content_url"):
            set_fields["content_url"] = file_url
        if file_url and not p.get("content_type"):
            kind = _kind_from_ext(file_url) or _guess_file_kind(file_url)
            if kind in ("audio", "video", "pdf", "image"):
                set_fields["content_type"] = kind
        if set_fields:
            await db.store_products.update_one({"id": p["id"]}, {"$set": set_fields})
            updated += 1
    return updated
