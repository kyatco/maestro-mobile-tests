#!/usr/bin/env bash
# Downloads the Sauce Labs "My Demo App" Android APK from its official GitHub release.
# The APK isn't committed to this repo (no explicit license); it is fetched at test time.
set -euo pipefail

VERSION="${MDA_VERSION:-2.3.0}"
BUILD="${MDA_BUILD:-27}"
OUT_DIR="$(cd "$(dirname "$0")/.." && pwd)/apps"
APK="$OUT_DIR/mda-$VERSION-$BUILD.apk"
URL="https://github.com/saucelabs/my-demo-app-android/releases/download/$VERSION/mda-$VERSION-$BUILD.apk"

mkdir -p "$OUT_DIR"
if [[ -f "$APK" ]]; then
  echo "APK already present: $APK"
else
  echo "Downloading $URL"
  curl -fL --retry 3 -o "$APK" "$URL"
fi
echo "$APK"
