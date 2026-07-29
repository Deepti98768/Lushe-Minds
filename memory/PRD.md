# LUSHE MINDS — Phase 0 (Design System + Seed Data)

## Product
LUSHE MINDS is a psychology-guidance mobile app for India (INR). Phase 0 delivers the
pastel color-therapy design system, read-only content APIs, and 3 core mobile screens.

## Stack
- **Mobile:** Expo Router (SDK 54) + React Native + TypeScript
- **Fonts:** Nunito (400/600/700/800) via `@expo-google-fonts/nunito`
- **Backend:** FastAPI + Motor (async MongoDB)
- **DB:** MongoDB (`test_database`)
- **All backend routes prefixed with `/api`**

## Phase 0 Delivered

### Design System (`/app/mobile/src/theme.ts`)
- 11 pastel tones + neutrals, each with `base / deep / wash / border / onBase` shades
- Semantic section mapping (services→mint, specialists→blush, relational→lavender, etc.)
- Typography scale, spacing (8-pt grid), radius, shadow tokens

### Reusable Components (`/app/mobile/components/`)
`PastelCard`, `PastelButton`, `PastelChip`, `SectionHeader`, `PriceTag`, `EmojiAvatar`

### Backend Endpoints (all under `/api`)
- `GET /api/health`
- `GET /api/verticals`
- `GET /api/services` (optional `?vertical=` filter)
- `GET /api/services/{service_id}`
- `GET /api/therapists`
- `GET /api/therapists/{therapist_id}`
- `GET /api/openapi.json`

### Seed Data (`/app/backend/seed.py`)
Idempotent on startup. Populates:
- 2 verticals (child_psychology_parenting, relational_wellness_counseling)
- 6 services with EXACT verbatim about + bullets + full 4×3 pricing matrix (INR)
- 2 therapists (Deepthi Santosh, Dr. P. Anuradha)

### Mobile Screens
- **Home (`/`)** — pastel gradient hero, LUSHE MINDS wordmark, 2 entry cards, color-therapy swatch strip
- **Services (`/services`)** — 2 vertical cards (mint / lavender)
- **Vertical detail (`/services/[verticalId]`)** — services list in the vertical's tone
- **Service detail (`/service/[serviceId]`)** — about, bullets, INR pricing matrix (Duration × Mode)
- **Specialists (`/specialists`)** — 2 therapist cards (blush)
- **Therapist detail (`/therapist/[id]`)** — full bio, specialities, languages
- **Bottom tabs:** Home / Services / Specialists with pastel active states

## Explicitly Out of Scope for Phase 0
No auth, no booking, no payments, no chat/voice/video, no reviews. These belong to later phases.

## Notable Deviations
- FastAPI's OpenAPI moved from default `/openapi.json` to `/api/openapi.json` (docs at `/api/docs`) to satisfy Phase 0 requirement that spec live under `/api`.

---

# Phase 1 — Authentication (Soft Auth) — DELIVERED

## Design goals
- Guest-first: the app remains fully usable without an account. Signing in is a soft upgrade that migrates prior anonymous mood_logs / gratitude / daily_reactions / kindness_completions via `POST /api/auth/link-device`.
- Multi-provider: email/password (bcrypt), phone OTP (mocked — magic dev code `000000`), Google (real via `id_token` when `GOOGLE_CLIENT_ID` is set; otherwise a DEV `/auth/dev/google` fallback that creates a fake Google user by email).
- JWT (HS256, 30-day TTL) stored via `expo-secure-store`; attached as `Authorization: Bearer` in `/app/mobile/src/api.ts`.

## Role rule (Phase 1B-ii, hard-enforced)
- Public signup endpoints (`/auth/email/signup`, `/auth/phone/verify-otp`, `/auth/google`, `/auth/dev/google`) IGNORE any client-supplied `role` and always assign `role="client"`.
- Therapists exist only as pre-seeded users (`deepthi@lushemindsapp.com`, `anuradha@lushemindsapp.com`, password `Lushe@2026`).
- Tab bar layout is identical for both roles. When a therapist is signed in, the Home tab body is swapped for `TherapistHome` (Phase 6 preview); all other tabs (LM Self Care, LM Services, LM Specialists) render the same content as for clients.

## New/updated backend endpoints
- `POST /api/auth/email/signup` — body `{ email, password, first_name, last_name?, interest_area?, device_id? }` → `{ token, user, is_new_user }`
- `POST /api/auth/email/login` — `{ email, password }` → `{ token, user }`
- `POST /api/auth/phone/send-otp` — `{ phone }` → `{ ok, dev_hint? }`
- `POST /api/auth/phone/verify-otp` — `{ phone, code, first_name?, last_name?, interest_area?, device_id? }` → `{ token, user, is_new_user }`
- `POST /api/auth/google` — `{ id_token, interest_area?, device_id? }` (returns 400 if `GOOGLE_CLIENT_ID` unset)
- `POST /api/auth/dev/google` — `{ email, first_name, last_name?, interest_area?, device_id? }` → `{ token, user, is_new_user }`. DEV only — disabled when `GOOGLE_CLIENT_ID` is set.
- `GET  /api/auth/me` — Bearer required → `{ user }`
- `PATCH /api/auth/me` — Bearer required; body `{ first_name?, last_name?, city?, dob?, interest_area? }`
- `POST /api/auth/logout` — tolerant (200 with or without Bearer)
- `POST /api/auth/link-device` — Bearer required; migrates prior anonymous rows to carry `user_id`.

## User schema additions
- `role: 'client' | 'therapist'` (default `client`; only seed writes `therapist`).
- `interest_area?: 'parenting' | 'relationships' | 'personal_wellness'` — optional soft field for personalization.
- `therapist_id?: string` — populated only on seeded therapist users.

## New mobile routes
- `/auth/welcome` — hero + Sign in CTA + "Continue as guest".
- `/auth/signin` — Phone / Email / Google tabs.
- `/auth/verify-otp` — 6-digit OTP entry.
- `/auth/interest-picker` — new signups only (`is_new_user===true`). 3 pastel option cards + Skip.
- `/auth/profile` — read-only email/phone/role, editable first/last name, editable interest_area (client only), Sign out with confirm Alert.

## New mobile component
- `/app/mobile/components/TherapistHome.tsx` — replaces the Home tab body when `role === 'therapist'`. Includes greeting card, "Coming in Phase 6" list, quick-nav strip to Services / Specialists / Self Care, and a header avatar that opens `/auth/profile`.

## Explicitly Out of Scope for Phase 1
Booking, payments, chat/voice/video, reviews, real SMS provider, real Google OAuth client, full therapist workspace. Reserved for Phases 2, 3, 6, 8.

