"""
LUSHE MINDS Web App — Comprehensive Verification Tests
Covers: Home, Auth, Admin CRUD, Forgot Password, Routes, Legal, Forum, Store
"""
import requests
import time
import sys

API = "http://localhost:8001"
WEB = "http://localhost:3000"

results = []

def test(name, passed, detail=""):
    results.append({"name": name, "passed": passed, "detail": detail})
    status = "PASS" if passed else "FAIL"
    icon = "\u2705" if passed else "\u274c"
    print(f"{icon} {status}: {name} {detail}")

# =====================================================================
# SECTION 1: Frontend SPA Shell
# =====================================================================
print("\n=== Section 1: Frontend SPA Shell ===")

r = requests.get(f"{WEB}/", timeout=10)
test("Frontend serves index.html (200)", r.status_code == 200)
test("Frontend has React root div", 'id="root"' in r.text)
test("Frontend loads JS bundle", "static/js" in r.text or ".js" in r.text)

# =====================================================================
# SECTION 2: Home Page API Data Sources
# =====================================================================
print("\n=== Section 2: Home Page APIs ===")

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

# =====================================================================
# SECTION 3: Auth Endpoints (Signup, Login, Me, Logout)
# =====================================================================
print("\n=== Section 3: Auth Flow ===")

ts = str(int(time.time()))
email = f"autotest_{ts}@example.com"

# Register
rr = requests.post(f"{API}/api/auth/email/signup",
    json={"email": email, "password": "Test1234!", "first_name": "AutoTest"}, timeout=10)
test("Email signup returns 200", rr.status_code == 200)
reg = rr.json()
test("Signup returns token", "token" in reg and len(reg.get("token", "")) > 20)
test("Signup returns user with email", reg.get("user", {}).get("email") == email)

# Login
rl = requests.post(f"{API}/api/auth/email/login",
    json={"email": email, "password": "Test1234!"}, timeout=10)
test("Email login returns 200", rl.status_code == 200)
login = rl.json()
test("Login returns token", "token" in login and len(login.get("token", "")) > 20)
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

# Wrong password
rw = requests.post(f"{API}/api/auth/email/login",
    json={"email": email, "password": "wrongpassword"}, timeout=10)
test("Wrong password returns 401", rw.status_code == 401)

# =====================================================================
# SECTION 4: Deepthi (Admin/Therapist) Login
# =====================================================================
print("\n=== Section 4: Deepthi Admin Login ===")

rd = requests.post(f"{API}/api/auth/email/login",
    json={"email": "deepthi@lushemindsapp.com", "password": "Lushe@2026"}, timeout=10)
test("Deepthi login returns 200", rd.status_code == 200)
d_data = rd.json()
d_user = d_data.get("user", {})
test("Deepthi is therapist role", d_user.get("role") == "therapist")
test("Deepthi has correct name", "deepthi" in (d_user.get("first_name") or "").lower())
admin_token = d_data.get("token", "")
test("Deepthi has valid token", len(admin_token) > 20)

# =====================================================================
# SECTION 5: Forgot Password Flow
# =====================================================================
print("\n=== Section 5: Forgot Password Flow ===")

fp_req = requests.post(f"{API}/api/auth/forgot-password/request",
    json={"email": email}, timeout=10)
test("Forgot password request returns 200", fp_req.status_code == 200)
fp_data = fp_req.json()
test("Forgot password response has ok=true", fp_data.get("ok") is True)
dev_otp = fp_data.get("dev_otp", "")
test("Dev mode returns OTP for testing", len(dev_otp) > 0, f"otp={dev_otp}")

# Verify OTP
fp_verify = requests.post(f"{API}/api/auth/forgot-password/verify",
    json={"email": email, "otp": dev_otp}, timeout=10)
test("Forgot password verify returns 200", fp_verify.status_code == 200)
verify_data = fp_verify.json()
reset_token = verify_data.get("reset_token", "")
test("Verify returns reset_token", len(reset_token) > 0)

# Reset password
new_password = "NewPass1234!"
fp_reset = requests.post(f"{API}/api/auth/forgot-password/reset",
    json={"reset_token": reset_token, "new_password": new_password}, timeout=10)
test("Forgot password reset returns 200", fp_reset.status_code == 200)
test("Reset response has ok=true", fp_reset.json().get("ok") is True)

# Login with new password
rl_new = requests.post(f"{API}/api/auth/email/login",
    json={"email": email, "password": new_password}, timeout=10)
test("Login with new password succeeds", rl_new.status_code == 200)

# Old password should fail
rl_old = requests.post(f"{API}/api/auth/email/login",
    json={"email": email, "password": "Test1234!"}, timeout=10)
test("Old password no longer works", rl_old.status_code == 401)

# =====================================================================
# SECTION 6: Admin CRUD - Products
# =====================================================================
print("\n=== Section 6: Admin Products CRUD ===")

admin_headers = {"Authorization": f"Bearer {admin_token}"}

# List products
rp_list = requests.get(f"{API}/api/store/products?active_only=false", headers=admin_headers, timeout=10)
test("Admin list products returns 200", rp_list.status_code == 200)
existing_products = rp_list.json().get("products", [])
test("Products list is an array", isinstance(existing_products, list))

# Create product (backend requires price_paise + digital_file_url)
new_product = {
    "title": f"Test Product {ts}",
    "description": "Auto-test product",
    "price_paise": 9900,
    "digital_file_url": "https://example.com/test.pdf",
    "content_type": "pdf",
    "is_active": True,
}
rp_create = requests.post(f"{API}/api/store/admin/products",
    json=new_product, headers=admin_headers, timeout=10)
test("Admin create product returns 200", rp_create.status_code == 200)
created_product = rp_create.json()
# Response is nested: {"product": {...}}
product_obj = created_product.get("product", created_product)
product_id = product_obj.get("id", "")
test("Created product has id", len(product_id) > 0, f"id={product_id}")
test("Created product has correct title", product_obj.get("title") == new_product["title"])

# Patch product
if product_id:
    rp_patch = requests.patch(f"{API}/api/store/admin/products/{product_id}",
        json={"title": f"Updated Product {ts}"}, headers=admin_headers, timeout=10)
    test("Admin patch product returns 200", rp_patch.status_code == 200)
    patched_obj = rp_patch.json().get("product", rp_patch.json())
    test("Patched product title updated", patched_obj.get("title") == f"Updated Product {ts}")

    # Delete product
    rp_del = requests.delete(f"{API}/api/store/admin/products/{product_id}",
        headers=admin_headers, timeout=10)
    test("Admin delete product returns 200", rp_del.status_code == 200)

# =====================================================================
# SECTION 7: Admin CRUD - Categories
# =====================================================================
print("\n=== Section 7: Admin Categories CRUD ===")

rc_list = requests.get(f"{API}/api/store/categories?include_inactive=true",
    headers=admin_headers, timeout=10)
test("Admin list categories returns 200", rc_list.status_code == 200)
cats = rc_list.json().get("categories", [])
test("Categories list is an array", isinstance(cats, list))
test("Categories count > 0", len(cats) > 0, f"count={len(cats)}")

# Create category
new_cat = {
    "name": f"Test Cat {ts}",
    "slug": f"test-cat-{ts}",
    "icon_emoji": "🧪",
    "sort_order": 999,
    "is_active": True,
}
rc_create = requests.post(f"{API}/api/store/categories",
    json=new_cat, headers=admin_headers, timeout=10)
test("Admin create category returns 200", rc_create.status_code == 200)
created_cat_resp = rc_create.json()
# Response is nested: {"category": {...}}
cat_obj = created_cat_resp.get("category", created_cat_resp)
cat_id = cat_obj.get("id", "")
test("Created category has id", len(cat_id) > 0, f"id={cat_id}")

# Patch category
if cat_id:
    rc_patch = requests.patch(f"{API}/api/store/categories/{cat_id}",
        json={"name": f"Updated Cat {ts}"}, headers=admin_headers, timeout=10)
    test("Admin patch category returns 200", rc_patch.status_code == 200)

    # Delete category
    rc_del = requests.delete(f"{API}/api/store/categories/{cat_id}",
        headers=admin_headers, timeout=10)
    test("Admin delete category returns 200", rc_del.status_code == 200)

# =====================================================================
# SECTION 8: Admin CRUD - Plus Content
# =====================================================================
print("\n=== Section 8: Admin Plus Content CRUD ===")

rpc_list = requests.get(f"{API}/api/plus/content", headers=admin_headers, timeout=10)
test("Plus content list returns 200", rpc_list.status_code == 200)
plus_items = rpc_list.json().get("items", [])
test("Plus content has items", isinstance(plus_items, list))

# Create plus content
new_plus = {
    "title": f"Test Content {ts}",
    "description": "Auto-test content",
    "type": "guide",
    "url": "https://example.com/test.pdf",
    "is_featured": False,
}
rpc_create = requests.post(f"{API}/api/plus/content",
    json=new_plus, headers=admin_headers, timeout=10)
test("Admin create plus content returns 200", rpc_create.status_code == 200)
created_plus_resp = rpc_create.json()
# Response is nested: {"item": {...}}
plus_obj = created_plus_resp.get("item", created_plus_resp)
plus_id = plus_obj.get("id", "")
test("Created plus content has id", len(plus_id) > 0, f"id={plus_id}")

# Patch plus content
if plus_id:
    rpc_patch = requests.patch(f"{API}/api/plus/content/{plus_id}",
        json={"title": f"Updated Content {ts}"}, headers=admin_headers, timeout=10)
    test("Admin patch plus content returns 200", rpc_patch.status_code == 200)

    # Delete plus content
    rpc_del = requests.delete(f"{API}/api/plus/content/{plus_id}",
        headers=admin_headers, timeout=10)
    test("Admin delete plus content returns 200", rpc_del.status_code == 200)

# =====================================================================
# SECTION 9: Admin - Legal Update
# =====================================================================
print("\n=== Section 9: Admin Legal Update ===")

# Read current privacy
rl_priv = requests.get(f"{API}/api/legal/privacy", timeout=10)
test("Legal privacy GET returns 200", rl_priv.status_code == 200)
original_content = rl_priv.json().get("content", "")

# Update legal (as admin)
rl_update = requests.put(f"{API}/api/legal/privacy",
    json={"title": "Privacy Policy", "content": original_content},
    headers=admin_headers, timeout=10)
test("Admin legal PUT returns 200", rl_update.status_code == 200)

# =====================================================================
# SECTION 10: All Frontend Routes Serve (SPA returns 200)
# =====================================================================
print("\n=== Section 10: Frontend Routes ===")

routes_to_check = [
    ("/", "Home"),
    ("/selfcare", "Self Care"),
    ("/parents", "Parents"),
    ("/forum", "Forum"),
    ("/store", "Store"),
    ("/auth/signin", "Sign In"),
    ("/auth/welcome", "Welcome"),
    ("/auth/forgot-password", "Forgot Password"),
    ("/auth/reset-password", "Reset Password"),
    ("/legal/privacy", "Privacy"),
    ("/legal/terms", "Terms"),
    ("/legal/refund", "Refund"),
    ("/profile", "Profile"),
    ("/subscription", "Subscription"),
    ("/admin/store/products", "Admin Products"),
    ("/admin/store/products/new", "Admin New Product"),
    ("/admin/store/categories", "Admin Categories"),
    ("/admin/plus/content", "Admin Plus Content"),
    ("/admin/legal", "Admin Legal"),
]

for path, name in routes_to_check:
    rp = requests.get(f"{WEB}{path}", timeout=10)
    test(f"{name} page ({path}) returns 200", rp.status_code == 200)

# =====================================================================
# SECTION 11: Legal API Endpoints
# =====================================================================
print("\n=== Section 11: Legal Pages API ===")
for key in ["privacy", "terms", "refund"]:
    ra = requests.get(f"{API}/api/legal/{key}", timeout=10)
    test(f"Legal API /{key} returns 200", ra.status_code == 200)
    body = ra.json()
    test(f"Legal /{key} has title", len(body.get("title", "")) > 3, f"title='{body.get('title', '')[:30]}'")
    test(f"Legal /{key} has content (>100 chars)", len(body.get("content", "")) > 100)

# =====================================================================
# SECTION 12: General APIs (Forum, Store, Categories)
# =====================================================================
print("\n=== Section 12: General APIs ===")

rf = requests.get(f"{API}/api/forum/posts?sort=recent", timeout=10)
test("Forum posts API returns 200", rf.status_code == 200)
test("Forum has posts array", "posts" in rf.json())

rc = requests.get(f"{API}/api/store/categories?include_inactive=false", timeout=10)
test("Store categories API returns 200", rc.status_code == 200)

# =====================================================================
# SECTION 13: Verify "My Bookings" is NOT in frontend
# =====================================================================
print("\n=== Section 13: No 'My Bookings' in Frontend ===")

r_home = requests.get(f"{WEB}/", timeout=10)
test("'My Bookings' not in home HTML", "My Bookings" not in r_home.text and "my-bookings" not in r_home.text.lower())

# =====================================================================
# SUMMARY
# =====================================================================
print("\n" + "=" * 60)
passed = sum(1 for r in results if r["passed"])
failed = sum(1 for r in results if not r["passed"])
total = len(results)
print(f"RESULTS: {passed}/{total} passed ({failed} failed)")
if failed > 0:
    print("\nFAILED TESTS:")
    for r in results:
        if not r["passed"]:
            print(f"  \u274c {r['name']} {r['detail']}")
print()
sys.exit(0 if failed == 0 else 1)
