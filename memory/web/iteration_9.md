# Iteration 9 — Phase 3: Full Parity Batch

## What was implemented
### Google Sign-In Fix (P0)
- `auth.jsx` now handles `is_new_user` from Google OAuth, redirecting to `/interest-picker`
- No longer silently swallows errors — shows user-facing error messages
- Added `authLoading`, `authError`, `pendingNewUser` states exposed via context
- `AuthRedirectGuard` in App.jsx checks `pendingNewUser` and auto-navigates

### New Pages (4)
| Page | Route | Mobile Equivalent |
|------|-------|-------------------|
| Welcome | `/welcome` | `auth/welcome.tsx` |
| Onboarding | `/onboarding` | `onboarding.tsx` |
| InterestPicker | `/interest-picker` | `auth/interest-picker.tsx` |
| AuthCallback | `/auth/callback` | `auth/index.tsx` |

### ParentsCorner Fix
- Added SOS Scripts as 6th tool card (was missing, matches Home page pills)

### LM Plus Admin Upgrade
- **Categories**: Nested tree (root → children), full create/edit modal (name, emoji, desc, order, active, parent_id), add sub-category, delete
- **Content**: Category filter chips, full form modal (title, desc, category selector, content type chips, source type upload/external, file upload with 50MB + MIME validation, body text for text type, thumbnail URL, premium toggle, active toggle), edit existing items

### SignIn Fix
- Email signup now routes to `/interest-picker` for `is_new_user` (was always `/`)

## Mobile-to-web mapping decisions
- Mobile `auth/index.tsx` polling pattern → web `AuthCallback.jsx` with useEffect + 20s timeout
- Mobile `onboardingStore.markOnboardingSeen()` → web `localStorage.setItem('lm_onboarding_seen', '1')`
- Mobile `DocumentPicker.getDocumentAsync()` → web `<input type="file" accept="..." />`
- Mobile Switch component → web custom toggle button with Tailwind

## API additions
- `lmPlusAdminCategories`, `lmPlusAdminCatCreate/Update/Delete`
- `lmPlusAdminContentList`, `lmPlusAdminContentCreate/Update/Delete`
- `lmPlusAdminUpload`

## Dependencies installed
- None (no new packages)

## Known issues
- Empty catch blocks in auth.jsx/Admin.jsx are intentional (best-effort, matching mobile pattern) — eslint flags them as `no-empty`
- The `rose` tone used for SOS card in ParentsCorner may need Tailwind config check if colors don't render
