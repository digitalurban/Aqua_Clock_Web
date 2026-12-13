#!/bin/bash
# Records raw clips of the real app in the iOS Simulator for the App Store preview.
# Needs a Debug build installed (it reads -query):  tools/record-preview.sh <simulator-udid> <out-dir>
# Then tools/make-preview.py <out-dir> cuts them into the preview.
set -e
D="$1"; OUT="$2"; mkdir -p "$OUT"; ID=org.digitalurban.aquaclock
at() { while [ "$(date +%-S)" != "$1" ]; do sleep 0.2; done; }
launch() {  # tank query
  xcrun simctl terminate "$D" $ID 2>/dev/null || true
  xcrun simctl spawn "$D" defaults write $ID tank "$1"
  xcrun simctl launch "$D" $ID -query "$2" >/dev/null
}
rec() {  # name start-second stop-second
  at "$2"; xcrun simctl io "$D" recordVideo --codec=h264 --mask=ignored --force "$OUT/$1.mp4" 2>/dev/null & local p=$!
  at "$3"; kill -INT $p; wait $p 2>/dev/null || true; echo "$OUT/$1.mp4"
}
xcrun simctl boot "$D" 2>/dev/null || true; xcrun simctl bootstatus "$D" -b >/dev/null
launch 3d "?light=day"; sleep 25                        # warm the shader caches
at 40; launch 3d "?light=day";   rec 1-gather 54 13      # the shoal gathers into the time
at 40; launch 3d "?light=night"; rec 2-night 2 11        # the clock at night
at 40; launch 3d "?light=dusk";  rec 3-disperse 10 22    # they break away at dusk
launch classic ""; sleep 6;      rec 4-classic "$(( ($(date +%-S) + 2) % 60 ))" "$(( ($(date +%-S) + 9) % 60 ))"
xcrun simctl spawn "$D" defaults delete $ID tank 2>/dev/null || true
