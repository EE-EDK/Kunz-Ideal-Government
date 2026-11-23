#!/usr/bin/env node
/**
 * @file check_master.mjs
 * @brief Static integrity check for government_master_v2.html (no dependencies).
 *
 * Usage: node tools/check_master.mjs [path-to-html]
 * Exit code 0 = every assertion passed, 1 = at least one failed, 2 = could not run.
 *
 * What it proves: the inline scripts compile, the DATA object loads, ids and
 * statuses are valid, nothing hard-codes the constitutional count, and the 3D
 * animate loop allocates nothing. What it does NOT prove: that the page renders.
 * Render check is manual (see CLAUDE.md, "Verification").
 *
 * @warning Describes the file's text. It cannot see a broken layout or a blank canvas.
 */
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const target = resolve(process.argv[2] ?? resolve(here, '..', 'government_master_v2.html'));

const STATUSES = new Set(['resolved', 'inprogress', 'notstarted', 'flagged']);
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const failures = [];
const fail = (msg) => failures.push(msg);

let html;
try {
  html = readFileSync(target, 'utf8');
} catch (err) {
  console.error(`CANNOT RUN: ${target} not readable (${err.message}). Pass the HTML path as the first argument.`);
  process.exit(2);
}

// ── 1. Inline scripts compile ───────────────────────────────────────────────
const blocks = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
if (blocks.length === 0) fail('no inline <script> blocks found (expected DATA, APP, WEB)');
blocks.forEach((code, i) => {
  try {
    new Function(code); // compile only, never executed
  } catch (err) {
    fail(`inline script #${i + 1} does not compile: ${err.message}`);
  }
});

// ── 2. DATA loads ───────────────────────────────────────────────────────────
const dataBlock = blocks.find((b) => b.includes('const DATA = {'));
let DATA = null;
if (!dataBlock) {
  fail('no script block declares "const DATA = {"');
} else {
  try {
    DATA = new Function(`${dataBlock}\nreturn DATA;`)();
  } catch (err) {
    fail(`DATA block failed to evaluate: ${err.message}`);
  }
}

let totals = null;
if (DATA) {
  const cItems = DATA.constitutional?.items ?? [];
  if (cItems.length === 0) fail('constitutional.items is empty');
  if (!Array.isArray(DATA.layers) || DATA.layers.length !== 6) fail(`expected 6 layers, found ${DATA.layers?.length}`);

  // ── 3. ids unique, constitutional ids contiguous ─────────────────────────
  const seen = new Map();
  const claim = (id, where) => {
    if (!id) return fail(`missing id at ${where}`);
    if (seen.has(id)) fail(`duplicate id "${id}" at ${where} (first seen ${seen.get(id)})`);
    else seen.set(id, where);
  };
  cItems.forEach((it, i) => {
    claim(it.id, `constitutional[${i}]`);
    if (it.id !== `c${i + 1}`) fail(`constitutional id order broken at index ${i}: expected c${i + 1}, got ${it.id}`);
    if (!STATUSES.has(it.status)) fail(`constitutional ${it.id}: invalid status "${it.status}"`);
  });

  // ── 4. layers, items, subitems ───────────────────────────────────────────
  let r = cItems.filter((c) => c.status === 'resolved').length;
  let ip = cItems.filter((c) => c.status === 'inprogress').length;
  let n = cItems.length - r - ip;
  (DATA.layers ?? []).forEach((layer, li) => {
    claim(layer.id, `layers[${li}]`);
    if (layer.id !== `l${li + 1}`) fail(`layer order broken at index ${li}: expected l${li + 1}, got ${layer.id}`);
    if (!Array.isArray(layer.items) || layer.items.length === 0) fail(`layer ${layer.id} has no items`);
    for (const item of layer.items ?? []) {
      claim(item.id, `${layer.id}/${item.id}`);
      if (!STATUSES.has(item.status)) fail(`${item.id}: invalid status "${item.status}"`);
      if (!item.desc) fail(`${item.id}: empty desc`);
      const units = item.subitems?.length ? item.subitems : [item];
      for (const u of units) {
        if (!STATUSES.has(u.status)) fail(`${item.id}: subitem "${u.label ?? item.label}" has invalid status "${u.status}"`);
        if (u.status === 'resolved') r++;
        else if (u.status === 'inprogress') ip++;
        else n++;
      }
      // a parent marked resolved must not hide an unresolved subitem
      if (item.status === 'resolved' && (item.subitems ?? []).some((s) => s.status !== 'resolved')) {
        fail(`${item.id} is resolved but has an unresolved subitem`);
      }
    }
  });
  totals = { resolved: r, inprogress: ip, notstarted: n, total: r + ip + n };

  // ── 5. log + queue + meta ────────────────────────────────────────────────
  if (!ISO_DATE.test(DATA.meta?.stateDate ?? '')) fail(`meta.stateDate "${DATA.meta?.stateDate}" is not an ISO date`);
  const logIds = new Set();
  (DATA.resolutionLog ?? []).forEach((e, i) => {
    if (!e.id || !e.body) fail(`resolutionLog[${i}] missing id or body`);
    if (!ISO_DATE.test(e.date ?? '')) fail(`resolutionLog[${i}] date "${e.date}" is not an ISO date`);
    if (logIds.has(e.id)) fail(`resolutionLog duplicate id "${e.id}"`);
    logIds.add(e.id);
  });
  if (!(DATA.resolutionLog?.length > 0)) fail('resolutionLog is empty');
  (DATA.priorityQueue ?? []).forEach((q, i) => {
    if (q.n !== i + 1) fail(`priorityQueue numbering broken at index ${i}: n=${q.n}`);
    if (typeof q.done !== 'boolean') fail(`priorityQueue[${i}].done is not boolean`);
  });
  if (!(DATA.priorityQueue?.length > 0)) fail('priorityQueue is empty');
  if (!(DATA.axioms?.length === 8)) fail(`expected 8 axioms, found ${DATA.axioms?.length}`);
}

// ── 6. No hard-coded constitutional count in page code ──────────────────────
const hardcoded = [
  [/'\d+\/\d+'/, "literal 'N/N' count string"],
  [/total:\s*\d+/, 'literal "total: N" bar total'],
  [/'\d+ \/ \d+ Resolved'/, "literal 'N / N Resolved' eyebrow"],
];
for (const [re, label] of hardcoded) {
  const m = html.match(re);
  if (m) fail(`hard-coded count in page code: ${label} -> ${m[0]}`);
}

// ── 7. Allocation-free animate loop (performance budget) ────────────────────
const animate = html.match(/function animate\(\)\{[\s\S]*?\n  \}\n/);
if (!animate) {
  fail('could not locate function animate() in the WEB block');
} else if (/\bnew\s+[A-Za-z]/.test(animate[0]) || /Math\.sqrt/.test(animate[0]) || /\.clone\(\)/.test(animate[0])) {
  fail('animate() allocates or uses Math.sqrt (new / .clone() / Math.sqrt found) — violates the performance budget');
}

// ── 8. Inbox tab: config shape and the guards that keep it safe to type in ──
{
  const ep = DATA?.meta?.inbox?.endpoint;
  if (typeof ep !== 'string') {
    fail('meta.inbox.endpoint must be a string (empty until the hub service is deployed)');
  } else if (ep !== '' && !/^https:\/\/[^\s/]+(:\d+)?$/.test(ep) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(ep)) {
    fail(`meta.inbox.endpoint "${ep}" must be an https origin with no path or trailing slash (the page is served over https), or http://localhost`);
  }
  if (!/\{\s*id:'inbox'/.test(html)) fail('SECTIONS has no inbox entry');
  if (!/renderInbox\(\)\s*\+\s*renderWebSection\(\)/.test(html)) fail('mount() does not render the inbox section');
  if (!/closest\('input, textarea, select'\)\) return;/.test(html)) fail('keydown handler lacks the form-field guard: arrow keys would navigate while typing in the Inbox');
  if (!/ep \+ '\/submit'/.test(html)) fail("inbox does not post to '<endpoint>/submit'");
  if (/localStorage\.(get|set|remove)Item/.test(html.replace(/get\(k\)\{ try \{[^\n]*\n\s*set\(k,v\)\{ try \{[^\n]*\n\s*del\(k\)\{ try \{[^\n]*\n/, ''))) {
    fail('localStorage used outside the try/catch wrappers in wireInbox()');
  }
}

// ── Report ──────────────────────────────────────────────────────────────────
if (totals) {
  console.log(`units total=${totals.total} resolved=${totals.resolved} inprogress=${totals.inprogress} notstarted=${totals.notstarted}`);
  console.log(`constitutional items=${DATA.constitutional.items.length} layers=${DATA.layers.length} log entries=${DATA.resolutionLog.length} queue rows=${DATA.priorityQueue.length}`);
  console.log(`stateDate=${DATA.meta.stateDate} version=${DATA.meta.version}`);
}
if (failures.length) {
  console.error(`\nFAIL (${failures.length}):`);
  failures.forEach((f) => console.error(`  - ${f}`));
  process.exit(1);
}
console.log(`PASS: ${blocks.length} script blocks compile, DATA valid, ${target}`);
