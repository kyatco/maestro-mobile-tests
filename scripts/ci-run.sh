#!/usr/bin/env bash
# Runs inside the Android emulator step in CI (also works locally with an emulator running).
# Installs the app, runs the Maestro flows, and always writes results to test-results/.
# Optional: TAGS=smoke (comma-separated) to run a subset.
set -uo pipefail
cd "$(dirname "$0")/.."

APK="$(bash scripts/get-apk.sh | tail -1)"
echo "Installing $APK"
adb install -r "$APK"

mkdir -p test-results
ARGS=(test . --format junit --output test-results/junit.xml --test-output-dir test-results/maestro --flatten-debug-output)
if [[ -n "${TAGS:-}" ]]; then ARGS+=(--include-tags "$TAGS"); fi

maestro "${ARGS[@]}"
status=$?
echo "maestro exit code: $status"
exit $status
