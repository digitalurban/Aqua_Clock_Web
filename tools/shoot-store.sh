#!/bin/bash
# App Store screenshots from the real app in the iOS Simulator (Metal-backed WebGL, device resolution).
# Needs a Debug build (it reads the -query launch argument):  tools/shoot-store.sh <simulator-udid> <prefix>
#   e.g. tools/shoot-store.sh <iPhone Pro Max udid> iphone   and   tools/shoot-store.sh <iPad Pro 13 udid> ipad
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
D="$1"; P="$2"; OUT="$ROOT/app/screens/store"; mkdir -p "$OUT"
APP="${APP:-$(ls -d "${DERIVED:-$HOME/Library/Developer/Xcode/DerivedData}"/*/Build/Products/Debug-iphonesimulator/Aqua\ Clock.app | head -1)}"
ID=org.digitalurban.aquaclock
xcrun simctl boot "$D" 2>/dev/null || true; xcrun simctl bootstatus "$D" -b >/dev/null
xcrun simctl install "$D" "$APP"
# a first launch compiles the shaders and warms the caches, so the first shot is not blank
xcrun simctl launch "$D" $ID >/dev/null; sleep 25
# wait until the given second of the minute
at() { while [ "$(date +%-S)" != "$1" ]; do sleep 0.3; done; }
shot() {  # name tank query second
  xcrun simctl terminate "$D" $ID 2>/dev/null || true
  xcrun simctl spawn "$D" defaults write $ID tank "$2"
  at "$4"
  xcrun simctl launch "$D" $ID -query "$3" >/dev/null
  if [ "$4" -ge 50 ]; then at 9; else sleep 14; fi
  xcrun simctl io "$D" screenshot "$OUT/$P-$1.png" >/dev/null 2>&1
  sips -s format jpeg -s formatOptions 90 "$OUT/$P-$1.png" --out "$OUT/$P-$1.jpg" >/dev/null && rm "$OUT/$P-$1.png"
  echo "$OUT/$P-$1.jpg"
}
shot 1-clock   3d "?light=day"   50
${ONLY:+exit 0}
shot 2-dusk    3d "?light=dusk"  50
shot 3-night   3d "?light=night" 50
shot 4-dawn    3d "?light=dawn"  50
shot 5-shoal   3d "?light=day"   20
shot 6-classic classic ""        50
xcrun simctl spawn "$D" defaults delete $ID tank 2>/dev/null || true
