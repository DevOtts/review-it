#!/usr/bin/env node
// where: print the folders review-it writes and reads, resolved by the vendored do-it-paths module
// (one-home CONTRACT sections 2-5). Run it instead of hard-coding a path.
//   node where.mjs [--project DIR] [--json]
// --project is for a repo the user named. The default anchor is cwd, with DO_IT_PROJECT_DIR when cwd is outside git or in
// the same repo (A5: it yields to the repository cwd is in). Never forward the host's project dir as --project.
// Authored by DevOtts (https://github.com/DevOtts).
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { stageDirActive, stageNotice, ledgerDir, legacyDirs } from '../lib/do-it-paths.mjs';

const arg = (n) => { const i = process.argv.indexOf(`--${n}`); return i > -1 ? process.argv[i + 1] : undefined; };
const project = arg('project');
const o = project ? { project } : {};

export function where(opts = o) {
  const w = (stage, kind) => stageDirActive(stage, { ...opts, kind });
  const rows = {
    review: w('review', 'state'),        // review-it's own reports and ledger (writes)
    buildState: w('build', 'state'),     // evidence.md, progress-*.md (reads)
    buildReports: w('build', 'reports'), // build reports, lessons.md (reads; readOnly lists the legacy read-only folder)
    plan: w('plan'),                     // plan state (reads)
  };
  return { ...rows, ledger: ledgerDir(opts), legacyReview: legacyDirs('review', { ...opts, kind: 'state' }) };
}

const isMain = (() => { try { return !!process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })();
if (isMain) {
  const r = where();
  if (process.argv.includes('--json')) console.log(JSON.stringify(r, null, 2));
  else {
    for (const [k, v] of Object.entries(r)) {
      if (k === 'ledger') console.log(`${k}: ${v}`);
      else if (k === 'legacyReview') continue;
      else console.log(`${k}: ${v.dir}${v.readOnly.length ? `  (also read: ${v.readOnly.join(', ')})` : ''}`);
    }
  }
  for (const v of Object.values(r)) { const n = v && v.dir ? stageNotice(v) : null; if (n) console.error(n); }
}
