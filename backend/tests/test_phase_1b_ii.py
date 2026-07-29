"""Phase 1B-ii backend tests.

Covers:
 1. Role-lock on all 3 public signup endpoints (client-supplied role='therapist'
    must be IGNORED — resulting user.role='client').
 2. Seeded therapist email/login unaffected.
 3. PATCH /api/auth/me interest_area happy path + invalid value → 422.
 4. Logout tolerant (regression).
 5. /api/auth/me public shape includes 'interest_area' key.
"""
from __future__ import annotations

import os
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
def s():
    sess = requests.Session()
    sess.headers.update({"Content-Type": "application/json"})
    return sess


# ---------- 1. Role lock on signup ----------

class TestRoleLockSignup:
    def test_email_signup_role_therapist_ignored(self, s):
        email = f"TEST_role_{uuid.uuid4().hex[:8]}@example.com"
        r = s.post(f"{API}/auth/email/signup", json={
            "email": email,
            "password": "Lushe@2026",
            "first_name": "Rolelock",
            "role": "therapist",  # must be ignored
        })
        assert r.status_code == 200, f"{r.status_code} {r.text}"
        body = r.json()
        assert body.get("is_new_user") is True
        assert body["user"]["role"] == "client", f"role leaked: {body['user']}"
        # verify server-side persistence via /me
        me = s.get(f"{API}/auth/me", headers={"Authorization": f"Bearer {body['token']}"})
        assert me.status_code == 200
        assert me.json()["user"]["role"] == "client"

    def test_phone_verify_otp_role_therapist_ignored(self, s):
        phone_digits = f"98{uuid.uuid4().int % 100000000:08d}"
        r = s.post(f"{API}/auth/phone/verify-otp", json={
            "phone": phone_digits,
            "code": "000000",
            "first_name": "PhoneRole",
            "role": "therapist",
        })
        assert r.status_code == 200, f"{r.status_code} {r.text}"
        body = r.json()
        assert body["is_new_user"] is True
        assert body["user"]["role"] == "client"

    def test_dev_google_role_therapist_ignored(self, s):
        email = f"TEST_gr_{uuid.uuid4().hex[:8]}@example.com"
        r = s.post(f"{API}/auth/dev/google", json={
            "email": email,
            "first_name": "GoogleRole",
            "role": "therapist",
        })
        assert r.status_code == 200, f"{r.status_code} {r.text}"
        body = r.json()
        assert body["is_new_user"] is True
        assert body["user"]["role"] == "client"


# ---------- 2. Seeded therapist unaffected ----------

class TestTherapistLogin:
    def test_deepthi_login_role_therapist(self, s):
        r = s.post(f"{API}/auth/email/login", json={
            "email": "deepthi@lushemindsapp.com",
            "password": "Lushe@2026",
        })
        assert r.status_code == 200, f"{r.status_code} {r.text}"
        body = r.json()
        assert body["user"]["role"] == "therapist"
        assert body["user"].get("therapist_id") == "deepthi_santosh"


# ---------- 3. Interest area PATCH ----------

@pytest.fixture(scope="module")
def fresh_client_token(s):
    email = f"TEST_int_{uuid.uuid4().hex[:8]}@example.com"
    r = s.post(f"{API}/auth/email/signup", json={
        "email": email,
        "password": "Lushe@2026",
        "first_name": "Interest",
    })
    assert r.status_code == 200, r.text
    return r.json()["token"]


class TestInterestArea:
    def test_me_shape_includes_interest_area(self, s, fresh_client_token):
        r = s.get(f"{API}/auth/me", headers={"Authorization": f"Bearer {fresh_client_token}"})
        assert r.status_code == 200
        user = r.json()["user"]
        assert "interest_area" in user, f"missing key: {list(user.keys())}"
        # Newly signed-up user with no interest picked yet
        assert user["interest_area"] in (None, "")

    def test_patch_me_valid_interest_persists(self, s, fresh_client_token):
        hdr = {"Authorization": f"Bearer {fresh_client_token}"}
        r = s.patch(f"{API}/auth/me", json={"interest_area": "parenting"}, headers=hdr)
        assert r.status_code == 200, r.text
        assert r.json()["user"]["interest_area"] == "parenting"
        # GET to verify persistence
        me = s.get(f"{API}/auth/me", headers=hdr)
        assert me.status_code == 200
        assert me.json()["user"]["interest_area"] == "parenting"

    def test_patch_me_all_three_values(self, s, fresh_client_token):
        hdr = {"Authorization": f"Bearer {fresh_client_token}"}
        for v in ("relationships", "personal_wellness", "parenting"):
            r = s.patch(f"{API}/auth/me", json={"interest_area": v}, headers=hdr)
            assert r.status_code == 200, f"{v}: {r.text}"
            assert r.json()["user"]["interest_area"] == v

    def test_patch_me_invalid_interest_returns_422(self, s, fresh_client_token):
        hdr = {"Authorization": f"Bearer {fresh_client_token}"}
        r = s.patch(f"{API}/auth/me", json={"interest_area": "gaming"}, headers=hdr)
        assert r.status_code == 422, f"expected 422, got {r.status_code}: {r.text}"

    def test_patch_me_name_edit(self, s, fresh_client_token):
        hdr = {"Authorization": f"Bearer {fresh_client_token}"}
        r = s.patch(f"{API}/auth/me", json={"first_name": "Renamed", "last_name": "Kumar"}, headers=hdr)
        assert r.status_code == 200, r.text
        u = r.json()["user"]
        assert u["first_name"] == "Renamed"
        assert u["last_name"] == "Kumar"


# ---------- 4. Logout tolerant regression ----------

class TestLogout:
    def test_logout_no_bearer_200(self):
        r = requests.post(f"{API}/auth/logout")
        assert r.status_code == 200
        assert r.json() == {"ok": True}

    def test_logout_with_bearer_200(self, s, fresh_client_token):
        r = requests.post(f"{API}/auth/logout", headers={"Authorization": f"Bearer {fresh_client_token}"})
        assert r.status_code == 200
        assert r.json() == {"ok": True}


# ---------- 5. is_new_user flag on email signup ----------

class TestIsNewUserFlag:
    def test_email_signup_is_new_user_true(self, s):
        email = f"TEST_new_{uuid.uuid4().hex[:8]}@example.com"
        r = s.post(f"{API}/auth/email/signup", json={
            "email": email,
            "password": "Lushe@2026",
            "first_name": "N",
        })
        assert r.status_code == 200, r.text
        assert r.json().get("is_new_user") is True

    def test_email_login_no_is_new_user(self, s):
        # Existing therapist — login should NOT flag as new
        r = s.post(f"{API}/auth/email/login", json={
            "email": "deepthi@lushemindsapp.com",
            "password": "Lushe@2026",
        })
        assert r.status_code == 200
        # per spec email/login returns {token, user}, no is_new_user flag needed
        assert r.json().get("is_new_user") in (None, False)

    def test_phone_verify_existing_phone_is_new_user_false(self, s):
        phone = f"98{uuid.uuid4().int % 100000000:08d}"
        # first call — creates
        r1 = s.post(f"{API}/auth/phone/verify-otp", json={"phone": phone, "code": "000000"})
        assert r1.status_code == 200
        assert r1.json()["is_new_user"] is True
        # second call — existing
        r2 = s.post(f"{API}/auth/phone/verify-otp", json={"phone": phone, "code": "000000"})
        assert r2.status_code == 200
        assert r2.json()["is_new_user"] is False
