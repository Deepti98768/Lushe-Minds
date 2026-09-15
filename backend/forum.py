"""LUSHE MINDS — Community Forum.

Anonymous-optional posts + threaded replies. Deepthi gets an EXPERT badge.
Voice notes are not yet wired (expo-av not installed on the client) but the
`voice_url` field is preserved on the schema for later.
"""
from __future__ import annotations

import logging
import uuid
from datetime import datetime, timezone
from typing import Any, Callable, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field

from auth import require_user
from subscription import is_lm_plus_active

logger = logging.getLogger(__name__)

OWNER_EMAIL = "deepthi@lushemindsapp.com"

CATEGORIES = {"parenting", "self_care", "relationships", "kids_behavior", "general"}

# ---------- Schemas ----------

class PostCreate(BaseModel):
    model_config = ConfigDict(extra="ignore")
    title: str = Field(min_length=1, max_length=200)
    body: str = Field(min_length=1, max_length=6000)
    voice_url: Optional[str] = None
    is_anonymous: bool = False
    child_age: Optional[int] = Field(default=None, ge=0, le=18)
    category: str = Field(default="general")
    parent_name_override: Optional[str] = Field(default=None, max_length=80)


class ReplyCreate(BaseModel):
    model_config = ConfigDict(extra="ignore")
    body: str = Field(min_length=1, max_length=4000)
    voice_url: Optional[str] = None
    is_anonymous: bool = False
    child_age: Optional[int] = Field(default=None, ge=0, le=18)


class ForumReply(BaseModel):
    id: str
    post_id: str
    author_id: str
    author_display: str
    is_anonymous: bool
    child_age: Optional[int] = None
    is_expert: bool
    body: str
    voice_url: Optional[str] = None
    created_at: str


class ForumPost(BaseModel):
    id: str
    author_id: str
    author_display: str
    is_anonymous: bool
    child_age: Optional[int] = None
    is_expert: bool
    title: str
    body: str
    voice_url: Optional[str] = None
    category: str
    created_at: str
    updated_at: str
    reply_count: int
    is_pinned: bool


# ---------- Helpers ----------

def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _display_name_for(user: dict) -> str:
    first = (user.get("first_name") or "").strip()
    last = (user.get("last_name") or "").strip()
    full = (first + " " + last).strip()
    if full:
        return full
    email = (user.get("email") or "").strip()
    if email:
        return email.split("@")[0]
    return "Parent"


def _resolve_author(
    user: dict,
    is_anonymous: bool,
    child_age: Optional[int],
    parent_name_override: Optional[str] = None,
) -> tuple[str, bool, Optional[int]]:
    email = (user.get("email") or "").lower()
    is_expert = email == OWNER_EMAIL
    # Experts never render as "anonymous" — the whole point of the badge is
    # attribution. Force anonymous off for the owner.
    if is_expert:
        return _display_name_for(user), False, None
    if is_anonymous:
        return "Anonymous Parent", True, child_age
    override = (parent_name_override or "").strip()
    if override:
        return override, False, child_age
    return _display_name_for(user), False, child_age


# ---------- Seed ----------

SEED_POSTS = [
    {
        "seed_key": "sleep_alone",
        "title": "My 3-year-old won't sleep alone. Help!",
        "body": (
            "Every night around 9 PM my daughter refuses to sleep in her own room. She cries, "
            "clings, and we end up co-sleeping again. I want to be patient but I'm running on empty. "
            "Any gentle strategies that actually worked for your family?"
        ),
        "is_anonymous": True,
        "child_age": 3,
        "category": "kids_behavior",
        "reply": (
            "This is one of the most common questions I get — and please know, you're not doing "
            "anything wrong. At age 3, separation is a real developmental milestone. Try a 'transition "
            "object' (a soft toy or a T-shirt of yours that smells like you), a predictable 3-step "
            "wind-down (bath → story → lights-out), and a promise to check on her every 5 minutes "
            "until she's asleep. Consistency for 10-14 nights usually shifts it. 🤍"
        ),
    },
    {
        "seed_key": "burnt_out",
        "title": "Feeling burnt out as a mom. Anyone else?",
        "body": (
            "I love my kids. I do. But some days I sit in the car after school pickup and just "
            "cry for 5 minutes before going inside. I feel guilty even typing this. Am I alone?"
        ),
        "is_anonymous": True,
        "child_age": None,
        "category": "self_care",
        "reply": (
            "You're not alone. What you're describing is parental burnout, and it's real. "
            "Please hear this: taking care of yourself IS taking care of your children. "
            "Start tiny — 10 minutes of silence with a warm drink, one guilt-free walk this week, "
            "and telling one trusted person how you're actually feeling. You matter, mama. 🌿"
        ),
    },
    {
        "seed_key": "screen_time",
        "title": "How do I handle screen time tantrums?",
        "body": (
            "The moment I say 'time to switch off the tablet' my 5-year-old has a meltdown. "
            "How do you set screen boundaries without a daily war?"
        ),
        "is_anonymous": False,
        "child_age": None,
        "category": "parenting",
        "reply": (
            "Tantrums at screen-off are almost always about the abrupt transition, not the screen. "
            "Try giving a 5-minute + 1-minute warning ('two more minutes and we press pause together'), "
            "a visual timer, and IMMEDIATELY offering a warm co-activity — a snack, a puzzle, "
            "10 minutes of your undivided attention. The transition, not the rule, is what regulates them."
        ),
    },
    {
        "seed_key": "first_time_parent",
        "title": "First time parent — what should I know?",
        "body": (
            "Baby due in 6 weeks. I've read a hundred books and I'm still terrified. "
            "What's the ONE thing you wish someone had told you before your first?"
        ),
        "is_anonymous": False,
        "child_age": None,
        "category": "parenting",
        "reply": (
            "The one thing: your baby doesn't need you to be perfect — they need you to be present "
            "and responsive. Every cry is communication, not judgement on you. You will make mistakes. "
            "You will also naturally know things no book taught you. Trust the bond you're already building. 💗"
        ),
    },
    {
        "seed_key": "sibling_fights",
        "title": "Managing sibling fights all day long",
        "body": (
            "My 7 and 9 year old fight non-stop during summer break. I've tried timeouts, taking away "
            "screens, and even splitting them into different rooms. Nothing sticks. Help!"
        ),
        "is_anonymous": False,
        "child_age": None,
        "category": "kids_behavior",
        "reply": (
            "Sibling conflict is exhausting AND it's how kids learn to negotiate for life. Two shifts "
            "that help: (1) stop being the referee — describe what you see ('You both want the same toy') "
            "and let them problem-solve; step in only for safety. (2) 15 mins of 1-on-1 with each child daily. "
            "Most sibling fights are actually attention-seeking in disguise. 🌸"
        ),
    },
]


async def seed_forum_posts(db) -> list[str]:
    """Idempotent seed. Uses seed_key to check for existence."""
    created: list[str] = []
    # Find the owner (Deepthi)
    owner = await db.users.find_one({"email": OWNER_EMAIL}, {"_id": 0})
    # A generic seed-author for anonymous posts if we haven't got a "seed_parent" user.
    seed_parent_id = "seed_parent_local"
    now = _now_iso()
    for spec in SEED_POSTS:
        existing = await db.forum_posts.find_one({"seed_key": spec["seed_key"]}, {"_id": 0, "id": 1})
        if existing:
            continue
        post_id = f"post_{uuid.uuid4().hex[:12]}"
        if spec["is_anonymous"]:
            author_id = seed_parent_id
            author_display = "Anonymous Parent"
        elif owner:
            author_id = owner.get("id") or "deepthi_owner"
            author_display = _display_name_for(owner)
        else:
            author_id = seed_parent_id
            author_display = "A Parent"
        post_doc = {
            "id": post_id,
            "seed_key": spec["seed_key"],
            "author_id": author_id,
            "author_display": author_display,
            "is_anonymous": bool(spec["is_anonymous"]),
            "child_age": spec.get("child_age"),
            "is_expert": False,  # posts come from parents; replies are where the expert badge shines
            "title": spec["title"],
            "body": spec["body"],
            "voice_url": None,
            "category": spec["category"],
            "created_at": now,
            "updated_at": now,
            "reply_count": 1 if spec.get("reply") else 0,
            "is_pinned": False,
        }
        await db.forum_posts.insert_one(post_doc)
        # Seed Deepthi's expert reply
        if spec.get("reply") and owner:
            reply_doc = {
                "id": f"reply_{uuid.uuid4().hex[:12]}",
                "post_id": post_id,
                "author_id": owner.get("id") or "deepthi_owner",
                "author_display": _display_name_for(owner),
                "is_anonymous": False,
                "child_age": None,
                "is_expert": True,
                "body": spec["reply"],
                "voice_url": None,
                "created_at": now,
            }
            await db.forum_replies.insert_one(reply_doc)
        created.append(post_id)
    return created


async def ensure_forum_indexes(db) -> None:
    await db.forum_posts.create_index("id", unique=True)
    await db.forum_posts.create_index("created_at")
    await db.forum_posts.create_index("category")
    await db.forum_posts.create_index("seed_key", sparse=True)
    await db.forum_replies.create_index("id", unique=True)
    await db.forum_replies.create_index("post_id")
    await db.forum_replies.create_index("created_at")


# ---------- Router ----------

def _strip_bson(doc: dict) -> dict:
    doc.pop("_id", None)
    doc.pop("seed_key", None)
    return doc


async def _hydrate_lm_plus(db, docs: list[dict]) -> list[dict]:
    """Attach `is_lm_plus` (bool) to each post/reply based on its author.

    Deepthi (owner) already gets the `is_expert` badge, so we intentionally
    return `is_lm_plus: False` for her — the UI shows only ONE badge and
    EXPERT takes priority.
    """
    if not docs:
        return docs
    author_ids = {d.get("author_id") for d in docs if d.get("author_id")}
    if not author_ids:
        for d in docs:
            d["is_lm_plus"] = False
        return docs
    status_map: dict[str, bool] = {}
    for aid in author_ids:
        try:
            status_map[aid] = await is_lm_plus_active(db, aid)
        except Exception:
            status_map[aid] = False
    for d in docs:
        if d.get("is_expert"):
            d["is_lm_plus"] = False
        else:
            d["is_lm_plus"] = status_map.get(d.get("author_id") or "", False)
    return docs


def build_forum_router(db_getter: Callable[[], Any]) -> APIRouter:
    router = APIRouter(prefix="/forum", tags=["forum"])
    _db = db_getter

    @router.get("/trending")
    async def trending(limit: int = Query(default=3, ge=1, le=10)):
        """Recent posts that have at least one expert reply, each with a preview."""
        db = _db()
        # Collect distinct post_ids that have a non-deleted expert reply.
        expert_post_ids: list[str] = await db.forum_replies.distinct(
            "post_id", {"is_expert": True, "is_deleted": {"$ne": True}}
        )
        if not expert_post_ids:
            return {"posts": []}
        posts = [
            p async for p in db.forum_posts.find(
                {"id": {"$in": expert_post_ids}, "is_deleted": {"$ne": True}},
                {"_id": 0, "seed_key": 0},
            ).sort("created_at", -1).limit(int(limit))
        ]
        await _hydrate_lm_plus(db, posts)
        # Attach the first expert reply preview per post.
        results: list[dict] = []
        for p in posts:
            reply = await db.forum_replies.find_one(
                {"post_id": p["id"], "is_expert": True, "is_deleted": {"$ne": True}},
                {"_id": 0, "author_display": 1, "body": 1, "created_at": 1},
                sort=[("created_at", 1)],
            )
            body_preview = (p.get("body") or "")[:120]
            if len(p.get("body") or "") > 120:
                body_preview += "…"
            expert_reply_preview = ""
            expert_reply_author = "Dr. Deepthi Santosh"
            if reply:
                rb = reply.get("body") or ""
                expert_reply_preview = rb[:140] + ("…" if len(rb) > 140 else "")
                expert_reply_author = reply.get("author_display") or expert_reply_author
            results.append({
                "id": p["id"],
                "title": p["title"],
                "body_preview": body_preview,
                "category": p.get("category"),
                "is_anonymous": bool(p.get("is_anonymous")),
                "child_age": p.get("child_age"),
                "author_display": p.get("author_display"),
                "reply_count": p.get("reply_count", 0),
                "created_at": p.get("created_at"),
                "expert_reply": {
                    "author_display": expert_reply_author,
                    "body_preview": expert_reply_preview,
                },
            })
        return {"posts": results}

    @router.get("/posts")
    async def list_posts(
        category: Optional[str] = Query(default=None),
        sort: str = Query(default="recent"),
    ):
        db = _db()
        q: dict = {"is_deleted": {"$ne": True}}
        if category and category in CATEGORIES:
            q["category"] = category
        cursor = db.forum_posts.find(q, {"_id": 0, "seed_key": 0})
        if sort == "popular":
            cursor = cursor.sort([("reply_count", -1), ("created_at", -1)])
        else:
            cursor = cursor.sort([("is_pinned", -1), ("created_at", -1)])
        posts = [p async for p in cursor]
        await _hydrate_lm_plus(db, posts)
        return {"posts": posts}

    @router.get("/posts/{post_id}")
    async def get_post(post_id: str):
        db = _db()
        post = await db.forum_posts.find_one(
            {"id": post_id, "is_deleted": {"$ne": True}}, {"_id": 0, "seed_key": 0}
        )
        if not post:
            raise HTTPException(status_code=404, detail="Post not found")
        replies = [
            r async for r in db.forum_replies.find(
                {"post_id": post_id, "is_deleted": {"$ne": True}}, {"_id": 0}
            ).sort("created_at", 1)
        ]
        await _hydrate_lm_plus(db, [post])
        await _hydrate_lm_plus(db, replies)
        return {"post": post, "replies": replies}

    @router.post("/posts")
    async def create_post(payload: PostCreate, user: dict = Depends(require_user)):
        db = _db()
        category = payload.category if payload.category in CATEGORIES else "general"
        author_display, is_anon, child_age = _resolve_author(
            user, payload.is_anonymous, payload.child_age, payload.parent_name_override
        )
        email = (user.get("email") or "").lower()
        is_expert_author = email == OWNER_EMAIL
        now = _now_iso()
        doc = {
            "id": f"post_{uuid.uuid4().hex[:12]}",
            "author_id": user.get("id"),
            "author_display": author_display,
            "is_anonymous": is_anon,
            "child_age": child_age,
            "is_expert": is_expert_author,
            "title": payload.title.strip(),
            "body": payload.body.strip(),
            "voice_url": payload.voice_url,
            "category": category,
            "created_at": now,
            "updated_at": now,
            "reply_count": 0,
            "is_pinned": False,
        }
        await db.forum_posts.insert_one(doc)
        return {"post": _strip_bson(doc)}

    @router.post("/posts/{post_id}/replies")
    async def create_reply(post_id: str, payload: ReplyCreate, user: dict = Depends(require_user)):
        db = _db()
        post = await db.forum_posts.find_one({"id": post_id}, {"_id": 0, "id": 1})
        if not post:
            raise HTTPException(status_code=404, detail="Post not found")
        author_display, is_anon, child_age = _resolve_author(
            user, payload.is_anonymous, payload.child_age
        )
        email = (user.get("email") or "").lower()
        is_expert = email == OWNER_EMAIL
        now = _now_iso()
        reply_doc = {
            "id": f"reply_{uuid.uuid4().hex[:12]}",
            "post_id": post_id,
            "author_id": user.get("id"),
            "author_display": author_display,
            "is_anonymous": is_anon,
            "child_age": child_age,
            "is_expert": is_expert,
            "body": payload.body.strip(),
            "voice_url": payload.voice_url,
            "created_at": now,
        }
        await db.forum_replies.insert_one(reply_doc)
        await db.forum_posts.update_one(
            {"id": post_id},
            {"$inc": {"reply_count": 1}, "$set": {"updated_at": now}},
        )
        return {"reply": {k: v for k, v in reply_doc.items() if k != "_id"}}

    @router.patch("/posts/{post_id}")
    async def edit_post(
        post_id: str,
        payload: dict,
        user: dict = Depends(require_user),
    ):
        db = _db()
        post = await db.forum_posts.find_one(
            {"id": post_id, "is_deleted": {"$ne": True}}, {"_id": 0}
        )
        if not post:
            raise HTTPException(status_code=404, detail="Post not found")
        email = (user.get("email") or "").lower()
        is_owner = email == OWNER_EMAIL
        is_author = post.get("author_id") == user.get("id")
        if not (is_owner or is_author):
            raise HTTPException(status_code=403, detail="You can only edit your own posts")

        updates: dict = {}
        title = payload.get("title")
        body = payload.get("body")
        if isinstance(title, str) and title.strip():
            updates["title"] = title.strip()[:200]
        if isinstance(body, str) and body.strip():
            updates["body"] = body.strip()[:5000]
        if not updates:
            raise HTTPException(status_code=400, detail="Nothing to update")

        now = _now_iso()
        updates["edited_at"] = now
        updates["edited_by"] = user.get("id")
        await db.forum_posts.update_one({"id": post_id}, {"$set": updates})
        updated = await db.forum_posts.find_one(
            {"id": post_id}, {"_id": 0, "seed_key": 0}
        )
        await _hydrate_lm_plus(db, [updated])
        return {"post": updated}

    @router.patch("/replies/{reply_id}")
    async def edit_reply(
        reply_id: str,
        payload: dict,
        user: dict = Depends(require_user),
    ):
        db = _db()
        reply = await db.forum_replies.find_one(
            {"id": reply_id, "is_deleted": {"$ne": True}}, {"_id": 0}
        )
        if not reply:
            raise HTTPException(status_code=404, detail="Reply not found")
        email = (user.get("email") or "").lower()
        is_owner = email == OWNER_EMAIL
        is_author = reply.get("author_id") == user.get("id")
        if not (is_owner or is_author):
            raise HTTPException(status_code=403, detail="You can only edit your own replies")

        body = payload.get("body")
        if not isinstance(body, str) or not body.strip():
            raise HTTPException(status_code=400, detail="Body cannot be empty")
        now = _now_iso()
        await db.forum_replies.update_one(
            {"id": reply_id},
            {"$set": {"body": body.strip()[:5000], "edited_at": now, "edited_by": user.get("id")}},
        )
        updated = await db.forum_replies.find_one({"id": reply_id}, {"_id": 0})
        await _hydrate_lm_plus(db, [updated])
        return {"reply": updated}

    @router.delete("/posts/{post_id}")
    async def delete_post(post_id: str, user: dict = Depends(require_user)):
        db = _db()
        post = await db.forum_posts.find_one({"id": post_id, "is_deleted": {"$ne": True}}, {"_id": 0})
        if not post:
            raise HTTPException(status_code=404, detail="Post not found")
        email = (user.get("email") or "").lower()
        is_owner = email == OWNER_EMAIL
        is_author = post.get("author_id") == user.get("id")
        if not (is_owner or is_author):
            raise HTTPException(status_code=403, detail="You can only delete your own posts")
        now = _now_iso()
        # Soft delete — hide from feeds but preserve for moderation.
        await db.forum_posts.update_one(
            {"id": post_id},
            {"$set": {"is_deleted": True, "deleted_at": now, "deleted_by": user.get("id")}},
        )
        await db.forum_replies.update_many(
            {"post_id": post_id, "is_deleted": {"$ne": True}},
            {"$set": {"is_deleted": True, "deleted_at": now, "deleted_by": user.get("id")}},
        )
        return {"ok": True}

    @router.delete("/replies/{reply_id}")
    async def delete_reply(reply_id: str, user: dict = Depends(require_user)):
        db = _db()
        reply = await db.forum_replies.find_one({"id": reply_id, "is_deleted": {"$ne": True}}, {"_id": 0})
        if not reply:
            raise HTTPException(status_code=404, detail="Reply not found")
        email = (user.get("email") or "").lower()
        is_owner = email == OWNER_EMAIL
        is_author = reply.get("author_id") == user.get("id")
        if not (is_owner or is_author):
            raise HTTPException(status_code=403, detail="You can only delete your own replies")
        now = _now_iso()
        await db.forum_replies.update_one(
            {"id": reply_id},
            {"$set": {"is_deleted": True, "deleted_at": now, "deleted_by": user.get("id")}},
        )
        await db.forum_posts.update_one(
            {"id": reply["post_id"]},
            {"$inc": {"reply_count": -1}},
        )
        return {"ok": True}

    return router
