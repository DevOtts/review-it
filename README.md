<div align="center">

<h1>/review-it</h1>

<h3>
  <strong>The QA front door — prove the build obeys the plan</strong>
</h3>

<p>
  plan-it plans. build-it builds. <strong>review-it verifies.</strong><br>
  The independent verification leg of the plan → build → review triangle.
</p>

<img src="assets/review-it-flow.svg" alt="review-it — the lifecycle's review stage: four modes over an 11-rule gate catalog, emitting one evidence-backed report" width="100%">

<p>
  <a href="#installation"><img src="https://img.shields.io/badge/Quick%20Start-Install-blue?style=for-the-badge" alt="Quick Start"></a>
  <a href="https://opensource.org/licenses/MIT"><img src="https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge" alt="License: MIT"></a>
</p>

<p>
  <a href="#installation">Install</a>
  &nbsp;·&nbsp;
  <a href="#why">Why</a>
  &nbsp;·&nbsp;
  <a href="#how-it-works">How it works</a>
  &nbsp;·&nbsp;
  <a href="#the-gate-catalog">The gate catalog</a>
  &nbsp;·&nbsp;
  <a href="#whats-bundled">What's bundled</a>
  &nbsp;·&nbsp;
  <a href="CHANGELOG.md">Changelog</a>
</p>

</div>

## Why

Two real incidents define this plugin (the Airtable postmortem):

1. A run shipped **"VERIFIED" UI with 4 operability bugs** — the tests checked that a
   combobox *rendered text*, never that it could be typed into, opened, or used to
   select anything.
2. A third-party write whose **record rendered empty in Airtable's own UI** while every
   API GET looked correct — verified in the wrong layer.

Both were caught by a human, *after* the report said green. review-it makes those two
failures — and nine sibling classes — mechanically un-shippable, with a gate catalog
where every rule is written as **trigger → test → action** and every verdict is a lookup
into an evidence ledger, not a judgment call.

And the quiet failure underneath them all: a QA run with no authored test contract that
quietly reverse-engineers its expectations *from the code it is testing* — and then grades
itself green. review-it tags every verdict's oracle **AUTHORED** or **DERIVED**; a
DERIVED green means "self-consistent," never "obeys the plan." **No self-graded green.**

## Installation

```bash
# 1. Add the DevOtts marketplace (once — shared with build-it / plan-it)
/plugin marketplace add DevOtts/review-it

# 2. Install
/plugin install review-it@review-it

# Or as a standalone skill package
npx skills add DevOtts/review-it
```

> **Slash menu.** When the do-it conductor plugin is installed and enabled, review-it hides its own `/review-it`
> entry and the helper skills (`pr-review`, `side-effects`, `deploy-verify`); do-it offers review-it as a stage and the model can still call the helpers. Standalone installs are unaffected and keep every command. A
> SessionStart hook does this on the installed copy only; set `IT_COMPANION_MENU=show` or `hide` to override.

Then hand it a target:

```
/review-it qa/test-plan-master.md      # contract-qa: run the plan-phase Test Contract
/review-it PR #42                      # pr-review: severity-tiered, evidence-cited
/review-it prod                        # deploy-verify: is it ACTUALLY live + ready?
/review-it <feature dir with third-party writes>   # side-effects verification
```

## How it works

```
/review-it <target>
   │
   ├─ MODE contract-qa    → PRIMARY: run the plan-phase Test Contract against the build
   ├─ MODE side-effects   → third-party writes read back from the target's OWN API + UI
   ├─ MODE deploy-verify  → deployed-code ladder + [REAL] re-runs + release checklist
   └─ MODE pr-review      → SECONDARY: severity-tiered findings, blocking vs advisory
   ▼
  GATES  — 11 rules, applied in every mode
   ▼
  REPORT — one format, shared with build-it's evidence ledger
```

- **Preflight (R9)** — prove *which* app/branch/checkout is under test before any verdict.
- **Verifiability precheck** — unreachable target ⇒ honest `IMPLEMENTED-NOT-VERIFIED`
  with a named blocker, never a manufactured green. `[REAL]` cases are never verified on
  a mock.
- **No-contract ladder** — invoked with no Test Contract, it never refuses and never
  self-grades: locate an authored oracle (plan-it DoDs/goals count) → derive only if none
  → confirm → label provenance → persist the derived contract as durable coverage.
- **Routing, not re-implementation** — execution goes to the existing specialists by
  name: `full-qa` (functional/CDP QA), `iterate` (fix loops), `chrome-cdp-control`
  (authenticated real Chrome), `make-eval` (LLM evals), `parallel-lifecycle` (isolation).
- **The honesty layer** — every mode's verdict passes an evidence adapter (VERIFIED is a
  ledger lookup), a system-of-record adapter (subagent narration is never evidence), and
  a fresh-context verifier that reads the *pixels*, not just the prose.

## Where files go

Everything review-it writes lives under one home, `.do-it/`: reports and ledger in `.do-it/review/state/` (the do-it artifacts in `.do-it/review/` are unchanged). It reads build state in `.do-it/build/state/`, build reports and lessons in `.do-it/build/reports/`, plan state in `.do-it/plan/` and the session ledger in `.agents/history/` (`index.md`, falling back to `INDEX.md`). Projects not yet migrated keep their old folders (`.review-it/`, `.taskstate/`, `.build-it-reports/`, `.plan-it/`) until `do-it migrate`; the scripts pick the right one and print a notice. `node plugins/review-it/scripts/where.mjs` shows the folders in use. Every report starts with OKF v0.3 frontmatter.

## The gate catalog

| # | Gate | Kills |
|---|------|------|
| R1 | wrong-layer | third-party writes "verified" without reading the target's own API **and** UI |
| R2 | operability | "shows a value" passed off as "is operable" |
| R3 | read-stability | verdicts off a single read; false regressions off read-after-write lag |
| R4 | first-look | the human becoming the un-instrumented first tester |
| R5 | directive-lookup | credential/mechanism proposals that ignore standing rulings |
| R6 | narration≠evidence | subagent self-reports accepted without record-of-truth re-derivation |
| R7 | pixels-over-prose | reports whose screenshots contradict their claims |
| R8 | deploy-truth | MERGED / "Ready" / green-cached-build treated as deploy evidence |
| R9 | environment-identity | verdicts issued against the wrong app/branch/checkout |
| R10 | debrief-methodology | postmortems that log bugs but never the methodology hole |
| R11 | oracle-provenance | the self-grading trap — expectations derived from the code under test reported as "obeys the plan" |

Full specs (each trigger → test → action):
[`plugins/review-it/skills/references/gate-catalog.md`](plugins/review-it/skills/references/gate-catalog.md).

## What's bundled

| Piece | Path | Job |
|---|---|---|
| Front door | `plugins/review-it/skills/review-it/` | mode detection, preflight, oracle ladder, routing, report |
| side-effects | `plugins/review-it/skills/side-effects/` | third-party write verification (the Airtable class) |
| deploy-verify | `plugins/review-it/skills/deploy-verify/` | staging/prod: deployed-code ladder → READY / NOT-READY |
| pr-review | `plugins/review-it/skills/pr-review/` | severity-tiered review process, loads `.claude/review-config.md` |
| references | `plugins/review-it/skills/references/` | gate catalog · report format (shared with build-it) · vocabularies · authoring standards · CI guidance |

## The family

| | [`plan-it`](https://github.com/DevOtts/plan-it) | [`build-it`](https://github.com/DevOtts/build-it) | `review-it` |
|---|---|---|---|
| Job | discovery → spec → agile split | goal + DoD → delivery | contract → verified verdicts |
| The bridge | authors the Test Contract | adopts it as its DoD | runs it against the build |

review-it consumes plan-it's Test Contract 1:1 and feeds its verdict rows into build-it's
evidence ledger — one report format, hosted here, both plugins point at it.

## Security

review-it is read-mostly by design: it writes only its report/ledger conventions in consumer repos, never proposes credential storage, human-gates credential operations and destructive steps (safety ladder), and routes authenticated browser work to chrome-cdp-control's per-write confirmation gate. Details in [`SKILL.md`](SKILL.md#security-considerations).

## License

MIT — see [LICENSE](LICENSE).

---
_Authored by [DevOtts](https://github.com/DevOtts)._
