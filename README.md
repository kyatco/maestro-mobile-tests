# Mobile Tests

Native Android automation with [Maestro](https://maestro.dev) against the Sauce Labs **My Demo App**.

## Run

Needs Maestro (`curl -Ls "https://get.maestro.mobile.dev" | bash`) and a running Android emulator
(from Android Studio).

```bash
npm test             # downloads the APK if needed, runs all flows, writes test-results/junit.xml
npm run test:smoke   # @smoke flows only
npm run check        # syntax-check every flow (no emulator needed)
```

## Layout

```
config.yaml                  runs flows/*, continues on failure
flows/subflows/launch.yaml   fresh app start (clear state)
flows/subflows/login.yaml    reusable login with parameters (USERNAME, PASSWORD, OPEN_FROM_MENU)
flows/login_success.yaml     @smoke
flows/login_negative.yaml    validation + locked-out user
flows/catalog_and_cart.yaml  sort, product detail, quantity, cart add/remove
flows/checkout_e2e.yaml      @smoke: guest → login at checkout → address → payment → order
scripts/get-apk.sh           fetches the APK from the official GitHub release
```

The APK isn't committed (the app has no explicit license). `scripts/get-apk.sh` downloads it from
[saucelabs/my-demo-app-android](https://github.com/saucelabs/my-demo-app-android/releases) at test time.

> Status: element IDs and labels come from the app's source code, and every flow passes `maestro check-syntax`.
> The flows haven't run on an emulator yet; that happens in CI (Phase 3) or after installing Android Studio.

## Related repositories

- **qa-portfolio-site**: the portfolio and Automation Lab that runs this suite
- **playwright-web-tests** / **playwright-api-tests**: web and API suites
