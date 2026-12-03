# Mobile Tests

[![Mobile Tests](https://github.com/kyatco/maestro-mobile-tests/actions/workflows/tests.yml/badge.svg)](https://github.com/kyatco/maestro-mobile-tests/actions/workflows/tests.yml)

Native **Android and iOS** automation with [Maestro](https://maestro.dev) against the Sauce Labs **My Demo App**
(release 2.3.0 on both platforms).

## Run: Android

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
npm test             # downloads the APK if needed, runs all Android flows, writes test-results/junit.xml
bash scripts/ci-run.sh   # exactly what CI runs: install APK, run flows, results + screenshots in test-results/
npm run test:smoke   # @smoke flows only
```

## Run: iOS

Needs a Mac with **Xcode** (free; the Command Line Tools alone don't include the simulator) and an iOS simulator
runtime. On macOS 15.5, Xcode 16.4 is the newest that runs (from developer.apple.com/download/all).

```bash
sudo xcode-select -s /Applications/Xcode.app/Contents/Developer
xcodebuild -downloadPlatform iOS            # iOS simulator runtime (~8 GB)
xcrun simctl boot "iPhone 16"
```

```bash
npm run test:ios         # downloads the simulator build, installs it, runs all iOS flows
npm run test:ios:smoke   # @smoke flows only
```

## Both platforms

```bash
npm run check        # syntax-check every flow (no device needed)
PLATFORM=ios node scripts/build-report.mjs   # HTML report from the last run → test-results/report/index.html
```

## CI (GitHub Actions)

`.github/workflows/tests.yml` runs on every push, every pull request, nightly, and on demand (**Actions → Mobile tests →
Run workflow**, with tag and platform choices). Push, pull request and nightly runs test **both** platforms; manual runs default to
Android (that's what the portfolio Lab starts).

| Job | Runner | What it does |
|---|---|---|
| `android` | Ubuntu | Enables KVM, boots an Android emulator (API 33, Pixel 6, snapshot cached), runs `scripts/ci-run.sh` |
| `ios` | macOS (Xcode preinstalled) | Downloads the simulator build, boots an iPhone 16 simulator, runs `PLATFORM=ios scripts/ci-run.sh` |
| `publish-report` | Ubuntu | Publishes both HTML reports to GitHub Pages |

Each test job writes a pass/fail table to the run page and uploads JUnit, screenshots and debug output as artifacts.
Reports: Android https://kyatco.github.io/maestro-mobile-tests/ · iOS https://kyatco.github.io/maestro-mobile-tests/ios/
(a platform that didn't run keeps its previous report).

## Layout

```
flows/android/                 Android flows (appId com.saucelabs.mydemoapp.android)
  config.yaml                  runs every flow in the folder (except known-bug), continues on failure
  subflows/launch.yaml         fresh app start (clear state)
  subflows/login.yaml          reusable login (USERNAME, PASSWORD); opens the login screen only if needed
  login_success.yaml           @smoke
  login_negative.yaml          validation + locked-out user
  catalog_and_cart.yaml        sort, product detail, quantity, cart add/remove
  checkout_e2e.yaml            @smoke: guest → login at checkout → address → payment → order
flows/ios/                     iOS flows (appId com.saucelabs.mydemo.app.ios), same journeys
  config.yaml                  also excludes flows tagged known-bug
  subflows/launch.yaml, subflows/login.yaml
  login_success.yaml           @smoke
  login_negative.yaml          empty username is rejected
  catalog_and_cart.yaml        name sort, product detail, quantity, cart add/remove
  checkout_e2e.yaml            @smoke: guest → login at checkout → shipping form validation
  catalog_price_sort_bug.yaml  known-bug: documents the iOS price-sort defect (fails until fixed)
scripts/get-apk.sh             fetches the Android APK from the official GitHub release
scripts/get-ios-app.sh         fetches the iOS simulator build (.app) from the official GitHub release
scripts/ci-run.sh              what CI runs: install the app, run flows/<PLATFORM>, results in test-results/
scripts/build-report.mjs       HTML report from JUnit + Maestro's per-flow commands.json and screenshots
```

Neither app is committed (no explicit license). The scripts download them from
[my-demo-app-android](https://github.com/saucelabs/my-demo-app-android/releases) and
[my-demo-app-ios](https://github.com/saucelabs/my-demo-app-ios/releases) at test time. The iOS `.ipa` on that page
is for real devices; the simulator needs the `.app` from `SauceLabs-Demo-App.Simulator.zip`.

> Status: Android, all 4 flows pass on Android 13 emulators (Pixel 6 1080×2400 and a small 320×640 device),
> about 3.5 min. iOS, all 4 flows pass on an iPhone 16 simulator (iOS 18.6), under 1 min.

## Android vs iOS: same journeys, different apps

The two apps look alike but behave differently, so the flows are separate (same structure, platform-specific
selectors and expectations):

| | Android | iOS |
|---|---|---|
| Selectors | resource ids (`...:id/loginBtn`) | accessibility ids (`Cart-tab-item`, `Product Name`) and labels |
| Products | "Sauce Labs Backpack" | colour variants: "Sauce Labs Backpack - Black" |
| Login | typed username and password; `bod@example.com` | tap a username in the app's list (fills both fields); `bob@example.com` |
| Locked-out user | `alice@example.com` is rejected | none: any username logs in, only empty fields are rejected |
| Checkout | full order: address → payment → review → complete | up to the shipping form and its validation (see below) |

### Found while building the iOS flows

- **Bug: price sort is wrong on iOS.** The app sorts prices as text, not numbers ("15.99" < "29.99" < "49.99" <
  "7.99" < "9.99"). "Price - Ascending" shows a $15.99 T-Shirt first instead of the $7.99 Onesie, and
  "Price - Descending" shows $9.99 then $7.99 first. `catalog_price_sort_bug.yaml` asserts the correct behaviour and
  is tagged `known-bug`, so it's excluded from normal runs and can be run on its own to check a fix.
- **Testability gap: the keyboard never closes.** No iOS screen dismisses the on-screen keyboard, and Maestro's
  `hideKeyboard` can't close it here. After typing, the keyboard covers the Login and "To Payment" buttons and the
  lower address fields. So iOS login uses the app's username list, and the iOS checkout stops at the shipping form's
  validation; the full order is covered on Android.
- **Generic accessibility labels.** The sort icon is labelled just "Button", and Maestro matches a hidden "Button"
  elsewhere in the view tree instead, so the flows tap the icon by screen position (with a comment saying why).

## Lessons from the first Android emulator run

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

- **qa-portfolio-site**: the portfolio and Automation Lab that runs this suite (Android)
- **playwright-web-tests** / **playwright-api-tests**: web and API suites
