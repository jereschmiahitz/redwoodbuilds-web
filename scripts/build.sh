#!/bin/sh
# Cloudflare Pages build command: sh scripts/build.sh   (output folder: dist)
set -e
cd "$(dirname "$0")/.."
node scripts/build.mjs
