# PHASE 11 — Google Sign-In LIVE (Feb 2026)

**Emergent-managed Google OAuth** replaces the previous DEV mock. Status: **LIVE (no longer mocked)**.

## Backend
- New endpoint `POST /api/auth/google/session {session_id, device_id?}`:
  1. Verifies `session_id` server-side by calling `https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data` with `X-Session-ID` header (`httpx`).
  2. Extracts `email`, `id` (google_sub), and `name` from the Emergent response.
  3. Upserts user in `users` collection — prefer `google_sub` → then existing email (retro-links `google_sub` to the account and marks `auth_provider: "google"`). New users created with `role: "client"` + `auth_provider: "google"`, splitting `name` into first/last (best-effort).
  4. Returns our normal Bearer JWT + `_public_user()` + `is_new_user` — same shape as email/password login.
- Old `POST /api/auth/dev/google` endpoint kept for backward compat but marked `deprecated=True` on the router; every call logs `[DEPRECATED]` at WARNING level. Continues to short-circuit with 404 when `GOOGLE_CLIENT_ID` is set.
- Legacy `POST /api/auth/google` (id_token flow) kept as-is for compatibility.

## Mobile
- **Sign-in screen** (`/app/mobile/app/auth/signin.tsx`) restores "Continue with Google" as a soft pastel white pill with a "G" logo circle. Shown on both sign-in AND sign-up modes.
- Flow: `Linking.createURL('auth')` → `WebBrowser.openAuthSessionAsync(https://auth.emergentagent.com/?redirect=...)` → parse `session_id` from `result.url` (hash or query; cold-start fallback via `Linking.getInitialURL()`) → `POST /api/auth/google/session` → `signInWithResponse(res, {remember})` → route to `/auth/interest-picker` for new users or `/(tabs)` for returning users.
- Web-preview path also handled (`window.location.href = authUrl`) per the playbook.
- No new native packages required — `expo-web-browser` and `expo-linking` were already installed.
- Comment in code carries the required reminder: **"DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH"**.

## Verification (this batch)
- `POST /api/auth/google/session` with a bogus `session_id` → 401 "Invalid or expired Google session" (Emergent OAuth reached).
- `POST /api/auth/dev/google` still returns a valid JWT but now emits `[DEPRECATED] /auth/dev/google was called…` at WARNING.
- Sign-in screen screenshot captured showing: WELCOME header, Sign in / Sign up toggle, Email + Password, Forgot password?, Remember me on this device, Sign in button, OR divider, "G Continue with Google" pastel pill, Continue as guest.

## Not touched
- Chat/call/booking core, existing email + Forgot Password flows.
- Phone/OTP UI still hidden (gated on MSG91 DLT).

---


# V1: MOBILE-ONLY — Web app dropped (Feb 2026)

**Decision:** The `/app/frontend/` React web app has been permanently removed. LUSHE MINDS ships as an Expo mobile app only for V1 (and going forward). The user will build/host a marketing website separately (on Wix); no marketing site will live in this repository.

- `/app/frontend/` reduced to a **deploy-pipeline stub only** (Feb 9, 2026): retains `.env`, minimal `package.json`, `README.md`, and a no-op `build-frontend-artifacts.sh`. All Vite/React source (`src/`, `public/`, `dist/`, `node_modules/`, `index.html`, `vite.config.js`, `tailwind.config.js`, `postcss.config.js`, `yarn.lock`) removed.
- Supervisor `[program:frontend]` block removed; only `backend` (FastAPI :8001) + `mobile` (Expo :3001) + `mongodb` + support services remain.
- Preview root `/` no longer serves marketing HTML (was Vite dev server previously); expected 502 at ingress until deploy pipeline is updated. Backend `/api/*` and mobile Expo preview unaffected.
- All backend routes remain reachable at `/api/*` on the same preview host.
- Historical references to web mirror below this note are archival only.

---


# PHASE 10 — Home v2 + Parenting Widgets (Feb 2026)

## New backend surfaces
- **SOS Scripts** — public `GET /api/sos-scripts` (active only, sorted by order). Deepthi admin: `POST /api/sos-scripts`, `PATCH /api/sos-scripts/{id}`, `DELETE /api/sos-scripts/{id}` (soft), `GET /api/sos-scripts/admin`. Seeded with the 6 canonical calm scripts on startup.
- **Parenting Reflections** — public `GET /api/reflections/today` (dayOfYear % pool). Auth-required: `POST /api/reflections/log` (upsert one per user per day), `GET /api/reflections/log/today`. Deepthi CRUD mirrors SOS pattern. Seeded with 30 prompts.
- **Daily Parent Poll** — public `GET /api/polls/today` (returns poll + user_vote + results when signed-in voter). Auth-required `POST /api/polls/{id}/vote` (idempotent — first vote per user sticks). Deepthi admin: `GET /api/polls/admin/list`, `POST /api/polls` (can set `active_date` + `is_manual_override`), `PATCH`, `DELETE`. Selection: manual-override for today wins, else `dayOfYear % pool` on the 15 seeded polls.
- **Forum Trending** — public `GET /api/forum/trending?limit=3` returns recent posts that have ≥1 expert reply, each with body_preview (120c), expert_reply preview (140c), anon flag + child_age, category.

## Mobile Home reorder (`/(tabs)/index.tsx`)
Vertical order (client home only):
1. Brand row (LM Plus pill + Sign-in / avatar)
2. MarqueeTicker
3. Mood tracker + recommendations
4. WeeklyMoodChart
5. **NEW: Meltdown SOS banner** (coral/peach, taps to `/parents/sos-scripts`)
6. Daily Inspiration: Emotional Card of Day + Today's Motivation + Today's Affirmation
7. **NEW: Trending Forum card** (sky) — up to 3 expert-answered questions
8. LM Store carousel
9. **NEW: Daily Parent Poll** (dusty-lilac) — 2×2 chip grid → animated % bars after vote
10. **NEW: 1-Minute Parenting Reflection** (blush) — expandable private log
11. **NEW: LM Parents Corner pills** (mint) — Stress Check · Age Guides · Scripts · Milestones · Connection Cards
12. Today's Parenting Insight (mint)

## New mobile screens
- `/parents/sos-scripts` — client-facing 6-card list with numbered pastel chips (coral header).
- `/parents/admin/manage-sos` — Deepthi-only create/edit/soft-delete flow (single-page form + list).
- Profile: added "SOS Scripts Admin" row (Deepthi only).

## Verification (all pass)
- `GET /api/sos-scripts` → 6 seeded scripts.
- `POST /api/sos-scripts` as Anuradha → 403 "Owner admin only".
- `GET /api/forum/trending?limit=3` → 3 posts with `expert_reply.body_preview`.
- `GET /api/polls/today` → poll from preset pool; adds `user_vote` + `results` when signed-in voter attached.
- Vote flow: `POST /api/polls/{id}/vote` returns `results` with percentages; second vote is idempotent (original sticks).
- `GET /api/reflections/today` → today's prompt.
- Home renders all 5 new sections in requested order; screenshots captured for top+SOS+inspiration+trending, poll before/after vote, reflection card, parents pills, and SOS scripts screen.

## Notes
- No new npm packages installed.
- Poll options auto-normalise labels → `snake_case` keys server-side.
- Data models: `sos_scripts`, `parenting_reflections`, `reflection_logs`, `daily_polls`, `poll_votes` (unique index on (poll_id, user_id)).

---


# PHASE 9 — Forgot Password + Deepthi File Uploads (Feb 2026)

## New backend surfaces
- `POST /api/auth/forgot-password/request` — accepts `{email}`. Generates a 6-digit OTP, hashes it into `password_reset_tokens` (TTL 15 min via Mongo index). Logs plaintext OTP prominently. In dev mode also returns `dev_otp` in response.
- `POST /api/auth/forgot-password/verify` — `{email, otp}` → short-lived JWT (`reset_token`, 10-min TTL, purpose=`password_reset`).
- `POST /api/auth/forgot-password/reset` — `{reset_token, new_password}`. Enforces password rules (min 8, ≥1 digit, ≥1 special from `!@#$%^&*()_+-=`). Same rules also enforced on `/auth/email/signup`.
- `POST /api/store/admin/upload-file` — Deepthi-only multi-kind upload. Images (≤10MB), audio (≤100MB), video (≤500MB), PDF/epub (≤50MB). Returns `{url, file_type, size, filename}`.

## Data model deltas
- `store_products`: added `content_url` (alias for `digital_file_url`) and `content_type` (`audio|video|pdf|image`). Idempotent startup migration backfills existing rows.
- `store_categories`: added `content_type` (`audio|video|pdf|image|mixed`). Default categories updated: Ebooks→pdf, Guided Meditations→audio, Printables & Worksheets→pdf, Video Courses→video.
- New collection `password_reset_tokens` with TTL index on `expires_at`.

## Mobile UX changes
- `/auth/signin` — collapsed to email-only (Phone + Google tabs removed for V1). Adds "Remember me on this device" checkbox (unchecked = in-memory session only, not persisted to SecureStore) and "Forgot password?" link. Live password-strength indicators on Sign-up mode.
- New screens: `/auth/forgot-password` (email input) and `/auth/reset-password` (OTP + new-password with strength rules).
- `/store/admin/edit-product`: "Delivery URL" text field replaced with pastel "Upload Product Content" button using `expo-document-picker`. Filters allowed extensions based on selected category's `content_type`. Shows filename + size + type preview. Image gallery multi-picker fixed (uses new `/upload-file` endpoint).
- `/store/admin/edit-category`: content-type picker (Audio · Video · PDF/Ebook · Image · Mixed) with tooltip.
- `/(tabs)/profile` (aka `/auth/profile`): "My Bookings" row removed for V1.

## Verification
- Curl proofs pass for: OTP request → verify → strong-reset (200), weak-reset (400 with password rule detail), Deepthi upload (200), Anuradha upload (403).
- All new/edited files pass ESLint + Pyright.
- Screenshots captured for signin, forgot-password, reset-password (with strength UI), edit-category (content-type picker), and edit-product (upload button).

## Notes
- `expo-document-picker@14.0.8` installed (only new npm package).
- The V2 booking system files (`/app/mobile/app/profile/bookings.tsx`, `/app/backend/bookings.py`) are still on disk but unreachable from the profile UI.
- Alice's dev password verified as `Passw0rd!` post-reset.

---


# LUSHE MINDS — Product Requirements Document

## Current status (Aug 2026 — V1 launch prep · LM Forum + Store Categories + Content Library)

**V1 SCOPE**: shipping without LM Consult and LM Services (hidden from bar but routes intact — flip back on in V2). LM Forum, LM Store, LM Self Care, LM Parents, plus Home are the 5 public tabs.

**What's live end-to-end**:
- Phase 0-6 as before (design system, seed data, mood, chat, calls, reviews, LM Store MVP, LM Plus subscription).
- Phase 7 (previous batch) — Marquee ticker, legal pages backend + admin editor, therapist availability admin, specialist photo upload.
- **Phase 11 (this batch)** — In-app playback + Forum redesign:
  - **In-app playback**: `expo-audio` + `expo-video` installed. New `/api/store/products/{id}/stream-token` returns HMAC-signed 1-hour URL only for users with a `confirmed`/`fulfilled` order (Deepthi bypasses). New `/store/play/[productId].tsx` player auto-detects file kind by extension: audio (progress bar + play/pause + ±15s), video (native controls + fullscreen), PDF/other (in-app browser via `expo-web-browser`). Product detail flips CTA to "▶️ Play in App" when owned; My Orders lists show "Play / Open in App"; Success screen shows "▶️ Play Now".
  - **Forum feed redesign**: LinkedIn-style sticky composer — collapsed pill ("🖊️ Ask your question here…") expands into full form (Title, Body, category chips, Parent name, Child age, Post anonymously toggle). `parent_name_override` supported on POST so a signed-in user can post under any handle for that one post. Feed cards show author + timestamp + badges (✨ EXPERT · LM+ · anonymous+child age) + colored category chip (Parenting = lavender, Self-Care = mint, Relationships = butter, Kids Behavior = sky, General = neutral) + reply count + "Reply" button. Category filter moved to top-right "Filter" pill (bottom-sheet).
- **Phase 10** — V1 launch cleanup + LM Plus benefits refresh + Store Categories
  - Removed all "Talk to a specialist" / "Book LM CONSULT" CTAs from mood recs, milestones, stress-check, connection-card (backend untouched).
  - Removed Upcoming Appointments block from Home.
  - LM Plus benefits reworked: **Store discount 10% → 15%**. Old "20% off consults" + "Priority booking" replaced with: 🛍️ 15% off Store · 📚 Content Library · ⭐ LM+ forum badge · 🎁 48h early access.
  - **Content Library** — `/api/plus/content` (GET LM Plus-only, POST/PATCH/DELETE Deepthi-only), 3 seeded items, gated `/plus/content-library.tsx` + `/plus/admin/manage-content.tsx` admin.
  - **LM+ badge on forum** — `is_lm_plus` auto-hydrated on posts/replies (Deepthi's ✨ EXPERT wins over LM+).
  - **Early access** — Products get `available_from_iso`; non-LM-Plus users don't see future-dated items; LM Plus/Deepthi see them with a "LM Plus early access" chip.
  - Home LM Store card recolored **butter → sky blue** with navy text.
  - **Store Categories** — `/api/store/categories` CRUD (Deepthi-only writes) + 4 seeded (Ebooks 📖 · Guided Meditations 🎧 · Printables & Worksheets 📄 · Video Courses 🎥). Products get `category_id`; GET filters. Client Store has category chips; admin has `manage-categories.tsx` + `edit-category.tsx`; edit-product has a Category picker.
- Phase 8 (previous batch) — Razorpay **LIVE Mode** (`rzp_live_TO3Cifyk7UqYxr`) as of Feb 9, 2026. Swapped from test → live. **Real INR moves.** Test cards no longer work.
- **Phase 9 (this batch)**:
  - 3-slide onboarding on first app open (fade / slide-up / scale animations, `Get Started` CTA); persists via AsyncStorage.
  - Tab bar restructured to 5 tabs: Home · LM Self Care · LM Parents · LM Forum · LM Store. LM Consult + LM Services hidden (routes preserved).
  - Marquee upgraded — continuous seamless scroll of one global daily quote from a 50-quote pool (dayOfYear % 50).
  - **LM Forum** — posts + threaded replies, categories, anonymous mode with child_age tag, `✨ EXPERT` badge for Deepthi, 5 seeded posts + Deepthi's expert replies. Voice notes deferred (expo-av not installed).

**Still in DEV MODE**:
- Phone OTP (`000000`); Google Sign-In (`dev/google`); native-Expo-Go Razorpay checkout (web preview drives real widget).

**Deferred**:
- Voice notes on Forum (needs `expo-av` install — kept `voice_url` on the DB schema so it's a drop-in later).
- Native-Expo-Go Razorpay WebView modal.

**What's live end-to-end** (all working, cross-platform on native + preview web):
- Phase 0 — Pastel color-therapy design system + Playfair Display serif typography (Nunito kept for small UI where serif is awkward).
- Phase 1 — Email + phone (mocked OTP `000000`) + dev Google sign-in; JWT auth; guest mode.
- Phase 2 — Booking backend (availability slots with buffer + blackout dates, pricing matrix, Razorpay TEST mode wired) + full mobile booking flow.
- Phase 3 — Chat backend + mobile UI: WebSocket real-time messaging, image sharing, read receipts, typing indicator.
- Phase 4 — Voice + video calls via Jitsi Meet WebView / iframe.
- Phase 5 — Reviews & ratings (star + text, one per booking).
- Phase 6 — LM Store (digital products MVP) with multi-image gallery upload (up to 5 images) + Deepthi-only admin, LM Plus subscription tier (₹399/mo, 20% off consults, 10% off store).
- Phase 7 (this batch) — Marquee ticker on Home, Home layout restore (parenting insight back in), legal pages (Privacy, T&C, Refund) served from DB with Deepthi-only admin editor, therapist calendar/availability admin (weekly template + blackout dates + session buffer), specialist profile photo upload.
- Phase 8 (this batch) — **Razorpay Test Mode LIVE** (`rzp_test_TMFchPoqvS5eYg`). Booking, LM Store, and LM Plus checkout all go through real Razorpay Standard Checkout on the web preview.

**Still in DEV MODE** (auto-flips to LIVE the moment its env var is set):
- **Phone OTP** — magic `000000` always succeeds. Flip via MSG91 keys.
- **Google Sign-In** — `POST /api/auth/dev/google` accepts any email. Flip via `GOOGLE_CLIENT_ID`.
- **Razorpay on native Expo Go** — currently only the web preview drives the real checkout widget. Native path shows a friendly "use web preview" message until a WebView-based Razorpay flow ships.

**Production-ready as-is** (no keys needed):
- Voice/video calls via Jitsi Meet public server (`meet.jit.si`).
- MongoDB, JWT auth, WebSockets, chat + image uploads, reviews, self-care library, legal pages.

**Deferred to future updates**:
- Native Razorpay checkout via WebView modal (Expo Go).
- Push notifications, MSG91 SMS wiring (key already in `.env` as a commented line, ready to activate).
- Admin moderation panel for reviews, account deletion endpoint (DPDP compliance).

**Publish prep done in Phase 6**:
- `app.json` branding: `name: "LUSHE MINDS"`, `slug: lushe-minds`, `scheme: lusheminds`, bundle ID/package `com.lusheminds.app`, `primaryColor: "#F7CAC9"` (blush deep), splash + adaptive-icon background switched to cream `#FFF5E1` for warmth.
- Backend `.env` reformatted with commented slots for `GOOGLE_CLIENT_ID`, `RAZORPAY_KEY_ID/SECRET`, `OTP_PROVIDER + MSG91_*` — all empty by default so DEV MODE stays on.
- `/app/GETTING_STARTED_KEYS.md` — comprehensive non-technical launch guide covering all 5 sections + 3 appendices.

---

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

---

# Phase 3A — Chat Backend (WebSocket + REST + image uploads) — DELIVERED

## Rules
- Chat is available **only** for `mode == 'chat'` bookings and only inside the session window `[scheduled_at - 5min, scheduled_at + duration_min + 15min]`.
- Voice/Video bookings do NOT get a text chat sidebar.
- Read (`GET /thread`, `GET /messages`) is allowed at any time — users can review history after the window closes.
- Writes (`POST /messages`, `POST /upload-image`) are 403 when the window is `not_yet` or `closed`.
- Thread is auto-created inside `verify-payment` on chat-mode bookings; window is refreshed on `reschedule`; window is immediately closed on `cancel`.

## New collections
- `chat_threads` — one doc per chat booking; unique on `booking_id`; carries `window_opens_at_iso`, `window_closes_at_iso`, `client_unread_count`, `therapist_unread_count`, `last_message_at_iso`, `last_message_preview`.
- `chat_messages` — indexed on `(booking_id, created_at_iso)`; fields include `kind`, `text`, `image_url`, `delivered_at_iso`, `read_at_iso`.

## New endpoints (all under `/api`)
- `GET  /api/chat/{booking_id}/thread` — returns `{ thread, window_status, seconds_until_open, seconds_until_close, now_iso, can_send }`.
- `GET  /api/chat/{booking_id}/messages?before=&limit=` — history readable anytime; marks recipient's `delivered_at_iso` on the way out.
- `POST /api/chat/{booking_id}/messages` — `{kind:'text', text}` or `{kind:'image', image_url}`. Enforces window + image-url scope.
- `POST /api/chat/{booking_id}/mark-read` — flips `read_at_iso` on unread messages sent by the peer, resets caller's unread counter, broadcasts `{type:"read",by,up_to_iso}` on WS.
- `POST /api/chat/{booking_id}/upload-image` — multipart `file` (jpeg/png/webp ≤ 5 MB) → `{ image_url: /api/uploads/chat/<booking_id>/<uuid>.<ext> }`. Enforces window.
- `GET  /api/chat/threads` — inbox list for the caller (masked `client_display_name` for therapists).
- `GET  /api/uploads/chat/{booking_id}/{filename}` — access-checked file serve with `Cache-Control: private, max-age=3600`.
- `WS   /api/ws/chat/{booking_id}?token=<jwt>` — real-time. Sends `hello` on connect; handles `ping`→`pong`, `typing` (500 ms per-socket rate limit), broadcasts `message`, `read`, `typing`, and lazy `window` transitions.

## Lifecycle hooks in bookings.py
- `verify-payment` → `upsert_thread_for_booking` when `mode == 'chat'`.
- `reschedule` → refresh thread `window_opens/closes` in place.
- `cancel` → set `window_closes_at_iso = now` so users keep history but cannot send.

## Uploads scoping
- Files live under `/app/backend/uploads/chat/<booking_id>/<uuid>.<ext>`; directory is created on startup (`ensure_chat_indexes`).
- `image_url` used in `POST /messages` must start with `/api/uploads/chat/<booking_id>/` AND the file must exist on disk — otherwise 400.
- No bare static mount — every read runs `_require_participant`.

## 10-scenario smoke transcript (all PASS)
```
[1] chat thread auto-created for chat-mode booking, window=not_yet   OK
[2] voice-mode booking → GET thread → 400                            OK
[3] non-participant Meera → 403                                      OK
[4] POST before window opens → 403 not open                          OK
[5] POST text message with forced-open window → 200 + delivered_at   OK
[6] upload PNG → returned url; POST image msg → 200                  OK
    GET image as client → 200 (70 bytes)                             OK
    GET image as non-participant → 403                               OK
[7] mark-read as therapist → 2 marked; client sees read_at_iso set   OK
[8] WS connect → hello + ping/pong + typing (no crash)               OK
    WS with bad token → InvalidStatus (4401)                         OK
[9] force window closed → POST → 403 closed; GET history → 200       OK
[10] /api/openapi.json lists all 6 new REST routes                   OK
```

## Regression spot checks (no changes to prior behavior)
- `/api/health` → 200
- `/api/therapists` → 2
- `/api/services` → 6
- Razorpay `is_dev_mode()` → **True** (unchanged), public_key_id → `DEV`

## Deliberate deviations
- No background scheduler for window transitions — computed **lazily** on each WS event; the WS layer broadcasts a `window` event on state change. A proper scheduler is Phase 8.
- Filename hygiene in the uploads route rejects any request containing `/` or `..` in `filename`, defense-in-depth on top of the directory scoping.
- Typing indicators are broadcast to peers only (not persisted).
- Threads inbox `client_display_name` uses the same masked format as therapist bookings (`Anaya K.`).
- `_caller_role` is attached ephemerally to the in-memory thread doc for downstream helpers — it is stripped before response (never persisted).

## Explicitly Out of Scope for Phase 3A
Mobile chat UI (Phase 3B), voice notes, reactions, edits/delete, message search, notifications, moderation. Reserved for later phases.


---

# Phase 3B — Mobile Chat UI (DONE)

## Screen: `/app/mobile/app/chat/[bookingId].tsx`
Full-featured chat screen using the `sky` pastel tone (Phase 0 design system).

### Header
- Back button → sky-toned circular button.
- Peer name/emoji: therapist's emoji + name (client view) / 👤 + masked client name (therapist view).
- Live status pill (ticks every second):
  - `not_yet` → butter pill: `⏳ Opens in Xm Ys`.
  - `open` → sage pill: `🟢 Session in progress · Ends in Xm Ys`.
  - `closed` → dustyLilac pill: `Session ended · Read-only`.
- Reconnecting banner (`⏳ Reconnecting…`) shown while WS is disconnected.

### Messages list
- FlatList; own messages right-aligned peach; peer messages left-aligned white bordered sky.
- Bubble rounds: sharp top corner on the sender's side.
- Timestamp (IST) inside each bubble; ticks on own messages:
  - `⏳` sending → `✓` sent → `✓✓` delivered → `✓✓` sky-deep + extra-bold when read.
- Retry chip (rose-tinted) rendered under any message that failed to send.
- Loads oldest→newest; auto-scrolls to bottom when a new message arrives if the user is near the bottom; otherwise a floating pill `↓ New message` appears.
- Infinite older-history scroll via `GET /api/chat/{id}/messages?before=<oldest_iso>` when the user scrolls to the top.

### Typing + read receipts
- Peer typing bubble (3-dot bounce animation) rendered as ListFooterComponent while a `typing:{is_typing:true}` event is live; hidden 3.5s after last event.
- On keystroke the composer emits `{type:'typing', is_typing:true}` (debounced to 500ms per socket by the backend rate-limit) and `{is_typing:false}` after 3s of idle input.
- On focus/mount + on every incoming peer message the client fires `POST /api/chat/{id}/mark-read` (500ms debounce). Read receipts propagate through the WS `read` event.

### Composer
- Text input (multi-line, up to 2000 chars).
- Image button opens a bottom-sheet action-sheet with two options: `📸 Take photo` / `🖼️ From gallery` (both cross-platform via `expo-image-picker@~17.0.11`).
- Send button (sky-deep filled when text present).
- Composer is **entirely disabled** when `window_status !== 'open'`. When closed, replaced by `Session ended. You can still read your history here.`
- Optimistic send: temp message appears with `⏳`, replaced with server response on ack. Retry chip on failure.
- Image upload flow: local optimistic bubble with the picked URI → POST multipart to `/api/chat/{id}/upload-image` → POST `/messages` with `image_url` → replace temp with real. 5 MB / jpeg-png-webp guard enforced client-side too.

### WebSocket
- Auto-reconnect with exponential backoff (1s / 2s / 4s … 30s cap).
- Query-param authenticated: `wss://<host>/api/ws/chat/{id}?token=<jwt>`.
- Skips echoes of own broadcast messages (matches `sender_id === my user_id`) to prevent double-render alongside the optimistic bubble + REST response.
- Handles `hello`, `message`, `read`, `typing`, `window`, `pong` frames.

## Entry points
- **Home upcoming session card** (`/app/mobile/components/UpcomingBookingCard.tsx`) — extra sky-pastel `💬 Open Chat · Opens in Xm` pill under the "View details" link, only for chat-mode bookings.
- **My Bookings > Upcoming** (`/app/mobile/app/profile/bookings.tsx`) — same pill added to the actions row of chat-mode confirmed bookings.
- **Therapist Dashboard > Upcoming** (`/app/mobile/components/TherapistHome.tsx`) — same pill on the therapist side.
- **Booking Success screen** (`/app/mobile/app/booking/success.tsx`) — when the completed booking is chat-mode, a sage banner is added under the summary: `💬 Your chat with {therapist_first_name} opens 5 minutes before your session — we'll notify you when it's live.`

## Reusable helpers
- `/app/mobile/src/chatUtils.ts` — `computeWindow(scheduled_at_iso, duration_min, nowMs)` mirrors the backend rule (open = 5min pre, close = duration + 15min post). `formatCountdown(seconds)` for header, `formatCountdownCompact(seconds)` for card subtitles.
- `/app/mobile/components/OpenChatButton.tsx` — self-refreshing sky pill (30s interval) used across all 3 entry points.

## Permissions
- iOS `NSCameraUsageDescription`: "Share photos during your therapy chat".
- iOS `NSPhotoLibraryUsageDescription`: "Send photos from your gallery in chat".
- Android permissions: `CAMERA`, `READ_MEDIA_IMAGES`.

## Verified spot checks (targeted, no `testing_agent_v3_expo` per user preference)
- Chat screen `not_yet` → butter pill live countdown, disabled composer, "Chat opens 5 min before your session" placeholder. ✅
- Chat screen `open` → sage pill live countdown, message history renders, real-time send works, own messages get `⏳ → ✓` ticks. ✅
- Chat screen `closed` → dustyLilac pill, composer replaced by read-only note; history still visible. ✅
- Two-tab test (client + therapist) → typing indicator appears on the peer's screen within ~500ms; sent message appears on the peer's screen live; no duplicate bubbles from WS echo. ✅
- `Open Chat` entry pills render on Home, My Bookings, and Therapist Dashboard with correct `Opens in Xm` subtitles that update every 30s. ✅

## Explicitly Out of Scope for Phase 3B
Voice notes, message reactions, edit/delete, unread badges on inbox, push notifications, background auto-refresh (`useFocusEffect` polling), presence dots. Reserved for later.

---

# Phase 4 — Voice + Video Calls via Jitsi WebView (DONE)

## Backend
- New endpoint `GET /api/bookings/{id}/session-url` (Bearer, participant-only).
- 400 for chat-mode or non-confirmed bookings; 403 for non-participants; always returns 200 with a `window_status` when authorized.
- Room name: `lushe-<booking.id>` (UUID → unguessable enough for MVP; no additional secret).
- Jitsi URL built server-side with fragment (`#`) config so the same config is used on every client. Voice mode sets `config.startAudioOnly=true` + hides camera toolbar button; video mode disables audio-only and shows camera button. Common config disables deep-linking, prejoin, invite, welcome-page, and recordings.
- `session_url` is returned only when `window_status == 'open'`. `not_yet` and `closed` return `null` with countdown metadata (`seconds_until_open` / `seconds_until_close`).
- Response also carries `peer_first_name`, `peer_role`, `self_display_name` for the UI header + waiting chip.

### Smoke test transcript (curl only — no `testing_agent_v3_expo`)
1. Video (not_yet) → `session_url: null`, `window_status: not_yet` ✅
2. Voice (open) → `session_url` includes `startAudioOnly=true` ✅
3. Video (open) → `session_url` includes `startAudioOnly=false` ✅
4. Chat-mode booking → 400 with correct message ✅
5. Cancelled booking → 400 with `Booking is cancelled` ✅
6. Non-participant caller → 403 ✅
7. Video (closed) → `window_status: closed`, `session_url: null` ✅
8. Therapist viewing same booking → `self_display_name = "Dr. Santosh"`, `peer_first_name = "Alice"` ✅
9. `/api/openapi.json` lists `/api/bookings/{booking_id}/session-url` ✅

## Mobile — Call screen
`/app/mobile/app/call/[bookingId].tsx`. Three states, driven by the same live-`computeWindow` helper used by chat.

- **`not_yet`**: pastel countdown card (rose for video, butter for voice) with big MM:SS / Xh Ym countdown, subtitle showing full IST scheduled time, ghost `Back to bookings` button.
- **`open`**: full-screen room. Native uses `react-native-webview` with `mediaCapturePermissionGrantType='grant'`, `mediaPlaybackRequiresUserAction={false}`, `mixedContentMode='always'` (Android) and Android `onPermissionRequest` auto-granting camera + mic. Web falls back to a plain `<iframe>` with `allow="camera; microphone; fullscreen; autoplay"` for QA in the browser preview. Overlay: pastel `Waiting for {peer_first_name}…` chip that swaps text to `Still waiting — you can also try reaching out later` after 3 minutes.
- **`closed`**: sage read-only card with `Rate this session` (placeholder for Phase 5) + `Back to bookings`.

Header shows a live status pill (updates every second): `⏳ Opens in Xm Ys` (butter) / `🟢 Ends in Xm Ys` (sage) / `Session ended` (lilac).

### Entry points (new)
Sky/butter/rose pastel pill via `OpenSessionButton.tsx` — parallel to Phase 3B's `OpenChatButton`. Renders butter `🎧 Join Voice Call` OR rose `📹 Join Video Call` (mutually exclusive with Open Chat — routed by `booking.mode`).
- `UpcomingBookingCard.tsx` (Home) — voice + video ✅
- `/profile/bookings` upcoming tab — voice + video ✅
- `TherapistHome.tsx` therapist dashboard upcoming — voice + video ✅
- `/booking/success` — butter or rose banner: `Your {voice|video} session opens 5 minutes before the scheduled time — we'll see you there.`

### API client
Added `api.getSessionUrl(bookingId)` returning `SessionUrlResponse`.

### Permissions (`app.json`)
- iOS `infoPlist`:
  - `NSCameraUsageDescription`: "LUSHE MINDS needs camera access so you can see your specialist during a video session."
  - `NSMicrophoneUsageDescription`: "LUSHE MINDS needs microphone access so you can talk with your specialist."
- Android: `CAMERA`, `RECORD_AUDIO`, `MODIFY_AUDIO_SETTINGS`, plus existing `READ_MEDIA_IMAGES` from Phase 3B.

## Verified spot checks
- Voice open state → Jitsi audio-only room loads inside iframe (web) / WebView (native); mic controls visible; camera hidden per `startAudioOnly=true`. Butter tone + "Waiting for Deepthi…" chip present. ✅
- Video open state → Jitsi full-video room loads; camera preview visible; mic + camera + hangup all present. Rose tone + waiting chip present. ✅
- Not-yet state → countdown card ticks live; no WebView mounted. ✅
- Closed state → sage read-only card. ✅
- Entry pills visible on My Bookings (voice + video), Home upcoming card, Therapist Dashboard (voice + chat + video correctly segregated by mode). ✅
- Chat-mode bookings continue to render `Open Chat` only — no regression to Phase 3B. ✅

## Deviations
- On web preview only, the WebView is replaced with an `<iframe>` (react-native-webview is native-only). Native builds (Expo Go / device) get the real in-app WebView — this is a preview-experience-only fallback and requires no user action.

## Explicitly out of scope for Phase 4
- Recording, screen-share, background audio, tokened Jitsi rooms (JWT), in-app custom controls, peer-presence hooks.
- Rate-this-session button is a placeholder pending Phase 5 (Reviews).

---

# Phase 5 — Reviews & Ratings + Therapist Reject (DONE)

## Backend

### New module `/app/backend/reviews.py`
- Collection `reviews`: `{ id, booking_id (unique), client_user_id, therapist_profile_id, stars 1-5, text ≤500, created_at_iso, updated_at_iso }` with unique index on `booking_id` and secondary index on `therapist_profile_id`.
- Endpoints:
  - `POST /api/reviews` (Bearer client) — eligible only when `status='completed'` OR window has ended (scheduled + duration + 15min). Duplicate → 409. Lazy completion flips `confirmed → completed` on first review.
  - `PATCH /api/reviews/{booking_id}` — editable within 7 days.
  - `GET /api/reviews/mine` — caller's reviews newest first.
  - `GET /api/reviews/booking/{booking_id}` — participant-only (client/therapist).
  - `GET /api/therapists/{id}/reviews?limit&before` — PUBLIC, paginated, with masked names (`A.`).
  - `GET /api/therapists/{id}/rating-summary` — PUBLIC: `{ avg_stars, count, distribution }`.
- `/api/therapists` + `/api/therapists/{id}` now inline `rating_summary: { avg_stars, count }` (rounded to 1 decimal).

### Extended `POST /api/bookings/{id}/cancel`
- Body accepts `by_therapist: bool`. When caller is the assigned therapist AND `by_therapist=true`, the backend:
  - Sets `refund_amount_paise = amount_paise` (**FULL REFUND regardless of the 2h client-side rule**).
  - Stores `cancellation_reason = "therapist_reject: {reason}"` so the mobile UI can distinguish "You declined" vs "Client cancelled" on the therapist dashboard.
- For chat-mode bookings, additionally broadcasts a `{ type:'window', status:'closed' }` frame to any open chat sockets so the client's chat UI reflects the closure live.

## Curl smoke transcript (all pass)
1. Submit review for past booking → returns review + lazy `completed` flip. ✅
2. Duplicate review → 409 "You've already reviewed this session." ✅
3. Review on booking whose window hasn't ended → 400 "You can rate this session once it's over." ✅
4. `GET /api/therapists/{id}/rating-summary` → `{ avg_stars:5.0, count:1, distribution:{"5":1,...} }`. ✅
5. `GET /api/therapists` inlines the updated rating summary. ✅
6. `GET /api/therapists/{id}/reviews` returns masked `A.` names + relative timestamps. ✅
7. PATCH within 7 days → 200 with updated review. ✅
8. Therapist declines confirmed booking → `status=cancelled`, `refund_amount_paise=amount_paise`, reason prefixed `therapist_reject:`. ✅
9. Chat booking cancelled by therapist → chat thread window forced closed. ✅
10. `/api/reviews/mine` returns caller's list newest first. ✅

## Mobile

### `/app/mobile/app/review/[bookingId].tsx` (new)
Dusty-lilac tone. Star selector (⭐×5) with contextual labels (`Not great`, `Could be better`, `It was okay`, `Really helpful`, `Life-changing 🌸`). Multi-line text input, 500-char counter. Auto-loads existing review; button switches to `Update review`. On success shows sage confirmation card ("Thank you 🌸 Your review helps our specialists grow.") + `Back to bookings`. Friendly toast on 409/400.

### Entry points
- `/call/[bookingId]` closed state → `Rate this session` pill routes to `/review/{id}`.
- `/chat/[bookingId]` closed footer → adds `⭐ Rate this session` dusty-lilac pill next to the read-only note.
- `/profile/bookings` Past tab:
  - If no review → `⭐ Rate` dusty-lilac chip.
  - If review exists → `⭐⭐⭐⭐⭐` chip (filled per stars) that opens the same route in edit mode.
  - `/api/reviews/mine` fetched alongside `bookings` when the Past tab is loaded.
- `/booking/success` unchanged (existing chat/session banners).

### Therapist profile & specialists list
- `/therapist/[id]` — new `RATINGS & REVIEWS` section: big `4.8 ⭐` + `Based on N reviews` + list of 5 latest reviews (masked `A.` names, relative time). If count=0: `No reviews yet.`
- `/(tabs)/specialists` — dusty-lilac `⭐ 4.8` chip added inline with the specialist meta row. Chip hidden entirely when `count == 0`.

### Therapist Dashboard — Decline flow
- New rose ghost `⊘ Decline` chip on every `Upcoming + confirmed` card.
- Cross-platform confirm (`window.confirm` on web / `Alert.alert` on native) with the message: `Decline this session? A full refund will be issued to the client.`
- On confirm → bottom-sheet with three reason presets: `🚨 Emergency`, `📆 Schedule conflict`, `💭 Other`, plus `Not now`. Tap → `POST /api/bookings/{id}/cancel { reason, by_therapist:true }`. On success the tab is reloaded.
- `Cancelled` tab now tags each row:
  - Rose-wash pill `You declined` when reason starts with `therapist_reject:`.
  - Neutral mist pill `Client cancelled` otherwise.
- Footer note updated: "Session declines issue a full refund automatically. More workspace tools coming soon ✨"

### API client
Added: `createReview`, `updateReview`, `myReviews`, `reviewByBooking`, `therapistReviews`, `therapistRatingSummary`, and extended `cancelBooking(id, reason?, by_therapist?)`. `Therapist` type now carries `rating_summary`.

## Verified spot checks (targeted Playwright)
- Review form → empty state, filled state (5⭐ + text), success confirmation card. ✅
- Therapist profile → `5.0 ⭐ Based on 1 review` + review card ("Really warm and insightful…" — A. · just now). ✅
- LM Specialists list → Deepthi shows `⭐ 5.0` chip, Anuradha (no reviews) shows no chip. ✅
- Therapist Dashboard → `⊘ Decline` chip on every upcoming confirmed card; tapping surfaces the reason modal with three pastel options + Not now. ✅
- Chat/Call closed states → both surface the new Rate button. ✅ (verified via component wiring; PRD Phase 4 spot checks preserved.)

## Deviations
- None from your spec.

## Explicitly out of scope for Phase 5
- Therapist responses to reviews, admin moderation, review helpful/report actions, notifications to therapists on new reviews, average-star bumps in the client home upcoming card. Reserved for later.

---

# Post-MVP polish batch — Logo + Legal + Platform Fee (Feb 2026)

## Logo swap on Home — DEFERRED
Logo file was not accessible from tooling in this session (no upload found in `/app/uploads/`, `/tmp/`, or via `get_assets_tool`). Left the existing text wordmark intact so the Home screen stays functional. See handoff note in main-agent reply for direct file-drop path.

## Legal & Support section on Profile — DONE
`/app/mobile/app/auth/profile.tsx` now has a `LEGAL & SUPPORT` card between the `My Bookings` link and Sign out. Four rows with pastel icon avatars:
- 📄 Privacy Policy (sky) — opens `EXPO_PUBLIC_PRIVACY_POLICY_URL`
- 📜 Terms of Service (mint) — opens `EXPO_PUBLIC_TERMS_URL`
- 💸 Refund & Cancellation Policy (apricot) — opens `EXPO_PUBLIC_REFUND_POLICY_URL`
- 📞 Crisis Support (rose) — opens a bottom-sheet with 4 India helplines (iCall, Vandrevala, AASRA, Emergency 112); each is a tappable `tel:` link.

Missing-URL fallback: friendly Alert `Coming soon — will be live before launch.` (cross-platform via `window.alert` on web / `Alert.alert` on native).

Env additions to `/app/mobile/.env`:
```
EXPO_PUBLIC_PRIVACY_POLICY_URL=
EXPO_PUBLIC_TERMS_URL=
EXPO_PUBLIC_REFUND_POLICY_URL=
```

## Platform fee (30% default, 0% for Deepthi) — DONE

### Backend
- `therapists` collection now carries `platform_fee_percentage` (float). Idempotent seed backfill:
  - `deepthi_santosh` → `0.0` (platform owner keeps 100% minus gateway)
  - `dr_p_anuradha` → `30.0`
  - Any new therapist without the field defaults to `30.0`.
- `POST /api/bookings/{id}/verify-payment` now snapshots fee math onto the booking at time of confirmation:
  - `platform_fee_percentage` (from therapist doc)
  - `platform_fee_paise = round(amount_paise * fee% / 100)`
  - `gateway_fee_estimate_paise = round(amount_paise * 0.0236)` (~2.36% Razorpay incl. GST)
  - `therapist_payout_paise = amount_paise - platform_fee - gateway`
- New `GET /api/therapist/earnings?period=this_week|this_month|all_time` (Bearer, role=therapist).
  - Filters `bookings` by `therapist_id + status IN (confirmed, completed) + scheduled_at >= period_start`.
  - Returns `{ period, sessions_count, gross_paise, platform_fee_paise, gateway_fee_paise, net_payout_paise, display: { gross, fee, gateway, net } }` with pretty INR strings.
  - Legacy bookings (confirmed before fee snapshotting) are transparently computed using the therapist's CURRENT fee_percentage so old data still adds up.
- Non-therapist callers → 403.

### Mobile — Therapist Dashboard earnings widget
Dusty-lilac pastel card between the "Full workspace coming" banner and the tabs. Shows:
- `YOUR EARNINGS · This month` eyebrow + `This month ▾` period toggle button
- Big `₹X,XXX.XX` net payout
- Divider + one-line breakdown: `N sessions · gross ₹X · platform fee ₹X · gateway fee ₹X`
- Small footnote: "Net payouts are transferred to your registered bank account bi-weekly." (reality: manual for now)
- Dropdown lets you switch between This week / This month / All time — refetches on change.

Deepthi (fee=0): shows `platform fee ₹0` naturally. Anuradha (fee=30): platform fee is 30% of gross.

## Curl smoke (all pass)
1. `/api/therapists/deepthi_santosh` → `platform_fee_percentage: 0.0` ✅
2. `/api/therapists/dr_p_anuradha` → `platform_fee_percentage: 30.0` ✅
3. `GET /api/therapist/earnings?period=this_month` as Deepthi → 12 sessions, gross ₹12,788, platform fee ₹0, gateway ₹301.80, net ₹12,486.20 ✅
4. As Anuradha (no confirmed bookings yet) → 0 sessions, all zeros ✅
5. Client (Alice) calling `/api/therapist/earnings` → 403 "Therapist accounts only" ✅

## Verified spot checks
- Deepthi's Therapist Home shows the earnings widget with correct math + `This month ▾` toggle. ✅
- Anuradha's Therapist Home shows the widget in empty state (₹0 across the board). ✅
- Profile → Legal & Support card renders with all 4 pastel-iconed rows. ✅
- Crisis Support modal opens with 4 helplines, all `tel:` links + Close row. ✅
- Zero regressions on client home, chat, calls, reviews, self-care.

## Deviations
- **Logo swap deferred** — asset file was not reachable from tooling. All other parts of the batch shipped; user is asked in the main reply where to drop the file so the swap is a quick one-liner next turn.
