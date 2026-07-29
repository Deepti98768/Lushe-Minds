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
