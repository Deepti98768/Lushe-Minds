"""LUSHE MINDS — Daily Parent Poll.

Preset pool of 15 polls; Deepthi can add a manual override for a specific date.

Poll selection order:
  1. Poll with `active_date == today` and `is_manual_override == true` → wins.
  2. Otherwise: preset pool ordered by `sort_order` → `dayOfYear % len(pool)`.
"""
from __future__ import annotations

import logging
import uuid
from datetime import datetime, timezone
from typing import Any, Callable, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field

from admin_gate import require_owner_admin
from auth import optional_user, require_user

logger = logging.getLogger("lm.polls")


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _today_str() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


def _day_of_year() -> int:
    return datetime.now(timezone.utc).timetuple().tm_yday


POLL_SEED = [
    ("What was your biggest parenting struggle today?", ["Screen Time", "Bedtime Refusal", "Tantrums", "Picky Eating"]),
    ("What time of day feels hardest as a parent?", ["Morning Rush", "School Pickup", "Dinnertime", "Bedtime"]),
    ("Which parenting skill do you want to strengthen?", ["Patience", "Boundaries", "Listening", "Play"]),
    ("What did you do for YOURSELF today?", ["5-min break", "Cup of tea", "Nothing yet", "Deep breath"]),
    ("How's your sleep this week?", ["Great", "OK", "Rough", "Barely any"]),
    ("What emotion did you feel most today?", ["Overwhelmed", "Grateful", "Anxious", "Peaceful"]),
    ("Which meltdown is hardest to handle?", ["Public tantrums", "Bedtime tears", "Sibling fights", "Homework battles"]),
    ("What connects you most with your child?", ["Reading", "Playing", "Cooking", "Cuddles"]),
    ("What's your biggest fear as a parent?", ["Not being enough", "Their future", "Health", "Screen impact"]),
    ("How often do you feel guilty as a parent?", ["Rarely", "Weekly", "Daily", "Constantly"]),
    ("What helps you reset when overwhelmed?", ["Alone time", "Talking to friend", "Music", "Walk"]),
    ("What are you proudest of this week as a parent?", ["Stayed calm", "Set boundary", "Deep talk", "Made time"]),
    ("What's the hardest age you've parented so far?", ["Toddler", "Preschool", "Early school", "Teen"]),
    ("What do you wish you had more of?", ["Sleep", "Patience", "Money", "Time"]),
    ("Which parenting book/podcast helps you most?", ["Positive Discipline", "Whole-Brain Child", "Podcasts", "None yet"]),
]


def _mk_option(label: str) -> dict:
    key = "".join(c for c in label.lower().replace(" ", "_") if c.isalnum() or c == "_")[:32]
    return {"key": key, "label": label}


class PollIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    question: str = Field(min_length=1, max_length=300)
    options: list[dict] = Field(min_length=2, max_length=6)
    is_manual_override: bool = False
    active_date: Optional[str] = None  # YYYY-MM-DD
    sort_order: int = 100
    is_active: bool = True


class PollPatch(BaseModel):
    model_config = ConfigDict(extra="ignore")
    question: Optional[str] = Field(default=None, max_length=300)
    options: Optional[list[dict]] = None
    is_manual_override: Optional[bool] = None
    active_date: Optional[str] = None
    sort_order: Optional[int] = None
    is_active: Optional[bool] = None


class VoteIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    option_key: str = Field(min_length=1, max_length=32)


async def ensure_poll_indexes(db) -> None:
    await db.daily_polls.create_index("sort_order")
    await db.daily_polls.create_index("active_date")
    await db.poll_votes.create_index([("poll_id", 1), ("user_id", 1)], unique=True)


async def seed_polls(db) -> list[str]:
    created: list[str] = []
    for i, (question, labels) in enumerate(POLL_SEED):
        existing = await db.daily_polls.find_one({"question": question}, {"_id": 0, "id": 1})
        if existing:
            continue
        pid = f"poll_{uuid.uuid4().hex[:10]}"
        doc = {
            "id": pid,
            "question": question,
            "options": [_mk_option(x) for x in labels],
            "is_manual_override": False,
            "active_date": None,
            "sort_order": (i + 1) * 10,
            "is_active": True,
            "created_at": _now(),
            "updated_at": _now(),
        }
        await db.daily_polls.insert_one(doc)
        created.append(pid)
    return created


async def _tally(db, poll_id: str, poll_options: list[dict]) -> dict:
    """Return {option_key: {count, percentage}} — always includes every option."""
    total = 0
    counts: dict[str, int] = {opt["key"]: 0 for opt in poll_options}
    async for v in db.poll_votes.find({"poll_id": poll_id}, {"_id": 0, "option_key": 1}):
        k = v.get("option_key")
        if k in counts:
            counts[k] += 1
            total += 1
    results: dict[str, dict] = {}
    for k, c in counts.items():
        pct = round((c / total) * 100) if total else 0
        results[k] = {"count": c, "percentage": pct}
    return {"results": results, "total_votes": total}


async def _pick_todays_poll(db) -> Optional[dict]:
    today = _today_str()
    override = await db.daily_polls.find_one(
        {"is_manual_override": True, "active_date": today, "is_active": True},
        {"_id": 0},
    )
    if override:
        return override
    pool = [
        p async for p in db.daily_polls.find(
            {"is_active": True, "is_manual_override": {"$ne": True}}, {"_id": 0}
        ).sort("sort_order", 1)
    ]
    if not pool:
        return None
    return pool[_day_of_year() % len(pool)]


def build_polls_router(db_getter: Callable[[], Any]) -> APIRouter:
    router = APIRouter(prefix="/polls", tags=["parenting"])
    _db = db_getter

    @router.get("/today")
    async def get_today(user: Optional[dict] = Depends(optional_user)):
        db = _db()
        poll = await _pick_todays_poll(db)
        if not poll:
            return {"poll": None}
        user_vote: Optional[str] = None
        show_results = False
        if user:
            existing = await db.poll_votes.find_one(
                {"poll_id": poll["id"], "user_id": user["id"]}, {"_id": 0, "option_key": 1}
            )
            if existing:
                user_vote = existing["option_key"]
                show_results = True
        payload: dict[str, Any] = {"poll": poll, "user_vote": user_vote}
        if show_results:
            payload.update(await _tally(db, poll["id"], poll["options"]))
        return payload

    @router.post("/{poll_id}/vote")
    async def vote(poll_id: str, payload: VoteIn, user: dict = Depends(require_user)):
        db = _db()
        poll = await db.daily_polls.find_one({"id": poll_id}, {"_id": 0})
        if not poll:
            raise HTTPException(status_code=404, detail="Poll not found")
        valid_keys = {opt["key"] for opt in poll.get("options", [])}
        if payload.option_key not in valid_keys:
            raise HTTPException(status_code=400, detail="Invalid option")
        existing = await db.poll_votes.find_one(
            {"poll_id": poll_id, "user_id": user["id"]}, {"_id": 0, "option_key": 1}
        )
        if existing:
            user_vote = existing["option_key"]
        else:
            await db.poll_votes.insert_one(
                {
                    "poll_id": poll_id,
                    "user_id": user["id"],
                    "option_key": payload.option_key,
                    "voted_at": _now(),
                }
            )
            user_vote = payload.option_key
        tally = await _tally(db, poll_id, poll["options"])
        return {"poll": poll, "user_vote": user_vote, **tally}

    @router.get("/admin/list")
    async def admin_list(_admin: dict = Depends(require_owner_admin)):
        cur = _db().daily_polls.find({}, {"_id": 0}).sort("sort_order", 1)
        return {"polls": [d async for d in cur]}

    @router.post("")
    async def create_poll(payload: PollIn, _admin: dict = Depends(require_owner_admin)):
        normed: list[dict] = []
        for opt in payload.options:
            label = str(opt.get("label") or "").strip()
            key = str(opt.get("key") or "").strip() or _mk_option(label)["key"]
            if not label:
                raise HTTPException(status_code=400, detail="Every option needs a label")
            normed.append({"key": key, "label": label})
        pid = f"poll_{uuid.uuid4().hex[:10]}"
        doc = {
            "id": pid,
            "question": payload.question.strip(),
            "options": normed,
            "is_manual_override": bool(payload.is_manual_override),
            "active_date": (payload.active_date or None),
            "sort_order": payload.sort_order,
            "is_active": bool(payload.is_active),
            "created_at": _now(),
            "updated_at": _now(),
        }
        await _db().daily_polls.insert_one(dict(doc))
        return {"poll": {k: v for k, v in doc.items() if k != "_id"}}

    @router.patch("/{poll_id}")
    async def update_poll(poll_id: str, payload: PollPatch, _admin: dict = Depends(require_owner_admin)):
        updates = {k: v for k, v in payload.model_dump(exclude_unset=True).items() if v is not None}
        if "options" in updates:
            normed = []
            for opt in updates["options"]:
                label = str(opt.get("label") or "").strip()
                key = str(opt.get("key") or "").strip() or _mk_option(label)["key"]
                if not label:
                    raise HTTPException(status_code=400, detail="Every option needs a label")
                normed.append({"key": key, "label": label})
            updates["options"] = normed
        if not updates:
            raise HTTPException(status_code=400, detail="No changes")
        updates["updated_at"] = _now()
        res = await _db().daily_polls.update_one({"id": poll_id}, {"$set": updates})
        if not res.matched_count:
            raise HTTPException(status_code=404, detail="Not found")
        doc = await _db().daily_polls.find_one({"id": poll_id}, {"_id": 0})
        return {"poll": doc}

    @router.delete("/{poll_id}")
    async def delete_poll(poll_id: str, _admin: dict = Depends(require_owner_admin)):
        res = await _db().daily_polls.update_one(
            {"id": poll_id}, {"$set": {"is_active": False, "updated_at": _now()}}
        )
        if not res.matched_count:
            raise HTTPException(status_code=404, detail="Not found")
        return {"ok": True}

    return router
