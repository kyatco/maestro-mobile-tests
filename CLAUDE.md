# CLAUDE.md

Instructions for AI coding assistants (Claude Code) working in this repo. Humans: see README.md.

## Project

Maestro mobile UI flows (YAML) for Sauce Labs' **My Demo App** on Android (`com.saucelabs.mydemoapp.android`,
release 2.3.0). The APK is downloaded at test time by `scripts/get-apk.sh` and never committed.
iOS support is planned but not started: don't add iOS flows unless asked.

## Commands

```bash
npm run check          # maestro check-syntax on every flow: no device needed, must pass before any commit
npm run test:smoke     # flows tagged smoke (needs a running Android emulator + adb)
npm test               # all flows
maestro test flows/login_success.yaml   # one flow
maestro hierarchy      # dump the current screen's elements (ids, text) from the running emulator
maestro studio         # interactive element inspector in the browser
```

- Emulator setup is in README.md. adb is at `~/Library/Android/sdk/platform-tools/adb` if it's not on PATH.
- If no emulator is available, say so: run `npm run check` and report that the flows were not executed.

## Where things go

| Path | Contents |
|---|---|
| `flows/*.yaml` | One user journey per file. `config.yaml` runs every file in `flows/` (not subflows) |
| `flows/subflows/launch.yaml` | Fresh start: `launchApp` with `clearState: true`, waits for "Products" |
| `flows/subflows/login.yaml` | Reusable login; takes `USERNAME` / `PASSWORD` env; opens the login screen if needed |
| `scripts/` | APK download, CI runner, CI summary |
| `test-results/` | JUnit, Maestro logs, screenshots (git-ignored) |

## Flow conventions

- Header: `appId`, a descriptive `name` ("Area - what happens"), and `tags`: exactly one of `smoke` / `regression`
  plus an area tag (`auth`, `cart`, `checkout`, ...). The CI workflow and the portfolio Lab select by these tags.
- Every flow starts with `- runFlow: subflows/launch.yaml`, so flows are independent (logged out, empty cart).
- Log in only through `subflows/login.yaml` with `env`. Demo users: `bod@example.com` (valid),
  `alice@example.com` (locked out); password `"10203040"` (quoted, so YAML keeps it a string).
- Selectors: prefer resource ids (`id: "com.saucelabs.mydemoapp.android:id/..."`), then visible text. Use
  `index:` only for lists. Confirm ids with `maestro hierarchy`; never guess.
- Below-the-fold elements: `scrollUntilVisible` before tapping. Hide the keyboard after typing if the next field
  might be covered.
- Assert after every meaningful action (`assertVisible`, `assertNotVisible`). For computed checks use
  `copyTextFrom` + `assertTrue` with a `label` explaining the expectation.
- No fixed sleeps. Wait with `extendedWaitUntil` (with a timeout) or the next `assertVisible`.
- One `takeScreenshot` at the key checkpoint of each flow (snake_case name).
- Comments explain *why* (e.g. "titles aren't tappable; the image is"), not what the YAML already says.

## Working rules (local only)

- Run and verify everything locally. Never `git push`, and never trigger or change CI runs. The owner reviews and
  pushes.
- Commit only when asked. Short imperative message, no AI attribution lines.
- Never commit `docs/` (personal notes, git-ignored), `apps/`, `*.apk`, `test-results/`, or secrets.
- Don't change `config.yaml`, `scripts/` or `.github/workflows/` without asking.

## Skills and agents in this repo

- Skill `add-maestro-flow` (`.claude/skills/`): step-by-step procedure for adding a flow.
- Agent `test-reviewer` (`.claude/agents/`): read-only review of changed flows against this file.
  Run it after adding or changing flows, before committing.

## Definition of done

1. `npm run check` passes.
2. The flows you touched pass on the emulator (or you clearly report that no emulator was available).
3. A new flow can fail: break one assertion on purpose once (wrong expected text) and confirm it goes red.
4. Report what you ran and the result. Say so if anything was skipped.
