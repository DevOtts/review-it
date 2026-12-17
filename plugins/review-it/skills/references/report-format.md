# Report format — the single source of truth (shared with build-it)

One report schema for every review-it mode, and the same evidence-ledger row schema build-it uses — **this file is the single source of truth for both plugins** (PRD D2/CB-5: review-it hosts it; build-it points here). If you change a field, you are changing build-it's ledger too — don't, without a dated amendment.

## 1. Evidence-ledger row (the atom)

One entry per criterion per verification attempt, appended **the moment the attempt happens**, never reconstructed at report time:

```
| ts | criterion/case | command | quoted output | verdict |
```

- `ts` — timestamp of the attempt.
- `command` — the exact tool invocation (command line, API call, CDP action).
- `quoted output` — verbatim excerpt of the tool result (response body, row count, HTTP status, screenshot path). Not a paraphrase.
- `verdict` — one of the closed statuses (§3).

**The claim rule:** a row may be reported PASS/VERIFIED **only if the ledger holds a passing same-session tool result for it**. VERIFIED is a lookup, not a judgment call. No entry ⇒ the row is IMPLEMENTED-NOT-VERIFIED, mechanically.

Location: `.do-it/review/state/` for standalone runs; when conducted by build-it, append to its `.do-it/build/state/evidence.md` instead of keeping a competing ledger. Projects not yet migrated keep their old folder (e.g. `.review-it/`) until `do-it migrate`; the scripts pick the right one (`node scripts/where.mjs` prints the folders). Build reports and cross-run lessons are read from `.do-it/build/reports/` (a legacy `.fable-it-reports/` is read-only, never written).

## 2. Report skeleton

Every report is an OKF concept (one-home CONTRACT 7): it starts with this frontmatter at line 1. `type` is `Review Report` (contract-qa and sequence runs), `PR Review`, `Deploy Verification` or `Side-Effect Verification`. `status` is OKF lifecycle only (`draft|stable|deprecated`, default stable); the PASS/FAIL verdict stays in the body. Family keys carry the `x-review-it-` prefix; add `x-do-it-run` when a do-it run id is known. `verified` only with a real check (`{ by, at }`).

```
---
type: Review Report
title: <target, one line>
description: <one sentence: what was verified and the overall verdict>
tags: [review-it, <mode>]
generated: { by: "review-it/2.4.0", at: "<ISO-8601>" }
x-review-it-mode: <contract-qa|side-effects|deploy-verify|pr-review|sequence>
---
# review-it report — <target, one line>
Mode: <contract-qa|side-effects|deploy-verify|pr-review|sequence>   ·   Run: <start> → <end>
Preflight (R9): repo=<path> branch=<branch>@<sha> app=<identity/port> checkout=<clean|dirty>
Oracle: <AUTHORED (source) | DERIVED | DERIVED-UNCONFIRMED>   ·   Contract: <path> (declared N / counted N)

## Verdict rows
| Case | Oracle | Status | Evidence (ledger ref) / Blocker |
|------|--------|--------|---------------------------------|
| T-E1-01 | AUTHORED | PASS | <quoted output or ledger row ref> |
| ...  | DERIVED  | PASS (self-consistent — NOT verified-against-plan) | ... |
| ...  | AUTHORED | IMPLEMENTED-NOT-VERIFIED | blocker: <named> (temporary|structural) |

## Accepted-gaps register
- <cases that could not be anchored to any oracle — no silent caps>

## Challenges (fresh-context verifier)
- <row>: CHALLENGE <reason> → resolved by <re-verify|demote>

## Debrief (R10)
Did any row get a false VERIFIED this run, and which verification primitive would have caught it earlier?
<answer — a process lesson, not just a bug list>
```

Deploy-verify runs add a `READY / NOT-READY` release verdict with per-item PASS/INV rows (see `skills/deploy-verify/SKILL.md`). PR-review runs replace verdict rows with severity-tiered findings (see `skills/pr-review/SKILL.md`) but keep the ledger, preflight and debrief sections unchanged.

## 2b. Checkpoint header (amendment 2026-10-18)

Additive. Nothing above changes. When a run is a review-it checkpoint (build-it's `due` or plan-it's `review_checkpoints` named it), the report header carries two extra lines, exactly once each, before the verdict rows:

```
checkpoint: CP-NN
verdict: PASS|FAIL
```

- `checkpoint:` is the id the caller passed (for example `CP-01`), copied verbatim.
- `verdict:` is `PASS` only when every row in scope is VERIFIED after the honesty adapters (§4). Any row that is not VERIFIED makes it `FAIL`. Never write `PASS` on a partial run.
- build-it reads these two lines (`checkpoints.mjs check` and `gate`) to decide what the checkpoint still holds: the slices that depend on the reviewed work and the promotion of that work. A checkpoint never holds independent work. Only one overall `verdict:` line counts: text inside code blocks and HTML comments is ignored, and a report that says both PASS and FAIL is not a pass. A report without the two lines is treated as no verdict.
- Runs that are not checkpoints omit both lines. Their output does not change.

## 2c. Task results block (amendment 2026-10-18)

Additive. No existing field changes. A run that targets an implementation with a `status.json` ends the report with one block per task:

```
task: T-01
verdict: PASS|FAIL
note: <why, required on FAIL>
```

- The `task:` line is mandatory: the shared status writer refuses a verdict that does not name the task, and `status-sync.mjs` refuses a report with no `task:` block. A task is `PASS` only if every case behind it is VERIFIED after the honesty adapters (section 4).
- The report also carries one overall `verdict: PASS|FAIL` line in its header (the same line as 2b, written for every status-sync run, checkpoint or not), before the first `task:` block. A task is synced as verified only when the overall verdict is PASS **and** its own block says PASS. As in 2b, an overall PASS asserts that every task in scope passed: a report with overall PASS and any task block that is not PASS is incoherent and refused (exit 1, nothing written, the contradicting task named). Overall FAIL or missing: nothing is verified, FAIL tasks go to in-progress, PASS tasks stay as they are.
- Only report prose counts: lines inside ``` / ~~~ fences, 4-space indented code and HTML comments are ignored. A block is the `task:` line plus the non-blank lines right after it. Verdict values are exactly `PASS` or `FAIL`.
- Ambiguity is refused (exit 1, nothing written): a task with two blocks, a block with two `verdict:` lines, two overall verdicts, any other verdict value, a `verdict:` line outside every block after the first task, or a task not on the board.
- For each PASS block `status-sync.mjs` cuts a one-task evidence file (`verdict-<TASK>.md`, beside the report) because the writer rejects a file that mixes PASS with a non-PASS verdict. The file records `report:` (path) and `report_sha256:` so the claim can be traced to the exact report.
- Runs without a `status.json` omit the block.

## 3. Statuses

Closed vocabulary (CB-1) — defined in `references/vocabularies.md`; the report may contain no state outside it. Every row carries its oracle-provenance tag (R11).

## 4. The honesty adapters (run before delivery, every mode)

**Evidence adapter.** Walk every PASS row: does it point at a same-session tool result? No ⇒ demote to INV. This is mechanical, not judgment.

**System-of-record adapter (R6).** Walk every row whose evidence came from a delegated executor: re-derive the load-bearing claim at the record of truth (DB query, API GET, DOM count) before acceptance. Narration alone demotes to FAIL/INV citing the record-of-truth result.

**Fresh-context verifier (R7).** Spawn a verifier with NO access to the run conversation. Give it exactly three inputs and this prompt:

> You are a fresh-context verifier auditing a QA report. You have no access to the run conversation and must not seek it. Read ONLY: (1) the DoD / Test Contract, (2) the draft report, (3) the evidence ledger — plus the screenshot directory if one exists; you are licensed and expected to open the screenshots and challenge any row whose pixels contradict its prose. Challenge by default: for every row marked PASS/VERIFIED, look up its ledger entry; CHALLENGE if no entry exists, or the quoted output does not demonstrate the criterion (wrong target, mock data, missing assertion, DERIVED oracle presented as verified-against-plan). Return one line per row: CONFIRM or CHALLENGE + reason.

Every CHALLENGE resolves by **re-verify or demote** — never by prose. Hosts without subagents: run the same checklist as a separate pass under the same reading restriction, stating "setting aside the run context."

---
_Authored by [DevOtts](https://github.com/DevOtts)._
