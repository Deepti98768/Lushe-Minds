#!/bin/sh
# Emergent frontend build script for the LUSHE MINDS marketing site.
#
# The deployer invokes this at /workspace/build-frontend-artifacts.sh
# after copying the /app/frontend/ contents into /workspace.
#
# Its job is simple: install deps + run the Vite production build.
# Vite writes the output to ./dist which the deployer picks up automatically.

set -eu

echo "==> LUSHE MINDS marketing site — frontend build starting"

# Prefer frozen lockfile if we have one, else fall back gracefully.
if [ -f yarn.lock ]; then
  echo "==> Installing deps via yarn (frozen-lockfile)"
  yarn install --frozen-lockfile --network-timeout 300000
else
  echo "==> Installing deps via yarn"
  yarn install --network-timeout 300000
fi

echo "==> Running Vite production build"
yarn build

echo "==> Build artifacts:"
ls -la dist || true

echo "==> Frontend build complete"
