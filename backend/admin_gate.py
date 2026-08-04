"""Owner-admin gate — only Deepthi (the platform owner) can access admin surfaces."""
from __future__ import annotations

from fastapi import Depends, HTTPException

from auth import require_user

OWNER_EMAIL = "deepthi@lushemindsapp.com"


def is_owner_admin(user: dict) -> bool:
    return (user or {}).get("email", "").lower() == OWNER_EMAIL


async def require_owner_admin(user: dict = Depends(require_user)) -> dict:
    if not is_owner_admin(user):
        raise HTTPException(status_code=403, detail="Owner admin only")
    return user
