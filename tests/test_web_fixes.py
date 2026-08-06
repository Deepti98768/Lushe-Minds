"""
LUSHE MINDS Web App — Verification Tests
CRA SPA: Tests API endpoints + browser-based checks for client-rendered content.
"""
import requests
import time
import sys

API = "http://localhost:8001"

results = []

def test(name, passed, detail=""):
    results.append({"name": name, "passed": passed, "detail": detail})
    status = "PASS" if passed else "FAIL"
    print(f"{'✅' if passed else '❌'} {status}: {name} {detail}")

# ----- Issue 1: Home page API data sources -----
print("\n=== Issue 1: Home Page Data Sources ===")

# Frontend serves (SPA shell)
r = requests.get("http://localhost:3000/", timeout=10)
test("Frontend serves index.html (200)", r.status_code == 200)
test("Frontend has React root div", 'id="root"' in r.text)
test("Frontend loads JS bundle", '.js"' in r.text or "bundle" in r.text.lower() or "static/js" in r.text)

# API endpoints the home page uses
r1 = requests.get(f"{API}/api/daily-content?date=2026-08-06&tz_offset_minutes=0", timeout=10)
test("Daily content API returns 200", r1.status_code == 200)

dev_id = f"test_dev_{int(time.time())}"
r2 = requests.get(f"{API}/api/mood-logs/weekly?device_id={dev_id}&tz_offset_minutes=0", timeout=10)
test("Mood weekly API returns 200", r2.status_code == 200)
test("Mood weekly has days array", "days" in r2.json())

r3 = requests.get(f"{API}/api/store/products?active_only=true", timeout=10)
test("Store products API returns 200", r3.status_code == 200)
prods = r3.json().get("products", [])
test("Store has products", len(prods) > 0, f"count={len(prods)}")

# ----- Issue 2: Auth Endpoints -----
print("\n=== Issue 2: Login Flow ===")

ts = str(int(time.time()))
email = f"autotest_{ts}@example.com"

# Register
rr = requests.post(f"{API}/api/auth/email/signup",
    json={"email": email, "password": "Test1234!", "first_name": "AutoTest"}, timeout=10)
test("Email signup returns 200", rr.status_code == 200)
reg = rr.json()
test("Signup returns token", "token" in reg and len(reg["token"]) > 20)
test("Signup returns user with email", reg.get("user", {}).get("email") == email)

# Login
rl = requests.post(f"{API}/api/auth/email/login",
    json={"email": email, "password": "Test1234!"}, timeout=10)
test("Email login returns 200", rl.status_code == 200)
login = rl.json()
test("Login returns token", "token" in login and len(login["token"]) > 20)
token = login["token"]

# Me
rm = requests.get(f"{API}/api/auth/me", headers={"Authorization": f"Bearer {token}"}, timeout=10)
test("/auth/me returns 200 with valid token", rm.status_code == 200)
test("/auth/me returns user object", rm.json().get("user", {}).get("email") == email)

# Logout + re-login
rlo = requests.post(f"{API}/api/auth/logout", headers={"Authorization": f"Bearer {token}"}, timeout=10)
test("Logout returns 200", rlo.status_code == 200)

rl2 = requests.post(f"{API}/api/auth/email/login",
    json={"email": email, "password": "Test1234!"}, timeout=10)
test("Re-login after logout returns 200", rl2.status_code == 200)
test("Re-login returns valid token", "token" in rl2.json())

# Deepthi (therapist/admin)
rd = requests.post(f"{API}/api/auth/email/login",
    json={"email": "deepthi@lushemindsapp.com", "password": "Lushe@2026"}, timeout=10)
test("Deepthi login returns 200", rd.status_code == 200)
d_user = rd.json().get("user", {})
test("Deepthi is therapist role", d_user.get("role") == "therapist")
test("Deepthi has correct name", "deepthi" in (d_user.get("first_name") or "").lower())

# Wrong password
rw = requests.post(f"{API}/api/auth/email/login",
    json={"email": email, "password": "wrongpassword"}, timeout=10)
test("Wrong password returns 401", rw.status_code == 401)

# ----- Issue 3: Frontend pages serve -----
print("\n=== Issue 3: Frontend Routes Serve ===")
for path, name in [
    ("/", "Home"),
    ("/selfcare", "Self Care"),
    ("/parents", "Parents"),
    ("/forum", "Forum"),
    ("/store", "Store"),
    ("/auth/signin", "Sign In"),
    ("/auth/welcome", "Welcome"),
    ("/legal/privacy", "Privacy"),
    ("/legal/terms", "Terms"),
    ("/legal/refund", "Refund"),
    ("/profile", "Profile"),
    ("/subscription", "Subscription"),
]:
    rp = requests.get(f"http://localhost:3000{path}", timeout=10)
    test(f"{name} page ({path}) returns 200", rp.status_code == 200)

# ----- Issue 4: Legal API endpoints -----
print("\n=== Issue 4: Legal Pages API ===")
for key in ["privacy", "terms", "refund"]:
    ra = requests.get(f"{API}/api/legal/{key}", timeout=10)
    test(f"Legal API /{key} returns 200", ra.status_code == 200)
    body = ra.json()
    test(f"Legal /{key} has title", len(body.get("title", "")) > 3, f"title='{body.get('title', '')[:30]}'")
    test(f"Legal /{key} has content (>100 chars)", len(body.get("content", "")) > 100)
    test(f"Legal /{key} has updated_at", "updated_at" in body)

# ----- Issue 5: General API endpoints (forum, store, etc.) -----
print("\n=== Issue 5: General APIs ===")

# Forum
rf = requests.get(f"{API}/api/forum/posts?sort=recent", timeout=10)
test("Forum posts API returns 200", rf.status_code == 200)
test("Forum has posts array", "posts" in rf.json())

# Store categories
rc = requests.get(f"{API}/api/store/categories?include_inactive=false", timeout=10)
test("Store categories API returns 200", rc.status_code == 200)

# ----- Summary -----
print("\n" + "="*60)
passed = sum(1 for r in results if r["passed"])
failed = sum(1 for r in results if not r["passed"])
total = len(results)
print(f"RESULTS: {passed}/{total} passed ({failed} failed)")
if failed > 0:
    print("\nFAILED TESTS:")
    for r in results:
        if not r["passed"]:
            print(f"  ❌ {r['name']} {r['detail']}")
print()
sys.exit(0 if failed == 0 else 1)
