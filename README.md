# Mobile Tests

[![Mobile Tests](https://github.com/kyatco/maestro-mobile-tests/actions/workflows/tests.yml/badge.svg)](https://github.com/kyatco/maestro-mobile-tests/actions/workflows/tests.yml)

Native Android automation with [Maestro](https://maestro.dev) against the Sauce Labs **My Demo App**.

## Run

Needs Java 17, Maestro (`curl -Ls "https://get.maestro.mobile.dev" | bash`), and a running Android emulator.
No Android Studio needed; the emulator can be set up with Google's command-line tools:

```bash
# 1. Android command-line tools → ~/Library/Android/sdk/cmdline-tools/latest  (developer.android.com/studio#command-tools)
# 2. Install adb, the emulator, and an Android 13 image (use x86_64 instead of arm64-v8a on Intel Macs)
~/Library/Android/sdk/cmdline-tools/latest/bin/android sdk install platform-tools emulator "system-images;android-33;google_apis;arm64-v8a"
# 3. Create and start a Pixel 6
~/Library/Android/sdk/cmdline-tools/latest/bin/avdmanager create avd -n qa-pixel6-api33 -k "system-images;android-33;google_apis;arm64-v8a" -d pixel_6
~/Library/Android/sdk/emulator/emulator -avd qa-pixel6-api33 &
export PATH="$HOME/Library/Android/sdk/platform-tools:$PATH"
```

```bash
npm test             # downloads the APK if needed, runs all flows, writes test-results/junit.xml
bash scripts/ci-run.sh   # exactly what CI runs: install APK, run flows, results + screenshots in test-results/
npm run test:smoke   # @smoke flows only
npm run check        # syntax-check every flow (no emulator needed)
node scripts/build-report.mjs   # HTML report from the last run → test-results/report/index.html
```

## CI (GitHub Actions)

`.github/workflows/tests.yml` runs on every push, every pull request, nightly, and on demand (**Actions → Mobile tests →
Run workflow**, with an optional tag filter). On an Ubuntu runner it:
1. Enables KVM and boots an Android emulator (API 33), with the emulator snapshot cached between runs
2. Installs Maestro and downloads the APK
3. Runs `scripts/ci-run.sh` (install app → `maestro test`)
4. Writes a pass/fail table to the run page and uploads JUnit, screenshots, and debug output as artifacts
5. Builds an HTML report (`scripts/build-report.mjs`: every flow, its steps, durations, screenshots, and errors) and
   publishes the latest main/nightly report to GitHub Pages: https://kyatco.github.io/maestro-mobile-tests/

`test-results/summary.json` is the machine-readable result the portfolio Lab will read.

## Layout

```
config.yaml                  runs flows/*, continues on failure
flows/subflows/launch.yaml   fresh app start (clear state)
flows/subflows/login.yaml    reusable login (USERNAME, PASSWORD); opens the login screen only if needed
flows/login_success.yaml     @smoke
flows/login_negative.yaml    validation + locked-out user
flows/catalog_and_cart.yaml  sort, product detail, quantity, cart add/remove
flows/checkout_e2e.yaml      @smoke: guest → login at checkout → address → payment → order
scripts/get-apk.sh           fetches the APK from the official GitHub release
scripts/ci-run.sh            what CI runs: install APK, run flows, results in test-results/
scripts/build-report.mjs     HTML report from JUnit + Maestro's per-flow commands.json and screenshots
```

The APK isn't committed (the app has no explicit license). `scripts/get-apk.sh` downloads it from
[saucelabs/my-demo-app-android](https://github.com/saucelabs/my-demo-app-android/releases) at test time.

> Status: all 4 flows pass on Android 13 emulators of two sizes: Pixel 6 (1080×2400) and a small default
> device (320×640), about 3.5 min per run.

## Lessons from the first emulator run

- **Tap the product image, not the title.** On the catalog, product titles aren't tappable; `productIV` is.
- **Assert real order, not just visibility.** The sort check reads the first two product titles (`copyTextFrom`)
  and compares them to the expected cheapest products.
- **Hide the keyboard after each field.** The on-screen keyboard can cover the next field and swallow the tap
  (one field's text ended up in the previous field). Every form field is: scroll into view, tap, type, hide keyboard.
- **Subflows decide from the screen, not from flags.** `login.yaml` opens the menu only if the login screen isn't
  already showing, so the same subflow works from the menu and in the middle of checkout.
- **Don't assume screen size.** CI first ran on an unintended 320×640 device (the snapshot step created a default
  device without a profile, and the run step reused it), so bottom-of-screen buttons were out of view. Flows now
  scroll every below-the-fold element into view before using it, and both CI emulator steps use the same
  `pixel_6` profile. Reproduced locally on a small device before fixing.
- **Absolute output paths.** Maestro resolves a relative `--test-output-dir` from its own working directory, so
  `ci-run.sh` passes absolute paths and screenshots land in `test-results/`.

## Related repositories

- **qa-portfolio-site**: the portfolio and Automation Lab that runs this suite
- **playwright-web-tests** / **playwright-api-tests**: web and API suites
