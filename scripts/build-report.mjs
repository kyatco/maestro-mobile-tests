// Builds a self-contained HTML report from a Maestro run:
//   test-results/junit.xml + test-results/maestro/<flow>/{commands.json, takeScreenshot/, screenshots/}
// → test-results/report/index.html (+ copied screenshots). Published to GitHub Pages by CI.
// Usage: node scripts/build-report.mjs
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const RESULTS = 'test-results';
const OUT = join(RESULTS, 'report');
const APP = 'com.saucelabs.mydemoapp.android:id/';

rmSync(OUT, { recursive: true, force: true });
mkdirSync(join(OUT, 'img'), { recursive: true });

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const decode = (s) => s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

// ---------- Flow results from JUnit ----------
const junitPath = join(RESULTS, 'junit.xml');
const xml = existsSync(junitPath) ? readFileSync(junitPath, 'utf8') : '';
const attr = (tag, name) => tag.match(new RegExp(`${name}="([^"]*)"`))?.[1] ?? '';
const flows = [...xml.matchAll(/<testcase\b([^>]*?)(?:\/>|>([\s\S]*?)<\/testcase>)/g)].map(([, attrs, body = '']) => {
  const failure = body.match(/<(failure|error)\b[^>]*>([\s\S]*?)<\/\1>/);
  return {
    name: decode(attr(attrs, 'name')),
    timeSec: Number(attr(attrs, 'time')) || 0,
    status: failure ? 'failed' : /<skipped/.test(body) ? 'skipped' : 'passed',
    error: failure ? decode(failure[2]).trim() : '',
  };
});

// ---------- Steps from commands.json ----------
const selectorText = (sel = {}) => {
  const parts = [];
  if (sel.textRegex) parts.push(`"${sel.textRegex}"`);
  if (sel.idRegex) parts.push(`#${sel.idRegex.replace(APP, '')}`);
  if (sel.index !== undefined) parts.push(`[${sel.index}]`);
  return parts.join(' ') || 'element';
};

const describe = (type, cmd) => {
  if (cmd.label) return cmd.label;
  switch (type) {
    case 'launchAppCommand': return `Launch app${cmd.clearState ? ' (clear state)' : ''}`;
    case 'tapOnElement': return `Tap ${selectorText(cmd.selector)}`;
    case 'inputTextCommand': return `Type "${cmd.text}"`;
    case 'eraseTextCommand': return 'Erase text';
    case 'hideKeyboardCommand': return 'Hide keyboard';
    case 'scrollUntilVisible': return `Scroll ${String(cmd.direction ?? 'down').toLowerCase()} to ${selectorText(cmd.selector)}`;
    case 'copyTextCommand': return `Read text of ${selectorText(cmd.selector)}`;
    case 'takeScreenshotCommand': return `Screenshot "${cmd.path}"`;
    case 'runFlowCommand': return `Run ${cmd.sourceDescription ?? cmd.config?.name ?? 'subflow'}`;
    case 'assertConditionCommand': {
      const c = cmd.condition ?? {};
      if (c.visible) return `Assert visible: ${selectorText(c.visible)}`;
      if (c.notVisible) return `Assert not visible: ${selectorText(c.notVisible)}`;
      if (c.scriptCondition) return `Assert ${c.scriptCondition}`;
      return 'Assert condition';
    }
    default: return type.replace(/Command$/, '').replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());
  }
};

const HIDDEN = new Set(['defineVariablesCommand', 'applyConfigurationCommand']);

const readSteps = (dir) => {
  const file = join(dir, 'commands.json');
  if (!existsSync(file)) return [];
  return JSON.parse(readFileSync(file, 'utf8'))
    .map(({ command, metadata }) => {
      const type = Object.keys(command)[0];
      const cmd = (metadata.evaluatedCommand ?? command)[type] ?? {};
      return {
        type,
        text: describe(type, cmd),
        status: metadata.status, // COMPLETED | FAILED | SKIPPED | WARNED
        ms: metadata.duration ?? 0,
        depth: metadata.depth ?? 0,
        error: metadata.error?.message ?? '',
      };
    })
    .filter((s) => !HIDDEN.has(s.type));
};

const copyImages = (dir, flowSlug) => {
  const imgs = [];
  for (const sub of ['takeScreenshot', 'screenshots']) {
    const d = join(dir, sub);
    if (!existsSync(d)) continue;
    for (const f of readdirSync(d).filter((f) => f.endsWith('.png')).sort()) {
      const name = `${flowSlug}-${sub === 'screenshots' ? 'failure-' : ''}${f}`;
      copyFileSync(join(d, f), join(OUT, 'img', name));
      imgs.push({ src: `img/${name}`, caption: f.replace(/\.png$/, '').replace(/[-_]/g, ' '), failure: sub === 'screenshots' });
    }
  }
  return imgs;
};

for (const flow of flows) {
  const dir = join(RESULTS, 'maestro', flow.name);
  flow.steps = readSteps(dir);
  flow.images = copyImages(dir, slug(flow.name));
}

// ---------- HTML ----------
const count = (s) => flows.filter((f) => f.status === s).length;
const passed = count('passed');
const failed = count('failed');
const totalSec = flows.reduce((t, f) => t + f.timeSec, 0);
const device =
  process.env.DEVICE_LABEL ||
  xml.match(/<testsuite\b[^>]*device="([^"]*)"/)?.[1] ||
  (existsSync(join(RESULTS, 'adb-devices.txt'))
    ? (readFileSync(join(RESULTS, 'adb-devices.txt'), 'utf8').match(/model:(\S+)/)?.[1] ?? '')
    : '');
const runUrl = process.env.GITHUB_SERVER_URL
  ? `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`
  : '';
const platform = process.env.PLATFORM === 'ios' ? 'iOS' : 'Android';
// On the published site (main only) the Android report is at the root and the iOS report at /ios/: link to the other one.
const otherReport = process.env.GITHUB_REF === 'refs/heads/main'
  ? platform === 'iOS' ? ' · <a href="../">Android report</a>' : ' · <a href="ios/">iOS report</a>'
  : '';
const generated = new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC';

const icon = { passed: '✓', failed: '✗', skipped: '–' };
const stepIcon = { COMPLETED: '✓', FAILED: '✗', SKIPPED: '–', WARNED: '!' };

const flowHtml = (f) => `
  <details class="flow ${f.status}" ${f.status === 'failed' ? 'open' : ''}>
    <summary>
      <span class="badge ${f.status}">${icon[f.status]} ${f.status}</span>
      <span class="name">${esc(f.name)}</span>
      <span class="time">${f.timeSec.toFixed(1)}s</span>
    </summary>
    ${f.error ? `<pre class="error">${esc(f.error)}</pre>` : ''}
    ${f.images.length ? `<div class="shots">${f.images.map((i) => `
      <figure class="${i.failure ? 'fail' : ''}"><a href="${i.src}" target="_blank"><img src="${i.src}" alt="${esc(i.caption)}" loading="lazy"></a>
      <figcaption>${i.failure ? 'Failure: ' : ''}${esc(i.caption)}</figcaption></figure>`).join('')}</div>` : ''}
    <ol class="steps">${f.steps.map((s) => `
      <li class="${s.status.toLowerCase()}" style="--depth:${s.depth}">
        <span class="si">${stepIcon[s.status] ?? '·'}</span><span class="st">${esc(s.text)}${s.status === 'SKIPPED' ? ' (skipped: condition not met)' : ''}</span><span class="sd">${s.ms >= 1000 ? (s.ms / 1000).toFixed(1) + 's' : s.ms + 'ms'}</span>
        ${s.error ? `<div class="se">${esc(s.error)}</div>` : ''}
      </li>`).join('')}
    </ol>
  </details>`;

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Mobile Test Report</title>
<style>
  :root { --bg:#f8fafc; --card:#fff; --text:#0f172a; --muted:#64748b; --line:#e2e8f0; --pass:#0d9479; --fail:#dc2626; --skip:#94a3b8; }
  @media (prefers-color-scheme: dark) { :root { --bg:#0b1120; --card:#111827; --text:#e5e7eb; --muted:#94a3b8; --line:#1f2937; --pass:#2dd4b3; --fail:#f87171; } }
  * { box-sizing:border-box } body { margin:0; background:var(--bg); color:var(--text); font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif }
  main { max-width:1000px; margin:0 auto; padding:24px 16px 64px }
  h1 { margin:0; font-size:24px } .meta { color:var(--muted); font-size:13px; margin-top:4px } .meta a { color:inherit }
  .totals { display:flex; flex-wrap:wrap; gap:12px; margin:20px 0 }
  .tile { background:var(--card); border:1px solid var(--line); border-radius:12px; padding:12px 16px; min-width:120px }
  .tile b { display:block; font-size:22px } .tile span { color:var(--muted); font-size:12px }
  .tile.pass b { color:var(--pass) } .tile.fail b { color:var(--fail) }
  .flow { background:var(--card); border:1px solid var(--line); border-radius:12px; margin:10px 0; overflow:hidden }
  .flow.failed { border-color:var(--fail) }
  summary { display:flex; gap:12px; align-items:center; padding:12px 16px; cursor:pointer; list-style:none } summary::-webkit-details-marker { display:none }
  .name { flex:1; font-weight:600 } .time { color:var(--muted); font-variant-numeric:tabular-nums }
  .badge { font-size:12px; font-weight:700; text-transform:uppercase; padding:2px 8px; border-radius:999px; color:#fff }
  .badge.passed { background:var(--pass) } .badge.failed { background:var(--fail) } .badge.skipped { background:var(--skip) }
  .error { margin:0 16px 12px; padding:10px; border-radius:8px; background:color-mix(in srgb,var(--fail) 12%,transparent); color:var(--fail); white-space:pre-wrap; font-size:13px }
  .shots { display:flex; gap:12px; flex-wrap:wrap; padding:0 16px 12px }
  figure { margin:0; width:160px } figure img { width:100%; border-radius:8px; border:1px solid var(--line); display:block }
  figure.fail img { border:2px solid var(--fail) } figcaption { font-size:12px; color:var(--muted); margin-top:4px }
  .steps { list-style:none; margin:0; padding:0 16px 14px; font-size:13px; font-family:ui-monospace,SFMono-Regular,Menlo,monospace }
  .steps li { display:flex; gap:8px; flex-wrap:wrap; padding:3px 0 3px calc(var(--depth) * 18px); border-top:1px dashed var(--line) }
  .si { width:14px; color:var(--pass) } .failed .si, li.failed .si { color:var(--fail) } li.skipped { color:var(--muted) }
  .st { flex:1 } .sd { color:var(--muted) } .se { flex-basis:100%; color:var(--fail); padding-left:22px }
  li.failed .st { color:var(--fail); font-weight:600 }
</style>
</head>
<body>
<main>
  <h1>Mobile Test Report</h1>
  <div class="meta">Maestro · Sauce Labs My Demo App (${platform})${device ? ` · ${esc(device)}` : ''} · ${generated}${runUrl ? ` · <a href="${runUrl}">GitHub run</a>` : ''}${otherReport}</div>
  <div class="totals">
    <div class="tile ${failed ? 'fail' : 'pass'}"><b>${failed ? 'FAILED' : flows.length ? 'PASSED' : 'NO RESULTS'}</b><span>Status</span></div>
    <div class="tile pass"><b>${passed}</b><span>Passed</span></div>
    <div class="tile fail"><b>${failed}</b><span>Failed</span></div>
    <div class="tile"><b>${flows.length}</b><span>Flows</span></div>
    <div class="tile"><b>${(totalSec / 60).toFixed(1)} min</b><span>Duration</span></div>
  </div>
  ${flows.length ? flows.map(flowHtml).join('') : '<p>No Maestro results were produced. The emulator or app install likely failed; check the GitHub run logs.</p>'}
</main>
</body>
</html>`;

writeFileSync(join(OUT, 'index.html'), html);
console.log(`Report: ${join(OUT, 'index.html')} (${flows.length} flows, ${flows.reduce((n, f) => n + f.images.length, 0)} screenshots)`);
