// Turns Maestro's JUnit XML into:
//  - test-results/summary.json  (machine-readable; the portfolio Lab reads this later)
//  - a Markdown table on the GitHub Actions run page ($GITHUB_STEP_SUMMARY)
// Usage: node scripts/ci-summary.mjs [path/to/junit.xml]
import { appendFileSync, existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';

// Compact result for the portfolio Lab, posted as a `lab-summary` notice annotation (readable via the public API).
const postLabSummary = (lab) => {
  if (!process.env.GITHUB_ACTIONS) return;
  const msg = JSON.stringify(lab).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
  console.log(`::notice title=lab-summary::${msg}`);
};

const platform = process.env.PLATFORM === 'ios' ? 'iOS' : 'Android';
const file = process.argv[2] ?? 'test-results/junit.xml';
mkdirSync('test-results', { recursive: true });
if (!existsSync(file)) {
  const md = `## ❌ ${platform}: no Maestro results: the emulator/simulator or app install likely failed. Check the step logs.\n`;
console.log(md);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
  writeFileSync('test-results/summary.json', JSON.stringify({ status: 'error', passed: 0, failed: 0, flows: [] }, null, 2));
  postLabSummary({ status: 'error', passed: 0, failed: 0, skipped: 0, failures: [{ name: 'No results', error: 'The emulator or app install failed before any flow ran.' }] });
  process.exit(0);
}

const xml = readFileSync(file, 'utf8');
const attr = (tag, name) => tag.match(new RegExp(`${name}="([^"]*)"`))?.[1] ?? '';
const decode = (s) => s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

const flows = [...xml.matchAll(/<testcase\b([^>]*?)(?:\/>|>([\s\S]*?)<\/testcase>)/g)].map(([, attrs, body = '']) => {
  const failure = body.match(/<(failure|error)\b[^>]*?(?:message="([^"]*)")?[^>]*>([\s\S]*?)<\/\1>|<(failure|error)\b[^>]*message="([^"]*)"[^>]*\/>/);
  return {
    name: decode(attr(attrs, 'name')),
    timeSec: Number(attr(attrs, 'time')) || 0,
    status: failure ? 'failed' : /<skipped/.test(body) ? 'skipped' : 'passed',
    error: failure ? decode(failure[2] || failure[5] || failure[3] || '').trim().split('\n')[0] : '',
  };
});

const count = (s) => flows.filter((f) => f.status === s).length;
const summary = {
  status: count('failed') > 0 ? 'failed' : 'passed',
  passed: count('passed'),
  failed: count('failed'),
  skipped: count('skipped'),
  durationMs: Math.round(flows.reduce((t, f) => t + f.timeSec, 0) * 1000),
  flows,
  runUrl: process.env.GITHUB_SERVER_URL ? `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}` : null,
};
writeFileSync('test-results/summary.json', JSON.stringify(summary, null, 2));

const icon = summary.status === 'passed' ? '✅' : '❌';
let md = `## ${icon} ${platform} ${summary.status.toUpperCase()}: ${summary.passed} passed · ${summary.failed} failed · ${summary.skipped} skipped (${(summary.durationMs / 1000).toFixed(1)}s)\n\n`;
md += `| Flow | Result | Time | Error |\n|---|---|---|---|\n`;
md += flows.map((f) => `| ${f.name} | ${f.status === 'passed' ? '✅' : f.status === 'failed' ? '❌' : '⏭️'} ${f.status} | ${f.timeSec.toFixed(1)}s | ${f.error.slice(0, 160).replace(/\|/g, '\\|')} |`).join('\n');
md += `\n\nHTML report: https://kyatco.github.io/maestro-mobile-tests/${platform === 'iOS' ? 'ios/' : ''} (latest main run). Screenshots and Maestro debug output are also in **Artifacts** below.\n`;

postLabSummary({
  status: summary.status,
  passed: summary.passed,
  failed: summary.failed,
  skipped: summary.skipped,
  durationMs: summary.durationMs,
  failures: summary.flows.filter((f) => f.status === 'failed').map((f) => ({ name: f.name, error: f.error.slice(0, 200) })).slice(0, 10),
});

console.log(md);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
