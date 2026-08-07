"""LUSHE MINDS — Simple ordered-list collections.

Two flavours living in one file (identical CRUD pattern):
  - SOS scripts (`sos_scripts`)
  - Parenting reflections (`parenting_reflections`) with optional daily private log

Public read endpoints, admin (Deepthi) writes.
"""
from __future__ import annotations

import logging
import uuid
from datetime import datetime, timezone
from typing import Any, Callable, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field

from admin_gate import require_owner_admin
from auth import require_user

logger = logging.getLogger("lm.simple_lists")


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _today_str() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


def _day_of_year() -> int:
    return datetime.now(timezone.utc).timetuple().tm_yday


# ================= SOS Scripts =================

SOS_SEED = [
    {
        "title": "10-Second Reset",
        "script_text": "Take a slow breath. Kneel to their eye level. Softly say: \"I see you have big feelings right now. I'm here.\"",
    },
    {
        "title": "Screen-Time Transition",
        "script_text": "Give a 5-min warning: \"Two more minutes, then we turn it off and do X together.\" Follow through calmly.",
    },
    {
        "title": "Name It to Tame It",
        "script_text": "Label the emotion for them: \"You feel frustrated because your tower fell down. That's a big feeling.\" Naming lowers the intensity.",
    },
    {
        "title": "The Elephant Breath",
        "script_text": "When words fail, offer a physical anchor: \"Let's take three big elephant breaths together.\" Model it — big inhale, arms up like a trunk, slow exhale, arms down.",
    },
    {
        "title": "Safe Space Pause",
        "script_text": "Offer a calming corner without pressure: \"Would you like to sit with me on the cozy chair for a minute?\" Proximity, not punishment.",
    },
    {
        "title": "The Reconnect",
        "script_text": "After the storm passes, wrap them in a hug and say: \"That was hard. I love you. We got through it together.\" Repair matters more than the meltdown.",
    },
]


class SosIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    title: str = Field(min_length=1, max_length=140)
    script_text: str = Field(min_length=1, max_length=2000)
    order: int = 100
    is_active: bool = True


class SosPatch(BaseModel):
    model_config = ConfigDict(extra="ignore")
    title: Optional[str] = Field(default=None, max_length=140)
    script_text: Optional[str] = Field(default=None, max_length=2000)
    order: Optional[int] = None
    is_active: Optional[bool] = None


async def seed_sos_scripts(db) -> list[str]:
    created: list[str] = []
    for i, spec in enumerate(SOS_SEED):
        existing = await db.sos_scripts.find_one({"title": spec["title"]}, {"_id": 0, "id": 1})
        if existing:
            continue
        sid = f"sos_{uuid.uuid4().hex[:10]}"
        doc = {
            "id": sid,
            "title": spec["title"],
            "script_text": spec["script_text"],
            "order": (i + 1) * 10,
            "is_active": True,
            "updated_at": _now(),
        }
        await db.sos_scripts.insert_one(doc)
        created.append(sid)
    return created


def build_sos_router(db_getter: Callable[[], Any]) -> APIRouter:
    router = APIRouter(prefix="/sos-scripts", tags=["parenting"])
    _db = db_getter

    @router.get("")
    async def list_scripts():
        cur = _db().sos_scripts.find({"is_active": True}, {"_id": 0}).sort("order", 1)
        return {"scripts": [d async for d in cur]}

    @router.get("/admin")
    async def admin_list(_admin: dict = Depends(require_owner_admin)):
        cur = _db().sos_scripts.find({}, {"_id": 0}).sort("order", 1)
        return {"scripts": [d async for d in cur]}

    @router.post("")
    async def create_script(payload: SosIn, _admin: dict = Depends(require_owner_admin)):
        sid = f"sos_{uuid.uuid4().hex[:10]}"
        doc = {"id": sid, **payload.model_dump(), "updated_at": _now()}
        await _db().sos_scripts.insert_one(dict(doc))
        return {"script": {k: v for k, v in doc.items() if k != "_id"}}

    @router.patch("/{sid}")
    async def update_script(sid: str, payload: SosPatch, _admin: dict = Depends(require_owner_admin)):
        updates = {k: v for k, v in payload.model_dump(exclude_unset=True).items() if v is not None}
        if not updates:
            raise HTTPException(status_code=400, detail="No changes")
        updates["updated_at"] = _now()
        res = await _db().sos_scripts.update_one({"id": sid}, {"$set": updates})
        if not res.matched_count:
            raise HTTPException(status_code=404, detail="Not found")
        doc = await _db().sos_scripts.find_one({"id": sid}, {"_id": 0})
        return {"script": doc}

    @router.delete("/{sid}")
    async def delete_script(sid: str, _admin: dict = Depends(require_owner_admin)):
        # Soft delete
        res = await _db().sos_scripts.update_one(
            {"id": sid}, {"$set": {"is_active": False, "updated_at": _now()}}
        )
        if not res.matched_count:
            raise HTTPException(status_code=404, detail="Not found")
        return {"ok": True}

    return router


# ================= Parenting Reflections =================

REFLECTIONS_SEED = [
    "Name one thing your child did well today.",
    "What made you smile as a parent today?",
    "When did you feel most connected to your child today?",
    "What did your child teach YOU today?",
    "What's one small parenting win from this week?",
    "What emotion did you handle well today?",
    "When did you show up as the parent you want to be today?",
    "What did you notice about your child's growth this week?",
    "What's one thing you'd do differently tomorrow, without guilt?",
    "Who or what supported you as a parent this week?",
    "What made your child laugh today?",
    "When did you slow down and truly listen today?",
    "What's one boundary you held that served your family today?",
    "What phrase from your childhood do you want to unlearn?",
    "What phrase do you want your child to remember from you?",
    "How did you take care of yourself today, even briefly?",
    "What did you forgive yourself for this week?",
    "What tiny ritual brings your family joy?",
    "What did your child's imagination surprise you with lately?",
    "When did you pause instead of react today?",
    "What's one strength your child is developing right now?",
    "What made you proud of your parenting today?",
    "What need of yours got met today?",
    "What need of yours went unmet today?",
    "When did you truly play with your child recently?",
    "What are you learning about being a parent this month?",
    "What made bedtime feel warm this week?",
    "What conversation with your child do you cherish?",
    "When did you feel calm in a chaotic moment?",
    "What are you grateful for as a parent, right now?",
]


class ReflectionIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    prompt: str = Field(min_length=1, max_length=400)
    order: int = 100
    is_active: bool = True


class ReflectionPatch(BaseModel):
    model_config = ConfigDict(extra="ignore")
    prompt: Optional[str] = Field(default=None, max_length=400)
    order: Optional[int] = None
    is_active: Optional[bool] = None


class ReflectionLogIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    prompt_id: str
    text: str = Field(min_length=1, max_length=4000)


async def seed_reflections(db) -> list[str]:
    created: list[str] = []
    for i, prompt in enumerate(REFLECTIONS_SEED):
        existing = await db.parenting_reflections.find_one({"prompt": prompt}, {"_id": 0, "id": 1})
        if existing:
            continue
        rid = f"refl_{uuid.uuid4().hex[:10]}"
        await db.parenting_reflections.insert_one(
            {"id": rid, "prompt": prompt, "order": (i + 1) * 10, "is_active": True, "updated_at": _now()}
        )
        created.append(rid)
    return created


async def ensure_reflection_indexes(db) -> None:
    await db.parenting_reflections.create_index("order")
    await db.reflection_logs.create_index([("user_id", 1), ("date", 1)], unique=True)
    await db.sos_scripts.create_index("order")


def build_reflections_router(db_getter: Callable[[], Any]) -> APIRouter:
    router = APIRouter(prefix="/reflections", tags=["parenting"])
    _db = db_getter

    @router.get("/today")
    async def get_today():
        db = _db()
        pool = [
            r async for r in db.parenting_reflections.find(
                {"is_active": True}, {"_id": 0}
            ).sort("order", 1)
        ]
        if not pool:
            raise HTTPException(status_code=404, detail="No reflections available")
        idx = _day_of_year() % len(pool)
        return {"reflection": pool[idx], "date": _today_str()}

    @router.post("/log")
    async def log_reflection(payload: ReflectionLogIn, user: dict = Depends(require_user)):
        today = _today_str()
        doc = {
            "user_id": user["id"],
            "date": today,
            "prompt_id": payload.prompt_id,
            "text": payload.text.strip(),
            "created_at": _now(),
        }
        # Upsert to enforce one-per-day-per-user.
        await _db().reflection_logs.update_one(
            {"user_id": user["id"], "date": today},
            {"$set": doc},
            upsert=True,
        )
        return {"ok": True, "date": today}

    @router.get("/log/today")
    async def get_today_log(user: dict = Depends(require_user)):
        today = _today_str()
        log = await _db().reflection_logs.find_one(
            {"user_id": user["id"], "date": today}, {"_id": 0}
        )
        return {"log": log}

    @router.get("/admin")
    async def admin_list(_admin: dict = Depends(require_owner_admin)):
        cur = _db().parenting_reflections.find({}, {"_id": 0}).sort("order", 1)
        return {"reflections": [d async for d in cur]}

    @router.post("")
    async def create_reflection(payload: ReflectionIn, _admin: dict = Depends(require_owner_admin)):
        rid = f"refl_{uuid.uuid4().hex[:10]}"
        doc = {"id": rid, **payload.model_dump(), "updated_at": _now()}
        await _db().parenting_reflections.insert_one(dict(doc))
        return {"reflection": {k: v for k, v in doc.items() if k != "_id"}}

    @router.patch("/{rid}")
    async def update_reflection(rid: str, payload: ReflectionPatch, _admin: dict = Depends(require_owner_admin)):
        updates = {k: v for k, v in payload.model_dump(exclude_unset=True).items() if v is not None}
        if not updates:
            raise HTTPException(status_code=400, detail="No changes")
        updates["updated_at"] = _now()
        res = await _db().parenting_reflections.update_one({"id": rid}, {"$set": updates})
        if not res.matched_count:
            raise HTTPException(status_code=404, detail="Not found")
        doc = await _db().parenting_reflections.find_one({"id": rid}, {"_id": 0})
        return {"reflection": doc}

    @router.delete("/{rid}")
    async def delete_reflection(rid: str, _admin: dict = Depends(require_owner_admin)):
        res = await _db().parenting_reflections.update_one(
            {"id": rid}, {"$set": {"is_active": False, "updated_at": _now()}}
        )
        if not res.matched_count:
            raise HTTPException(status_code=404, detail="Not found")
        return {"ok": True}

    return router


# Unused import guard (keep Query even if not referenced directly)
_ = Query
