"""LUSHE MINDS — LM Store Categories.

Deepthi-managed taxonomy for the LM Store. Public GET is used by both the
client browse screen and the product-edit form (as a dropdown). All mutations
are owner-admin only.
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


class CategoryIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    name: str = Field(min_length=1, max_length=80)
    slug: Optional[str] = Field(default=None, max_length=80)
    icon_emoji: Optional[str] = Field(default=None, max_length=10)
    sort_order: int = 0
    is_active: bool = True
    content_type: Optional[str] = Field(default=None, max_length=20)  # audio|video|pdf|image|mixed


class CategoryPatch(BaseModel):
    model_config = ConfigDict(extra="ignore")
    name: Optional[str] = Field(default=None, max_length=80)
    slug: Optional[str] = Field(default=None, max_length=80)
    icon_emoji: Optional[str] = Field(default=None, max_length=10)
    sort_order: Optional[int] = None
    is_active: Optional[bool] = None
    content_type: Optional[str] = Field(default=None, max_length=20)


def _slugify(s: str) -> str:
    s = s.lower().strip()
    s = re.sub(r"[^a-z0-9]+", "-", s)
    s = re.sub(r"-+", "-", s).strip("-")
    return s or "category"


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


DEFAULT_CATEGORIES = [
    {"name": "Ebooks", "icon_emoji": "📖", "sort_order": 10, "content_type": "pdf"},
    {"name": "Guided Meditations", "icon_emoji": "🎧", "sort_order": 20, "content_type": "audio"},
    {"name": "Printables & Worksheets", "icon_emoji": "📄", "sort_order": 30, "content_type": "pdf"},
    {"name": "Video Courses", "icon_emoji": "🎥", "sort_order": 40, "content_type": "video"},
]


async def seed_store_categories(db) -> list[str]:
    created: list[str] = []
    now = _now_iso()
    for spec in DEFAULT_CATEGORIES:
        existing = await db.store_categories.find_one({"name": spec["name"]}, {"_id": 0, "id": 1, "content_type": 1})
        if existing:
            # Backfill content_type on already-seeded categories.
            if not existing.get("content_type"):
                await db.store_categories.update_one(
                    {"id": existing["id"]},
                    {"$set": {"content_type": spec["content_type"], "updated_at": now}},
                )
            continue
        cid = f"cat_{uuid.uuid4().hex[:10]}"
        doc = {
            "id": cid,
            "name": spec["name"],
            "slug": _slugify(spec["name"]),
            "icon_emoji": spec.get("icon_emoji"),
            "sort_order": spec["sort_order"],
            "is_active": True,
            "content_type": spec["content_type"],
            "created_at": now,
            "updated_at": now,
        }
        await db.store_categories.insert_one(doc)
        created.append(cid)
    return created


async def ensure_category_indexes(db) -> None:
    await db.store_categories.create_index("id", unique=True)
    await db.store_categories.create_index("slug")
    await db.store_categories.create_index("sort_order")


def build_categories_router(db_getter: Callable[[], Any]) -> APIRouter:
    router = APIRouter(prefix="/store/categories", tags=["store", "categories"])
    _db = db_getter

    @router.get("")
    async def list_categories(include_inactive: bool = False):
        db = _db()
        q: dict = {} if include_inactive else {"is_active": True}
        cats = [c async for c in db.store_categories.find(q, {"_id": 0}).sort([("sort_order", 1), ("name", 1)])]
        return {"categories": cats}

    @router.post("")
    async def create_category(payload: CategoryIn, _admin: dict = Depends(require_owner_admin)):
        db = _db()
        now = _now_iso()
        cid = f"cat_{uuid.uuid4().hex[:10]}"
        doc = {
            "id": cid,
            "name": payload.name.strip(),
            "slug": _slugify(payload.slug or payload.name),
            "icon_emoji": payload.icon_emoji,
            "sort_order": int(payload.sort_order),
            "is_active": bool(payload.is_active),
            "content_type": payload.content_type or "mixed",
            "created_at": now,
            "updated_at": now,
        }
        await db.store_categories.insert_one(doc)
        doc.pop("_id", None)
        return {"category": doc}

    @router.patch("/{category_id}")
    async def update_category(
        category_id: str,
        payload: CategoryPatch,
        _admin: dict = Depends(require_owner_admin),
    ):
        db = _db()
        existing = await db.store_categories.find_one({"id": category_id}, {"_id": 0})
        if not existing:
            raise HTTPException(status_code=404, detail="Category not found")
        updates: dict = {}
        d = payload.model_dump(exclude_none=True)
        if "name" in d:
            updates["name"] = d["name"].strip()
        if "slug" in d:
            updates["slug"] = _slugify(d["slug"])
        elif "name" in d and not existing.get("slug"):
            updates["slug"] = _slugify(d["name"])
        if "icon_emoji" in d:
            updates["icon_emoji"] = d["icon_emoji"]
        if "sort_order" in d:
            updates["sort_order"] = int(d["sort_order"])
        if "is_active" in d:
            updates["is_active"] = bool(d["is_active"])
        if "content_type" in d:
            updates["content_type"] = d["content_type"]
        updates["updated_at"] = _now_iso()
        await db.store_categories.update_one({"id": category_id}, {"$set": updates})
        cat = await db.store_categories.find_one({"id": category_id}, {"_id": 0})
        return {"category": cat}

    @router.delete("/{category_id}")
    async def delete_category(category_id: str, _admin: dict = Depends(require_owner_admin)):
        db = _db()
        existing = await db.store_categories.find_one({"id": category_id}, {"_id": 0})
        if not existing:
            raise HTTPException(status_code=404, detail="Category not found")
        # If any products reference this category, soft-delete (deactivate).
        product_count = await db.store_products.count_documents({"category_id": category_id})
        if product_count > 0:
            await db.store_categories.update_one(
                {"id": category_id},
                {"$set": {"is_active": False, "updated_at": _now_iso()}},
            )
            return {"ok": True, "soft_deleted": True, "product_count": product_count}
        await db.store_categories.delete_one({"id": category_id})
        return {"ok": True, "soft_deleted": False}

    return router
