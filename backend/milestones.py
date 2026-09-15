"""LUSHE MINDS — Child Milestone Checklist.

Collection: `milestones`
Each doc = one milestone in a bracket (toddlers / early / preteens / teens),
tagged with a category that drives the SUGGESTED NEXT STEPS rotation on
the client.

Public GET, admin (Deepthi) writes.
"""
from __future__ import annotations

import logging
import uuid
from datetime import datetime, timezone
from typing import Any, Callable, Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field

from admin_gate import require_owner_admin

logger = logging.getLogger("lm.milestones")

BRACKETS = {"toddlers", "early", "preteens", "teens"}
CATEGORIES = {"motor", "language", "social", "emotional", "cognitive", "independence"}

Category = Literal["motor", "language", "social", "emotional", "cognitive", "independence"]


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


# Seed data — verbatim from current hardcoded MILESTONES in
# /app/mobile/app/parents/milestones.tsx. Category assignments preserved
# exactly (drives the suggestion rotation logic).
MILESTONES_SEED: dict[str, list[tuple[str, Category]]] = {
    "toddlers": [
        ("Uses 2-3 word phrases meaningfully", "language"),
        ("Can name basic emotions (\"happy\", \"sad\", \"angry\")", "emotional"),
        ("Tolerates brief separation from parent", "social"),
        ("Engages in pretend play", "cognitive"),
        ("Follows simple 2-step instructions", "cognitive"),
        ("Shows empathy (comforts a crying friend/sibling)", "social"),
        ("Recovers from a tantrum within ~15 minutes", "emotional"),
        ("Sleeps mostly through the night", "independence"),
    ],
    "early": [
        ("Can describe their day with 2-3 sentences", "language"),
        ("Manages small frustrations without a full meltdown", "emotional"),
        ("Has 1-2 friendships they choose", "social"),
        ("Follows classroom rules most days", "social"),
        ("Reads or attempts to read familiar words", "cognitive"),
        ("Can wait their turn in games or conversation", "social"),
        ("Recognises when they need help and asks for it", "independence"),
    ],
    "preteens": [
        ("Shares feelings with at least one trusted adult", "emotional"),
        ("Handles disagreements with words, not fists", "social"),
        ("Can plan and finish a small task independently", "independence"),
        ("Shows interest in something outside home (hobby/sport/art)", "cognitive"),
        ("Understands consequences of their choices", "cognitive"),
        ("Manages phone / screens with some self-regulation", "independence"),
        ("Starts to think about fairness and identity", "emotional"),
    ],
    "teens": [
        ("Comfortable saying \"no\" to peers when needed", "social"),
        ("Manages sleep, food, and study with some autonomy", "independence"),
        ("Has at least one adult (not parent) they trust", "social"),
        ("Handles a setback without withdrawing for long", "emotional"),
        ("Communicates about big feelings, even briefly", "emotional"),
        ("Shows curiosity about their future self", "cognitive"),
        ("Understands consent and healthy boundaries", "independence"),
    ],
}


class MilestoneIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    bracket_key: str = Field(min_length=1, max_length=32)
    text: str = Field(min_length=1, max_length=500)
    category: Category
    order: int = 100
    is_active: bool = True


class MilestonePatch(BaseModel):
    model_config = ConfigDict(extra="ignore")
    bracket_key: Optional[str] = Field(default=None, max_length=32)
    text: Optional[str] = Field(default=None, max_length=500)
    category: Optional[Category] = None
    order: Optional[int] = None
    is_active: Optional[bool] = None


async def ensure_milestone_indexes(db) -> None:
    await db.milestones.create_index([("bracket_key", 1), ("order", 1)])


async def seed_milestones(db) -> list[str]:
    """Idempotent: only seeds if collection is empty."""
    existing = await db.milestones.estimated_document_count()
    if existing:
        return []
    created: list[str] = []
    for bracket, items in MILESTONES_SEED.items():
        for i, (text, category) in enumerate(items):
            mid = f"mile_{uuid.uuid4().hex[:10]}"
            await db.milestones.insert_one(
                {
                    "id": mid,
                    "bracket_key": bracket,
                    "text": text,
                    "category": category,
                    "order": (i + 1) * 10,
                    "is_active": True,
                    "created_at": _now(),
                    "updated_at": _now(),
                }
            )
            created.append(mid)
    return created


def build_milestones_router(db_getter: Callable[[], Any]) -> APIRouter:
    router = APIRouter(prefix="/milestones", tags=["parenting"])
    _db = db_getter

    @router.get("")
    async def list_milestones(bracket: Optional[str] = Query(None)):
        q: dict[str, Any] = {"is_active": True}
        if bracket:
            q["bracket_key"] = bracket
        cur = _db().milestones.find(q, {"_id": 0}).sort([("bracket_key", 1), ("order", 1)])
        return {"milestones": [d async for d in cur]}

    @router.get("/by-bracket/{bracket_key}")
    async def list_by_bracket(bracket_key: str):
        if bracket_key not in BRACKETS:
            raise HTTPException(status_code=400, detail=f"bracket_key must be one of {sorted(BRACKETS)}")
        cur = _db().milestones.find(
            {"is_active": True, "bracket_key": bracket_key}, {"_id": 0}
        ).sort("order", 1)
        return {"milestones": [d async for d in cur]}

    @router.get("/admin")
    async def admin_list(_admin: dict = Depends(require_owner_admin)):
        cur = _db().milestones.find({}, {"_id": 0}).sort([("bracket_key", 1), ("order", 1)])
        return {"milestones": [d async for d in cur]}

    @router.post("")
    async def create_milestone(payload: MilestoneIn, _admin: dict = Depends(require_owner_admin)):
        if payload.bracket_key not in BRACKETS:
            raise HTTPException(status_code=400, detail=f"bracket_key must be one of {sorted(BRACKETS)}")
        if payload.category not in CATEGORIES:
            raise HTTPException(status_code=400, detail=f"category must be one of {sorted(CATEGORIES)}")
        mid = f"mile_{uuid.uuid4().hex[:10]}"
        doc = {"id": mid, **payload.model_dump(), "created_at": _now(), "updated_at": _now()}
        await _db().milestones.insert_one(dict(doc))
        return {"milestone": {k: v for k, v in doc.items() if k != "_id"}}

    @router.patch("/{mid}")
    async def update_milestone(
        mid: str, payload: MilestonePatch, _admin: dict = Depends(require_owner_admin)
    ):
        updates = {k: v for k, v in payload.model_dump(exclude_unset=True).items() if v is not None}
        if "bracket_key" in updates and updates["bracket_key"] not in BRACKETS:
            raise HTTPException(status_code=400, detail=f"bracket_key must be one of {sorted(BRACKETS)}")
        if "category" in updates and updates["category"] not in CATEGORIES:
            raise HTTPException(status_code=400, detail=f"category must be one of {sorted(CATEGORIES)}")
        if not updates:
            raise HTTPException(status_code=400, detail="No changes")
        updates["updated_at"] = _now()
        res = await _db().milestones.update_one({"id": mid}, {"$set": updates})
        if not res.matched_count:
            raise HTTPException(status_code=404, detail="Not found")
        doc = await _db().milestones.find_one({"id": mid}, {"_id": 0})
        return {"milestone": doc}

    @router.delete("/{mid}")
    async def delete_milestone(mid: str, _admin: dict = Depends(require_owner_admin)):
        res = await _db().milestones.update_one(
            {"id": mid}, {"$set": {"is_active": False, "updated_at": _now()}}
        )
        if not res.matched_count:
            raise HTTPException(status_code=404, detail="Not found")
        return {"ok": True}

    return router
