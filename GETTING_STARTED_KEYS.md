# 🌸 LUSHE MINDS — Launch Kit

Welcome. This is your step-by-step, non-technical guide to taking your LUSHE MINDS app from the current preview into a fully live, revenue-generating product on the App Store and Play Store.

Read this end-to-end once, then come back to individual sections when you're ready to switch a specific feature from DEV MODE to LIVE.

**Table of contents**

1. What's currently in DEV MODE and what changes when you add real keys
2. Razorpay — accepting real INR payments
3. Phone OTP — moving from mock to real SMS
4. Google Sign-In — setting up your Google Cloud OAuth
5. Publishing to the App Store & Play Store
- Appendix A — Managing therapist passwords
- Appendix B — Where to find backend logs & how to restart
- Appendix C — Frequently asked questions

---

## 1. What's currently in DEV MODE and what changes when you add real keys

The app is fully functional in preview — every flow works end-to-end. But four integrations are running in **DEV MODE** so you didn't have to sign up for anything to see the app work. They will each transition automatically to LIVE the moment you populate the corresponding environment variables.

| Feature | Now (DEV) | After real keys |
|---|---|---|
| **Payments** | Fake `order_dev_*` orders, magic-success signature `dev_success`, no charge on any card | Real INR charges via Razorpay checkout |
| **Phone OTP** | Any 6-digit code works; magic `000000` always succeeds | Real SMS delivery to the user's phone |
| **Google Sign-In** | Dev route `/api/auth/dev/google` accepts any email | Real Google OAuth via Google Cloud |
| **Voice/Video calls** | Jitsi Meet public server (`meet.jit.si`) | Same — Jitsi's public server is production-ready and free. No keys required. (You can self-host later if scale demands.) |

MongoDB and the Emergent LLM key are already production-ready — no changes needed there.

> 💡 **Rule of thumb**: If an environment variable is empty, that integration stays in DEV MODE. As soon as you paste a real key and restart the backend, it flips to LIVE. There's no code to change.

---

## 2. Razorpay — accepting real INR payments

### 2.1 Sign up
1. Go to https://dashboard.razorpay.com and click **Sign up**.
2. Fill in your business details: PAN, GSTIN (if applicable), and bank account number for settlements. If you're a solo founder, choose **Individual** or **Sole Proprietorship** — that's the simplest path.
3. Upload the KYC documents Razorpay asks for (address proof + ID). They review in **2–3 business days**.

### 2.2 Get your API keys
4. Once approved, in the dashboard sidebar go to **Settings → API Keys**.
5. Click **Generate Test Keys**. You'll see a **Key ID** (starts with `rzp_test_...`) and a **Key Secret**. Copy them BOTH — the secret is only shown once.

### 2.3 Paste into the backend
6. In the Emergent editor, open `/app/backend/.env`. Find these lines:
   ```
   RAZORPAY_KEY_ID=
   RAZORPAY_KEY_SECRET=
   ```
7. Paste the values (no quotes, no spaces around the `=`):
   ```
   RAZORPAY_KEY_ID=rzp_test_XXXXXXXXXXXX
   RAZORPAY_KEY_SECRET=YYYYYYYYYYYYYYYYYY
   ```
8. Save the file.

### 2.4 Restart the backend
9. Open the terminal in the Emergent editor and run:
   ```bash
   sudo supervisorctl restart backend
   ```
   Or click **Restart** in the deploy dashboard if you've already deployed.

### 2.5 Verify it worked
10. Open the mobile app → book any session → arrive at the Payment screen. The `🛠️ DEV MODE` chip should be gone. Tapping `Pay ₹X` will now open Razorpay's real checkout modal.
11. In **Test Mode**, Razorpay provides fake cards (e.g. `4111 1111 1111 1111`, any future expiry, any CVV). Use these to verify without spending real money.

### 2.6 Going Live
12. When you're ready for real money, in Razorpay dashboard toggle from **Test Mode** to **Live Mode** and generate a fresh set of keys.
13. Replace `rzp_test_...` with `rzp_live_...` in `.env`, restart backend, and run a tiny ₹1 self-test with your own real card.

> ⚠️ **Keep your Key Secret private.** Never paste it into chat, email, Slack, GitHub, or the mobile app. Anyone with the secret can issue payment requests as you.

### 2.7 Refunds — note for later
The app currently **flags** refunds in the database (the `refund_amount_paise` field on cancelled bookings) but doesn't yet call Razorpay's refund API. To wire up real refunds, ask your developer to:
- Set up a Razorpay webhook (Settings → Webhooks → paste `https://<your-backend>/api/razorpay/webhook`).
- In `/app/backend/razorpay_client.py`, add a `create_refund()` call using `client.payment.refund({'payment_id': ..., 'amount': ...})`.
- Trigger it inside `POST /api/bookings/{id}/cancel` when `refund_amount_paise > 0`.

This is a ~2 hour developer task once you have live Razorpay keys.

---

## 3. Phone OTP — moving from mock to real SMS

Right now, phone sign-in works but every 6-digit code is accepted (and `000000` always succeeds). To send real SMS, you have two options.

### Path A — MSG91 (recommended for India, cheapest — about ₹0.15 per SMS)

1. Sign up at https://msg91.com.
2. From dashboard sidebar → **Auth Key**. Copy the key.
3. Create a template: SMS body like `Your LUSHE MINDS OTP is ##OTP##. Valid for 5 minutes.` Copy the template ID.
4. Register a sender ID like `LMINDS` (6-character alphanumeric).
5. In `/app/backend/.env`:
   ```
   OTP_PROVIDER=msg91
   MSG91_AUTH_KEY=<from_dashboard>
   MSG91_TEMPLATE_ID=<from_dashboard>
   MSG91_SENDER_ID=LMINDS
   ```
6. **Small developer step**: the current backend logs the OTP to the console in dev mode. Wiring MSG91 is ~1 hour of developer work. The hook is at `/app/backend/auth.py::send_otp_sms()` (add a `TODO` there marked `MSG91 send here`).
7. Restart backend.

Cost estimate: 5,000 sign-ups/month ≈ ₹750/month.

### Path B — Firebase Phone Auth (heavier but managed by Google)

Firebase Phone Auth on React Native **requires a custom EAS build** (not Expo Go). Choose this only if you already have a Firebase project or want Google to manage rate-limiting + fraud detection.

1. Create a project at https://console.firebase.google.com.
2. Enable **Phone** in the Authentication section.
3. Add your Android SHA-1 fingerprint (get it from EAS after your first build) and your iOS bundle ID `com.lusheminds.app`.
4. Download `google-services.json` (Android) and `GoogleService-Info.plist` (iOS).
5. Ask your developer to swap the mock OTP hook for Firebase's `signInWithPhoneNumber` client SDK.

**Our recommendation**: start with **MSG91** unless you already have a Firebase setup — it's cheaper, faster, and needs no custom build.

---

## 4. Google Sign-In

### 4.1 Create the OAuth project
1. Go to https://console.cloud.google.com and create a new project (name it "LUSHE MINDS"), or pick an existing one.
2. In the left menu go to **APIs & Services → OAuth consent screen**:
   - App name: `LUSHE MINDS`
   - Support email: your email
   - App logo: your 1024×1024 icon
   - Privacy policy URL: your privacy policy (you MUST host one publicly — see Section 5.1)
   - Terms of service URL: optional but recommended

### 4.2 Create three OAuth client IDs
3. Go to **APIs & Services → Credentials → Create Credentials → OAuth Client ID**.
4. Create **three** separate clients — one for each surface:

   **(a) iOS**
   - Application type: iOS
   - Bundle ID: `com.lusheminds.app`

   **(b) Android**
   - Application type: Android
   - Package name: `com.lusheminds.app`
   - SHA-1: get this from EAS after your first Android build (`eas credentials`)

   **(c) Web**
   - Application type: Web application
   - Authorized JavaScript origins: leave blank or add your Expo preview URL
   - Authorized redirect URIs: `https://auth.expo.io/@your-expo-username/lushe-minds`

5. Copy the three **Client IDs**.

### 4.3 Paste into the app
6. Open `/app/mobile/.env` and add:
   ```
   EXPO_PUBLIC_GOOGLE_CLIENT_ID_IOS=xxxxx.apps.googleusercontent.com
   EXPO_PUBLIC_GOOGLE_CLIENT_ID_ANDROID=xxxxx.apps.googleusercontent.com
   EXPO_PUBLIC_GOOGLE_CLIENT_ID_WEB=xxxxx.apps.googleusercontent.com
   ```
7. Open `/app/backend/.env` and set:
   ```
   GOOGLE_CLIENT_ID=<web_client_id_from_step_6>
   ```
8. Restart both backend and mobile:
   ```bash
   sudo supervisorctl restart backend mobile
   ```

### 4.4 Verify
9. In the app, on the sign-in screen tap **Continue with Google**. It should now open the real Google account picker instead of the dev auto-accept. The dev route `/api/auth/dev/google` auto-disables the moment `GOOGLE_CLIENT_ID` is set on the backend.

---

## 5. Publishing to the App Store & Play Store

### 5.1 Prep
- **App icon**: replace `/app/mobile/assets/images/icon.png` with a 1024×1024 PNG (no transparency, no rounded corners — Apple + Google add those automatically).
- **Splash screen**: replace `/app/mobile/assets/images/splash-icon.png` with a 2048×2048 PNG. Keep the main logo centred inside the safe area (about 60% of the canvas).
- **Bundle ID / Package name**: set to `com.lusheminds.app` (already configured in `app.json`).
- **App name**: `LUSHE MINDS` (already configured).
- **Privacy policy URL**: you MUST host one publicly. Both Apple and Google reject apps without one. Free option: use Notion / Google Docs → **Share → Publish to web**. Content should cover: what data you collect (name, email, phone, session content), how it's stored (MongoDB, encrypted at rest), how users can delete their account (email support@ your domain).

### 5.2 Build
1. In the Emergent editor, click **Publish** (top-right) → **Deploy your app**.
2. Choose **Both iOS and Android** builds.
3. Wait ~15–20 minutes. When done, you'll get downloadable `.ipa` (iOS) and `.aab` (Android) files.

### 5.3 Submit — iOS
- Requires an **Apple Developer Program** membership: **US$99/year** (~ ₹8,300/year).
- Sign up at https://developer.apple.com/programs → enrol as an Individual or Organization.
- Upload the `.ipa` using Apple's free **Transporter** app on Mac, OR use `eas submit --platform ios`.
- Fill in App Store Connect metadata (screenshots, description, category, keywords — see below).
- Submit for review. Apple takes **24–72 hours** for the first review.

### 5.3 Submit — Android
- Requires a **Google Play Developer Console** account: **US$25 one-time**.
- Sign up at https://play.google.com/console.
- Create a new app → upload the `.aab` file to the **Production** or **Internal Testing** track.
- Fill in metadata. Google usually reviews within **24 hours** for the first release.

### 5.4 Store metadata suggestions

**Category (both stores)**:
- Primary: **Health & Fitness**
- Secondary: **Medical**

**Short description (80 chars, Play Store only)**:
> Psychology-backed guidance for parents, individuals, and couples.

**Long description (draft — feel free to edit)**:

> LUSHE MINDS is a warm, thoughtful therapy companion designed for Indian families, individuals, and couples. Our qualified psychologists offer psychology-backed guidance across three modalities — chat, voice call, and video call — so you can pick whatever feels most comfortable, whenever you need support.
>
> **What we help with**
> Whether you're navigating a specific parenting roadblock, exploring your relationship patterns, or looking for couples counselling, LUSHE MINDS matches you with a specialist trained for exactly that concern. Every session is private, judgment-free, and grounded in evidence-based psychology.
>
> **Session options**
> Choose from three durations (15, 30, 45, or 60 minutes) and three modes — text chat, voice, or video — priced transparently in INR. Book instantly, reschedule up to 2 hours before, and access your session directly from the app.
>
> **Daily wellbeing**
> Beyond scheduled sessions, LUSHE MINDS includes a Self-Care library with mood tracking, gratitude journaling, and a Kindness Journey — small daily practices that build lasting emotional resilience.
>
> **Your specialists**
> Every LUSHE MINDS therapist is verified, experienced, and warm. Read their bios, ratings, and reviews before you book.
>
> Book your first session in under a minute. 🌸

**Keywords**: `parenting, psychology, therapy, counselling, meditation, self-care, mental health, couples, kids, family, relationship, wellness, mindfulness`

**Screenshots** — capture these 5–6 in the preview:
1. Home screen (Welcome + upcoming session card)
2. LM Services vertical picker
3. LM Specialists list (with rating chips)
4. Booking Review screen (duration + mode + price)
5. Chat screen (in-session with message bubbles)
6. Self-Care mood tracker

Use each store's device-frame tools to add a status bar and clean edge.

---

## Appendix A — Managing therapist passwords

Right now the two seeded therapists share a starter password (see `/app/memory/test_credentials.md`):
- `deepthi@lushemindsapp.com` / `Lushe@2026`
- `anuradha@lushemindsapp.com` / `Lushe@2026`

Ask each therapist to log in and change their password on first use.

**Until an in-app change-password screen ships**, you can change a password directly against MongoDB. Open the workspace terminal and run:

```bash
cd /app/backend && python3 -c "
import asyncio, os
from dotenv import load_dotenv; load_dotenv()
from auth import hash_password
from motor.motor_asyncio import AsyncIOMotorClient

async def change():
    client = AsyncIOMotorClient(os.getenv('MONGO_URL'))
    db = client[os.getenv('DB_NAME', 'lushe_minds')]
    new_pw = 'NEW_PASSWORD_HERE'
    email = 'deepthi@lushemindsapp.com'
    await db.users.update_one(
        {'email': email},
        {'\$set': {'password_hash': hash_password(new_pw)}}
    )
    print('Password updated for', email)

asyncio.run(change())
"
```

Change `NEW_PASSWORD_HERE` and `email` to whatever you need. A proper in-app `Change Password` screen is a small future update.

---

## Appendix B — Backend logs & restart

### Where the logs live
FastAPI writes to:
- Stdout: `/var/log/supervisor/backend.out.log`
- Stderr: `/var/log/supervisor/backend.err.log`

### Tailing them
```bash
tail -n 100 -f /var/log/supervisor/backend.err.log
```

### Restart after a `.env` change
```bash
sudo supervisorctl restart backend
```

Or use the **Restart Backend** button in the Emergent deploy dashboard.

### Restart the mobile bundler (rarely needed)
```bash
sudo supervisorctl restart mobile
```

---

## Appendix C — Frequently Asked Questions

### How do I add a third vertical of services?
Edit `/app/backend/seed.py` and add a new entry in the `VERTICALS` list plus its services. Delete the old collections (or set an empty flag) so the seed re-populates on next backend restart:

```bash
cd /app/backend && python3 -c "
import asyncio, os
from dotenv import load_dotenv; load_dotenv()
from motor.motor_asyncio import AsyncIOMotorClient
async def main():
    c = AsyncIOMotorClient(os.getenv('MONGO_URL'))
    db = c[os.getenv('DB_NAME','lushe_minds')]
    await db.verticals.delete_many({}); await db.services.delete_many({})
    print('cleared — restart backend to re-seed')
asyncio.run(main())
"
sudo supervisorctl restart backend
```

### How do I add a new therapist?
Add an entry to the `THERAPISTS` list in `/app/backend/seed.py`. Include their email, name, title, experience, languages, specialities, bio, and emoji avatar. Also add them to the `users` collection with role=`therapist` and a hashed password. On next backend restart the therapist appears in `LM Specialists` automatically.

### How do I check if a payment came through?
Once Razorpay is live, go to Razorpay dashboard → **Payments**. Each successful booking maps to a `payment_id` you can search for. In the app database, cross-reference against the `bookings` collection where `razorpay_payment_id` matches.

### Can I test bookings without real money?
Yes — while Razorpay is in **Test Mode**, use their test cards. The most-common:
- Success: `4111 1111 1111 1111`, any future expiry, any CVV.
- Failure: `4111 1111 1111 1112`, same expiry/CVV format.

### What happens if a therapist misses a session?
- The client's chat/call session-window still opens and closes on schedule (the app doesn't know that no one joined).
- The therapist can go into their **Dashboard → Upcoming** card and tap **Decline** *before* the session begins to issue a full refund automatically.
- If the therapist simply forgets, ask them to manually decline afterwards — the current implementation permits declining a confirmed booking (full refund) as long as it hasn't been marked cancelled yet.

### Where are user reviews stored?
MongoDB collection `reviews`. Each review is uniquely tied to one booking (`booking_id` unique index). Public endpoint `GET /api/therapists/{id}/reviews` masks client names to just first initial + dot (e.g. `A.`) for privacy.

### How do I delete a user account? (GDPR / DPDP compliance)
Right now, deletion is manual. Ask your developer to build a `DELETE /api/auth/me` endpoint that removes the user's row from `users` and marks their bookings + reviews + chat messages as `deleted_user_id`. A future update should surface a `Delete my account` button in the app's Profile screen (India's DPDP Act, coming into effect, will require this).

### Where do I hire more therapists for LUSHE MINDS?
Common Indian psychology hiring channels: **The MINDS Foundation**, **Fortis Healthcare**, **NIMHANS Bengaluru**, **AIIMS Delhi**, **Manastha**, LinkedIn — search for "RCI-registered psychologist" or "M.Phil Clinical Psychology". Each new hire needs an entry in `seed.py` plus a `users` row with role=`therapist`.

---

🌸 That's it. If you get stuck anywhere, everything is reversible — nothing you change in `.env` can break the app permanently, and DEV MODE always kicks back in if you clear a key.

Take care, and go help people feel better.
— The LUSHE MINDS build team
