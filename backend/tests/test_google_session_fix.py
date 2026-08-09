"""
Backend smoke test for the Google Sign-In error path fix.

Verifies /api/auth/google/session no longer returns 502 under any bad-input
condition, and returns the expected user-friendly HTTP codes (400/401/422/503).
Also verifies /api/health still responds, and the preview root doesn't 500.
"""
import os
import pytest
import requests

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "").rstrip("/") or \
           os.environ.get("EXPO_BACKEND_URL", "").rstrip("/")

assert BASE_URL, "EXPO_PUBLIC_BACKEND_URL (or EXPO_BACKEND_URL) env var required"


@pytest.fixture
def api():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


# ---------- /api/health ----------
class TestHealth:
    def test_health_ok(self, api):
        r = api.get(f"{BASE_URL}/api/health", timeout=15)
        assert r.status_code == 200, f"expected 200, got {r.status_code}: {r.text[:200]}"
        body = r.json()
        assert body.get("ok") is True, f"expected ok=true, got {body}"


# ---------- /api/auth/google/session (error path fix) ----------
class TestGoogleSessionErrorPaths:
    """The fix guarantees this endpoint NEVER returns 502 on bad input."""

    def test_invalid_session_id_returns_401_not_502(self, api):
        r = api.post(
            f"{BASE_URL}/api/auth/google/session",
            json={"session_id": "test_invalid_123"},
            timeout=30,
        )
        # Must NOT be 502
        assert r.status_code != 502, f"got raw 502 Bad Gateway — fix regression! body={r.text[:200]}"
        # Emergent OAuth rejects unknown session_id → we map to 401
        # (503 also acceptable if Emergent upstream is transiently down)
        assert r.status_code in (401, 503), \
            f"expected 401 (or 503 if upstream down), got {r.status_code}: {r.text[:200]}"
        body = r.json()
        assert "detail" in body, f"missing detail in response: {body}"
        if r.status_code == 401:
            assert "sign in again" in body["detail"].lower() or "expired" in body["detail"].lower(), \
                f"unexpected 401 detail: {body['detail']}"
        else:
            assert "temporarily unavailable" in body["detail"].lower(), \
                f"unexpected 503 detail: {body['detail']}"

    def test_empty_body_returns_422_not_502(self, api):
        r = api.post(
            f"{BASE_URL}/api/auth/google/session",
            json={},
            timeout=15,
        )
        assert r.status_code != 502, f"got raw 502 — fix regression! body={r.text[:200]}"
        # Pydantic missing-required-field → 422
        assert r.status_code == 422, \
            f"expected 422 for missing session_id, got {r.status_code}: {r.text[:200]}"

    def test_empty_session_id_returns_422_not_502(self, api):
        r = api.post(
            f"{BASE_URL}/api/auth/google/session",
            json={"session_id": ""},
            timeout=15,
        )
        assert r.status_code != 502, f"got raw 502 — fix regression! body={r.text[:200]}"
        # min_length=8 validation → 422
        assert r.status_code == 422, \
            f"expected 422 for empty session_id (min_length=8), got {r.status_code}: {r.text[:200]}"

    def test_short_session_id_returns_422_not_502(self, api):
        r = api.post(
            f"{BASE_URL}/api/auth/google/session",
            json={"session_id": "abc"},
            timeout=15,
        )
        assert r.status_code != 502, f"got raw 502 — fix regression! body={r.text[:200]}"
        assert r.status_code == 422, \
            f"expected 422 for too-short session_id, got {r.status_code}: {r.text[:200]}"


# ---------- Preview root (marketing site — best effort) ----------
class TestPreviewRoot:
    """Frontend static site — should not 500. 404 is acceptable per problem statement."""

    def test_root_not_5xx(self, api):
        r = api.get(f"{BASE_URL}/", timeout=15, allow_redirects=False)
        assert r.status_code < 500, f"root returned 5xx: {r.status_code}"
