"""
Backend smoke test + code inspection for LUSHE MINDS Android production
crash fix (iteration 10).

Verifies:
 1. Backend /api/health is publicly reachable (no auth) — production Android
    bundle must be able to hit it on cold start.
 2. Email/password login regression (chat_alice@example.com / Passw0rd!).
 3. Code-inspection checks on the 4 files touched by the crash-fix patch:
      - /app/mobile/app.json          newArchEnabled=false + INTERNET perm
      - /app/mobile/app/_layout.tsx   ErrorBoundary wrap + 4s splash timeout
      - /app/mobile/components/ErrorBoundary.tsx (must exist)
      - /app/mobile/.env              EXPO_PUBLIC_BACKEND_URL is https
 4. No hardcoded preview URLs inside mobile src/app/components (only .env).
"""
import json
import os
import re
import subprocess
from pathlib import Path

import pytest
import requests

BASE_URL = os.environ["EXPO_BACKEND_URL"].rstrip("/") if os.environ.get("EXPO_BACKEND_URL") \
    else "https://mindful-india-5.preview.emergentagent.com"

MOBILE = Path("/app/mobile")


# ---------- Backend reachability ----------

class TestBackendReachability:
    def test_health_head_returns_2xx_or_405(self):
        r = requests.head(f"{BASE_URL}/api/health", timeout=15)
        # FastAPI GET-only route returns 405 on HEAD; that's fine, endpoint is up.
        assert r.status_code in (200, 405), f"unexpected status {r.status_code}"

    def test_health_get_returns_json_ok(self):
        r = requests.get(f"{BASE_URL}/api/health", timeout=15)
        assert r.status_code == 200
        ct = r.headers.get("content-type", "")
        assert "application/json" in ct, f"expected JSON not HTML redirect, got {ct}"
        body = r.json()
        assert body.get("ok") is True, f"body={body}"

    def test_health_no_auth_required(self):
        # explicitly send no cookies/headers
        s = requests.Session()
        s.headers.clear()
        s.headers["User-Agent"] = "LusheMindsAndroid/1.0"
        r = s.get(f"{BASE_URL}/api/health", timeout=15)
        assert r.status_code == 200


# ---------- Auth regression ----------

class TestAuthRegression:
    def test_email_login_alice(self):
        r = requests.post(
            f"{BASE_URL}/api/auth/email/login",
            json={"email": "chat_alice@example.com", "password": "Passw0rd!"},
            timeout=15,
        )
        assert r.status_code == 200, r.text
        data = r.json()
        assert data.get("token"), "missing token"
        assert data["user"]["email"] == "chat_alice@example.com"
        assert data["user"]["role"] == "client"


# ---------- Code inspection ----------

class TestAppJson:
    def setup_method(self):
        self.cfg = json.loads((MOBILE / "app.json").read_text())["expo"]

    def test_new_arch_disabled(self):
        assert self.cfg.get("newArchEnabled") is False, \
            "newArchEnabled must be false to avoid Fabric/Turbo native crash"

    def test_android_permissions_include_internet(self):
        perms = self.cfg["android"]["permissions"]
        assert "INTERNET" in perms
        assert "ACCESS_NETWORK_STATE" in perms

    def test_android_package_set(self):
        assert self.cfg["android"]["package"] == "com.lusheminds.myapp"


class TestLayoutTsx:
    def setup_method(self):
        self.txt = (MOBILE / "app/_layout.tsx").read_text()

    def test_error_boundary_import(self):
        assert 'from "@/components/ErrorBoundary"' in self.txt or \
               "from '@/components/ErrorBoundary'" in self.txt

    def test_root_wrapped_in_error_boundary(self):
        assert "<ErrorBoundary>" in self.txt and "</ErrorBoundary>" in self.txt

    def test_splash_hide_timeout_4000(self):
        assert re.search(r"setTimeout\(\s*hide\s*,\s*4000\s*\)", self.txt), \
            "expected 4000ms splash hide fallback"

    def test_global_error_handler_installed(self):
        assert "setGlobalHandler" in self.txt

    def test_prevent_auto_hide_swallows_error(self):
        assert "preventAutoHideAsync().catch(" in self.txt


class TestErrorBoundaryFile:
    def test_file_exists_and_is_class_component(self):
        p = MOBILE / "components/ErrorBoundary.tsx"
        assert p.exists(), "ErrorBoundary.tsx must exist"
        s = p.read_text()
        assert "getDerivedStateFromError" in s
        assert "componentDidCatch" in s
        assert 'testID="error-boundary-retry"' in s


class TestEnvFile:
    def setup_method(self):
        self.env = (MOBILE / ".env").read_text()

    def test_backend_url_is_https_public(self):
        m = re.search(r"^EXPO_PUBLIC_BACKEND_URL=(\S+)$", self.env, re.MULTILINE)
        assert m, "EXPO_PUBLIC_BACKEND_URL missing"
        url = m.group(1)
        assert url.startswith("https://"), f"must be https, got {url}"
        # sanity: same host is reachable
        r = requests.get(f"{url.rstrip('/')}/api/health", timeout=15)
        assert r.status_code == 200

    def test_razorpay_key_present(self):
        assert re.search(r"^EXPO_PUBLIC_RAZORPAY_KEY_ID=rzp_(live|test)_",
                         self.env, re.MULTILINE)


class TestNoHardcodedUrls:
    def test_no_preview_url_in_source(self):
        # Only .env should contain the preview URL — never hardcoded in src.
        result = subprocess.run(
            ["grep", "-rn", "-E",
             r"preview\.emergentagent\.com|mindful-india-5",
             "src", "app", "components"],
            cwd=str(MOBILE), capture_output=True, text=True,
        )
        # grep exit 1 = no matches (desired)
        assert result.returncode == 1, \
            f"found hardcoded URL(s):\n{result.stdout}"
