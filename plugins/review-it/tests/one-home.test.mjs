// one-home wave: vendored resolver, legacy/new folder behaviour, OKF on generated Markdown, old-prefix grep gate.
// Authored by DevOtts (https://github.com/DevOtts).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as js from '../lib/do-it-paths.mjs';
import { runVectors } from './paths/vectors-runner.mjs';
import { where } from '../scripts/where.mjs';
import { frontmatter } from '../scripts/okf.mjs';
import { workspace, run, read, cleanup, REPOS } from './audit/helpers.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const PLUGIN = join(HERE, '..');
const REPO = join(PLUGIN, '..', '..');
const made = [];
const tmp = () => { const d = mkdtempSync(join(tmpdir(), 'rev-oh-')); made.push(d); return d; };
after(() => { cleanup(); for (const d of made) rmSync(d, { recursive: true, force: true }); });
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const git = (cwd, ...a) => spawnSync('git', ['-c', 'user.email=t@example.invalid', '-c', 'user.name=t', '-c', 'commit.gpgsign=false', ...a], { cwd, encoding: 'utf8' });
function project() {
  const d = tmp();
  git(d, 'init', '-q'); git(d, 'commit', '-q', '--allow-empty', '-m', 'init');
  return d;
}
const ENV = {}; // no DO_IT_* leakage

test('OH-01 vendored do-it-paths is byte-identical to the canonical file (pinned sha256)', () => {
  assert.equal(sha(join(PLUGIN, 'lib/do-it-paths.mjs')), '19b59ace87649825bae9c3605b3657008b4973cb9b9d1002fac43427baf6553d');
  assert.equal(sha(join(HERE, 'paths/vectors.json')), '1fdbb13a9f0343fb439489475fa866c11998bdeb380e12f5fd0d98b2262f1ffd');
  assert.equal(sha(join(HERE, 'paths/vectors-runner.mjs')), '973811ae08f0748e84341b032611657843d8345017867db09c337253b7535517');
  assert.equal(js.DO_IT_PATHS_VERSION, '1.3.0');
});

test('OH-02 do-it-paths golden vectors', (t) => {
  const r = runVectors({ vectorsFile: join(HERE, 'paths/vectors.json'), js, pyDir: null });
  assert.deepEqual(r.failures, []);
  if (r.python === 'missing') t.diagnostic('IMPLEMENTED-NOT-VERIFIED: python3 missing');
});

test('OH-03 legacy: only .review-it exists -> review state reads AND writes it, nothing split', () => {
  const p = project();
  mkdirSync(join(p, '.review-it'));
  writeFileSync(join(p, '.review-it', 'report.md'), 'x');
  const w = where({ project: p, env: ENV });
  assert.equal(w.review.legacy, true);
  assert.equal(w.review.dir, join(readlinkReal(p), '.review-it'));
  assert.ok(!existsSync(join(p, '.do-it')), 'resolver wrote nothing');
});
function readlinkReal(p) { return js.resolveProject({ project: p, env: ENV }).project; }

test('OH-04 new: .do-it/review/state exists -> only the new folder, even with a legacy folder beside it', () => {
  const p = project();
  mkdirSync(join(p, '.review-it')); writeFileSync(join(p, '.review-it', 'old.md'), 'x');
  mkdirSync(join(p, '.do-it/review/state'), { recursive: true }); writeFileSync(join(p, '.do-it/review/state/new.md'), 'x');
  const w = where({ project: p, env: ENV });
  assert.equal(w.review.legacy, false);
  assert.equal(w.review.dir, join(readlinkReal(p), '.do-it/review/state'));
});

test('OH-05 neither folder -> new folder; build state and reports read through the resolver (legacy .taskstate, .fable-it-reports read-only)', () => {
  const p = project();
  assert.equal(where({ project: p, env: ENV }).review.legacy, false);
  mkdirSync(join(p, '.taskstate')); writeFileSync(join(p, '.taskstate/evidence.md'), 'x');
  mkdirSync(join(p, '.fable-it-reports')); writeFileSync(join(p, '.fable-it-reports/lessons.md'), 'x');
  mkdirSync(join(p, '.plan-it')); writeFileSync(join(p, '.plan-it/state.json'), '{}');
  const w = where({ project: p, env: ENV });
  const real = readlinkReal(p);
  assert.equal(w.buildState.dir, join(real, '.taskstate')); assert.equal(w.buildState.legacy, true);
  assert.equal(w.buildReports.dir, join(real, '.do-it/build/reports'));
  assert.deepEqual(w.buildReports.readOnly, [join(real, '.fable-it-reports')]);
  assert.equal(w.plan.dir, join(real, '.plan-it')); assert.equal(w.plan.legacy, true);
  assert.equal(w.ledger, join(real, '.agents/history'));
});

test('OH-06 where.mjs CLI prints the folders and the legacy notice once per legacy folder', () => {
  const p = project();
  mkdirSync(join(p, '.review-it')); writeFileSync(join(p, '.review-it', 'r.md'), 'x');
  const r = spawnSync(process.execPath, [join(PLUGIN, 'scripts/where.mjs'), '--project', p], { encoding: 'utf8', env: { PATH: process.env.PATH } });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^review: .*\.review-it$/m);
  assert.equal((r.stderr.match(/legacy folder .* in use — run do-it migrate/g) || []).length, 1);
});

// A minimal OKF check (CONTRACT 7): frontmatter at line 1, closes, non-empty type, generated.by/at present.
function okf(text) {
  assert.ok(text.startsWith('---\n'), 'frontmatter at line 1');
  const end = text.indexOf('\n---\n', 4);
  assert.ok(end > 0, 'frontmatter closes');
  const fm = text.slice(4, end);
  assert.match(fm, /^type: "[^"]+"$/m);
  assert.match(fm, /^title: ".+"$/m);
  assert.match(fm, /^generated: \{ by: "review-it\/\d+\.\d+\.\d+", at: "\d{4}-\d\d-\d\dT[^"]+" \}$/m);
  assert.doesNotMatch(fm, /^status:/m, 'no family outcome in OKF status');
  return fm;
}

test('OH-07 frontmatter() output passes the OKF profile; foreign keys are refused', () => {
  const fm = okf(frontmatter({ type: 'PR Review', title: 'PR 12', description: 'd', tags: ['a'], run: 'run-1', extra: { 'x-review-it-mode': 'pr-review' } }));
  assert.match(fm, /^x-do-it-run: "run-1"$/m);
  assert.throws(() => frontmatter({ type: 'PR Review', title: 't', extra: { custom: 1 } }), /x-review-it-/);
});

test('OH-08 audit-chain publish writes OKF frontmatter on audit, ombudsman and SAFE', () => {
  const ws = workspace('chain');
  const AUD = ['--auditor-model', 'claude-haiku-5-5', ...REPOS];
  run(['start', ws.ledger, ...AUD], { home: ws.home });
  run(['record-audit', join(ws.dir, 'audit-full.md'), '--ledger', ws.ledger], { home: ws.home });
  const pub = run(['record-ombudsman', join(ws.dir, 'ombudsman-upheld.md'), '--ledger', ws.ledger], { home: ws.home });
  assert.equal(pub.status, 0, pub.stderr);
  for (const f of ['audit/SAFE.md', 'audit/ombudsman.md', 'audit/audit-claude-haiku-5-5.md']) {
    okf(read(ws, f));
    assert.match(read(ws, f), /\n# /, `${f} keeps its body`);
  }
  // status re-hashes the published files: the frontmatter is inside the bound text.
  const st = run(['status', '--ledger', ws.ledger], { home: ws.home });
  assert.equal(st.status, 0, st.stderr);
});

test('OH-09 grep gate: no shipped file writes an old prefix (legacy mentions only in explained fallback prose)', () => {
  const OLD = /\.plan-it\/|\.taskstate|\.build-it-reports|\.fable-it-reports|\.review-it\b/;
  const files = [];
  const walk = (d) => { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) { if (!['tests', 'node_modules', '.git'].includes(n)) walk(p); } else files.push(p); } };
  walk(PLUGIN);
  for (const f of ['README.md', 'SKILL.md', 'docs/usage.md', 'docs/installation.md', 'docs/methodology.md']) files.push(join(REPO, f));
  const hits = [];
  for (const f of files) {
    if (f.endsWith('lib/do-it-paths.mjs')) continue;
    readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
      if (OLD.test(line) && !/legacy|not yet migrated|until `do-it migrate`|fallback|do-it migrate/i.test(line)) hits.push(`${relative(REPO, f)}:${i + 1}: ${line.slice(0, 100)}`);
    });
  }
  assert.deepEqual(hits, []);
});

test('OH-A5 where.mjs: DO_IT_PROJECT_DIR at a non-git parent yields to the repo cwd is in; --project (a named repo) still wins', () => {
  const parent = tmp();
  const repo = join(parent, 'repo'); mkdirSync(repo);
  git(repo, 'init', '-q'); git(repo, 'commit', '-q', '--allow-empty', '-m', 'init');
  const run = (cwd, args, env) => spawnSync(process.execPath, [join(PLUGIN, 'scripts/where.mjs'), ...args], { cwd, encoding: 'utf8', env: { PATH: process.env.PATH, ...env } });
  const a = run(repo, ['--json'], { DO_IT_PROJECT_DIR: parent });
  assert.equal(JSON.parse(a.stdout).review.dir, join(realpathSync(repo), '.do-it', 'review', 'state'));
  const other = project();
  const b = run(repo, ['--json', '--project', other], { DO_IT_PROJECT_DIR: parent });
  assert.equal(JSON.parse(b.stdout).review.dir, join(realpathSync(other), '.do-it', 'review', 'state'));
});
