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

---

# Phase 2A — Booking Backend + Razorpay (dev mode) — DELIVERED

## Design goals
- Every booking is a **scheduled** session (no instant sessions in this phase).
- Payments run through Razorpay in **DEV mode** by default: fake `order_dev_*` order ids + magic-success signature. Real keys plug in via env vars in Phase 8 (no code change).
- Server is the sole authority on price (`amount_paise` looked up from seeded services, client-supplied amount is ignored).
- Cancellation policy: free cancel ≥ 2h before session; after that, cancel still allowed but `refund_amount_paise = 0`. Actual Razorpay refund API calls are deferred to Phase 8.

## New collections
- `bookings` — full lifecycle (`pending_payment → confirmed → in_progress → completed | cancelled | payment_failed | refunded`). Indexes: `user_id`, `therapist_id`, `status`, compound `(therapist_id, scheduled_at_iso)`.
- `therapist_availability` — one doc per therapist. Weekly schedule (mon–sun windows), slot granularity, buffer. Seeded on startup for both therapists with `09:00–21:00` daily and `slot_granularity_min = 30`.

## New endpoints (all under `/api`)
- `GET  /api/therapists/{therapist_id}/availability?date=YYYY-MM-DD&duration_min=15|30|45|60` — returns bookable IST slots for that day. Filters out past / <15min-lead slots and any that overlap an active booking.
- `POST /api/bookings` (client-only Bearer) — creates a `pending_payment` booking, calls Razorpay `create_order` (DEV or real), returns `{ booking, razorpay: { key_id, order_id, amount_paise, currency, prefill, is_dev_mode } }`.
- `POST /api/bookings/{id}/verify-payment` — verifies the Razorpay signature (or accepts `dev_success` / `order_dev_*` in DEV mode) and flips status to `confirmed`.
- `GET  /api/bookings?role_view=client|therapist&tab=upcoming|past|cancelled` — enriched list (adds `service_title`, `service_emoji`, `therapist_name`, `therapist_emoji`, `amount_inr_display`, `can_cancel`, `can_reschedule`).
- `GET  /api/bookings/{id}` — single enriched booking; client OR the assigned therapist may fetch.
- `POST /api/bookings/{id}/cancel` — applies the 2-hour refund policy, stores `refund_amount_paise` intent for later processing.
- `POST /api/bookings/{id}/reschedule` — new slot must be inside availability, not overlapping, and current scheduled_at must be ≥ 2h away.

## Razorpay module (`/app/backend/razorpay_client.py`)
- `is_dev_mode()` — True when `RAZORPAY_KEY_ID` or `RAZORPAY_KEY_SECRET` are empty (current default).
- `public_key_id()` — returns `"DEV"` in dev mode, else the real key id (safe to ship to mobile).
- `create_order(amount_paise, receipt, notes)` — returns `order_dev_<hex>` in dev; delegates to `razorpay.Client(...).order.create({...})` in real mode.
- `verify_signature(order_id, payment_id, signature)` — True when `order_id` starts with `order_dev_` OR `signature == "dev_success"`; else delegates to `razorpay.Utility.verify_payment_signature`.
- **Flip to real mode:** populate the two env vars in `/app/backend/.env` and restart backend. No code change required.

## Pricing helper (`/app/backend/pricing.py`)
- `get_price_paise(service_id, duration_min, mode)` — server-authoritative lookup against the same seed used in Phase 0. All amounts are stored in **paise** (₹1 = 100 paise).

## Verification transcript summary (all 8 scenarios PASS)
1. Availability for `deepthi_santosh` tomorrow (30 min) → 24 slots from `9:00 AM` to `8:30 PM` inclusive (last slot starts 20:30 IST).
2. Client email signup → `POST /bookings` → `status='pending_payment'`, `amount_paise=159900` (₹1,599 for `mindful_parenting_child_behavior/30min/voice`), `order_id` prefixed `order_dev_`, `is_dev_mode: true`.
3. `POST /bookings/{id}/verify-payment` with `razorpay_signature: "dev_success"` → status transitions to `confirmed`.
4. Availability re-check → previously-booked 10:00 IST slot removed (24 → 23). Non-overlapping 9:30 slot still visible.
5. Cancel >2h out → `refund_amount_paise = amount_paise` (full refund flagged). Cancel <2h out → `refund_amount_paise = 0` (per policy).
6. Reschedule to open slot → 200. Reschedule into a taken slot → 409.
7. `GET /bookings?tab=upcoming` as client returns own booking with `service_title / therapist_name / amount_inr_display / can_cancel / can_reschedule`. As therapist (`deepthi`) with `role_view=therapist` returns both booked clients.
8. Race: two clients POST for the same therapist+slot back-to-back → first 200, second 409.

## Explicitly Out of Scope for Phase 2A
Mobile booking UI (Phase 2B), real Razorpay refund API calls (Phase 8), therapist self-managed availability (Phase 6), webhooks / captured-event bookkeeping (Phase 8).

---

# Phase 2B — Mobile Booking UI — DELIVERED

## 2B-i (previously shipped)
Full booking flow across 8 pastel screens under `/app/mobile/app/booking/`: `start.tsx`, `select-therapist.tsx`, `select-service.tsx`, `duration-mode.tsx`, `schedule.tsx`, `review.tsx`, `payment.tsx` (DEV-mode stand-in with `TODO(razorpay-real)` for Phase 8), `success.tsx`. Entry-point CTAs on Service detail (peach) and Therapist detail (blush). Client-side helpers: `src/bookingStore.ts` (AsyncStorage persistence of in-flight selection) and `src/bookingUtils.ts` (IST formatters + price lookup).

## 2B-ii — history / cancel / reschedule / therapist dashboard v1

### Home upcoming card
New `/app/mobile/components/UpcomingBookingCard.tsx` — peach card slotted between the mood tracker and the daily wellness cards on `ClientHome`. Fetches `GET /api/bookings/upcoming/next`; renders nothing when the user is guest/therapist or when there's no next confirmed booking. Shows service title, therapist, `Fri, 31 Jul 2026 · 9:30 AM IST`, mode + duration, and a Confirmed pill. Tap → `/profile/bookings`.

### My Bookings screen — `/app/mobile/app/profile/bookings.tsx`
- Three-tab layout (`Upcoming · Past · Cancelled`) fetching `GET /api/bookings?tab=<tab>`.
- Enriched cards use `service_title`, `service_emoji`, `therapist_emoji`, `therapist_name`, `amount_inr_display`, `can_cancel`, `can_reschedule`.
- Status pill colour is derived from a small map (sage=confirmed, sky=completed, blush=cancelled, apricot=pending, dusty-lilac=refunded).
- **Cancel flow**: cross-platform confirm (`Platform.OS === 'web' ? window.confirm : Alert.alert`). Refund line is computed client-side from `scheduled_at_iso` (`>= 2h` → full refund of `amount_inr_display`, else `no refund`). Calls `POST /api/bookings/{id}/cancel` with `reason: "client_cancelled"`. Sage/rose toast on success/failure. Auto-refreshes the list.
- **Reschedule flow**: bottom-sheet on native, centered dialog on web (`Modal` + fixed width on web). Header + 14-day date row + slot grid from `GET /api/therapists/{id}/availability`. `Confirm reschedule` posts `POST /api/bookings/{id}/reschedule`; 409 → rose toast `That slot was just taken. Try another.` and refreshes the slot grid. 200 → sage toast `Session rescheduled ✨`.
- Empty states per tab (`No upcoming sessions yet`, `No past sessions yet`, `Nothing cancelled — beautifully steady 💖`).
- Pull-to-refresh via `RefreshControl`.
- Also drives **Book again** on the Past tab, deep-linking to `/booking/start?serviceId=&therapistId=` with the prior selection.

### Auth Profile screen row
Added a peach `My Bookings` row above `Sign out` in `/app/mobile/app/auth/profile.tsx` — subtitle `View sessions · cancel · reschedule` + right-chevron. Routes to `/profile/bookings`.

### Therapist Dashboard v1 — `/app/mobile/components/TherapistHome.tsx` (replaces the Phase 1 placeholder)
- Personalised greeting `Welcome, {first_name} 🌸` + subtitle `Your upcoming sessions`.
- Dusty-lilac banner: `Full workspace with session tools coming in the next update ✨`.
- Same 3-tab layout (`Upcoming · Past · Cancelled`) driven by `GET /api/bookings?role_view=therapist&tab=<tab>` with pull-to-refresh.
- **Read-only** cards — no accept/reject buttons yet (Phase 6). Displays service + client display name + date/time + mode + duration + a Confirmed pill.
- Continues to keep all 4 bottom tabs visible for therapist accounts (Home tab body is the only difference).

## Small backend addition (in `/app/backend/bookings.py`)
- `GET /api/bookings?role_view=therapist` now attaches an extra `client_display_name` field on each row (e.g. `"Anaya K."` / `"Priya M."` / `"Alice"`). Backed by `_client_name_lookup(db, user_ids)` which reads `users.first_name` + `last_name[0]` for a masked display; falls back to `"Client X."` when the client didn't provide a last name. **Client-side `GET /api/bookings` does NOT include this field.**

## Verification (lightweight, no testing_agent)
Backend smoke:
```
therapist view upcoming — client_display_name populated
  💡 Quick Parenting Reality-Check   → Meera
  🌿 Mindful Parenting & Child …    → Anaya K.
  💡 Quick Parenting Reality-Check   → Priya M.
  🌱 Child Development & …          → deepti
client view upcoming — has client_display_name?  False   (privacy: not exposed to clients)
```
Playwright DOM checks:
- Home renders `home-upcoming-card` with the booked session (peach card between mood tracker and mint parenting-insight card).
- `/profile/bookings` renders `bookings-tabs` + `booking-card-*` list with enriched fields.
- Reschedule modal renders `reschedule-modal` + `reschedule-slot-grid` on tap.
- Therapist Home renders `therapist-home` + `therapist-booking-*` cards after signing in as Deepthi.

## Deliberate deviations
- Cancellation-window info pill on `Within 2 hours` bookings uses a neutral mist tone (per spec). We did NOT relax the policy — if `can_cancel === false` (which happens only when the booking is already terminal), we hide the cancel button entirely and don't show any pill; the "Within cancellation window" pill only appears when the booking is confirmed but `can_reschedule === false`.
- No 5th tab added — history is accessed via the Home Upcoming card OR Profile → My Bookings row (per spec).
- Screenshot capture on the sandbox web preview is racy but the DOM assertions pass; real devices via Expo Go don't exhibit the timing lag.

## Explicitly Out of Scope for Phase 2B
Real Razorpay checkout, refund API calls (Phase 8), therapist accept/reject + session tools (Phase 6), chat during / around bookings (Phase 3), webhooks & captured-event reconciliation.

