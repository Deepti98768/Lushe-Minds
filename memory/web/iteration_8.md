# Iteration 8 — Phase 2: Self Care Sub-pages + IndexedDB Offline + Vite Fix

## What was implemented

### Fix 1: Vite allowedHosts
- `allowedHosts: true` was already set in vite.config.js (line 32-33)
- Created `/etc/supervisor/conf.d/frontend.conf` to run `yarn dev` on port 3000
- Verified with `curl localhost:3000` → 200 OK

### Self Care Sub-pages (6 pages)
All under `/app/frontend/src/pages/selfcare/`:

1. **Journal.jsx** — Gratitude journal
   - Device ID via localStorage (`lm_device_id`)
   - Calls `POST /api/gratitude` to save, `GET /api/gratitude?device_id=...` to list
   - LocalStorage cache for offline resilience
   - Today editor with save/edit/cancel, history grouped by date

2. **Breathing.jsx** — Box breathing 4-4-4-4
   - Duration selector (1/3/5 min)
   - CSS transition-based circle animation (`transform: scale()`)
   - Phase cycle: inhale → hold → exhale → hold (4s each)
   - Start/Pause/Reset controls, progress bar, completion card

3. **Grounding.jsx** — 5-4-3-2-1 grounding
   - Step-by-step wizard (5 see, 4 touch, 3 hear, 2 smell, 1 taste)
   - Text inputs per step, progress bar
   - Completion screen with restart/return options

4. **Affirmation.jsx** — Daily affirmation practice
   - Daily affirmation from `GET /api/daily-content`
   - Write-your-own with localStorage persistence
   - 3-tap repeat with visual dots, completion message

5. **Kindness.jsx** — Kindness prompts
   - Today's prompt from `GET /api/self-care/kindness`
   - "Mark as done" with localStorage + backend sync (`POST /api/self-care/kindness/complete`)
   - "Show another" via `GET /api/self-care/kindness/random`
   - Monthly kindness counter from localStorage

6. **Learning.jsx** — Learning nuggets
   - Today's nugget from `GET /api/self-care/learning`
   - "Show another" via `GET /api/self-care/learning/random`
   - Save/unsave to localStorage, collapsible saved list

### IndexedDB Offline Downloads
- **`/src/lib/offlineStore.js`** using `idb` library:
  - Two object stores: `blobs` (raw content) and `meta` (title, type, size, date)
  - CRUD: saveOffline, getOfflineBlob, getOfflineMeta, listOffline, isOffline, removeOffline, getOfflineUrl
- **PlusPlayer.jsx** updated:
  - Download button (fetch blob → IndexedDB)
  - Offline-first playback (check IndexedDB before network)
  - Remove download button
- **PlusHome.jsx** updated:
  - "Downloaded" section showing cached content with file size
  - Remove individual downloads

### API additions in api.js
- `listGratitude(deviceId, limit)` → `GET /api/gratitude`
- `saveGratitude(body)` → `POST /api/gratitude`
- `kindnessRandom()` → `GET /api/self-care/kindness/random`
- `kindnessComplete(body)` → `POST /api/self-care/kindness/complete`
- `learningRandom()` → `GET /api/self-care/learning/random`
- Updated `kindnessToday` and `learningToday` to pass date/tz params

## Mobile-to-Web Mapping
| Mobile Screen | Web Route | Key Differences |
|---|---|---|
| `selfcare/journal.tsx` | `/selfcare/journal` | localStorage instead of AsyncStorage, CSS instead of RN StyleSheet |
| `selfcare/breathing.tsx` | `/selfcare/breathing` | CSS transitions instead of Animated API, no LinearGradient (bg-gradient-to-br) |
| `selfcare/grounding.tsx` | `/selfcare/grounding` | Simple state transitions instead of Animated.timing |
| `selfcare/affirmation.tsx` | `/selfcare/affirmation` | localStorage instead of AsyncStorage, CSS transitions for dots |
| `selfcare/kindness.tsx` | `/selfcare/kindness` | localStorage iteration instead of AsyncStorage.getAllKeys |
| `selfcare/learning.tsx` | `/selfcare/learning` | Identical logic with localStorage |

## Dependencies installed
- `idb@8.0.3`

## Known Issues
- None currently. All pages compile and render correctly.
- "Downloaded" section in LM Plus only appears when content has been downloaded (requires signing in with LM Plus subscription)
