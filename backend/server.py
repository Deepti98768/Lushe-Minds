from fastapi import FastAPI, APIRouter, HTTPException, Query, Depends
from fastapi.responses import HTMLResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import uuid
import logging
from pathlib import Path
from datetime import datetime, timezone
from pydantic import BaseModel, ConfigDict, Field, field_validator
from typing import Any, Optional, Literal

from seed import seed_if_empty
from daily_content import pick_for_date, resolve_local_date, pick_connection_card, CONNECTION_PROMPTS
from selfcare_content import (
    pick_kindness,
    pick_learning,
    random_kindness,
    random_learning,
)
from auth import (
    build_auth_router,
    ensure_indexes as auth_ensure_indexes,
    optional_user,
    seed_therapist_users,
    THERAPIST_USER_SEEDS,
)
from bookings import (
    build_bookings_router,
    ensure_booking_indexes,
    seed_therapist_availability,
)
from chat import (
    build_chat_router,
    build_uploads_router,
    ensure_chat_indexes,
    register_chat_websocket,
    close_thread_for_booking,
)
from chat import MANAGER as CHAT_MANAGER
from reviews import build_reviews_router, ensure_review_indexes, rating_summary_for
from subscription import build_subscription_router
from store import (
    build_store_router,
    build_store_uploads_router,
    ensure_store_indexes,
    seed_store_products,
    migrate_content_fields,
)
from specialists import build_specialists_admin_router
from legal import build_legal_router, seed_legal_pages
from forum import build_forum_router, seed_forum_posts, ensure_forum_indexes
from store_categories import (
    build_categories_router,
    seed_store_categories,
    ensure_category_indexes,
)
from plus_content import build_plus_router, seed_plus_content, ensure_plus_content_indexes  # noqa: F401 (legacy, kept for reference)
from lm_plus import (
    build_lm_plus_router,
    ensure_lm_plus_indexes,
    wipe_legacy_lm_plus,
)
from forgot_password import (
    build_router as build_forgot_password_router,
    ensure_indexes as ensure_forgot_pw_indexes,
)
from simple_lists import (
    build_sos_router,
    build_reflections_router,
    seed_sos_scripts,
    seed_reflections,
    ensure_reflection_indexes,
)
from polls import (
    build_polls_router,
    seed_polls,
    ensure_poll_indexes,
)
from age_guides import (
    build_age_guides_router,
    seed_age_guides,
    ensure_age_guide_indexes,
)
from stress_check import (
    build_stress_check_router,
    seed_stress_check_questions,
    ensure_stress_check_indexes,
)
from milestones import (
    build_milestones_router,
    seed_milestones,
    ensure_milestone_indexes,
)

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI(
    title="LUSHE MINDS API",
    version="0.1.0",
    openapi_url="/api/openapi.json",
    docs_url="/api/docs",
    redoc_url="/api/redoc",
)
app.state.db = db
api_router = APIRouter(prefix="/api")
api_router.include_router(build_auth_router(lambda: db))
api_router.include_router(build_bookings_router(lambda: db))
api_router.include_router(build_chat_router(lambda: db))
api_router.include_router(build_uploads_router(lambda: db))
api_router.include_router(build_reviews_router(lambda: db))
api_router.include_router(build_subscription_router(lambda: db))
api_router.include_router(build_store_router(lambda: db))
api_router.include_router(build_store_uploads_router())
api_router.include_router(build_specialists_admin_router(lambda: db))
api_router.include_router(build_legal_router(lambda: db))
api_router.include_router(build_forum_router(lambda: db))
api_router.include_router(build_categories_router(lambda: db))
api_router.include_router(build_plus_router(lambda: db))
api_router.include_router(build_lm_plus_router(lambda: db))
api_router.include_router(build_forgot_password_router(lambda: db))
api_router.include_router(build_sos_router(lambda: db))
api_router.include_router(build_reflections_router(lambda: db))
api_router.include_router(build_polls_router(lambda: db))
api_router.include_router(build_age_guides_router(lambda: db))
api_router.include_router(build_stress_check_router(lambda: db))
api_router.include_router(build_milestones_router(lambda: db))


# ---------- Pydantic response models ----------
class Vertical(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    name: str
    tone: str
    emoji: str
    order: int = 0


class ModePricing(BaseModel):
    chat: int
    voice: int
    video: int


class Service(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    vertical_id: str
    title: str
    tagline: Optional[str] = None
    about: str
    bullets: list[str]
    tone: str
    pricing: dict[str, ModePricing]
    order: int = 0


class Therapist(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    name: str
    title: str
    experience: str
    languages: list[str]
    specialities: list[str]
    bio: str
    emoji_avatar: str
    tone: str
    order: int = 0


# ---------- Routes ----------
@api_router.get("/health")
async def health():
    return {"ok": True}


@api_router.get("/verticals", response_model=list[Vertical])
async def list_verticals():
    docs = await db.verticals.find({}, {"_id": 0}).sort("order", 1).to_list(100)
    return docs


@api_router.get("/services", response_model=list[Service])
async def list_services(vertical: Optional[str] = None):
    q: dict = {}
    if vertical:
        q["vertical_id"] = vertical
    docs = await db.services.find(q, {"_id": 0}).sort("order", 1).to_list(100)
    return docs


@api_router.get("/services/{service_id}", response_model=Service)
async def get_service(service_id: str):
    doc = await db.services.find_one({"id": service_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Service not found")
    return doc


@api_router.get("/therapists")
async def list_therapists():
    docs = (
        await db.therapists.find({"is_active": {"$ne": False}}, {"_id": 0})
        .sort("order", 1)
        .to_list(100)
    )
    out = []
    for d in docs:
        summary = await rating_summary_for(db, d["id"])
        out.append({**d, "rating_summary": {"avg_stars": summary["avg_stars"], "count": summary["count"]}})
    return out


@api_router.get("/therapists/{therapist_id}")
async def get_therapist(therapist_id: str):
    doc = await db.therapists.find_one({"id": therapist_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Therapist not found")
    summary = await rating_summary_for(db, therapist_id)
    return {**doc, "rating_summary": {"avg_stars": summary["avg_stars"], "count": summary["count"]}}


# ---------- Mood tracker ----------
Mood = Literal["happy", "calm", "okay", "overwhelmed", "anxious", "sad"]


class MoodLogIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    device_id: str = Field(..., min_length=4, max_length=128)
    mood: Mood
    note: str = ""
    client_local_date: str  # YYYY-MM-DD

    @field_validator("client_local_date")
    @classmethod
    def _valid_date(cls, v: str) -> str:
        try:
            datetime.strptime(v, "%Y-%m-%d")
        except ValueError as e:
            raise ValueError("client_local_date must be YYYY-MM-DD") from e
        return v


class MoodLog(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    device_id: str
    mood: Mood
    note: str
    client_local_date: str
    created_at: str
    updated_at: str


@api_router.post("/mood-logs")
async def upsert_mood_log(payload: MoodLogIn, user: Optional[dict] = Depends(optional_user)):
    now_iso = datetime.now(timezone.utc).isoformat()
    key = {"device_id": payload.device_id, "client_local_date": payload.client_local_date}

    existing = await db.mood_logs.find_one(key, {"_id": 0, "id": 1})
    doc_id = existing["id"] if existing else str(uuid.uuid4())

    set_fields: dict[str, Any] = {
        "mood": payload.mood,
        "note": payload.note,
        "updated_at": now_iso,
    }
    if user:
        set_fields["user_id"] = user["id"]

    await db.mood_logs.update_one(
        key,
        {
            "$set": set_fields,
            "$setOnInsert": {
                "id": doc_id,
                "device_id": payload.device_id,
                "client_local_date": payload.client_local_date,
                "created_at": now_iso,
            },
        },
        upsert=True,
    )
    return {"ok": True, "id": doc_id, "updated": bool(existing)}


@api_router.get("/mood-logs", response_model=list[MoodLog])
async def list_mood_logs(
    device_id: str = Query(..., min_length=4, max_length=128),
    limit: int = Query(60, ge=1, le=365),
):
    docs = (
        await db.mood_logs.find({"device_id": device_id}, {"_id": 0})
        .sort("client_local_date", -1)
        .to_list(limit)
    )
    return docs


# Weekly rollup (last 7 local days) — used by Home mood chart.
class MoodWeekEntry(BaseModel):
    date: str  # YYYY-MM-DD
    mood: Optional[str] = None  # one of MoodKey or null if no entry
    score: Optional[int] = None  # 1..5 mapped from mood, null when missing


class MoodWeekly(BaseModel):
    days: list[MoodWeekEntry]
    entries_count: int


_MOOD_SCORE: dict[str, int] = {
    "sad": 1,
    "anxious": 2,
    "overwhelmed": 2,
    "okay": 3,
    "calm": 4,
    "happy": 5,
}


@api_router.get("/mood-logs/weekly", response_model=MoodWeekly)
async def mood_weekly(
    device_id: str = Query(..., min_length=4, max_length=128),
    tz_offset_minutes: Optional[int] = Query(None),
):
    try:
        today = resolve_local_date(None, tz_offset_minutes)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e)) from e

    # Build last 7 local dates ending today.
    from datetime import timedelta as _td

    dates: list[str] = [(today - _td(days=i)).isoformat() for i in range(6, -1, -1)]
    docs = await db.mood_logs.find(
        {"device_id": device_id, "client_local_date": {"$in": dates}},
        {"_id": 0, "client_local_date": 1, "mood": 1},
    ).to_list(20)
    by_date: dict[str, str] = {d["client_local_date"]: d["mood"] for d in docs}

    days = [
        MoodWeekEntry(
            date=d,
            mood=by_date.get(d),
            score=_MOOD_SCORE.get(by_date[d]) if d in by_date else None,
        )
        for d in dates
    ]
    return MoodWeekly(days=days, entries_count=sum(1 for d in days if d.mood))


# ---------- Daily rotating content ----------
class DailyContent(BaseModel):
    date: str
    parenting_insight: str
    motivation: str
    affirmation: str


@api_router.get("/daily-content", response_model=DailyContent)
async def daily_content(
    date: Optional[str] = Query(None, description="YYYY-MM-DD"),
    tz_offset_minutes: Optional[int] = Query(
        None,
        description="JS-style getTimezoneOffset() value (minutes to add to local to get UTC).",
    ),
):
    try:
        d = resolve_local_date(date, tz_offset_minutes)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e)) from e
    return pick_for_date(d)


# ---------- Daily content reactions ----------
ReactionKind = Literal["thumbs_up", "heart", "clap", "excited"]
ItemType = Literal["parenting_insight", "motivation", "affirmation"]


class ReactionIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    device_id: str = Field(..., min_length=4, max_length=128)
    date: str  # YYYY-MM-DD
    item_type: ItemType
    reaction: Optional[ReactionKind] = None  # null → clear

    @field_validator("date")
    @classmethod
    def _valid_date(cls, v: str) -> str:
        try:
            datetime.strptime(v, "%Y-%m-%d")
        except ValueError as e:
            raise ValueError("date must be YYYY-MM-DD") from e
        return v


@api_router.post("/daily-content/reactions")
async def upsert_reaction(payload: ReactionIn, user: Optional[dict] = Depends(optional_user)):
    key = {
        "device_id": payload.device_id,
        "date": payload.date,
        "item_type": payload.item_type,
    }
    if payload.reaction is None:
        await db.daily_reactions.delete_one(key)
        return {"ok": True, "action": "cleared"}

    now_iso = datetime.now(timezone.utc).isoformat()
    set_fields: dict[str, Any] = {"reaction": payload.reaction, "updated_at": now_iso}
    if user:
        set_fields["user_id"] = user["id"]
    await db.daily_reactions.update_one(
        key,
        {
            "$set": set_fields,
            "$setOnInsert": {**key, "created_at": now_iso},
        },
        upsert=True,
    )
    return {"ok": True, "action": "set"}


@api_router.get("/daily-content/reactions/summary")
async def reactions_summary(date: str = Query(..., description="YYYY-MM-DD")):
    try:
        datetime.strptime(date, "%Y-%m-%d")
    except ValueError as e:
        raise HTTPException(status_code=400, detail="date must be YYYY-MM-DD") from e

    pipeline = [
        {"$match": {"date": date}},
        {
            "$group": {
                "_id": {"item_type": "$item_type", "reaction": "$reaction"},
                "count": {"$sum": 1},
            }
        },
    ]
    result: dict[str, dict[str, int]] = {
        "parenting_insight": {"thumbs_up": 0, "heart": 0, "clap": 0, "excited": 0},
        "motivation": {"thumbs_up": 0, "heart": 0, "clap": 0, "excited": 0},
        "affirmation": {"thumbs_up": 0, "heart": 0, "clap": 0, "excited": 0},
    }
    async for row in db.daily_reactions.aggregate(pipeline):
        it = row["_id"]["item_type"]
        rk = row["_id"]["reaction"]
        if it in result and rk in result[it]:
            result[it][rk] = row["count"]
    return {"date": date, "counts": result}


# ---------- Gratitude journal ----------
class GratitudeIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    device_id: str = Field(..., min_length=4, max_length=128)
    text: str = Field(..., min_length=1, max_length=4000)
    client_local_date: str

    @field_validator("client_local_date")
    @classmethod
    def _valid_date(cls, v: str) -> str:
        try:
            datetime.strptime(v, "%Y-%m-%d")
        except ValueError as e:
            raise ValueError("client_local_date must be YYYY-MM-DD") from e
        return v


class GratitudeEntry(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    device_id: str
    text: str
    client_local_date: str
    created_at: str
    updated_at: str


@api_router.post("/gratitude")
async def upsert_gratitude(payload: GratitudeIn, user: Optional[dict] = Depends(optional_user)):
    key = {"device_id": payload.device_id, "client_local_date": payload.client_local_date}
    now_iso = datetime.now(timezone.utc).isoformat()

    existing = await db.gratitude_entries.find_one(key, {"_id": 0, "id": 1})
    doc_id = existing["id"] if existing else str(uuid.uuid4())

    set_fields: dict[str, Any] = {"text": payload.text.strip(), "updated_at": now_iso}
    if user:
        set_fields["user_id"] = user["id"]

    await db.gratitude_entries.update_one(
        key,
        {
            "$set": set_fields,
            "$setOnInsert": {
                "id": doc_id,
                "device_id": payload.device_id,
                "client_local_date": payload.client_local_date,
                "created_at": now_iso,
            },
        },
        upsert=True,
    )
    return {"ok": True, "id": doc_id, "updated": bool(existing)}


@api_router.get("/gratitude", response_model=list[GratitudeEntry])
async def list_gratitude(
    device_id: str = Query(..., min_length=4, max_length=128),
    limit: int = Query(60, ge=1, le=365),
):
    docs = (
        await db.gratitude_entries.find({"device_id": device_id}, {"_id": 0})
        .sort("client_local_date", -1)
        .to_list(limit)
    )
    return docs


# ---------- Self-care: Kindness Prompts ----------
class KindnessToday(BaseModel):
    date: str
    prompt: str


class KindnessRandom(BaseModel):
    prompt: str


class KindnessCompleteIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    device_id: str = Field(..., min_length=4, max_length=128)
    date: str

    @field_validator("date")
    @classmethod
    def _valid_date(cls, v: str) -> str:
        try:
            datetime.strptime(v, "%Y-%m-%d")
        except ValueError as e:
            raise ValueError("date must be YYYY-MM-DD") from e
        return v


@api_router.get("/self-care/kindness", response_model=KindnessToday)
async def kindness_today(
    date: Optional[str] = Query(None),
    tz_offset_minutes: Optional[int] = Query(None),
):
    try:
        d = resolve_local_date(date, tz_offset_minutes)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e)) from e
    return {"date": d.isoformat(), "prompt": pick_kindness(d)}


@api_router.get("/self-care/kindness/random", response_model=KindnessRandom)
async def kindness_random():
    return {"prompt": random_kindness()}


@api_router.post("/self-care/kindness/complete")
async def kindness_complete(payload: KindnessCompleteIn, user: Optional[dict] = Depends(optional_user)):
    key = {"device_id": payload.device_id, "date": payload.date}
    now_iso = datetime.now(timezone.utc).isoformat()
    set_fields: dict[str, Any] = {"updated_at": now_iso}
    if user:
        set_fields["user_id"] = user["id"]
    await db.kindness_completions.update_one(
        key,
        {
            "$set": set_fields,
            "$setOnInsert": {**key, "created_at": now_iso},
        },
        upsert=True,
    )
    return {"ok": True}


# ---------- Self-care: Learning Nuggets ----------
class LearningNugget(BaseModel):
    date: Optional[str] = None
    title: str
    body: str


@api_router.get("/self-care/learning", response_model=LearningNugget)
async def learning_today(
    date: Optional[str] = Query(None),
    tz_offset_minutes: Optional[int] = Query(None),
):
    try:
        d = resolve_local_date(date, tz_offset_minutes)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e)) from e
    n = pick_learning(d)
    return {"date": d.isoformat(), "title": n["title"], "body": n["body"]}


@api_router.get("/self-care/learning/random", response_model=LearningNugget)
async def learning_random_ep():
    n = random_learning()
    return {"title": n["title"], "body": n["body"]}


# ---------- Parents Corner: Daily Connection Card ----------
class ConnectionCard(BaseModel):
    date: str
    prompt: str


class ConnectionCardRandom(BaseModel):
    prompt: str


@api_router.get("/parents-corner/daily-card", response_model=ConnectionCard)
async def parents_corner_daily_card(
    date: Optional[str] = Query(None, description="YYYY-MM-DD"),
    tz_offset_minutes: Optional[int] = Query(None),
):
    try:
        d = resolve_local_date(date, tz_offset_minutes)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e)) from e
    return pick_connection_card(d)


@api_router.get("/parents-corner/daily-card/random", response_model=ConnectionCardRandom)
async def parents_corner_random_card():
    import random
    return {"prompt": random.choice(CONNECTION_PROMPTS)}


# ---------- Root JSON handler ----------
# NOTE: The Emergent deploy serves the marketing site at `/` and forwards
# `/api/*` to this backend. This root handler only fires when someone hits
# the backend service URL DIRECTLY (e.g., the raw preview backend host or a
# misconfigured proxy). It returns clean JSON — never HTML — so nothing
# confusing shows up in a browser. FastAPI's default `JSONResponse` already
# emits UTF-8, so accented characters like `é` render correctly.
@app.get("/", include_in_schema=False)
async def root_status():
    return {
        "service": "Lushé Minds API",
        "status": "ok",
        "docs": "/api/docs",
        "openapi": "/api/openapi.json",
        "health": "/api/health",
        "note": "This is the API service. The marketing site is served separately at the app root.",
    }


# ---------- OAuth Callback Landing Page ----------
# Branded pastel HTML page that catches Emergent's OAuth redirect and hands
# off to the mobile app via a `lusheminds://auth?session_id=…` deep link.
#
# Without this page, when Emergent redirects the browser to
# `lusheminds://auth?session_id=…`, Android Chrome Custom Tabs briefly
# tries to render the custom-scheme URL as an HTTPS page for ~3 seconds
# and shows a "Page not found" flash before the intent resolver hands
# control off to the app. Landing here first gives Chrome a real HTML
# page to render — no more 404 flash. The page immediately fires the
# same deep link via JS.
#
# Mounted at TWO paths so it works whether the deploy ingress strips
# `/api/` or not:
#   • GET /auth/callback            (backend service root)
#   • GET /api/auth/callback        (proxied through ingress)
def _oauth_callback_html() -> HTMLResponse:
    html = """<!doctype html>
<html lang=\"en\">
<head>
  <meta charset=\"utf-8\">
  <title>LUSHE MINDS — Signing you in…</title>
  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">
  <style>
    :root { color-scheme: light; }
    html, body { margin: 0; padding: 0; height: 100%; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif;
      background: linear-gradient(135deg, #FFF5E1 0%, #FADADD 45%, #E6E0F8 100%);
      color: #3D3B4B;
      display: flex; align-items: center; justify-content: center;
      min-height: 100vh; padding: 24px; box-sizing: border-box;
    }
    .card {
      background: #FFFFFFCC; backdrop-filter: blur(8px);
      border: 1px solid #E6E0F8;
      border-radius: 20px;
      padding: 32px 28px; max-width: 380px; width: 100%;
      text-align: center; box-shadow: 0 4px 24px rgba(61,59,75,.08);
    }
    .emoji { font-size: 44px; display: inline-block; animation: bob 1.4s ease-in-out infinite; }
    @keyframes bob {
      0%,100% { transform: translateY(0) rotate(-6deg); }
      50%     { transform: translateY(-6px) rotate(6deg); }
    }
    h1 { margin: 12px 0 6px; font-size: 20px; font-weight: 800; letter-spacing: .5px; }
    p  { margin: 6px 0; font-size: 14px; opacity: .8; line-height: 1.5; }
    .fallback {
      display: inline-block; margin-top: 18px; padding: 10px 22px;
      border-radius: 999px; background: #F4BEC3; color: #3D3B4B;
      text-decoration: none; font-weight: 700; font-size: 13px;
      border: 1px solid #E89AA1;
    }
    .small { margin-top: 12px; font-size: 11px; opacity: .55; }
  </style>
</head>
<body>
  <div class=\"card\">
    <div class=\"emoji\">🌸</div>
    <h1>Signing you in…</h1>
    <p>Handing you back to the LUSHE MINDS app.</p>
    <a id=\"open\" class=\"fallback\" href=\"#\">Tap here if the app didn't open</a>
    <p class=\"small\">You can close this page.</p>
  </div>
  <script>
    (function () {
      // Preserve every param (query + hash) so `session_id` or any future
      // Emergent-added token flows through untouched.
      var qs = window.location.search || '';
      var hash = window.location.hash || '';
      // Emergent normally sets `session_id` on the query. Support both.
      var deep = 'lusheminds://auth' + qs + hash;
      var openLink = document.getElementById('open');
      openLink.href = deep;
      // Fire the deep link immediately; iOS + Android both handle same-tab
      // navigation to a custom scheme by handing off to the registered app.
      // Guard against double-fire from browser back/forward cache.
      if (!sessionStorage.getItem('lm_oauth_bounced')) {
        sessionStorage.setItem('lm_oauth_bounced', '1');
        setTimeout(function () { window.location.replace(deep); }, 60);
      }
    })();
  </script>
</body>
</html>
"""
    return HTMLResponse(content=html, status_code=200)


@app.get("/auth/callback", include_in_schema=False)
async def auth_callback():
    return _oauth_callback_html()


@app.get("/api/auth/callback", include_in_schema=False)
async def auth_callback_api():
    return _oauth_callback_html()


app.include_router(api_router)
register_chat_websocket(app, lambda: db)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


@app.on_event("startup")
async def on_startup():
    try:
        inserted = await seed_if_empty(db)
        logger.info("Seed complete: %s", inserted)
    except Exception as e:
        logger.exception("Seed failed: %s", e)
    try:
        await auth_ensure_indexes(db)
        created = await seed_therapist_users(db)
        if created:
            logger.info("Therapist users seeded: %s", created)
        # Always print pre-seeded therapist creds so the human agent can share them.
        logger.info("=== THERAPIST TEST CREDENTIALS ===")
        for spec in THERAPIST_USER_SEEDS:
            logger.info("  %s / %s  (role=therapist, therapist_id=%s)",
                        spec["email"], spec["password"], spec["therapist_id"])
        logger.info("==================================")
    except Exception as e:
        logger.exception("Auth setup failed: %s", e)
    try:
        await ensure_booking_indexes(db)
        avail_created = await seed_therapist_availability(db)
        if avail_created:
            logger.info("Therapist availability seeded: %s", avail_created)
    except Exception as e:
        logger.exception("Booking setup failed: %s", e)
    try:
        await ensure_chat_indexes(db)
    except Exception as e:
        logger.exception("Chat setup failed: %s", e)
    try:
        await ensure_review_indexes(db)
    except Exception as e:
        logger.exception("Reviews setup failed: %s", e)
    try:
        await ensure_store_indexes(db)
        created_products = await seed_store_products(db)
        if created_products:
            logger.info("Seeded store products: %s", ", ".join(created_products))
        migrated = await migrate_content_fields(db)
        if migrated:
            logger.info("Store: migrated content_url/content_type on %d products", migrated)
    except Exception as e:
        logger.exception("Store setup failed: %s", e)
    try:
        created_legal = await seed_legal_pages(db)
        if created_legal:
            logger.info("Seeded legal pages: %s", ", ".join(created_legal))
    except Exception as e:
        logger.exception("Legal seed failed: %s", e)
    try:
        await ensure_forum_indexes(db)
        created_forum = await seed_forum_posts(db)
        if created_forum:
            logger.info("Seeded forum posts: %s", ", ".join(created_forum))
    except Exception as e:
        logger.exception("Forum seed failed: %s", e)
    try:
        await ensure_category_indexes(db)
        created_cats = await seed_store_categories(db)
        if created_cats:
            logger.info("Seeded store categories: %s", ", ".join(created_cats))
    except Exception as e:
        logger.exception("Store categories seed failed: %s", e)
    try:
        await ensure_plus_content_indexes(db)
        # Legacy seed disabled: LM Plus V2 starts empty per user request.
        # created_plus = await seed_plus_content(db)
        # if created_plus:
        #     logger.info("Seeded LM Plus content: %s", ", ".join(created_plus))
    except Exception as e:
        logger.exception("LM Plus content seed failed: %s", e)
    try:
        await ensure_lm_plus_indexes(db)
        wiped = await wipe_legacy_lm_plus(db)
        if wiped:
            logger.info("LM Plus V2: wiped %d legacy docs", wiped)
    except Exception as e:
        logger.exception("LM Plus V2 setup failed: %s", e)
    try:
        await ensure_forgot_pw_indexes(db)
    except Exception as e:
        logger.exception("Forgot-password indexes failed: %s", e)
    try:
        await ensure_reflection_indexes(db)
        created_sos = await seed_sos_scripts(db)
        created_refl = await seed_reflections(db)
        if created_sos:
            logger.info("Seeded %d SOS scripts", len(created_sos))
        if created_refl:
            logger.info("Seeded %d reflections", len(created_refl))
    except Exception as e:
        logger.exception("SOS/Reflections seed failed: %s", e)
    try:
        await ensure_poll_indexes(db)
        created_polls = await seed_polls(db)
        if created_polls:
            logger.info("Seeded %d polls", len(created_polls))
    except Exception as e:
        logger.exception("Polls seed failed: %s", e)
    try:
        await ensure_age_guide_indexes(db)
        created_ages = await seed_age_guides(db)
        if created_ages:
            logger.info("Seeded %d age guides", len(created_ages))
    except Exception as e:
        logger.exception("Age guides seed failed: %s", e)
    try:
        await ensure_stress_check_indexes(db)
        created_stress = await seed_stress_check_questions(db)
        if created_stress:
            logger.info("Seeded %d stress-check questions", len(created_stress))
    except Exception as e:
        logger.exception("Stress-check seed failed: %s", e)
    try:
        await ensure_milestone_indexes(db)
        created_miles = await seed_milestones(db)
        if created_miles:
            logger.info("Seeded %d milestones", len(created_miles))
    except Exception as e:
        logger.exception("Milestones seed failed: %s", e)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
