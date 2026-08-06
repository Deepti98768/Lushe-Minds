# Iteration 1 — Complete LUSHE MINDS Web App

## What was implemented

### Core Infrastructure
- `src/lib/theme.js` — Pastel color-therapy design system (12 tone palettes matching mobile)
- `src/lib/api.js` — Full API client mirroring mobile's api.ts with all endpoints
- `src/lib/auth.js` — Auth context using localStorage for JWT, device ID management

### Pages Built (25+)
| Route | Page | Mobile Equivalent |
|-------|------|-------------------|
| `/` | HomePage | `(tabs)/index.tsx` |
| `/selfcare` | SelfCarePage | `(tabs)/selfcare.tsx` |
| `/parents` | ParentsPage | `(tabs)/parents-corner.tsx` |
| `/forum` | ForumPage | `(tabs)/forum.tsx` |
| `/store` | StorePage | `(tabs)/store.tsx` |
| `/selfcare/journal` | JournalPage | `selfcare/journal.tsx` |
| `/selfcare/breathing` | BreathingPage | `selfcare/breathing.tsx` |
| `/selfcare/grounding` | GroundingPage | `selfcare/grounding.tsx` |
| `/selfcare/affirmation` | AffirmationPage | `selfcare/affirmation.tsx` |
| `/selfcare/kindness` | KindnessPage | `selfcare/kindness.tsx` |
| `/selfcare/learning` | LearningPage | `selfcare/learning.tsx` |
| `/parents/stress-check` | StressCheckPage | `parents/stress-check.tsx` |
| `/parents/age-guides` | AgeGuidesPage | `parents/age-guides.tsx` |
| `/parents/scripts` | ScriptsPage | `parents/scripts.tsx` |
| `/parents/milestones` | MilestonesPage | `parents/milestones.tsx` |
| `/parents/connection-card` | ConnectionCardPage | `parents/connection-card.tsx` |
| `/forum/:postId` | ForumPostPage | `forum/[id].tsx` |
| `/store/product/:id` | ProductDetailPage | `store/product/[id].tsx` |
| `/store/orders` | OrdersPage | `store/orders.tsx` |
| `/auth/welcome` | AuthWelcomePage | `auth/welcome.tsx` |
| `/auth/signin` | AuthSignInPage | `auth/signin.tsx` |
| `/profile` | ProfilePage | `profile/index.tsx` |
| `/subscription` | SubscriptionPage | `subscription/plan.tsx` |
| `/legal/:key` | LegalPage | legal pages |

### Components
- `Layout.js` — Main layout with persistent top nav (5 tabs + LM+ button + sign-in/avatar)

### Mobile-to-Web Mapping Decisions
- Tabs: Mapped to top navigation bar (not bottom tab bar)
- AsyncStorage → localStorage
- expo-router → react-router-dom v7
- StyleSheet → Tailwind + inline styles for specific hex colors
- Animated.View → CSS transitions + framer-motion
- FlatList → flex column + gap
- Modal → absolute positioned dropdown (forum filter)
- Ionicons → lucide-react

### Dependencies Installed
- framer-motion (animations)
- lucide-react@0.460.0 (icons)

### Known Issues / Deferred Items
- OTP verification flow not fully implemented (phone auth sends OTP but no verification screen)
- Razorpay payment gateway (dev mode auto-verify works, real checkout pending)
- Booking flow screens not yet built (therapist selection, scheduling, etc.)
- Chat/call screens not yet built
- Interest picker (onboarding) screen not yet built
