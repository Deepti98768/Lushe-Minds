"""LUSHE MINDS — LM Plus content library V2.

Dynamic, admin-managed content library with:
- Nested categories (parent_id nullable)
- Mixed content types: text / video / audio / pdf
- Mixed hosting: direct upload (≤ 50MB) OR external URL
- Per-item premium flag with subscription gating (402 for locked items)
- Progress tracking (resume for video/audio/pdf/text)
- In-app offline download registry

Owner admin: `deepthi@lushemindsapp.com` (via require_owner_admin).
All non-admin user endpoints require valid JWT.
"""
from __future__ import annotations

import logging
import mimetypes
import os
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable, Literal, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, UploadFile
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse
from pydantic import BaseModel, ConfigDict, Field

from admin_gate import is_owner_admin, require_owner_admin
from auth import optional_user, require_user
from subscription import is_lm_plus_active

logger = logging.getLogger("lm.lm_plus")

UPLOAD_ROOT = Path(__file__).parent / "uploads" / "lm_plus"
UPLOAD_ROOT.mkdir(parents=True, exist_ok=True)

MAX_UPLOAD_BYTES = 50 * 1024 * 1024  # 50 MB
CONTENT_TYPES = {"text", "video", "audio", "pdf"}
SOURCE_TYPES = {"upload", "external"}

ContentType = Literal["text", "video", "audio", "pdf"]
SourceType = Literal["upload", "external"]

MIME_ALLOW: dict[str, set[str]] = {
    "video": {
        "video/mp4", "video/quicktime", "video/webm", "video/x-matroska",
        "application/octet-stream",  # some upload libs default here
    },
    "audio": {"audio/mpeg", "audio/mp3", "audio/wav", "audio/x-wav", "audio/aac", "audio/x-m4a", "audio/mp4", "audio/webm"},
    "pdf": {"application/pdf"},
    "text": set(),  # text uses body_text, not upload
}


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


# ---------------- Pydantic ----------------

class CategoryIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    name: str = Field(min_length=1, max_length=140)
    description: str = Field(default="", max_length=1000)
    icon_emoji: str = Field(default="🌸", max_length=8)
    parent_id: Optional[str] = None
    order: int = 100
    is_active: bool = True


class CategoryPatch(BaseModel):
    model_config = ConfigDict(extra="ignore")
    name: Optional[str] = Field(default=None, max_length=140)
    description: Optional[str] = Field(default=None, max_length=1000)
    icon_emoji: Optional[str] = Field(default=None, max_length=8)
    parent_id: Optional[str] = None
    order: Optional[int] = None
    is_active: Optional[bool] = None


class ContentIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    title: str = Field(min_length=1, max_length=240)
    description: str = Field(default="", max_length=4000)
    category_id: str
    content_type: ContentType
    source_type: SourceType
    file_url: Optional[str] = None
    external_url: Optional[str] = None
    body_text: Optional[str] = None
    duration_seconds: Optional[float] = None
    file_size_bytes: Optional[int] = None
    thumbnail_url: Optional[str] = None
    is_premium: bool = True
    order: int = 100
    is_active: bool = True


class ContentPatch(BaseModel):
    model_config = ConfigDict(extra="ignore")
    title: Optional[str] = Field(default=None, max_length=240)
    description: Optional[str] = Field(default=None, max_length=4000)
    category_id: Optional[str] = None
    content_type: Optional[ContentType] = None
    source_type: Optional[SourceType] = None
    file_url: Optional[str] = None
    external_url: Optional[str] = None
    body_text: Optional[str] = None
    duration_seconds: Optional[float] = None
    file_size_bytes: Optional[int] = None
    thumbnail_url: Optional[str] = None
    is_premium: Optional[bool] = None
    order: Optional[int] = None
    is_active: Optional[bool] = None


class ProgressIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    content_id: str
    progress_value: float = 0.0
    progress_total: float = 0.0
    completed: bool = False


class DownloadIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    content_id: str
    file_size_bytes: Optional[int] = None
    local_path: Optional[str] = None


class ReorderIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    items: list[dict]  # [{id, order}]


# ---------------- DB helpers ----------------

async def _has_active_sub(db, user: dict) -> bool:
    if is_owner_admin(user):
        return True  # Deepthi always has access
    return await is_lm_plus_active(db, user.get("id") or "")


async def _get_category(db, cid: str) -> Optional[dict]:
    return await db.lm_plus_categories.find_one({"id": cid}, {"_id": 0})


async def _get_content(db, cid: str) -> Optional[dict]:
    return await db.lm_plus_content.find_one({"id": cid}, {"_id": 0})


def _strip_full_content(doc: dict) -> dict:
    """Return metadata-only view for locked premium items."""
    keep = {"id", "title", "description", "category_id", "content_type", "thumbnail_url",
            "duration_seconds", "is_premium", "order", "created_at"}
    return {k: v for k, v in doc.items() if k in keep}


async def _fetch_category_item_counts(db) -> dict[str, int]:
    counts: dict[str, int] = {}
    pipeline = [
        {"$match": {"is_active": True}},
        {"$group": {"_id": "$category_id", "count": {"$sum": 1}}},
    ]
    async for row in db.lm_plus_content.aggregate(pipeline):
        counts[row["_id"]] = row["count"]
    return counts


async def ensure_lm_plus_indexes(db) -> None:
    await db.lm_plus_categories.create_index("id", unique=True)
    await db.lm_plus_categories.create_index([("parent_id", 1), ("order", 1)])
    await db.lm_plus_content.create_index("id", unique=True)
    await db.lm_plus_content.create_index([("category_id", 1), ("order", 1)])
    await db.lm_plus_user_progress.create_index([("user_id", 1), ("content_id", 1)], unique=True)
    await db.lm_plus_user_progress.create_index([("user_id", 1), ("last_accessed_at", -1)])
    await db.lm_plus_user_downloads.create_index([("user_id", 1), ("content_id", 1)], unique=True)


async def wipe_legacy_lm_plus(db) -> int:
    """Drop legacy hardcoded LM Plus content on FIRST startup with V2 schema.

    Runs only if the collection still contains legacy `plusitem_*` docs
    (old schema had no `content_type` field). Idempotent afterwards.
    """
    if await db.lm_plus_content.count_documents({"content_type": {"$exists": True}}) > 0:
        return 0  # already V2-shaped
    res = await db.lm_plus_content.delete_many({})
    if res.deleted_count:
        logger.info("Wiped %d legacy LM Plus content docs (fresh V2 start)", res.deleted_count)
    return res.deleted_count


# ---------------- Router ----------------

def build_lm_plus_router(db_getter: Callable[[], Any]) -> APIRouter:
    router = APIRouter(prefix="/lm-plus", tags=["lm_plus_v2"])
    _db = db_getter

    # ===== Categories =====

    @router.get("/categories")
    async def list_categories():
        db = _db()
        cats = [c async for c in db.lm_plus_categories.find({"is_active": True}, {"_id": 0}).sort([("parent_id", 1), ("order", 1)])]
        counts = await _fetch_category_item_counts(db)
        for c in cats:
            c["item_count"] = counts.get(c["id"], 0)
        return {"categories": cats}

    @router.get("/categories/{cid}")
    async def get_category(cid: str):
        cat = await _get_category(_db(), cid)
        if not cat:
            raise HTTPException(status_code=404, detail="Category not found")
        return {"category": cat}

    @router.get("/admin/categories")
    async def admin_list_categories(_admin: dict = Depends(require_owner_admin)):
        db = _db()
        cats = [c async for c in db.lm_plus_categories.find({}, {"_id": 0}).sort([("parent_id", 1), ("order", 1)])]
        counts = await _fetch_category_item_counts(db)
        for c in cats:
            c["item_count"] = counts.get(c["id"], 0)
        return {"categories": cats}

    @router.post("/admin/categories")
    async def create_category(payload: CategoryIn, admin: dict = Depends(require_owner_admin)):
        db = _db()
        if payload.parent_id:
            parent = await _get_category(db, payload.parent_id)
            if not parent:
                raise HTTPException(status_code=400, detail="parent_id not found")
        cid = f"lmpcat_{uuid.uuid4().hex[:10]}"
        doc = {
            "id": cid,
            **payload.model_dump(),
            "created_at": _now(),
            "updated_at": _now(),
            "created_by": admin.get("id"),
        }
        await db.lm_plus_categories.insert_one(dict(doc))
        return {"category": {k: v for k, v in doc.items() if k != "_id"}}

    @router.patch("/admin/categories/{cid}")
    async def update_category(cid: str, payload: CategoryPatch, _admin: dict = Depends(require_owner_admin)):
        updates = {k: v for k, v in payload.model_dump(exclude_unset=True).items()}
        if not updates:
            raise HTTPException(status_code=400, detail="No changes")
        # Guard: parent_id cannot equal self.
        if updates.get("parent_id") == cid:
            raise HTTPException(status_code=400, detail="Category cannot be its own parent")
        updates["updated_at"] = _now()
        res = await _db().lm_plus_categories.update_one({"id": cid}, {"$set": updates})
        if not res.matched_count:
            raise HTTPException(status_code=404, detail="Not found")
        doc = await _get_category(_db(), cid)
        return {"category": doc}

    @router.delete("/admin/categories/{cid}")
    async def delete_category(cid: str, _admin: dict = Depends(require_owner_admin)):
        db = _db()
        cat = await _get_category(db, cid)
        if not cat:
            raise HTTPException(status_code=404, detail="Not found")
        # Cascade: mark this cat and all descendants inactive.
        stack = [cid]
        deactivated_ids: list[str] = []
        while stack:
            current = stack.pop()
            deactivated_ids.append(current)
            async for child in db.lm_plus_categories.find({"parent_id": current}, {"_id": 0, "id": 1}):
                stack.append(child["id"])
        await db.lm_plus_categories.update_many(
            {"id": {"$in": deactivated_ids}},
            {"$set": {"is_active": False, "updated_at": _now()}},
        )
        # Content in those cats stays as-is (not cascade-deleted) so admin can move it.
        return {"ok": True, "deactivated_ids": deactivated_ids}

    # ===== Content =====

    @router.get("/content")
    async def list_content(
        category_id: Optional[str] = Query(None),
        user: Optional[dict] = Depends(optional_user),
    ):
        db = _db()
        q: dict[str, Any] = {"is_active": True}
        if category_id:
            q["category_id"] = category_id
        items = [c async for c in db.lm_plus_content.find(q, {"_id": 0}).sort("order", 1)]
        has_sub = await _has_active_sub(db, user or {}) if user else False
        out: list[dict] = []
        for it in items:
            if it.get("is_premium") and not has_sub:
                stripped = _strip_full_content(it)
                stripped["locked"] = True
                out.append(stripped)
            else:
                out.append({**it, "locked": False})
        return {"items": out, "has_active_lm_plus": has_sub}

    @router.get("/content/{content_id}")
    async def get_content(content_id: str, user: Optional[dict] = Depends(optional_user)):
        db = _db()
        doc = await _get_content(db, content_id)
        if not doc or not doc.get("is_active"):
            raise HTTPException(status_code=404, detail="Not found")
        has_sub = await _has_active_sub(db, user or {}) if user else False
        if doc.get("is_premium") and not has_sub:
            return JSONResponse(
                status_code=402,
                content={
                    "locked": True,
                    "detail": "LM Plus subscription required",
                    "item": _strip_full_content(doc),
                    "subscribe_url": "/subscription/plan",
                },
            )
        return {"item": {**doc, "locked": False}}

    @router.post("/admin/content")
    async def create_content(payload: ContentIn, admin: dict = Depends(require_owner_admin)):
        db = _db()
        cat = await _get_category(db, payload.category_id)
        if not cat:
            raise HTTPException(status_code=400, detail="category_id not found")
        if payload.content_type not in CONTENT_TYPES:
            raise HTTPException(status_code=400, detail=f"content_type must be one of {sorted(CONTENT_TYPES)}")
        if payload.source_type not in SOURCE_TYPES:
            raise HTTPException(status_code=400, detail=f"source_type must be one of {sorted(SOURCE_TYPES)}")

        # Validate source presence based on type.
        if payload.content_type == "text":
            if not (payload.body_text and payload.body_text.strip()):
                raise HTTPException(status_code=400, detail="body_text required for text content")
        elif payload.source_type == "upload":
            if not payload.file_url:
                raise HTTPException(status_code=400, detail="file_url required for uploaded content")
        else:  # external
            if not payload.external_url:
                raise HTTPException(status_code=400, detail="external_url required")

        cid = f"lmpitm_{uuid.uuid4().hex[:10]}"
        doc = {
            "id": cid,
            **payload.model_dump(),
            "created_at": _now(),
            "updated_at": _now(),
            "created_by": admin.get("id"),
        }
        await db.lm_plus_content.insert_one(dict(doc))
        return {"item": {k: v for k, v in doc.items() if k != "_id"}}

    @router.patch("/admin/content/{content_id}")
    async def update_content(content_id: str, payload: ContentPatch, _admin: dict = Depends(require_owner_admin)):
        updates = {k: v for k, v in payload.model_dump(exclude_unset=True).items()}
        if not updates:
            raise HTTPException(status_code=400, detail="No changes")
        if "content_type" in updates and updates["content_type"] not in CONTENT_TYPES:
            raise HTTPException(status_code=400, detail=f"content_type must be one of {sorted(CONTENT_TYPES)}")
        if "source_type" in updates and updates["source_type"] not in SOURCE_TYPES:
            raise HTTPException(status_code=400, detail=f"source_type must be one of {sorted(SOURCE_TYPES)}")
        updates["updated_at"] = _now()
        res = await _db().lm_plus_content.update_one({"id": content_id}, {"$set": updates})
        if not res.matched_count:
            raise HTTPException(status_code=404, detail="Not found")
        doc = await _get_content(_db(), content_id)
        return {"item": doc}

    @router.delete("/admin/content/{content_id}")
    async def delete_content(content_id: str, _admin: dict = Depends(require_owner_admin)):
        res = await _db().lm_plus_content.update_one(
            {"id": content_id}, {"$set": {"is_active": False, "updated_at": _now()}}
        )
        if not res.matched_count:
            raise HTTPException(status_code=404, detail="Not found")
        return {"ok": True}

    @router.post("/admin/content/reorder")
    async def reorder_content(payload: ReorderIn, _admin: dict = Depends(require_owner_admin)):
        db = _db()
        for row in payload.items:
            cid = row.get("id")
            order = row.get("order")
            if not cid or order is None:
                continue
            await db.lm_plus_content.update_one({"id": cid}, {"$set": {"order": int(order), "updated_at": _now()}})
        return {"ok": True, "count": len(payload.items)}

    # ===== File upload =====

    @router.post("/admin/upload")
    async def upload_file(
        file: UploadFile = File(...),
        content_type: str = Form("video"),
        _admin: dict = Depends(require_owner_admin),
    ):
        if content_type not in CONTENT_TYPES:
            raise HTTPException(status_code=400, detail="Invalid content_type")
        if content_type == "text":
            raise HTTPException(status_code=400, detail="Text content should use body_text, not upload")

        # Validate MIME
        allowed = MIME_ALLOW.get(content_type, set())
        detected = (file.content_type or "").lower()
        if detected and allowed and detected not in allowed and not detected.startswith("video/"):
            # be lenient with video subtypes
            if content_type == "video" and detected.startswith("video/"):
                pass
            elif content_type == "audio" and detected.startswith("audio/"):
                pass
            else:
                raise HTTPException(status_code=400, detail=f"MIME {detected} not allowed for {content_type}")

        # Stream to disk with size cap
        suffix = Path(file.filename or "").suffix.lower() or (mimetypes.guess_extension(detected or "") or "")
        # Enforce basic extension fallback
        default_ext = {"video": ".mp4", "audio": ".mp3", "pdf": ".pdf"}
        if not suffix or len(suffix) > 8:
            suffix = default_ext.get(content_type, ".bin")
        stored_name = f"{uuid.uuid4().hex}{suffix}"
        dest = UPLOAD_ROOT / stored_name

        total = 0
        try:
            with dest.open("wb") as f:
                while True:
                    chunk = await file.read(1024 * 1024)
                    if not chunk:
                        break
                    total += len(chunk)
                    if total > MAX_UPLOAD_BYTES:
                        f.close()
                        try:
                            dest.unlink()
                        except OSError:
                            pass
                        raise HTTPException(status_code=413, detail="File exceeds 50MB limit")
                    f.write(chunk)
        except HTTPException:
            raise
        except Exception as e:
            logger.exception("Upload failed: %s", e)
            try:
                dest.unlink()
            except OSError:
                pass
            raise HTTPException(status_code=500, detail="Upload failed") from e

        return {
            "file_url": f"/api/lm-plus/files/{stored_name}",
            "file_size_bytes": total,
            "stored_name": stored_name,
        }

    @router.get("/files/{filename}")
    async def serve_file(
        filename: str,
        request: Request,
        user: Optional[dict] = Depends(optional_user),
    ):
        # Only serve if a content doc references this file.
        # Look up the content doc so we can enforce premium gate.
        db = _db()
        file_url = f"/api/lm-plus/files/{filename}"
        doc = await db.lm_plus_content.find_one(
            {"file_url": file_url, "is_active": True}, {"_id": 0}
        )
        if not doc:
            raise HTTPException(status_code=404, detail="File not found")
        if doc.get("is_premium"):
            if not user:
                raise HTTPException(status_code=401, detail="Sign in required")
            if not await _has_active_sub(db, user):
                raise HTTPException(status_code=402, detail="LM Plus subscription required")

        # Basic path safety.
        safe_name = Path(filename).name
        path = UPLOAD_ROOT / safe_name
        if not path.exists() or not path.is_file():
            raise HTTPException(status_code=404, detail="File missing on disk")

        # HTTP Range support (for video/audio scrubbing).
        file_size = path.stat().st_size
        range_header = request.headers.get("range") or request.headers.get("Range")
        media_type = mimetypes.guess_type(str(path))[0] or "application/octet-stream"

        if not range_header:
            return FileResponse(path, media_type=media_type, filename=safe_name)

        # Parse "bytes=start-end"
        try:
            units, _, rng = range_header.partition("=")
            if units.strip().lower() != "bytes":
                raise ValueError("bad units")
            start_s, _, end_s = rng.partition("-")
            start = int(start_s) if start_s else 0
            end = int(end_s) if end_s else file_size - 1
            end = min(end, file_size - 1)
            if start > end or start >= file_size:
                raise ValueError("bad range")
        except Exception as exc:
            raise HTTPException(status_code=416, detail="Invalid Range") from exc

        chunk_size = end - start + 1

        def _iter():
            with path.open("rb") as f:
                f.seek(start)
                remaining = chunk_size
                while remaining > 0:
                    read_size = min(1024 * 512, remaining)
                    data = f.read(read_size)
                    if not data:
                        break
                    remaining -= len(data)
                    yield data

        headers = {
            "Content-Range": f"bytes {start}-{end}/{file_size}",
            "Accept-Ranges": "bytes",
            "Content-Length": str(chunk_size),
            "Content-Type": media_type,
        }
        return StreamingResponse(_iter(), status_code=206, headers=headers, media_type=media_type)

    # ===== Progress =====

    @router.post("/progress")
    async def upsert_progress(payload: ProgressIn, user: dict = Depends(require_user)):
        db = _db()
        doc = await _get_content(db, payload.content_id)
        if not doc:
            raise HTTPException(status_code=404, detail="Content not found")
        if doc.get("is_premium") and not await _has_active_sub(db, user):
            raise HTTPException(status_code=402, detail="LM Plus subscription required")
        now_iso = _now()
        key = {"user_id": user["id"], "content_id": payload.content_id}
        set_fields = {
            "progress_value": float(payload.progress_value),
            "progress_total": float(payload.progress_total),
            "completed": bool(payload.completed),
            "last_accessed_at": now_iso,
        }
        await db.lm_plus_user_progress.update_one(
            key,
            {
                "$set": set_fields,
                "$setOnInsert": {**key, "created_at": now_iso},
            },
            upsert=True,
        )
        return {"ok": True}

    @router.get("/progress/{content_id}")
    async def get_progress(content_id: str, user: dict = Depends(require_user)):
        db = _db()
        row = await db.lm_plus_user_progress.find_one(
            {"user_id": user["id"], "content_id": content_id}, {"_id": 0}
        )
        return {"progress": row}

    @router.get("/progress/mine")
    async def my_progress(user: dict = Depends(require_user), limit: int = Query(20, ge=1, le=50)):
        db = _db()
        rows = [
            r async for r in db.lm_plus_user_progress.find(
                {"user_id": user["id"], "completed": False}, {"_id": 0}
            ).sort("last_accessed_at", -1).limit(limit)
        ]
        # Enrich with content docs.
        ids = [r["content_id"] for r in rows]
        contents_map: dict[str, dict] = {}
        if ids:
            async for c in db.lm_plus_content.find({"id": {"$in": ids}, "is_active": True}, {"_id": 0}):
                contents_map[c["id"]] = c
        out = []
        for r in rows:
            content = contents_map.get(r["content_id"])
            if not content:
                continue
            out.append({"progress": r, "content": content})
        return {"items": out}

    # ===== Downloads =====

    @router.post("/downloads")
    async def add_download(payload: DownloadIn, user: dict = Depends(require_user)):
        db = _db()
        doc = await _get_content(db, payload.content_id)
        if not doc:
            raise HTTPException(status_code=404, detail="Content not found")
        if doc.get("is_premium") and not await _has_active_sub(db, user):
            raise HTTPException(status_code=402, detail="LM Plus subscription required")
        key = {"user_id": user["id"], "content_id": payload.content_id}
        now_iso = _now()
        await db.lm_plus_user_downloads.update_one(
            key,
            {
                "$set": {
                    "downloaded_at": now_iso,
                    "file_size_bytes": payload.file_size_bytes,
                    "local_path": payload.local_path,
                },
                "$setOnInsert": {**key},
            },
            upsert=True,
        )
        return {"ok": True}

    @router.get("/downloads/mine")
    async def my_downloads(user: dict = Depends(require_user)):
        db = _db()
        rows = [
            r async for r in db.lm_plus_user_downloads.find(
                {"user_id": user["id"]}, {"_id": 0}
            ).sort("downloaded_at", -1)
        ]
        ids = [r["content_id"] for r in rows]
        contents_map: dict[str, dict] = {}
        if ids:
            async for c in db.lm_plus_content.find({"id": {"$in": ids}, "is_active": True}, {"_id": 0}):
                contents_map[c["id"]] = c
        out = []
        for r in rows:
            content = contents_map.get(r["content_id"])
            if not content:
                continue
            out.append({"download": r, "content": content})
        return {"items": out}

    @router.delete("/downloads/{content_id}")
    async def remove_download(content_id: str, user: dict = Depends(require_user)):
        res = await _db().lm_plus_user_downloads.delete_one(
            {"user_id": user["id"], "content_id": content_id}
        )
        return {"ok": True, "removed": res.deleted_count}

    return router


# Guard unused imports referenced only for type completeness.
_ = os
