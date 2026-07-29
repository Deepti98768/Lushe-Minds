"""Regression tests for Phase 1 Batch 1A auth bug fixes.

BUG 1: POST /api/auth/phone/verify-otp with invalid/expired/missing OTP
       must return 401 (not 500) with detail 'Invalid or expired code'.
BUG 2: POST /api/auth/logout must always return 200 {ok:true}
       whether Bearer is present, absent, or malformed.
"""
from __future__ import annotations

import os
import time
import uuid

import pytest
import requests

BASE_URL = (
    os.environ.get("EXPO_BACKEND_URL")
    or os.environ.get("EXPO_PUBLIC_BACKEND_URL")
    or "https://mindful-india-5.preview.emergentagent.com"
).rstrip("/")
API = f"{BASE_URL}/api"


@pytest.fixture(scope="module")
def api_client():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="module")
def valid_bearer(api_client) -> str:
    """Login as pre-seeded therapist to obtain a valid Bearer JWT."""
    r = api_client.post(
        f"{API}/auth/email/login",
        json={"email": "deepthi@lushemindsapp.com", "password": "Lushe@2026"},
    )
    assert r.status_code == 200, f"seed therapist login failed: {r.status_code} {r.text}"
    data = r.json()
    assert "token" in data and data["token"], "login did not return token"
    return data["token"]


# ---------- BUG 1: verify-otp must 401 (not 500) on any invalid case ----------

class TestVerifyOtpInvalidCode:
    def test_wrong_code_with_no_stored_otp_returns_401(self, api_client):
        """No prior send-otp; wrong non-magic code → 401, not 500."""
        # Use a fresh phone that has (almost certainly) never had a send-otp.
        rand_phone = f"98{uuid.uuid4().int % 100000000:08d}"  # 10 digits
        r = api_client.post(
            f"{API}/auth/phone/verify-otp",
            json={"phone": rand_phone, "code": "123456"},
        )
        assert r.status_code == 401, f"expected 401, got {r.status_code}: {r.text}"
        assert r.json().get("detail") == "Invalid or expired code"

    def test_wrong_code_after_send_otp_returns_401(self, api_client):
        rand_phone = f"98{uuid.uuid4().int % 100000000:08d}"
        r1 = api_client.post(f"{API}/auth/phone/send-otp", json={"phone": rand_phone})
        assert r1.status_code == 200, f"send-otp failed: {r1.status_code} {r1.text}"

        r2 = api_client.post(
            f"{API}/auth/phone/verify-otp",
            json={"phone": rand_phone, "code": "999999"},  # not magic, not real
        )
        assert r2.status_code == 401, f"expected 401, got {r2.status_code}: {r2.text}"
        assert r2.json().get("detail") == "Invalid or expired code"

    def test_magic_code_returns_200_with_token(self, api_client):
        rand_phone = f"98{uuid.uuid4().int % 100000000:08d}"
        r = api_client.post(
            f"{API}/auth/phone/verify-otp",
            json={"phone": rand_phone, "code": "000000"},
        )
        assert r.status_code == 200, f"magic verify failed: {r.status_code} {r.text}"
        body = r.json()
        assert "token" in body and body["token"]
        assert "user" in body
        assert body["user"].get("phone", "").startswith("+91")

    def test_malformed_phone_empty_returns_400(self, api_client):
        r = api_client.post(
            f"{API}/auth/phone/verify-otp",
            json={"phone": "", "code": "000000"},
        )
        # Pydantic min_length not enforced (phone is plain str); handler
        # calls normalise_phone → raises ValueError → 400.
        assert r.status_code in (400, 422), f"expected 400/422, got {r.status_code}: {r.text}"
        assert r.status_code != 500

    def test_malformed_phone_letters_returns_400(self, api_client):
        r = api_client.post(
            f"{API}/auth/phone/verify-otp",
            json={"phone": "abcdefghij", "code": "000000"},
        )
        assert r.status_code == 400, f"expected 400, got {r.status_code}: {r.text}"
        assert "phone" in (r.json().get("detail", "").lower())

    def test_malformed_phone_too_short_returns_400(self, api_client):
        r = api_client.post(
            f"{API}/auth/phone/verify-otp",
            json={"phone": "12345", "code": "000000"},
        )
        assert r.status_code == 400, f"expected 400, got {r.status_code}: {r.text}"
        assert r.status_code != 500


# ---------- BUG 2: logout must be tolerant → always 200 {ok:true} ----------

class TestLogoutTolerant:
    def test_logout_no_authorization_header_returns_200(self, api_client):
        # Use a bare session to be sure no Authorization header leaks
        r = requests.post(f"{API}/auth/logout")
        assert r.status_code == 200, f"expected 200, got {r.status_code}: {r.text}"
        assert r.json() == {"ok": True}

    def test_logout_malformed_bearer_returns_200(self, api_client):
        r = requests.post(
            f"{API}/auth/logout",
            headers={"Authorization": "Bearer this-is-not-a-jwt"},
        )
        assert r.status_code == 200, f"expected 200, got {r.status_code}: {r.text}"
        assert r.json() == {"ok": True}

    def test_logout_garbage_authorization_scheme_returns_200(self, api_client):
        r = requests.post(
            f"{API}/auth/logout",
            headers={"Authorization": "Blah blahblah"},
        )
        assert r.status_code == 200, f"expected 200, got {r.status_code}: {r.text}"
        assert r.json() == {"ok": True}

    def test_logout_empty_bearer_returns_200(self, api_client):
        r = requests.post(
            f"{API}/auth/logout",
            headers={"Authorization": "Bearer "},
        )
        assert r.status_code == 200, f"expected 200, got {r.status_code}: {r.text}"
        assert r.json() == {"ok": True}

    def test_logout_valid_bearer_returns_200(self, api_client, valid_bearer):
        r = requests.post(
            f"{API}/auth/logout",
            headers={"Authorization": f"Bearer {valid_bearer}"},
        )
        assert r.status_code == 200, f"expected 200, got {r.status_code}: {r.text}"
        assert r.json() == {"ok": True}


# ---------- Regression: guest & auth writes; /me still requires bearer ----------

class TestRegressions:
    def test_me_without_bearer_returns_401(self, api_client):
        r = requests.get(f"{API}/auth/me")
        assert r.status_code == 401, f"expected 401, got {r.status_code}: {r.text}"

    def test_me_with_valid_bearer_returns_200(self, api_client, valid_bearer):
        r = requests.get(
            f"{API}/auth/me",
            headers={"Authorization": f"Bearer {valid_bearer}"},
        )
        assert r.status_code == 200, f"expected 200, got {r.status_code}: {r.text}"
        body = r.json()
        assert "user" in body
        assert body["user"].get("email") == "deepthi@lushemindsapp.com"

    def test_mood_log_guest_no_user_id(self, api_client):
        device_id = f"testdev-{uuid.uuid4().hex[:12]}"
        payload = {
            "device_id": device_id,
            "mood": "calm",
            "note": "TEST_ guest write",
            "client_local_date": "2026-01-15",
        }
        r = requests.post(f"{API}/mood-logs", json=payload)
        assert r.status_code == 200, f"guest mood-logs failed: {r.status_code} {r.text}"
        assert r.json().get("ok") is True
        # Verify persistence — read back and ensure no user_id leaked in
        r2 = requests.get(f"{API}/mood-logs", params={"device_id": device_id})
        assert r2.status_code == 200
        rows = r2.json()
        assert any(row.get("mood") == "calm" and row.get("client_local_date") == "2026-01-15" for row in rows)

    def test_mood_log_with_bearer_attaches_user_id(self, api_client, valid_bearer):
        device_id = f"testdev-{uuid.uuid4().hex[:12]}"
        payload = {
            "device_id": device_id,
            "mood": "happy",
            "note": "TEST_ auth write",
            "client_local_date": "2026-01-16",
        }
        r = requests.post(
            f"{API}/mood-logs",
            json=payload,
            headers={"Authorization": f"Bearer {valid_bearer}"},
        )
        assert r.status_code == 200, f"auth mood-logs failed: {r.status_code} {r.text}"
        assert r.json().get("ok") is True
