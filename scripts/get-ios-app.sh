#!/usr/bin/env bash
# Downloads the Sauce Labs "My Demo App" iOS **Simulator** build (.app) from its official GitHub release.
# Not committed to this repo (no explicit license); fetched at test time, like the Android APK.
# The .ipa on the same release page is for real devices and won't install on a simulator.
set -euo pipefail

VERSION="${MDA_IOS_VERSION:-2.3.0}"
OUT_DIR="$(cd "$(dirname "$0")/.." && pwd)/apps/ios-$VERSION"
APP="$OUT_DIR/My Demo App.app"
URL="https://github.com/saucelabs/my-demo-app-ios/releases/download/$VERSION/SauceLabs-Demo-App.Simulator.zip"

if [[ -d "$APP" ]]; then
  echo "App already present: $APP"
else
  mkdir -p "$OUT_DIR"
  echo "Downloading $URL"
  curl -fL --retry 3 -o "$OUT_DIR/app.zip" "$URL"
  rm -rf "$OUT_DIR/unzipped"   # leftovers from an interrupted run
  unzip -q "$OUT_DIR/app.zip" -d "$OUT_DIR/unzipped"
  mv "$OUT_DIR/unzipped/Payload/My Demo App.app" "$APP"
  rm -rf "$OUT_DIR/app.zip" "$OUT_DIR/unzipped"
fi
echo "$APP"
