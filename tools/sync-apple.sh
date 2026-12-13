#!/bin/sh
# Copies the web app into the Xcode project's Web folder, ready to bundle:
#   index.html      the 3D tank, with three.js pointed at the bundled copy and the web font left out (it works offline)
#   vendor/         three.js
#   classic/        the original 2D tank (see tools/build-classic.sh)
# Xcode runs this automatically before every build; run it by hand after editing index.html if you like.
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WEB="$ROOT/apple/AquaClock/Web"
mkdir -p "$WEB"
rm -rf "$WEB/vendor" "$WEB/classic"
perl -0pe 's#https://cdn\.jsdelivr\.net/npm/three\@[0-9.]+/build/three\.module\.js#./vendor/three/build/three.module.js#; s#[ \t]*<link rel="preconnect" href="https://fonts\.[^"]*"[^>]*/>\n##g; s#[ \t]*<link\s+href="https://fonts\.googleapis\.com[^>]*/>\n##' \
    "$ROOT/index.html" > "$WEB/index.html"
cp -R "$ROOT/vendor" "$WEB/vendor"
cp -R "$ROOT/classic" "$WEB/classic"
echo "Synced web app into $WEB"
