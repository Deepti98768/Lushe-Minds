# /app/frontend — stub only

LUSHE MINDS is a **mobile-only Expo app**. The real app lives in `/app/mobile/`.

This directory exists solely to satisfy the Emergent deploy pipeline, which
looks for `/app/frontend/.env` and `/app/frontend/build-frontend-artifacts.sh`
at build time. There is no web frontend to build here — the marketing website
will be built separately (on Wix) and is not part of this repository.

Do **not** put source files, dependencies, or config here. If a marketing
web app is ever re-added, keep it in its own directory and update the deploy
scripts accordingly.
