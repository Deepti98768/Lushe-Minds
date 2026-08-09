#!/usr/bin/env bash
# LUSHE MINDS is a mobile-only Expo app. This directory exists only to satisfy
# the Emergent deploy pipeline, which expects `/app/frontend/` to exist with
# a build script and .env file. There is no web frontend to build here.
echo "No web frontend to build - mobile-only project (Expo app lives in /app/mobile)."
exit 0
