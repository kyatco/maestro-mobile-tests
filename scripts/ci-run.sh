#!/usr/bin/env bash
# Runs inside the Android emulator step in CI (also works locally with an emulator running).
# Installs the app, runs the Maestro flows, and always writes results to test-results/.
# Optional: TAGS=smoke (comma-separated) to run a subset.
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

echo "== Devices"; adb devices -l | tee test-results/adb-devices.txt

APK="$(bash scripts/get-apk.sh | tail -1)"
echo "== Installing $APK"
if ! install_out=$(adb install -r "$APK" 2>&1); then
  echo "$install_out"
  annotate "APK install failed" "$(cat test-results/adb-devices.txt)"$'\n'"$install_out"
  exit 1
fi
echo "$install_out"

# Absolute paths: Maestro resolves relative output dirs from its own working directory (it wrote to $HOME).
OUT="$PWD/test-results"
ARGS=(test . --format junit --output "$OUT/junit.xml" --test-output-dir "$OUT/maestro" --debug-output "$OUT/maestro" --flatten-debug-output)
if [[ -n "${TAGS:-}" ]]; then ARGS+=(--include-tags "$TAGS"); fi

echo "== maestro ${ARGS[*]}"
maestro "${ARGS[@]}" 2>&1 | tee test-results/maestro-output.txt
status=${PIPESTATUS[0]}
echo "maestro exit code: $status"

if (( status != 0 )); then
  annotate "Maestro failed (exit $status) - output tail" "$(cat test-results/maestro-output.txt)"
fi
exit "$status"
