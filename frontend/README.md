# LUSHE MINDS — Web Frontend (STUB)

This directory is intentionally empty apart from a few placeholder files
required by the Emergent deployment pipeline. **The real app is mobile-only**
and lives under `/app/mobile` (Expo / React Native).

## Files
- `.env` — empty stub (deploy pipeline reads this file before build).
- `package.json` — no-op scripts (`start`, `build` just echo).
- This README.

## Do NOT
- Add React or any web app code here.
- Re-enable the `[program:frontend]` block in `/etc/supervisor/conf.d/supervisord.conf`.
- Install any dependencies.
- Wire this into any real serving path.

If you need to remove the stub in the future, first update the Emergent
deployment config so it no longer expects `frontend/.env`.
