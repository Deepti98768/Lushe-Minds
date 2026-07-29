"""LUSHE MINDS Phase 3A — Chat backend.

Chat is available ONLY for `mode=='chat'` bookings, and ONLY inside the
session window `[scheduled_at - 5min, scheduled_at + duration_min + 15min]`.

Read (GET messages / thread) is allowed at any time so users can review
history after the window closes.

WebSocket route: /api/ws/chat/{booking_id}?token=<jwt>. See ConnectionManager.
"""
from __future__ import annotations

import asyncio
import logging
import mimetypes
import os
import time
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Callable, Literal, Optional

from fastapi import (
    APIRouter,
    Depends,
    FastAPI,
    File,
    HTTPException,
    Query,
    Request,
    UploadFile,
    WebSocket,
    WebSocketDisconnect,
    status,
)
from fastapi.responses import FileResponse
from pydantic import BaseModel, ConfigDict, Field

from auth import decode_jwt, require_user

logger = logging.getLogger(__name__)

CHAT_WINDOW_PRE_MIN = 5
CHAT_WINDOW_POST_MIN = 15
MAX_IMAGE_BYTES = 5 * 1024 * 1024
ALLOWED_MIME = {"image/jpeg", "image/png", "image/webp"}
UPLOADS_DIR = Path("/app/backend/uploads/chat")

WindowStatus = Literal["not_yet", "open", "closed"]


def _now_utc() -> datetime:
    return datetime.now(timezone.utc)


def _iso(dt: datetime) -> str:
    return dt.isoformat()


def _parse_iso(s: str) -> datetime:
    dt = datetime.fromisoformat(s.replace("Z", "+00:00"))
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt


def compute_window(scheduled_at_iso: str, duration_min: int) -> tuple[str, str]:
    start = _parse_iso(scheduled_at_iso)
    end = start + timedelta(minutes=int(duration_min))
    opens = start - timedelta(minutes=CHAT_WINDOW_PRE_MIN)
    closes = end + timedelta(minutes=CHAT_WINDOW_POST_MIN)
    return _iso(opens), _iso(closes)


def window_status(thread: dict) -> tuple[WindowStatus, Optional[int], Optional[int]]:
    now = _now_utc()
    opens = _parse_iso(thread["window_opens_at_iso"])
    closes = _parse_iso(thread["window_closes_at_iso"])
    if now < opens:
        return "not_yet", int((opens - now).total_seconds()), int((closes - now).total_seconds())
    if now <= closes:
        return "open", 0, int((closes - now).total_seconds())
    return "closed", None, None


# ---------- Pydantic ----------


class TextMessageIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    kind: Literal["text"] = "text"
    text: str = Field(..., min_length=1, max_length=2000)


class ImageMessageIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    kind: Literal["image"] = "image"
    image_url: str = Field(..., min_length=6, max_length=400)


class MessageIn(BaseModel):
    kind: Literal["text", "image"]
    text: Optional[str] = Field(default=None, max_length=2000)
    image_url: Optional[str] = Field(default=None, max_length=400)


# ---------- Thread & message helpers ----------


async def upsert_thread_for_booking(db, booking: dict) -> Optional[dict]:
    """Idempotently create/refresh the chat thread for a chat-mode booking."""
    if booking.get("mode") != "chat":
        return None
    opens, closes = compute_window(booking["scheduled_at_iso"], int(booking["duration_min"]))
    # find therapist user id from therapist_id (therapist profile id)
    tu = await db.users.find_one(
        {"role": "therapist", "therapist_id": booking["therapist_id"]}, {"_id": 0, "id": 1}
    )
    therapist_user_id = (tu or {}).get("id", "")
    existing = await db.chat_threads.find_one({"booking_id": booking["id"]}, {"_id": 0})
    now_iso = _iso(_now_utc())
    if existing:
        await db.chat_threads.update_one(
            {"booking_id": booking["id"]},
            {"$set": {"window_opens_at_iso": opens, "window_closes_at_iso": closes}},
        )
        existing.update({"window_opens_at_iso": opens, "window_closes_at_iso": closes})
        return existing
    doc = {
        "id": str(uuid.uuid4()),
        "booking_id": booking["id"],
        "client_id": booking["user_id"],
        "therapist_id_user": therapist_user_id,
        "therapist_profile_id": booking["therapist_id"],
        "last_message_at_iso": None,
        "last_message_preview": None,
        "client_unread_count": 0,
        "therapist_unread_count": 0,
        "window_opens_at_iso": opens,
        "window_closes_at_iso": closes,
        "created_at_iso": now_iso,
    }
    await db.chat_threads.insert_one(dict(doc))
    return doc


async def close_thread_for_booking(db, booking_id: str) -> None:
    now_iso = _iso(_now_utc())
    await db.chat_threads.update_one(
        {"booking_id": booking_id},
        {"$set": {"window_closes_at_iso": now_iso}},
    )


def _require_participant(booking: dict, user: dict) -> Literal["client", "therapist"]:
    """Return the caller's role in this booking or raise 403."""
    if booking["user_id"] == user["id"]:
        return "client"
    if user.get("role") == "therapist" and user.get("therapist_id") == booking["therapist_id"]:
        return "therapist"
    raise HTTPException(status_code=403, detail="Not a participant in this chat")


# ---------- Connection manager ----------


class ConnectionManager:
    def __init__(self) -> None:
        self._conns: dict[str, list[tuple[WebSocket, str]]] = {}
        self._typing_last_ts: dict[int, float] = {}
        self._lock = asyncio.Lock()

    async def connect(self, booking_id: str, ws: WebSocket, sender_role: str) -> None:
        await ws.accept()
        async with self._lock:
            self._conns.setdefault(booking_id, []).append((ws, sender_role))

    async def disconnect(self, booking_id: str, ws: WebSocket) -> None:
        async with self._lock:
            arr = self._conns.get(booking_id, [])
            self._conns[booking_id] = [(w, r) for (w, r) in arr if w is not ws]
            if not self._conns[booking_id]:
                self._conns.pop(booking_id, None)

    async def broadcast(self, booking_id: str, payload: dict, exclude: Optional[WebSocket] = None) -> None:
        conns = list(self._conns.get(booking_id, []))
        for ws, _ in conns:
            if exclude is not None and ws is exclude:
                continue
            try:
                await ws.send_json(payload)
            except Exception:
                # best-effort — dead sockets are cleaned up on next disconnect
                pass

    def rate_limit_typing(self, ws: WebSocket) -> bool:
        """Return True if this typing event is allowed (500ms per socket)."""
        key = id(ws)
        now = time.monotonic()
        prev = self._typing_last_ts.get(key, 0.0)
        if now - prev < 0.5:
            return False
        self._typing_last_ts[key] = now
        return True


MANAGER = ConnectionManager()


# ---------- REST router ----------


def build_chat_router(db_getter: Callable[[], Any]) -> APIRouter:
    router = APIRouter(prefix="/chat", tags=["chat"])
    _db = db_getter

    async def _load_booking(booking_id: str) -> dict:
        db = _db()
        b = await db.bookings.find_one({"id": booking_id}, {"_id": 0})
        if not b:
            raise HTTPException(status_code=404, detail="Booking not found")
        return b

    async def _load_thread_or_create(booking: dict, user: dict) -> dict:
        """Ensure a thread exists for a confirmed chat booking. Also validates access."""
        role = _require_participant(booking, user)
        if booking.get("mode") != "chat":
            raise HTTPException(status_code=400, detail="Chat is only available for chat-mode bookings")
        if booking.get("status") != "confirmed":
            raise HTTPException(status_code=400, detail=f"Booking is {booking['status']}")
        db = _db()
        th = await db.chat_threads.find_one({"booking_id": booking["id"]}, {"_id": 0})
        if not th:
            th = await upsert_thread_for_booking(db, booking)
        assert th is not None
        th["_caller_role"] = role  # not persisted — attached for downstream helpers
        return th

    def _pack_window(th: dict) -> dict:
        status_val, until_open, until_close = window_status(th)
        can_send = status_val == "open"
        return {
            "window_status": status_val,
            "seconds_until_open": until_open if status_val == "not_yet" else 0,
            "seconds_until_close": until_close,
            "now_iso": _iso(_now_utc()),
            "can_send": can_send,
        }

    # ---- 3.1 thread ----
    @router.get("/{booking_id}/thread")
    async def get_thread(booking_id: str, user: dict = Depends(require_user)):
        b = await _load_booking(booking_id)
        th = await _load_thread_or_create(b, user)
        th_pub = {k: v for k, v in th.items() if not k.startswith("_")}
        return {"thread": th_pub, **_pack_window(th)}

    # ---- 3.2 list messages ----
    @router.get("/{booking_id}/messages")
    async def list_messages(
        booking_id: str,
        user: dict = Depends(require_user),
        before: Optional[str] = Query(None),
        limit: int = Query(50, ge=1, le=100),
    ):
        b = await _load_booking(booking_id)
        _ = await _load_thread_or_create(b, user)  # validates access + creates thread lazily
        db = _db()
        q: dict[str, Any] = {"booking_id": booking_id}
        if before:
            q["created_at_iso"] = {"$lt": before}
        cursor = db.chat_messages.find(q, {"_id": 0}).sort("created_at_iso", -1).limit(limit)
        docs = await cursor.to_list(limit)
        docs.reverse()  # oldest -> newest for the caller
        # Mark delivered for recipient
        caller_role = _require_participant(b, user)
        to_deliver = [
            d["id"]
            for d in docs
            if d.get("delivered_at_iso") is None and d.get("sender_role") != caller_role
        ]
        if to_deliver:
            now_iso = _iso(_now_utc())
            await db.chat_messages.update_many(
                {"id": {"$in": to_deliver}}, {"$set": {"delivered_at_iso": now_iso}}
            )
            for d in docs:
                if d["id"] in to_deliver:
                    d["delivered_at_iso"] = now_iso
        return {"messages": docs}

    # ---- 3.3 send message ----
    @router.post("/{booking_id}/messages")
    async def send_message(booking_id: str, payload: MessageIn, user: dict = Depends(require_user)):
        b = await _load_booking(booking_id)
        th = await _load_thread_or_create(b, user)
        w = _pack_window(th)
        if not w["can_send"]:
            detail = "Chat window is not open" if w["window_status"] == "not_yet" else "Chat window is closed"
            raise HTTPException(status_code=403, detail=detail)

        caller_role = th["_caller_role"]
        text_val: Optional[str] = None
        image_url: Optional[str] = None
        preview: str

        if payload.kind == "text":
            text_val = (payload.text or "").strip()
            if not text_val:
                raise HTTPException(status_code=400, detail="Text is empty")
            preview = text_val[:80]
        else:  # image
            if not payload.image_url:
                raise HTTPException(status_code=400, detail="image_url is required")
            # Scope check: url must live under this booking's uploads namespace
            expected_prefix = f"/api/uploads/chat/{booking_id}/"
            if not payload.image_url.startswith(expected_prefix):
                raise HTTPException(status_code=400, detail="image_url is not scoped to this booking")
            # File must exist on disk (whitelist by presence)
            fname = payload.image_url[len(expected_prefix):]
            fpath = UPLOADS_DIR / booking_id / fname
            if not fpath.is_file():
                raise HTTPException(status_code=400, detail="image file not found")
            image_url = payload.image_url
            preview = "📷 Image"

        db = _db()
        now_iso = _iso(_now_utc())
        msg = {
            "id": str(uuid.uuid4()),
            "booking_id": booking_id,
            "sender_id": user["id"],
            "sender_role": caller_role,
            "kind": payload.kind,
            "text": text_val,
            "image_url": image_url,
            "created_at_iso": now_iso,
            "delivered_at_iso": None,
            "read_at_iso": None,
        }
        await db.chat_messages.insert_one(dict(msg))
        recipient_field = "therapist_unread_count" if caller_role == "client" else "client_unread_count"
        await db.chat_threads.update_one(
            {"booking_id": booking_id},
            {
                "$set": {
                    "last_message_at_iso": now_iso,
                    "last_message_preview": preview,
                },
                "$inc": {recipient_field: 1},
            },
        )

        await MANAGER.broadcast(booking_id, {"type": "message", "message": msg})
        return msg

    # ---- 3.4 mark-read ----
    @router.post("/{booking_id}/mark-read")
    async def mark_read(booking_id: str, user: dict = Depends(require_user)):
        b = await _load_booking(booking_id)
        th = await _load_thread_or_create(b, user)
        caller_role = th["_caller_role"]
        db = _db()
        now_iso = _iso(_now_utc())
        res = await db.chat_messages.update_many(
            {
                "booking_id": booking_id,
                "sender_role": {"$ne": caller_role},
                "read_at_iso": None,
            },
            {"$set": {"read_at_iso": now_iso, "delivered_at_iso": now_iso}},
        )
        unread_field = "client_unread_count" if caller_role == "client" else "therapist_unread_count"
        await db.chat_threads.update_one({"booking_id": booking_id}, {"$set": {unread_field: 0}})
        await MANAGER.broadcast(
            booking_id, {"type": "read", "by": caller_role, "up_to_iso": now_iso}
        )
        return {"ok": True, "marked": res.modified_count}

    # ---- 3.5 upload image ----
    @router.post("/{booking_id}/upload-image")
    async def upload_image(
        booking_id: str,
        file: UploadFile = File(...),
        user: dict = Depends(require_user),
    ):
        b = await _load_booking(booking_id)
        th = await _load_thread_or_create(b, user)
        w = _pack_window(th)
        if not w["can_send"]:
            detail = "Chat window is not open" if w["window_status"] == "not_yet" else "Chat window is closed"
            raise HTTPException(status_code=403, detail=detail)
        ct = (file.content_type or "").lower()
        if ct not in ALLOWED_MIME:
            raise HTTPException(status_code=400, detail=f"Unsupported content-type: {ct}")
        data = await file.read()
        if len(data) > MAX_IMAGE_BYTES:
            raise HTTPException(status_code=400, detail="Image too large (max 5 MB)")
        ext = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}[ct]
        booking_dir = UPLOADS_DIR / booking_id
        booking_dir.mkdir(parents=True, exist_ok=True)
        fname = f"{uuid.uuid4().hex}.{ext}"
        fpath = booking_dir / fname
        fpath.write_bytes(data)
        return {"image_url": f"/api/uploads/chat/{booking_id}/{fname}"}

    # ---- 3.6 threads inbox ----
    @router.get("/threads")
    async def list_threads(user: dict = Depends(require_user)):
        db = _db()
        if user.get("role") == "therapist":
            q = {"therapist_id_user": user["id"]}
            caller_side: Literal["client", "therapist"] = "therapist"
        else:
            q = {"client_id": user["id"]}
            caller_side = "client"
        rows = await db.chat_threads.find(q, {"_id": 0}).sort("last_message_at_iso", -1).to_list(100)
        # Enrich: pull related bookings + therapist / client display info
        booking_ids = [r["booking_id"] for r in rows]
        bookings = {
            b["id"]: b
            async for b in db.bookings.find({"id": {"$in": booking_ids}}, {"_id": 0})
        }
        therapists = {
            t["id"]: t async for t in db.therapists.find({}, {"_id": 0}).to_list(50)
        }
        client_names: dict[str, dict] = {}
        if caller_side == "therapist":
            client_ids = list({r["client_id"] for r in rows})
            async for u in db.users.find(
                {"id": {"$in": client_ids}},
                {"_id": 0, "id": 1, "first_name": 1, "last_name": 1},
            ):
                ln = (u.get("last_name") or "").strip()
                client_names[u["id"]] = {
                    "first_name": (u.get("first_name") or "Client").strip() or "Client",
                    "last_initial": (ln[0].upper() + ".") if ln else "",
                }
        out = []
        for r in rows:
            b = bookings.get(r["booking_id"])
            if not b:
                continue
            svc_title = b.get("service_id", "")
            t = therapists.get(r["therapist_profile_id"], {})
            ws_status, until_open, until_close = window_status(r)
            unread = r["therapist_unread_count"] if caller_side == "therapist" else r["client_unread_count"]
            item = {
                **r,
                "scheduled_at_iso": b["scheduled_at_iso"],
                "service_id": b["service_id"],
                "service_title": svc_title,
                "therapist_name": t.get("name", r["therapist_profile_id"]),
                "therapist_emoji": t.get("emoji_avatar", "🌸"),
                "window_status": ws_status,
                "seconds_until_open": until_open,
                "seconds_until_close": until_close,
                "unread_count": unread,
            }
            if caller_side == "therapist":
                cn = client_names.get(r["client_id"], {"first_name": "Client", "last_initial": ""})
                item["client_display_name"] = f"{cn['first_name']} {cn['last_initial']}".strip()
            out.append(item)
        return {"threads": out}

    return router


# ---------- Uploads static route (registered separately, keeps /chat clean) ----------


def build_uploads_router(db_getter: Callable[[], Any]) -> APIRouter:
    router = APIRouter(prefix="/uploads", tags=["uploads"])
    _db = db_getter

    @router.get("/chat/{booking_id}/{filename}")
    async def get_chat_image(
        booking_id: str, filename: str, user: dict = Depends(require_user)
    ):
        # basic filename hygiene
        if "/" in filename or ".." in filename:
            raise HTTPException(status_code=400, detail="Invalid filename")
        db = _db()
        b = await db.bookings.find_one({"id": booking_id}, {"_id": 0})
        if not b:
            raise HTTPException(status_code=404, detail="Not found")
        _require_participant(b, user)
        fpath = UPLOADS_DIR / booking_id / filename
        if not fpath.is_file():
            raise HTTPException(status_code=404, detail="Not found")
        ctype, _ = mimetypes.guess_type(str(fpath))
        return FileResponse(
            path=str(fpath),
            media_type=ctype or "application/octet-stream",
            headers={"Cache-Control": "private, max-age=3600"},
        )

    return router


# ---------- WebSocket route (registered on the FastAPI app, not APIRouter) ----------


def register_chat_websocket(app: FastAPI, db_getter: Callable[[], Any]) -> None:
    _db = db_getter

    @app.websocket("/api/ws/chat/{booking_id}")
    async def ws_chat(websocket: WebSocket, booking_id: str, token: Optional[str] = Query(None)):
        # 1. Authenticate
        if not token:
            await websocket.close(code=4401)
            return
        try:
            payload = decode_jwt(token)
            user_id = payload.get("sub")
            if not user_id:
                raise ValueError("missing sub")
        except Exception:
            await websocket.close(code=4401)
            return
        db = _db()
        user = await db.users.find_one({"id": user_id}, {"_id": 0})
        if not user:
            await websocket.close(code=4401)
            return
        # 2. Load + access-check booking
        booking = await db.bookings.find_one({"id": booking_id}, {"_id": 0})
        if not booking:
            await websocket.close(code=4404)
            return
        try:
            caller_role = _require_participant(booking, user)
        except HTTPException:
            await websocket.close(code=4403)
            return
        if booking.get("mode") != "chat":
            await websocket.close(code=4400)
            return
        if booking.get("status") != "confirmed":
            await websocket.close(code=4400)
            return
        # 3. Ensure thread + accept
        th = await db.chat_threads.find_one({"booking_id": booking_id}, {"_id": 0})
        if not th:
            th = await upsert_thread_for_booking(db, booking)
        assert th is not None

        await MANAGER.connect(booking_id, websocket, caller_role)
        status_val, until_open, until_close = window_status(th)
        try:
            await websocket.send_json(
                {
                    "type": "hello",
                    "window_status": status_val,
                    "seconds_until_open": until_open if status_val == "not_yet" else 0,
                    "seconds_until_close": until_close,
                }
            )
            last_window_status = status_val

            while True:
                data = await websocket.receive_json()
                mtype = data.get("type")
                if mtype == "ping":
                    await websocket.send_json({"type": "pong"})
                elif mtype == "typing":
                    if not MANAGER.rate_limit_typing(websocket):
                        continue
                    is_typing = bool(data.get("is_typing"))
                    await MANAGER.broadcast(
                        booking_id,
                        {"type": "typing", "by": caller_role, "is_typing": is_typing},
                        exclude=websocket,
                    )
                # Lazy window transition broadcast
                fresh_thread = await db.chat_threads.find_one({"booking_id": booking_id}, {"_id": 0})
                if fresh_thread:
                    st, uo, uc = window_status(fresh_thread)
                    if st != last_window_status:
                        last_window_status = st
                        await MANAGER.broadcast(
                            booking_id,
                            {
                                "type": "window",
                                "status": st,
                                "seconds_until_open": uo if st == "not_yet" else 0,
                                "seconds_until_close": uc,
                            },
                        )
        except WebSocketDisconnect:
            pass
        except Exception as e:
            logger.exception("WS error: %s", e)
        finally:
            await MANAGER.disconnect(booking_id, websocket)


# ---------- Startup helpers ----------


async def ensure_chat_indexes(db) -> None:
    await db.chat_messages.create_index([("booking_id", 1), ("created_at_iso", 1)])
    await db.chat_messages.create_index("booking_id")
    await db.chat_threads.create_index("booking_id", unique=True)
    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
