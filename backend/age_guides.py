"""LUSHE MINDS — Age-Based Behavior Guides.

Collection: `age_guides`
Each doc = one tip in a bracket (toddlers / early / preteens / teens).
Public GET, admin (Deepthi) writes.
"""
from __future__ import annotations

import logging
import uuid
from datetime import datetime, timezone
from typing import Any, Callable, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field

from admin_gate import require_owner_admin

logger = logging.getLogger("lm.age_guides")

BRACKETS = {"toddlers", "early", "preteens", "teens"}


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


# Seed data — verbatim from the current hardcoded content in
# /app/mobile/app/parents/age-guides.tsx. Migrating without paraphrasing.
AGE_GUIDES_SEED: dict[str, list[str]] = {
    "toddlers": [
        "🧠 Big feelings, small brain: tantrums are their nervous system, not their character.",
        "🫂 Connect before you correct, a 10-second hug rewires resistance.",
        "🎨 Redirect, don\u2019t reason: distraction works far better than logic at this age.",
        "🧸 Predictable routines are more soothing than perfect words.",
        "🗣️ Narrate their feelings: \u201CYou\u2019re sad the toy is gone\u201D helps their brain learn to name them.",
        "⏱️ Give a 2-minute warning before transitions, surprise is what triggers most meltdowns.",
        "🎶 Song beats a scolding: turning brushing teeth into a jingle is a cooperation hack.",
        "🌡️ Hunger, sleep, thirst, check the body first, then the behaviour.",
        "👀 Get eye-level: kneel down before asking or correcting.",
        "🤲 Offer two acceptable choices (\u201Cred cup or blue cup?\u201D) to protect their autonomy.",
        "📵 Screens over-stimulate the toddler brain fast. Short bursts, not marathons.",
        "💤 Overtired = more tantrums. Guard sleep like it\u2019s a superpower.",
        "🎢 Emotions rise like waves and pass. Your calm is their anchor.",
        "🛁 Add a \u201Ccalm-down corner\u201D with pillows and books, not a punishment spot.",
        "💗 Roughhousing (with rules) releases stress and builds trust.",
        "🧺 Include them in small chores. They love to help; competence builds later.",
        "🪞 They copy your tone before your words. Model the voice you want to hear back.",
        "🌈 Feelings are not naughty. Behaviours can be. Separate the two out loud.",
        "📖 Read the same book 20 times. Repetition = safety = language.",
        "🤗 A hug can regulate a toddler faster than any lecture.",
        "🧊 If they\u2019re hitting, hold their hands gently and say \u201CI won\u2019t let you hit.\u201D",
        "🎯 Praise the effort (\u201CYou tried!\u201D) more than the outcome (\u201CGood job\u201D).",
        "💬 Keep instructions to 5 words or fewer when they\u2019re upset.",
    ],
    "early": [
        "📚 Curiosity is regulation: turn \u201Cwhy?\u201D questions into shared exploration.",
        "⏳ They can wait for something they choose; less so for what\u2019s imposed.",
        "🎭 Watch for the feeling behind the behavior, anger often masks fear.",
        "⭐ Praise the effort, not the label (\u201Cyou worked hard\u201D beats \u201Cyou\u2019re so smart\u201D).",
        "🤝 Include them in small decisions, it builds ownership over cooperation.",
        "📝 Write a simple morning checklist together. Autonomy > nagging.",
        "🧩 Board games teach turn-taking, losing gracefully, and honest talk.",
        "💬 The car ride is a magical listening zone, no eye contact, less pressure.",
        "🥪 Involve them in cooking. Kids who cook, eat.",
        "🎨 Give them time for unstructured, boring play. That\u2019s where creativity lives.",
        "🏫 Ask \u201Ctell me one funny thing that happened\u201D instead of \u201Chow was school\u201D.",
        "📵 Screens right before bed disrupt melatonin. Aim for 60 minutes screen-free before sleep.",
        "💤 9-11 hours of sleep is still developmentally essential at this age.",
        "🎧 Music is a mood regulator. Build a family calm-down playlist.",
        "👥 Peer approval starts to matter. Stay curious about their friend dynamics.",
        "🌱 Let them fail small things, homework mistakes, spilled milk. Recovery is the lesson.",
        "🧑\u200d🎓 Homework battles are usually about connection, not the content.",
        "💌 Little notes in their lunchbox land as pure love.",
        "🐣 Give them a small responsibility they own, a plant, a pet chore, laundry.",
        "📖 Read together even after they can read alone. It stays magical for a while.",
        "🤔 Ask \u201Cwhat do you think?\u201D before offering your opinion.",
        "🧘 Teach a 3-breath reset. Kids this age love a physical calming ritual.",
        "💗 Physical affection is still huge. Don\u2019t assume they\u2019re \u201Ctoo old for hugs.\u201D",
    ],
    "preteens": [
        "🫧 Emotional privacy matters, ask \u201Cwant a listener or a fixer?\u201D before advising.",
        "🌱 They pull away because they\u2019re growing, not rejecting you.",
        "🚪 A closed door isn\u2019t rejection, it\u2019s a request for space, honored is love.",
        "📱 Boundaries around tech land better when you use them alongside them.",
        "💬 The car ride is a magical listening zone, no eye contact, less pressure.",
        "🧠 Their prefrontal cortex is a construction zone. Impulse ≠ intent.",
        "👥 Belonging is oxygen. Never mock their friendships or crushes.",
        "🎯 Focus on the pattern, not each incident. Nagging drives disconnection.",
        "🕰️ Sleep is regressing, insist on device-free bedrooms at night.",
        "🧴 Bodies are changing. Answer their questions like it\u2019s a normal Wednesday.",
        "📚 Advocate for their teachers privately; represent them fairly at home.",
        "💗 Repair after conflict. \u201CI\u2019m sorry I raised my voice\u201D is a masterclass.",
        "🎧 Ask about their music. Really listen to a song they love.",
        "💭 Journalling can be a private outlet. Gift them a nice notebook.",
        "🎭 Big emotions often show up as sarcasm. Look past the tone.",
        "🍔 They eat like small athletes. Keep protein and fruit easy to grab.",
        "🧭 Values > rules. Talk out loud about why your family does what it does.",
        "🪞 They\u2019re watching how you treat yourself. Speak kindly about your body.",
        "🕹️ Game with them once a week. Play is a stealth conversation zone.",
        "🌍 Their world is bigger than school. Ask about the world, not just the marks.",
        "🚫 Never tease them about crushes or bodies. Trust is fragile at this age.",
        "💤 Overwhelm = shorter fuse. Watch the sleep, food, and phone diet.",
    ],
    "teens": [
        "🌉 Connection > correction. Curiosity > control.",
        "🎧 Meet them in their world (music, games) before asking them into yours.",
        "🕰️ Their brains fully mature at 25, short attention spans are biology, not defiance.",
        "🗣️ Listen without solving. Sometimes they just need to think out loud.",
        "🌊 Trust and autonomy grow together, offer more of both, in small steps.",
        "🤝 Negotiate rules together where you can. Ownership drives compliance.",
        "🚪 Their room is their sanctuary. Knock, always.",
        "📱 Model your own phone boundaries, they read the room, not the rulebook.",
        "💗 One safe, non-judgmental adult can change the trajectory of a teen\u2019s life.",
        "💬 Text them mid-day sometimes. Low-pressure warmth lands well.",
        "🥗 Notice appetite shifts. They can signal mood, stress, or body-image struggles.",
        "💤 Teen brains need 8-10 hours of sleep. Guard the weekend catch-up.",
        "🧠 Ask about their internal world, not just their schedule.",
        "🎯 Praise character, not just achievement (\u201CI saw you help him, that took heart\u201D).",
        "👨\u200d👩\u200d👧 Have one no-phone dinner a week. Non-negotiable.",
        "💌 Write them a letter now and then. They\u2019ll keep it.",
        "💵 Teach money basics: budgeting, saving, the cost of your family\u2019s life.",
        "🚗 Long drives = long conversations. Fill up the tank on purpose.",
        "🌱 Let them fail small before they can succeed big.",
        "💗 Say \u201CI\u2019m proud of you\u201D out loud, more often than you think you should.",
        "🧭 Talk consent, in friendships, in relationships, in tech and body autonomy.",
        "📵 If they\u2019re withdrawing sharply, get support. Sooner is always kinder.",
    ],
}


class AgeGuideIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    bracket_key: str = Field(min_length=1, max_length=32)
    text: str = Field(min_length=1, max_length=1000)
    order: int = 100
    is_active: bool = True


class AgeGuidePatch(BaseModel):
    model_config = ConfigDict(extra="ignore")
    bracket_key: Optional[str] = Field(default=None, max_length=32)
    text: Optional[str] = Field(default=None, max_length=1000)
    order: Optional[int] = None
    is_active: Optional[bool] = None


async def ensure_age_guide_indexes(db) -> None:
    await db.age_guides.create_index([("bracket_key", 1), ("order", 1)])


async def seed_age_guides(db) -> list[str]:
    """Idempotent: only seeds if collection is empty."""
    existing = await db.age_guides.estimated_document_count()
    if existing:
        return []
    created: list[str] = []
    for bracket, tips in AGE_GUIDES_SEED.items():
        for i, text in enumerate(tips):
            gid = f"age_{uuid.uuid4().hex[:10]}"
            await db.age_guides.insert_one(
                {
                    "id": gid,
                    "bracket_key": bracket,
                    "text": text,
                    "order": (i + 1) * 10,
                    "is_active": True,
                    "created_at": _now(),
                    "updated_at": _now(),
                }
            )
            created.append(gid)
    return created


def build_age_guides_router(db_getter: Callable[[], Any]) -> APIRouter:
    router = APIRouter(prefix="/age-guides", tags=["parenting"])
    _db = db_getter

    @router.get("")
    async def list_guides(bracket: Optional[str] = Query(None)):
        q: dict[str, Any] = {"is_active": True}
        if bracket:
            q["bracket_key"] = bracket
        cur = _db().age_guides.find(q, {"_id": 0}).sort([("bracket_key", 1), ("order", 1)])
        return {"guides": [d async for d in cur]}

    @router.get("/admin")
    async def admin_list(_admin: dict = Depends(require_owner_admin)):
        cur = _db().age_guides.find({}, {"_id": 0}).sort([("bracket_key", 1), ("order", 1)])
        return {"guides": [d async for d in cur]}

    @router.post("")
    async def create_guide(payload: AgeGuideIn, _admin: dict = Depends(require_owner_admin)):
        if payload.bracket_key not in BRACKETS:
            raise HTTPException(status_code=400, detail=f"bracket_key must be one of {sorted(BRACKETS)}")
        gid = f"age_{uuid.uuid4().hex[:10]}"
        doc = {"id": gid, **payload.model_dump(), "created_at": _now(), "updated_at": _now()}
        await _db().age_guides.insert_one(dict(doc))
        return {"guide": {k: v for k, v in doc.items() if k != "_id"}}

    @router.patch("/{gid}")
    async def update_guide(gid: str, payload: AgeGuidePatch, _admin: dict = Depends(require_owner_admin)):
        updates = {k: v for k, v in payload.model_dump(exclude_unset=True).items() if v is not None}
        if "bracket_key" in updates and updates["bracket_key"] not in BRACKETS:
            raise HTTPException(status_code=400, detail=f"bracket_key must be one of {sorted(BRACKETS)}")
        if not updates:
            raise HTTPException(status_code=400, detail="No changes")
        updates["updated_at"] = _now()
        res = await _db().age_guides.update_one({"id": gid}, {"$set": updates})
        if not res.matched_count:
            raise HTTPException(status_code=404, detail="Not found")
        doc = await _db().age_guides.find_one({"id": gid}, {"_id": 0})
        return {"guide": doc}

    @router.delete("/{gid}")
    async def delete_guide(gid: str, _admin: dict = Depends(require_owner_admin)):
        res = await _db().age_guides.update_one(
            {"id": gid}, {"$set": {"is_active": False, "updated_at": _now()}}
        )
        if not res.matched_count:
            raise HTTPException(status_code=404, detail="Not found")
        return {"ok": True}

    return router
