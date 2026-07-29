# LUSHE MINDS — Auth Testing Cheat-Sheet

Quick recipes for validating the Phase 1A auth backend. All commands assume the backend is running on `http://localhost:8001` (or the preview URL).

---

## 1. Guest → Email signup → /me

```bash
BASE=http://localhost:8001/api

# Sign up
curl -sS -X POST "$BASE/auth/email/signup" \
  -H 'Content-Type: application/json' \
  -d '{"email":"alice@example.com","password":"Passw0rd!","first_name":"Alice","role":"client"}'

# Response includes { token, user }. Extract token, then:
TOKEN=<paste>
curl -sS "$BASE/auth/me" -H "Authorization: Bearer $TOKEN"
```

Rejects:
- 409 if email already exists
- 422 if password < 8 chars or bad email

---

## 2. Phone OTP (mock — magic code `000000`)

```bash
curl -sS -X POST "$BASE/auth/phone/send-otp" \
  -H 'Content-Type: application/json' \
  -d '{"phone":"9876543210"}'    # 10-digit auto-prefixed to +91

# Server console prints the real 6-digit OTP; magic 000000 also works in dev.
curl -sS -X POST "$BASE/auth/phone/verify-otp" \
  -H 'Content-Type: application/json' \
  -d '{"phone":"9876543210","code":"000000","first_name":"Priya"}'
```

- On first verify, `is_new_user: true` and the account is created.
- Subsequent verify with the same phone logs the existing user in.

---

## 3. Anonymous → sign-in migration (link-device)

Reproduce the retro-tag flow:

```bash
DID="curl-demo-$(date +%s)"

# Guest submits a mood BEFORE signing in
curl -sS -X POST "$BASE/mood-logs" -H 'Content-Type: application/json' \
  -d "{\"device_id\":\"$DID\",\"mood\":\"calm\",\"note\":\"guest\",\"client_local_date\":\"2026-07-29\"}"

# Sign in via phone OTP, capture token
RES=$(curl -sS -X POST "$BASE/auth/phone/verify-otp" \
  -H 'Content-Type: application/json' \
  -d "{\"phone\":\"9876543210\",\"code\":\"000000\",\"device_id\":\"$DID\"}")
TOKEN=$(echo "$RES" | python3 -c "import sys,json;print(json.load(sys.stdin)['token'])")

# Manually link (also invoked by the mobile client on first sign-in)
curl -sS -X POST "$BASE/auth/link-device" -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d "{\"device_id\":\"$DID\"}"

# Confirm in Mongo
mongosh --quiet test_database --eval \
  "db.mood_logs.find({device_id:'$DID'},{_id:0,mood:1,user_id:1}).toArray()"
```

Response includes `{ ok: true, migrated: { mood_logs, gratitude_entries, daily_reactions, kindness_completions } }`.

---

## 4. Therapist login lands on Therapist Dashboard placeholder

```bash
curl -sS -X POST "$BASE/auth/email/login" -H 'Content-Type: application/json' \
  -d '{"email":"deepthi@lushemindsapp.com","password":"Lushe@2026"}'
```

`response.user.role === "therapist"` and `response.user.therapist_id === "deepthi_santosh"`.
Mobile client should route Home → `/therapist-dashboard` when role is therapist.

---

## 5. DEV Google sign-in (until GOOGLE_CLIENT_ID is provided)

```bash
curl -sS -X POST "$BASE/auth/dev/google" -H 'Content-Type: application/json' \
  -d '{"email":"bob@example.com","first_name":"Bob"}'
```

Returns `{ token, user, is_new_user }`. Same email on subsequent calls logs the same account in.

Once a real `GOOGLE_CLIENT_ID` is set in `/app/backend/.env`, this endpoint returns **404** (disabled), and the mobile app should use `POST /api/auth/google` with a real Google-issued `id_token`.

---

## 6. Existing write endpoints — auth is optional

`POST /api/mood-logs`, `POST /api/gratitude`, `POST /api/daily-content/reactions`, `POST /api/self-care/kindness/complete` all now accept an **optional** `Authorization: Bearer <jwt>` header. When present, the resulting document carries `user_id` (in addition to `device_id`). No behaviour change for guest callers.

---

## 7. Invalid or expired tokens

- No token on `/auth/me` → **401 Not authenticated**.
- Invalid/expired token on `/auth/me` → **401 Not authenticated** (silent — the mobile client should clear secure-store and re-render as guest).
- Wrong email/password on `/auth/email/login` → **401 Invalid email or password**.
- Wrong / expired OTP (and not `000000`) → **401 Invalid or expired code**.
- Duplicate email on `/auth/email/signup` → **409 Email already registered**.
