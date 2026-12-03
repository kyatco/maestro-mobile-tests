---
name: add-maestro-flow
description: Add a new Maestro flow (flows/*.yaml) for the My Demo App Android suite, reusing the launch and login subflows. Use when asked to add or extend a mobile flow or scenario in this repo. (This repo uses Maestro YAML, not Gherkin; this is its equivalent of adding a BDD scenario.)
---

# Add a Maestro flow (My Demo App, Android)

Follow CLAUDE.md for all conventions. This skill is the step-by-step procedure.

## 1. Understand the request
- Restate the journey in one sentence: start state, actions, expected result.
- Check the existing flows in `flows/`: extend one if it's the same journey, otherwise create
  `flows/<area>_<what>.yaml` (snake_case).

## 2. Find real selectors
- With the emulator running and the app on the right screen: `maestro hierarchy` (or `maestro studio`).
- Note resource ids (`com.saucelabs.mydemoapp.android:id/...`) and exact visible texts. Reuse ids already used in
  other flows where possible.
- No emulator? Reuse only ids that already appear in existing flows, and say clearly in the report which
  selectors are unverified.

## 3. Write the flow
```yaml
appId: com.saucelabs.mydemoapp.android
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
      USERNAME: bod@example.com
      PASSWORD: "10203040"
# actions, each followed by an assertion
- takeScreenshot: <key_checkpoint>
```
- `scrollUntilVisible` before tapping anything near the bottom; `hideKeyboard` after typing.
- No sleeps: `extendedWaitUntil` with a timeout, or the next `assertVisible`.

## 4. Verify
```bash
npm run check
maestro test flows/<new_flow>.yaml
```
- Prove it can fail: change one expected text, run it, confirm it goes red, change it back, run again (green).
- Then `npm run test:smoke` to make sure nothing else broke.

## 5. Report
- File and flow name, tags, selectors used (verified with hierarchy or not).
- Commands run and results (pass, the deliberate fail, pass), or "no emulator available: syntax check only".
- Suggest running the `test-reviewer` agent on the change. Don't commit unless asked; never push.
