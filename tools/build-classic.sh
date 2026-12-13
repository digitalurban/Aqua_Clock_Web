#!/bin/sh
# Rebuilds the original 2D Aqua Clock (github.com/digitalurban/Aquarium-Time) and copies it into classic/.
# The app ships it beside the 3D tank, as the "original 2D tank" option. Run by hand after changing the 2D app;
# it expects Aquarium-Time to be checked out next to this repo (override with AQUARIUM_TIME=/path).
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SRC="${AQUARIUM_TIME:-$ROOT/../Aquarium-Time}"
(cd "$SRC" && npx vite build)
rm -rf "$ROOT/classic"
cp -R "$SRC/dist" "$ROOT/classic"
echo "Copied the 2D build into $ROOT/classic"
