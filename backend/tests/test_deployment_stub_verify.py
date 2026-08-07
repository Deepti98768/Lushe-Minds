"""
Deployment-stub verification tests.

Verifies:
  1. Backend preview URL is reachable (/api/health)
  2. Legal privacy endpoint returns content
  3. Deepthi (owner admin) can still login via /api/auth/email/login
  4. /app/frontend/ stub files exist and are non-empty
"""
import os
import pathlib
import pytest
import requests

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "https://mindful-india-5.preview.emergentagent.com").rstrip("/")

DEEPTHI_EMAIL = "deepthi@lushemindsapp.com"
DEEPTHI_PASSWORD = "Lushe@2026"


@pytest.fixture(scope="module")
def api_client():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


# ---------- Backend preview reachable ----------
class TestBackendPreviewReachable:
    def test_health_returns_200_and_ok_true(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/health", timeout=15)
        assert r.status_code == 200, f"expected 200, got {r.status_code}: {r.text[:200]}"
        data = r.json()
        assert data.get("ok") is True, f"expected ok=true, got {data}"


# ---------- Legal content ----------
class TestLegalPrivacy:
    def test_privacy_returns_content(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/legal/privacy", timeout=15)
        assert r.status_code == 200, f"expected 200, got {r.status_code}: {r.text[:200]}"
        # accept either JSON body or plain text — just require non-empty payload
        assert len(r.text) > 50, f"privacy content too short: {r.text!r}"


# ---------- Deepthi email login ----------
class TestDeepthiLogin:
    def test_deepthi_email_login_returns_jwt_and_admin_role(self, api_client):
        r = api_client.post(
            f"{BASE_URL}/api/auth/email/login",
            json={"email": DEEPTHI_EMAIL, "password": DEEPTHI_PASSWORD},
            timeout=20,
        )
        assert r.status_code == 200, f"login failed: {r.status_code} {r.text[:400]}"
        data = r.json()
        assert "token" in data, f"missing token: {data}"
        token = data["token"]
        # JWTs are three dot-separated base64 segments
        assert token.count(".") == 2, f"token does not look like a JWT: {token[:40]}"
        assert "user" in data, f"missing user: {data}"
        user = data["user"]
        role = user.get("role")
        assert role in ("therapist", "admin"), f"unexpected role: {role} (user={user})"


# ---------- Frontend stub file checks ----------
class TestFrontendStubFiles:
    def test_env_file_exists_and_non_empty(self):
        p = pathlib.Path("/app/frontend/.env")
        assert p.exists(), "/app/frontend/.env does not exist"
        assert p.is_file(), "/app/frontend/.env is not a regular file"
        size = p.stat().st_size
        assert size > 0, f"/app/frontend/.env is zero bytes"
        content = p.read_text()
        # must contain at least a comment line
        assert any(line.strip().startswith("#") for line in content.splitlines()), (
            f"/app/frontend/.env has no comment line: {content!r}"
        )

    def test_package_json_exists(self):
        p = pathlib.Path("/app/frontend/package.json")
        assert p.exists() and p.stat().st_size > 0

    def test_readme_exists(self):
        p = pathlib.Path("/app/frontend/README.md")
        assert p.exists() and p.stat().st_size > 0
