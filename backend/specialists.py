"""LM Consult specialist management — owner-admin CRUD over the existing `therapists` collection.

Public reads (`GET /api/therapists`, `GET /api/therapists/{id}`) are served in server.py.
This module adds owner-admin write endpoints without duplicating storage.
"""
from __future__ import annotations

import logging
import re
import uuid
from datetime import datetime, timezone
from typing import Any, Callable, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field

from admin_gate import require_owner_admin

logger = logging.getLogger(__name__)


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _slug_from_name(name: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "_", name.strip().lower()).strip("_")
    return slug or f"specialist_{uuid.uuid4().hex[:8]}"


class SpecialistIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    full_name: str = Field(min_length=1, max_length=140)
    title_role: str = Field(default="", max_length=280)
    years_experience: int = Field(ge=0, le=80)
    languages_spoken: list[str] = Field(default_factory=list)
    specialities: list[str] = Field(default_factory=list)
    short_bio: str = Field(default="", max_length=4000)
    emoji: Optional[str] = Field(default=None, max_length=10)
    photo_url: Optional[str] = None
    is_active: bool = True


class SpecialistPatch(BaseModel):
    model_config = ConfigDict(extra="ignore")
    full_name: Optional[str] = Field(default=None, max_length=140)
    title_role: Optional[str] = Field(default=None, max_length=280)
    years_experience: Optional[int] = Field(default=None, ge=0, le=80)
    languages_spoken: Optional[list[str]] = None
    specialities: Optional[list[str]] = None
    short_bio: Optional[str] = Field(default=None, max_length=4000)
    emoji: Optional[str] = Field(default=None, max_length=10)
    photo_url: Optional[str] = None
    is_active: Optional[bool] = None


def _to_doc_fields(payload: dict) -> dict:
    """Map admin-facing field names → therapists collection field names."""
    out: dict[str, Any] = {}
    if "full_name" in payload:
        out["name"] = payload["full_name"]
    if "title_role" in payload:
        out["title"] = payload["title_role"]
    if "years_experience" in payload:
        years = int(payload["years_experience"])
        out["experience"] = f"{years}+ Years" if years else "New"
    if "languages_spoken" in payload:
        out["languages"] = payload["languages_spoken"]
    if "specialities" in payload:
        out["specialities"] = payload["specialities"]
    if "short_bio" in payload:
        out["bio"] = payload["short_bio"]
    if "emoji" in payload:
        out["emoji_avatar"] = payload["emoji"] or "🌸"
    if "photo_url" in payload:
        out["photo_url"] = payload["photo_url"] or None
    if "is_active" in payload:
        out["is_active"] = payload["is_active"]
    return out


def build_specialists_admin_router(db_getter: Callable[[], Any]) -> APIRouter:
    router = APIRouter(prefix="/specialists", tags=["specialists"])
    _db = db_getter

    @router.post("")
    async def create_specialist(payload: SpecialistIn, _admin: dict = Depends(require_owner_admin)):
        db = _db()
        sid = _slug_from_name(payload.full_name)
        # guarantee unique id
        if await db.therapists.find_one({"id": sid}, {"_id": 0, "id": 1}):
            sid = f"{sid}_{uuid.uuid4().hex[:6]}"
        base = _to_doc_fields(payload.model_dump())
        doc = {
            "id": sid,
            "tone": "blush",
            "order": 100,
            "platform_fee_percentage": 30.0,
            "created_at_iso": _now_iso(),
            "updated_at_iso": _now_iso(),
            **base,
        }
        await db.therapists.insert_one(dict(doc))
        return {"specialist": {k: v for k, v in doc.items() if k != "_id"}}

    @router.patch("/{specialist_id}")
    async def update_specialist(
        specialist_id: str,
        payload: SpecialistPatch,
        _admin: dict = Depends(require_owner_admin),
    ):
        db = _db()
        raw = {k: v for k, v in payload.model_dump(exclude_unset=True).items() if v is not None}
        if not raw:
            raise HTTPException(status_code=400, detail="No changes provided")
        updates = _to_doc_fields(raw)
        updates["updated_at_iso"] = _now_iso()
        res = await db.therapists.update_one({"id": specialist_id}, {"$set": updates})
        if not res.matched_count:
            raise HTTPException(status_code=404, detail="Specialist not found")
        doc = await db.therapists.find_one({"id": specialist_id}, {"_id": 0})
        return {"specialist": doc}

    @router.delete("/{specialist_id}")
    async def deactivate_specialist(
        specialist_id: str, _admin: dict = Depends(require_owner_admin)
    ):
        db = _db()
        res = await db.therapists.update_one(
            {"id": specialist_id},
            {"$set": {"is_active": False, "updated_at_iso": _now_iso()}},
        )
        if not res.matched_count:
            raise HTTPException(status_code=404, detail="Specialist not found")
        return {"ok": True}

    @router.get("/admin/list")
    async def admin_list_all(_admin: dict = Depends(require_owner_admin)):
        db = _db()
        rows = await db.therapists.find({}, {"_id": 0}).sort("order", 1).to_list(200)
        return {"specialists": rows}

    return router
