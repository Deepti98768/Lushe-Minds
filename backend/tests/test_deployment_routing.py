"""
Deployment routing verification tests.

Verifies the fix for the "mobile-only application" mojibake issue that
appeared when the backend service URL was hit directly with no root handler.

Coverage:
  1. Public preview root  -> Vite marketing HTML (no "mobile-only" text).
  2. /api/health          -> JSON {"ok": true}.
  3. /privacy             -> Vite React-Router marketing page (HTML, not JSON).
  4. /api/legal/privacy   -> JSON with page.key='privacy' and non-empty content.
  5. Backend direct (localhost:8001/) -> clean JSON with proper UTF-8 é.
"""
import os
import re
import pytest
import requests

PUBLIC_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "https://mindful-india-5.preview.emergentagent.com").rstrip("/")
BACKEND_DIRECT = "http://localhost:8001"

FORBIDDEN_STRINGS = ["mobile-only application", "Please use the mobile app"]


# ---------- (1) Marketing site at root ----------
class TestPublicRoot:
    def test_root_returns_html(self):
        r = requests.get(PUBLIC_URL + "/", timeout=15)
        assert r.status_code == 200, f"status={r.status_code} body[:200]={r.text[:200]!r}"
        ctype = r.headers.get("Content-Type", "").lower()
        assert "text/html" in ctype, f"Expected text/html, got {ctype}"

    def test_root_has_lushe_minds_title(self):
        r = requests.get(PUBLIC_URL + "/", timeout=15)
        body = r.text
        # Accept either "Lushe Minds" or "Lushé Minds" (index.html likely uses ASCII).
        assert re.search(r"Lush[eé] Minds", body), f"Missing 'Lushe Minds' in body[:400]={body[:400]!r}"

    def test_root_has_no_mobile_only_text(self):
        r = requests.get(PUBLIC_URL + "/", timeout=15)
        for s in FORBIDDEN_STRINGS:
            assert s not in r.text, f"Forbidden string '{s}' found in preview root response"


# ---------- (2) /api/health ----------
class TestApiHealth:
    def test_health_status_and_body(self):
        r = requests.get(PUBLIC_URL + "/api/health", timeout=15)
        assert r.status_code == 200, f"status={r.status_code} body={r.text[:200]!r}"
        ctype = r.headers.get("Content-Type", "").lower()
        assert "application/json" in ctype, f"Expected application/json, got {ctype}"
        data = r.json()
        assert data == {"ok": True}, f"Unexpected health body: {data!r}"


# ---------- (3) /privacy served as HTML by Vite ----------
class TestPrivacyMarketing:
    def test_privacy_html_page(self):
        r = requests.get(PUBLIC_URL + "/privacy", timeout=15)
        assert r.status_code == 200, f"status={r.status_code} body[:200]={r.text[:200]!r}"
        ctype = r.headers.get("Content-Type", "").lower()
        assert "text/html" in ctype, f"Expected text/html, got {ctype} body[:200]={r.text[:200]!r}"
        # Should not be a JSON payload
        stripped = r.text.strip()
        assert not (stripped.startswith("{") and stripped.endswith("}")), \
            "Privacy page returned JSON instead of HTML"
        for s in FORBIDDEN_STRINGS:
            assert s not in r.text


# ---------- (4) /api/legal/privacy returns JSON ----------
class TestApiLegalPrivacy:
    def test_legal_privacy_json(self):
        r = requests.get(PUBLIC_URL + "/api/legal/privacy", timeout=15)
        assert r.status_code == 200, f"status={r.status_code} body={r.text[:300]!r}"
        ctype = r.headers.get("Content-Type", "").lower()
        assert "application/json" in ctype, f"Expected application/json, got {ctype}"
        data = r.json()
        # Accept either {"page": {...}} or the page inline.
        page = data.get("page", data)
        assert isinstance(page, dict), f"Expected dict page, got {type(page).__name__}: {data!r}"
        assert page.get("key") == "privacy", f"Expected key='privacy', got {page.get('key')!r}"
        content = page.get("content") or page.get("body") or ""
        assert isinstance(content, str) and len(content.strip()) > 0, \
            f"Expected non-empty content, got {content!r}"


# ---------- (5) Backend direct: clean JSON, no mojibake ----------
class TestBackendDirect:
    def test_root_returns_json(self):
        r = requests.get(BACKEND_DIRECT + "/", timeout=10)
        assert r.status_code == 200, f"status={r.status_code}"
        ctype = r.headers.get("Content-Type", "").lower()
        assert "application/json" in ctype, f"Expected application/json, got {ctype}"

    def test_root_no_mobile_only_text(self):
        r = requests.get(BACKEND_DIRECT + "/", timeout=10)
        for s in FORBIDDEN_STRINGS:
            assert s not in r.text, f"Forbidden string '{s}' found in backend root response"

    def test_root_service_field(self):
        r = requests.get(BACKEND_DIRECT + "/", timeout=10)
        data = r.json()
        assert data.get("status") == "ok"
        assert "Lush" in data.get("service", ""), f"Missing brand name: {data!r}"

    def test_root_utf8_e_acute_encoding(self):
        """The raw response bytes must contain 0xC3 0xA9 ('é' in UTF-8),
        NOT the double-encoded mojibake sequence 0xC3 0x83 0xC2 0xA9 ('Ã©').
        """
        r = requests.get(BACKEND_DIRECT + "/", timeout=10)
        raw = r.content  # raw bytes
        # Assert Ã© mojibake sequence (bytes for U+00C3 U+00A9 as UTF-8) is NOT present
        mojibake = b"\xc3\x83\xc2\xa9"
        assert mojibake not in raw, f"Mojibake bytes found in raw body: {raw!r}"
        # Assert proper 'é' UTF-8 bytes ARE present
        assert b"\xc3\xa9" in raw, (
            f"Expected UTF-8 'é' bytes 0xC3 0xA9 in raw body, got: {raw!r}"
        )
        # And decoded string should contain the literal é character
        text = raw.decode("utf-8")
        assert "é" in text, f"Decoded body missing 'é': {text!r}"


@pytest.fixture(autouse=True)
def _fast():
    yield
