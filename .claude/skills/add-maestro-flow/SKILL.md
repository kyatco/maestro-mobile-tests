---
name: add-maestro-flow
description: Add a new Maestro flow (flows/android/*.yaml or flows/ios/*.yaml) for the My Demo App suite, reusing the launch and login subflows. Use when asked to add or extend a mobile flow or scenario in this repo. (This repo uses Maestro YAML, not Gherkin; this is its equivalent of adding a BDD scenario.)
---

# Add a Maestro flow (My Demo App, Android or iOS)

Follow CLAUDE.md for all conventions. This skill is the step-by-step procedure.

## 1. Understand the request
- Restate the journey in one sentence: start state, actions, expected result.
- Which platform? If the request doesn't say, ask or do both. The apps differ: read README.md's
  "Android vs iOS" table first.
- Check the existing flows in `flows/<platform>/`: extend one if it's the same journey, otherwise create
  `flows/<platform>/<area>_<what>.yaml` (snake_case).

## 2. Find real selectors
- With the emulator/simulator running and the app on the right screen: `maestro hierarchy` (or `maestro studio`).
- Android: note resource ids (`com.saucelabs.mydemoapp.android:id/...`). iOS: accessibility ids
  (`Cart-tab-item`, `Product Name`) and labels (shown as `accessibilityText`). Note exact visible texts. Reuse ids already used in
  other flows where possible.
- No device? Reuse only ids that already appear in existing flows, and say clearly in the report which
  selectors are unverified.

## 3. Write the flow
```yaml
appId: com.saucelabs.mydemoapp.android      # iOS: com.saucelabs.mydemo.app.ios
name: <Area> - <what happens>
tags:
  - regression        # or smoke: critical and fast
  - <area>
---
- runFlow: subflows/launch.yaml
# login only if the journey needs it:
- runFlow:
    file: subflows/login.yaml
    env:
      USERNAME: bod@example.com    # iOS: bob@example.com and no PASSWORD (the subflow taps the username)
      PASSWORD: "10203040"
# actions, each followed by an assertion
- takeScreenshot: <key_checkpoint>
```
- `scrollUntilVisible` before tapping anything near the bottom. Android: `hideKeyboard` after typing.
  iOS: the keyboard can't be dismissed in this app; don't type where it would cover the next control.
- No sleeps: `extendedWaitUntil` with a timeout, or the next `assertVisible`.

## 4. Verify
```bash
npm run check
maestro test flows/<platform>/<new_flow>.yaml
```
- Prove it can fail: change one expected text, run it, confirm it goes red, change it back, run again (green).
- Then the platform's smoke run (`npm run test:smoke` or `npm run test:ios:smoke`) to make sure nothing else broke.

## 5. Report
- File and flow name, tags, selectors used (verified with hierarchy or not).
- Commands run and results per platform (pass, the deliberate fail, pass), or "no device available: syntax check only".
- Suggest running the `test-reviewer` agent on the change. Don't commit unless asked; never push.
