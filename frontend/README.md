# LUSHE MINDS — Progressive Web App

Full-featured React PWA mirroring the Expo mobile app. Pastel therapy-app aesthetic with full feature parity.

## Quick Start

```bash
cd /app/frontend
yarn dev          # Vite dev server on http://localhost:3000
yarn build        # Static build → dist/
yarn preview      # Preview production build
```

## Architecture

- **Framework**: Vite 8 + React 19 + React Router 7
- **Styling**: Tailwind CSS 3.4 (pastel color system from mobile theme.ts)
- **PWA**: vite-plugin-pwa (Workbox service worker, manifest, install prompt)
- **Payments**: Razorpay Standard Checkout via CDN script
- **Auth**: JWT in localStorage, Google OAuth via Emergent redirect

## Features (Mirrors Mobile 1:1)

| Section | Pages | Status |
|---------|-------|--------|
| **Auth** | Sign in/up (email+Google), Forgot Password, Profile | ✅ |
| **Home** | Greeting, Marquee, Mood tracker, SOS, Poll, Reflection, Trending | ✅ |
| **LM Store** | Product list, Detail, Razorpay Checkout, Orders | ✅ |
| **LM Forum** | Post list, Detail, Create/Reply, Edit/Delete | ✅ |
| **LM Plus** | Categories, Content player (video/audio/PDF/text), Subscription | ✅ |
| **Parents** | Stress Check, Age Guides, Scripts, Milestones, SOS, Connection Card | ✅ |
| **Self Care** | 6 tools (Journal, Breathing, Grounding, Affirmation, Kindness, Learning) | ✅ |
| **Admin Hub** | 12 CRUD panels (Store, Forum, Polls, Plus, Legal, etc.) | ✅ |
| **Legal** | Privacy, Terms, Refund (fetched from API) | ✅ |
| **PWA** | Install prompt, iOS instructions, service worker, offline shell | ✅ |

## PWA

- Manifest: LUSHE MINDS, standalone display, pastel theme
- Service worker: precaches app shell (HTML/JS/CSS), no API caching
- Install: auto banner after 2s + header button (beforeinstallprompt)
- iOS: "Add to Home Screen" instruction overlay

## Environment Variables

```
VITE_BACKEND_URL=https://mindful-india-5.preview.emergentagent.com
VITE_RAZORPAY_KEY_ID=rzp_live_TO3Cifyk7UqYxr
```

## Deploy

`yarn build` outputs to `dist/`. Serve statically with SPA fallback (all routes → index.html).
