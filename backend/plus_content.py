"""LUSHE MINDS — LM Plus exclusive content library.

Public read is gated to active LM Plus subscribers. All mutations are owner-admin only.
"""
from __future__ import annotations

import logging
import uuid
from datetime import datetime, timezone
from typing import Any, Callable, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field

from admin_gate import require_owner_admin
from auth import require_user
from subscription import is_lm_plus_active

logger = logging.getLogger(__name__)

VALID_TYPES = {"meditation", "worksheet", "guide", "video"}


class ContentIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    title: str = Field(min_length=1, max_length=140)
    description: str = Field(default="", max_length=2000)
    type: str = Field(default="guide")
    url: str = Field(min_length=1, max_length=1200)
    thumbnail_url: Optional[str] = None
    is_featured: bool = False


class ContentPatch(BaseModel):
    model_config = ConfigDict(extra="ignore")
    title: Optional[str] = Field(default=None, max_length=140)
    description: Optional[str] = Field(default=None, max_length=2000)
    type: Optional[str] = None
    url: Optional[str] = None
    thumbnail_url: Optional[str] = None
    is_featured: Optional[bool] = None


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


SEED_CONTENT = [
    {
        "title": "5-Minute Calming Breath",
        "description": "A short guided meditation designed for a moment of parenting overwhelm — pause, breathe, return.",
        "type": "meditation",
        "url": "https://example.com/lm-plus/meditations/5-min-calm.mp3",
        "thumbnail_url": None,
        "is_featured": True,
    },
    {
        "title": "Weekly Emotion Check-In (Printable)",
        "description": "A soft, illustrated worksheet for parents to reflect on the week's emotional highs & lows with their child.",
        "type": "worksheet",
        "url": "https://example.com/lm-plus/worksheets/weekly-emotion-checkin.pdf",
        "thumbnail_url": None,
        "is_featured": False,
    },
    {
        "title": "Setting Loving Boundaries — A Parent's Guide",
        "description": "Deepthi's foundational guide on gentle limit-setting without power struggles.",
        "type": "guide",
        "url": "https://example.com/lm-plus/guides/loving-boundaries.pdf",
        "thumbnail_url": None,
        "is_featured": False,
    },
]


async def seed_plus_content(db) -> list[str]:
    created: list[str] = []
    if await db.lm_plus_content.count_documents({}) > 0:
        return created
    now = _now_iso()
    for spec in SEED_CONTENT:
        cid = f"plusitem_{uuid.uuid4().hex[:10]}"
        doc = {
            "id": cid,
            "created_at": now,
            "updated_at": now,
            **spec,
        }
        await db.lm_plus_content.insert_one(doc)
        created.append(cid)
    return created


async def ensure_plus_content_indexes(db) -> None:
    await db.lm_plus_content.create_index("id", unique=True)
    await db.lm_plus_content.create_index("created_at")


def build_plus_router(db_getter: Callable[[], Any]) -> APIRouter:
    router = APIRouter(prefix="/plus", tags=["lm_plus"])
    _db = db_getter

    async def _require_lm_plus(user: dict) -> None:
        # Owner (Deepthi) always has access.
        email = (user.get("email") or "").lower()
        if email == "deepthi@lushemindsapp.com":
            return
        db = _db()
        active = await is_lm_plus_active(db, user.get("id") or "")
        if not active:
            raise HTTPException(status_code=403, detail="Active LM Plus subscription required")

    @router.get("/content")
    async def list_content(user: dict = Depends(require_user)):
        await _require_lm_plus(user)
        db = _db()
        items = [c async for c in db.lm_plus_content.find({}, {"_id": 0}).sort([("is_featured", -1), ("created_at", -1)])]
        return {"items": items}

    @router.post("/content")
    async def create_content(payload: ContentIn, _admin: dict = Depends(require_owner_admin)):
        db = _db()
        t = payload.type if payload.type in VALID_TYPES else "guide"
        cid = f"plusitem_{uuid.uuid4().hex[:10]}"
        now = _now_iso()
        doc = {
            "id": cid,
            "title": payload.title.strip(),
            "description": payload.description.strip(),
            "type": t,
            "url": payload.url.strip(),
            "thumbnail_url": payload.thumbnail_url,
            "is_featured": bool(payload.is_featured),
            "created_at": now,
            "updated_at": now,
        }
        await db.lm_plus_content.insert_one(doc)
        doc.pop("_id", None)
        return {"item": doc}

    @router.patch("/content/{content_id}")
    async def update_content(
        content_id: str,
        payload: ContentPatch,
        _admin: dict = Depends(require_owner_admin),
    ):
        db = _db()
        existing = await db.lm_plus_content.find_one({"id": content_id}, {"_id": 0})
        if not existing:
            raise HTTPException(status_code=404, detail="Content not found")
        updates: dict = {}
        d = payload.model_dump(exclude_none=True)
        for k in ("title", "description", "url", "thumbnail_url"):
            if k in d and d[k] is not None:
                updates[k] = d[k].strip() if isinstance(d[k], str) else d[k]
        if "type" in d and d["type"] in VALID_TYPES:
            updates["type"] = d["type"]
        if "is_featured" in d:
            updates["is_featured"] = bool(d["is_featured"])
        updates["updated_at"] = _now_iso()
        await db.lm_plus_content.update_one({"id": content_id}, {"$set": updates})
        item = await db.lm_plus_content.find_one({"id": content_id}, {"_id": 0})
        return {"item": item}

    @router.delete("/content/{content_id}")
    async def delete_content(content_id: str, _admin: dict = Depends(require_owner_admin)):
        db = _db()
        existing = await db.lm_plus_content.find_one({"id": content_id}, {"_id": 0})
        if not existing:
            raise HTTPException(status_code=404, detail="Content not found")
        await db.lm_plus_content.delete_one({"id": content_id})
        return {"ok": True}

    return router
