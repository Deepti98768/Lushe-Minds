"""LUSHE MINDS Phase 0 backend tests."""
import os
import pytest
import requests

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "https://mindful-india-5.preview.emergentagent.com").rstrip("/")


@pytest.fixture(scope="module")
def s():
    sess = requests.Session()
    sess.headers.update({"Content-Type": "application/json"})
    return sess


# ---------- health ----------
def test_health(s):
    r = s.get(f"{BASE_URL}/api/health", timeout=15)
    assert r.status_code == 200
    assert r.json() == {"ok": True}


# ---------- openapi ----------
def test_openapi(s):
    r = s.get(f"{BASE_URL}/api/openapi.json", timeout=15)
    assert r.status_code == 200
    paths = r.json().get("paths", {})
    for p in ["/api/health", "/api/verticals", "/api/services", "/api/services/{service_id}",
              "/api/therapists", "/api/therapists/{therapist_id}"]:
        assert p in paths, f"missing {p}"


# ---------- verticals ----------
def test_verticals(s):
    r = s.get(f"{BASE_URL}/api/verticals", timeout=15)
    assert r.status_code == 200
    v = r.json()
    assert isinstance(v, list) and len(v) == 2
    assert v[0]["id"] == "child_psychology_parenting"
    assert v[0]["tone"] == "mint"
    assert v[0]["emoji"] == "🌸"
    assert v[1]["id"] == "relational_wellness_counseling"
    assert v[1]["tone"] == "lavender"
    assert v[1]["emoji"] == "💞"
    # no _id
    for item in v:
        assert "_id" not in item


# ---------- services listing ----------
def test_services_all(s):
    r = s.get(f"{BASE_URL}/api/services", timeout=15)
    assert r.status_code == 200
    data = r.json()
    assert len(data) == 6
    for item in data:
        assert "_id" not in item


def test_services_by_vertical_child(s):
    r = s.get(f"{BASE_URL}/api/services?vertical=child_psychology_parenting", timeout=15)
    assert r.status_code == 200
    data = r.json()
    assert len(data) == 3
    for x in data:
        assert x["vertical_id"] == "child_psychology_parenting"


def test_services_by_vertical_relational(s):
    r = s.get(f"{BASE_URL}/api/services?vertical=relational_wellness_counseling", timeout=15)
    assert r.status_code == 200
    data = r.json()
    assert len(data) == 3
    for x in data:
        assert x["vertical_id"] == "relational_wellness_counseling"


# ---------- service detail: verbatim + pricing ----------
def test_quick_parenting_reality_check(s):
    r = s.get(f"{BASE_URL}/api/services/quick_parenting_reality_check", timeout=15)
    assert r.status_code == 200
    d = r.json()
    assert d["about"].startswith("Need quick expert feedback on a specific parenting dilemma?")
    assert len(d["bullets"]) == 3
    assert d["pricing"]["15min"] == {"chat": 599, "voice": 999, "video": 1299}
    assert d["pricing"]["30min"] == {"chat": 999, "voice": 1599, "video": 2199}
    assert d["pricing"]["45min"] == {"chat": 1499, "voice": 1999, "video": 2399}
    assert d["pricing"]["60min"] == {"chat": 1899, "voice": 2399, "video": 2799}


def test_couples_communication_conflict(s):
    r = s.get(f"{BASE_URL}/api/services/couples_communication_conflict", timeout=15)
    assert r.status_code == 200
    d = r.json()
    assert d["pricing"]["15min"] == {"chat": 799, "voice": 1199, "video": 1499}
    assert d["pricing"]["60min"] == {"chat": 2199, "voice": 2499, "video": 3299}


def test_mindful_parenting_child_behavior(s):
    r = s.get(f"{BASE_URL}/api/services/mindful_parenting_child_behavior", timeout=15)
    assert r.status_code == 200
    d = r.json()
    assert len(d["bullets"]) == 4
    assert d["about"].startswith("Parenting doesn't come with a manual")


def test_child_development_emotional_audit(s):
    r = s.get(f"{BASE_URL}/api/services/child_development_emotional_audit", timeout=15)
    assert r.status_code == 200
    d = r.json()
    assert len(d["bullets"]) == 4
    assert d["bullets"][0].startswith("📈 Developmental Milestone")


def test_relationship_crossroad_clarity(s):
    r = s.get(f"{BASE_URL}/api/services/relationship_crossroad_clarity", timeout=15)
    assert r.status_code == 200
    d = r.json()
    assert len(d["bullets"]) == 3


def test_individual_relationship_attachment(s):
    r = s.get(f"{BASE_URL}/api/services/individual_relationship_attachment", timeout=15)
    assert r.status_code == 200
    d = r.json()
    assert len(d["bullets"]) == 4
    assert d["about"].startswith("You don't need to be in an active partnership")


def test_service_404(s):
    r = s.get(f"{BASE_URL}/api/services/does_not_exist", timeout=15)
    assert r.status_code == 404


# ---------- therapists ----------
def test_therapists_list(s):
    r = s.get(f"{BASE_URL}/api/therapists", timeout=15)
    assert r.status_code == 200
    data = r.json()
    assert len(data) == 2
    ids = [t["id"] for t in data]
    assert "deepthi_santosh" in ids and "dr_p_anuradha" in ids
    for t in data:
        assert "_id" not in t


def test_deepthi(s):
    r = s.get(f"{BASE_URL}/api/therapists/deepthi_santosh", timeout=15)
    assert r.status_code == 200
    d = r.json()
    assert d["experience"] == "6+ Years"
    assert d["languages"] == ["English", "Hindi", "Telugu", "Tamil"]
    assert len(d["specialities"]) == 5
    assert d["emoji_avatar"] == "🌸"
    assert d["bio"].startswith("I offer a safe, non-judgmental space")


def test_anuradha(s):
    r = s.get(f"{BASE_URL}/api/therapists/dr_p_anuradha", timeout=15)
    assert r.status_code == 200
    d = r.json()
    assert d["experience"] == "32+ Years"
    assert d["languages"] == ["English"]
    assert len(d["specialities"]) == 4
    assert d["emoji_avatar"] == "🌷"
    assert d["bio"].startswith("For over 30 years")


def test_therapist_404(s):
    r = s.get(f"{BASE_URL}/api/therapists/no_one", timeout=15)
    assert r.status_code == 404


# ---------- idempotent seed ----------
def test_seed_idempotent(s):
    """Restart backend and confirm counts remain the same."""
    import subprocess, time
    r1 = s.get(f"{BASE_URL}/api/services", timeout=15).json()
    r2 = s.get(f"{BASE_URL}/api/therapists", timeout=15).json()
    r3 = s.get(f"{BASE_URL}/api/verticals", timeout=15).json()
    subprocess.run(["sudo", "supervisorctl", "restart", "backend"], check=False, capture_output=True)
    time.sleep(5)
    for _ in range(10):
        try:
            if s.get(f"{BASE_URL}/api/health", timeout=5).status_code == 200:
                break
        except Exception:
            pass
        time.sleep(1)
    r1b = s.get(f"{BASE_URL}/api/services", timeout=15).json()
    r2b = s.get(f"{BASE_URL}/api/therapists", timeout=15).json()
    r3b = s.get(f"{BASE_URL}/api/verticals", timeout=15).json()
    assert len(r1) == len(r1b) == 6
    assert len(r2) == len(r2b) == 2
    assert len(r3) == len(r3b) == 2
