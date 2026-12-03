#!/usr/bin/env bash
# Runs the Maestro flows for one platform (in CI, and locally with an emulator/simulator running).
# Installs the app, runs flows/<platform>/, and always writes results to test-results/.
# PLATFORM=android (default) or ios. Optional: TAGS=smoke (comma-separated) to run a subset.
# iOS: keep exactly one simulator booted; the install and Maestro both target "the booted" device.
#
# On failure in GitHub Actions, the key output is also emitted as error annotations, which are
# visible on the run page (and through the public API) without opening the logs.
set -uo pipefail
cd "$(dirname "$0")/.."
mkdir -p test-results

annotate() { # title, text
  [[ -z "${GITHUB_ACTIONS:-}" ]] && return
  local s
  s=$(printf '%s' "$2" | sed 's/\x1b\[[0-9;]*m//g' | tail -n 40)
  s=${s//'%'/'%25'}; s=${s//$'\r'/}; s=${s//$'\n'/'%0A'}
  echo "::error title=$1::$s"
}

PLATFORM="${PLATFORM:-android}"

if [[ "$PLATFORM" == "ios" ]]; then
  echo "== Booted simulators"; xcrun simctl list devices booted | tee test-results/devices.txt
  if ! grep -q "(Booted)" test-results/devices.txt; then
    annotate "No booted iOS simulator" "$(cat test-results/devices.txt)"
    echo "No booted iOS simulator. Boot one first, e.g.: xcrun simctl boot \"iPhone 16\""; exit 1
  fi
  APP="$(bash scripts/get-ios-app.sh | tail -1)"
  echo "== Installing $APP"
  if ! install_out=$(xcrun simctl install booted "$APP" 2>&1); then
    echo "$install_out"; annotate "App install failed" "$install_out"; exit 1
  fi
elif [[ "$PLATFORM" == "android" ]]; then
  echo "== Devices"; adb devices -l | tee test-results/adb-devices.txt
  APK="$(bash scripts/get-apk.sh | tail -1)"
  echo "== Installing $APK"
  if ! install_out=$(adb install -r "$APK" 2>&1); then
    echo "$install_out"
    annotate "APK install failed" "$(cat test-results/adb-devices.txt)"$'\n'"$install_out"
    exit 1
  fi
  echo "$install_out"
else
  echo "Unknown PLATFORM '$PLATFORM' (use android or ios)"; exit 1
fi

# Absolute paths: Maestro resolves relative output dirs from its own working directory (it wrote to $HOME).
OUT="$PWD/test-results"
ARGS=(test "flows/$PLATFORM" --format junit --output "$OUT/junit.xml" --test-output-dir "$OUT/maestro" --debug-output "$OUT/maestro" --flatten-debug-output)
if [[ -n "${TAGS:-}" ]]; then ARGS+=(--include-tags "$TAGS"); fi

echo "== maestro ${ARGS[*]}"
maestro "${ARGS[@]}" 2>&1 | tee test-results/maestro-output.txt
status=${PIPESTATUS[0]}
echo "maestro exit code: $status"

if (( status != 0 )); then
  annotate "Maestro failed (exit $status) - output tail" "$(cat test-results/maestro-output.txt)"
fi
exit "$status"
