from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, ConfigDict
from typing import Optional

from seed import seed_if_empty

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
api_router = APIRouter(prefix="/api")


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


@api_router.get("/therapists", response_model=list[Therapist])
async def list_therapists():
    docs = await db.therapists.find({}, {"_id": 0}).sort("order", 1).to_list(100)
    return docs


@api_router.get("/therapists/{therapist_id}", response_model=Therapist)
async def get_therapist(therapist_id: str):
    doc = await db.therapists.find_one({"id": therapist_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Therapist not found")
    return doc


app.include_router(api_router)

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


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
