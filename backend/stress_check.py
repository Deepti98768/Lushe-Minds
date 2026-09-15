"""LUSHE MINDS — Parenting Stress Check questions.

Collection: `stress_check_questions`
Each doc = one question with a `scoring` flag (standard vs reversed).
Options (Never/Rarely/Sometimes/Often/Every day) are rendered on the
client with scores 0..4 or 4..0 based on scoring.

Public GET, admin (Deepthi) writes.
"""
from __future__ import annotations

import logging
import uuid
from datetime import datetime, timezone
from typing import Any, Callable, Literal, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field

from admin_gate import require_owner_admin

logger = logging.getLogger("lm.stress_check")

Scoring = Literal["standard", "reversed"]


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


# Seed data — verbatim from current hardcoded QUESTION_POOL in
# /app/mobile/app/parents/stress-check.tsx
STRESS_CHECK_SEED: list[tuple[str, Scoring]] = [
    ("In the past week, how often did you feel overwhelmed by your child's behavior?", "standard"),
    ("How often did you lose patience or raise your voice with your child?", "standard"),
    ("Did you feel emotionally drained at the end of most days?", "standard"),
    ("Did you find yourself enjoying small parenting moments?", "reversed"),
    ("Did you feel supported by your partner or family?", "reversed"),
    ("Did you sleep at least 6 hours most nights?", "reversed"),
    ("Did screen time or homework battles leave you exhausted?", "standard"),
    ("Did you have a moment just for yourself this week?", "reversed"),
    ("Did you feel guilt about your parenting?", "standard"),
    ("Did your child's meltdown feel disproportionate to the trigger?", "standard"),
    ("Did you snap at your partner or family over parenting stress?", "standard"),
    ("Did you connect meaningfully with your child today?", "reversed"),
    ("Did you feel resentful of the demands of parenting?", "standard"),
    ("Did you enjoy a full meal without interruption?", "reversed"),
    ("Did small daily tasks feel harder than usual?", "standard"),
    ("Did you laugh out loud with your child?", "reversed"),
    ("Did you feel isolated or lonely as a parent?", "standard"),
    ("Did you have time to move your body (walk, stretch, exercise)?", "reversed"),
    ("Did bedtime routines feel like a battle?", "standard"),
    ("Did you feel proud of a small parenting choice you made?", "reversed"),
    ("Did you find yourself scrolling to numb out at night?", "standard"),
    ("Did you ask for help when you needed it?", "reversed"),
    ("Did you feel like you were on autopilot most of the week?", "standard"),
    ("Did you notice a moment of pure joy with your child?", "reversed"),
    ("Did you compare yourself to other parents (online or in person)?", "standard"),
    ("Did you eat regular meals during the day?", "reversed"),
    ("Did your child's behaviour feel like a reflection of your worth?", "standard"),
    ("Did you make space to talk with your partner (or a trusted friend)?", "reversed"),
    ("Did you feel a knot in your chest when you thought about tomorrow?", "standard"),
    ("Did you catch yourself using kind, warm words with your child?", "reversed"),
]


class StressQuestionIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    question_text: str = Field(min_length=1, max_length=400)
    scoring: Scoring = "standard"
    order: int = 100
    is_active: bool = True


class StressQuestionPatch(BaseModel):
    model_config = ConfigDict(extra="ignore")
    question_text: Optional[str] = Field(default=None, max_length=400)
    scoring: Optional[Scoring] = None
    order: Optional[int] = None
    is_active: Optional[bool] = None


async def ensure_stress_check_indexes(db) -> None:
    await db.stress_check_questions.create_index("order")


async def seed_stress_check_questions(db) -> list[str]:
    """Idempotent: only seeds if collection is empty."""
    existing = await db.stress_check_questions.estimated_document_count()
    if existing:
        return []
    created: list[str] = []
    for i, (text, scoring) in enumerate(STRESS_CHECK_SEED):
        qid = f"stress_{uuid.uuid4().hex[:10]}"
        await db.stress_check_questions.insert_one(
            {
                "id": qid,
                "question_text": text,
                "scoring": scoring,
                "order": (i + 1) * 10,
                "is_active": True,
                "created_at": _now(),
                "updated_at": _now(),
            }
        )
        created.append(qid)
    return created


def build_stress_check_router(db_getter: Callable[[], Any]) -> APIRouter:
    router = APIRouter(prefix="/stress-check", tags=["parenting"])
    _db = db_getter

    @router.get("/questions")
    async def list_questions():
        cur = _db().stress_check_questions.find({"is_active": True}, {"_id": 0}).sort("order", 1)
        return {"questions": [d async for d in cur]}

    @router.get("/admin/questions")
    async def admin_list(_admin: dict = Depends(require_owner_admin)):
        cur = _db().stress_check_questions.find({}, {"_id": 0}).sort("order", 1)
        return {"questions": [d async for d in cur]}

    @router.post("/questions")
    async def create_question(payload: StressQuestionIn, _admin: dict = Depends(require_owner_admin)):
        qid = f"stress_{uuid.uuid4().hex[:10]}"
        doc = {"id": qid, **payload.model_dump(), "created_at": _now(), "updated_at": _now()}
        await _db().stress_check_questions.insert_one(dict(doc))
        return {"question": {k: v for k, v in doc.items() if k != "_id"}}

    @router.patch("/questions/{qid}")
    async def update_question(
        qid: str, payload: StressQuestionPatch, _admin: dict = Depends(require_owner_admin)
    ):
        updates = {k: v for k, v in payload.model_dump(exclude_unset=True).items() if v is not None}
        if not updates:
            raise HTTPException(status_code=400, detail="No changes")
        updates["updated_at"] = _now()
        res = await _db().stress_check_questions.update_one({"id": qid}, {"$set": updates})
        if not res.matched_count:
            raise HTTPException(status_code=404, detail="Not found")
        doc = await _db().stress_check_questions.find_one({"id": qid}, {"_id": 0})
        return {"question": doc}

    @router.delete("/questions/{qid}")
    async def delete_question(qid: str, _admin: dict = Depends(require_owner_admin)):
        res = await _db().stress_check_questions.update_one(
            {"id": qid}, {"$set": {"is_active": False, "updated_at": _now()}}
        )
        if not res.matched_count:
            raise HTTPException(status_code=404, detail="Not found")
        return {"ok": True}

    return router
