## Iteration 1 — Complete LUSHE MINDS Web App (Initial Build)
- **Commit**: 983340872f01aa21b88ce12c7fdf7be9e22a5071
- **Date**: 2026-08-06
- **Changes**:
  - Created complete web frontend with 5 main tabs: Home, LM Self Care, LM Parents, LM Forum, LM Store
  - Created all core infrastructure: theme.js, api.js, auth.js
  - Created Layout component with top navigation bar
  - Created 25+ page components with full API integration
  - Created auth flow: welcome, signin (email/phone/google), profile
  - Created subscription page, legal pages
  - Installed framer-motion, lucide-react@0.460.0
  - Added Google Fonts (Playfair Display, Nunito) and marquee animation
- **Files modified**: All files under frontend/src/
- **Mobile files referenced**: All files under mobile/app/, mobile/src/api.ts, mobile/src/auth.tsx, mobile/src/theme.ts

## Iteration 2 — Critical Fixes (Home incomplete, Login broken, Dropdown missing, Legal pages)
- **Commit**: 3cce3429c8d3e5200b82763698812363712940f1
- **Date**: 2026-08-06
- **Changes**:
  - REWRITTEN HomePage.js with all 8 required sections: marquee ticker (50-quote pool), mood tracker, weekly mood chart (7-bar), LM Store horizontal product carousel, Emotional Card of Day (30-day pool), Today's Parenting Insight (30-day pool), motivation+affirmation daily cards, self-care micro-tools grid
  - REWRITTEN Layout.js: avatar dropdown menu with Profile, My Orders, LM Plus, Privacy/Terms/Refund links; ADMIN section (Store/Category/Content/Legal) for therapist users like Deepthi; footer with legal links on every page
  - REWRITTEN LegalPage.js: properly renders plain-text content from GET /api/legal/{key} with formatted sections; accessible without login
  - Verified login flow: email signup + login + redirect works end-to-end
  - Verified Deepthi admin login shows admin rows in dropdown
- **Files modified**: frontend/src/pages/HomePage.js, frontend/src/components/Layout.js, frontend/src/pages/LegalPage.js

## Iteration 3 — Simplify Login + Confirm No "My Bookings"
- **Commit**: dedb556
- **Date**: 2026-08-06
- **Changes**:
  - Removed Phone and Google auth providers from AuthSignInPage — email+password only
  - Added "Remember me" checkbox: checked → localStorage (persistent), unchecked → sessionStorage (session-only)
  - Updated auth.js to support dual storage (readToken checks both, writeToken picks one, clearToken removes both)
  - Signup always uses localStorage by default
  - Confirmed dropdown already had no "My Bookings" (only "My Orders") — no Layout change needed
- **Files modified**: frontend/src/pages/AuthSignInPage.js, frontend/src/lib/auth.js
