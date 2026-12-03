# CLAUDE.md

Instructions for AI coding assistants (Claude Code) working in this repo. Humans: see README.md.

## Project

Maestro mobile UI flows (YAML) for Sauce Labs' **My Demo App** release 2.3.0 on two platforms:
- **Android** (`com.saucelabs.mydemoapp.android`): `flows/android/`. APK downloaded by `scripts/get-apk.sh`.
- **iOS** (`com.saucelabs.mydemo.app.ios`): `flows/ios/`. Simulator build downloaded by `scripts/get-ios-app.sh`.

Neither app is ever committed. The two apps differ (names, users, selectors), so each platform has its own flows
with the same structure. Read the "Android vs iOS" table in README.md before writing a flow for the other platform.

## Commands

```bash
npm run check            # maestro check-syntax on every flow (both platforms): no device needed, must pass before any commit
npm run test:smoke       # Android smoke flows (needs a running Android emulator + adb)
npm test                 # all Android flows
npm run test:ios:smoke   # iOS smoke flows (needs a booted iOS simulator)
npm run test:ios         # all iOS flows
maestro test flows/android/login_success.yaml   # one flow
maestro hierarchy        # dump the current screen's elements (ids, text) from the running emulator/simulator
maestro studio           # interactive element inspector in the browser
```

- Android: emulator setup is in README.md. adb is at `~/Library/Android/sdk/platform-tools/adb` if it's not on PATH.
- iOS: needs Xcode (16.4 on this Mac) and a booted simulator: `xcrun simctl boot "iPhone 16"`.
- If no emulator/simulator is available, say so: run `npm run check` and report that the flows were not executed.

## Where things go

| Path | Contents |
|---|---|
| `flows/<platform>/*.yaml` | One user journey per file. Each platform folder has a `config.yaml` that runs every flow in it (not subflows) |
| `flows/<platform>/subflows/launch.yaml` | Fresh start: `launchApp` with `clearState: true`, waits for the catalog |
| `flows/<platform>/subflows/login.yaml` | Reusable login with `USERNAME` (Android also `PASSWORD`) env; opens the login screen if needed |
| `scripts/` | App downloads, CI runner (`PLATFORM=android|ios`), CI summary, HTML report |
| `test-results/` | JUnit, Maestro logs, screenshots (git-ignored) |

## Flow conventions

- Header: `appId`, a descriptive `name` ("Area - what happens"), and `tags`: exactly one of `smoke` / `regression`
  (or `known-bug`, see below) plus an area tag (`auth`, `cart`, `checkout`, ...). The CI workflow and the portfolio Lab select by these tags.
- Every flow starts with `- runFlow: subflows/launch.yaml`, so flows are independent (logged out, empty cart).
- Log in only through `subflows/login.yaml` with `env`.
  - Android: `bod@example.com` (valid), `alice@example.com` (locked out); password `"10203040"` (quoted).
  - iOS: `bob@example.com`. No locked-out user exists on iOS; the subflow taps the username in the app's list.
- Selectors: Android resource ids (`id: "com.saucelabs.mydemoapp.android:id/..."`); iOS accessibility ids
  (`Cart-tab-item`, `Product Name`) and labels. Then visible text. Use `index:` only for lists. Confirm with
  `maestro hierarchy`; never guess. If a coordinate tap is unavoidable, use percentages and comment why.
- Below-the-fold elements: `scrollUntilVisible` before tapping. Android: hide the keyboard after typing if the next
  field might be covered. iOS: the app never dismisses the keyboard, so avoid typing where the keyboard would cover
  the next control (see README).
- Assert after every meaningful action (`assertVisible`, `assertNotVisible`). For computed checks use
  `copyTextFrom` + `assertTrue` with a `label` explaining the expectation. iOS keeps some hidden views in the tree
  (e.g. the empty-cart view): prove state with something that disappears, not only something that appears.
- A flow documenting a real app defect is tagged `known-bug` instead of smoke/regression (excluded by both
  platforms' `config.yaml`) and asserts the correct
  behaviour, with a comment describing the bug and when it was seen. Never weaken a normal flow to hide a bug.
- No fixed sleeps. Wait with `extendedWaitUntil` (with a timeout) or the next `assertVisible`.
- One `takeScreenshot` at the key checkpoint of each flow (snake_case name).
- Comments explain *why* (e.g. "titles aren't tappable; the image is"), not what the YAML already says.

## Working rules (local only)

- Run and verify everything locally. Never `git push`, and never trigger or change CI runs. The owner reviews and
  pushes.
- Commit only when asked. Short imperative message, no AI attribution lines.
- Never commit `docs/` (personal notes, git-ignored), `apps/`, `*.apk`, `*.app`, `test-results/`, or secrets.
- Don't change `flows/*/config.yaml`, `scripts/` or `.github/workflows/` without asking.
- Manual and Lab CI runs default to Android; keep it that way unless asked (the portfolio Lab depends on it).

## Skills and agents in this repo

- Skill `add-maestro-flow` (`.claude/skills/`): step-by-step procedure for adding a flow.
- Agent `test-reviewer` (`.claude/agents/`): read-only review of changed flows against this file.
  Run it after adding or changing flows, before committing.

## Definition of done

1. `npm run check` passes.
2. The flows you touched pass on the emulator/simulator (or you clearly report that none was available).
3. A new flow can fail: break one assertion on purpose once (wrong expected text) and confirm it goes red.
4. Report what you ran and the result, per platform. Say so if anything was skipped.
