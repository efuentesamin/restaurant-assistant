# Harness v1.1 activation candidate · human review required

**Local branch only:** `harness-v1.1-activation` starts at verified merged `origin/dev` commit `5d8a8500f53cfb13e1f8aa1dc8cd980a156b0544` (preparation PR #3). This branch contains the proposed operational v1.1 entrypoint and policy **only for review**. It has not been pushed or merged; the separate operational `dev` checkout and legacy state are unchanged. Keep every legacy participant frozen. Do not initialize or migrate a task store from this checkout.

## Review this candidate

| Boundary | Exact candidate |
| --- | --- |
| Overlay | All 23 manifest preimages and prepared source digests matched the merged target **before** local application; `git apply --check` passed. The archived `cutover.patch`, manifest and prepared sources remain unchanged. |
| CLI | Proposed branch entrypoint `tools/tasks/cli.mjs` SHA-256 `ce4113cc2ed98417a2d5ff3894eb56ce5c254dd65a830428bba827fc53e2dca0`; the operational checkout still runs v1.0. |
| Runtime policy candidate | [`validation-policy.json`](validation-policy.json) SHA-256 **`b396dc7bb734bfa76e6d0fc15a93a2de6441953c54a5b6616661345652a515d2`**. The required `status: APPROVED` is the runtime schema value, **not** human approval of this candidate. |
| Preparation proposal | [`validation-policy.proposal.json`](validation-policy.proposal.json) remains byte-identical at `f87b4ece69cef381146de1e7ceb6f008e99af577c5aaf3602213d2d05934cce8`, preserving the historical two-task proposal and future binding inventory. The candidate extracts its policy object, promotes **only** F01-T02 and binds its behavior check as below. |
| Target observation | Operational examples in `TASK-CLI.md`, `MANUAL.md` and `CUTOVER-RUNBOOK.md` specify logical `refs/heads/dev` and **fetched** `refs/remotes/origin/dev`. A local `dev` ref alone does not attest remote freshness. |

### F01-T02: candidate binding, not permission to schedule

- Pinned task specification: `docs/implementation/tasks/F01/F01-T02.md`, SHA-256 `b794048071782f0158fe1cc41cb634fbc5b5f55d7114c8ebcfe9173a4b2995fc`; its source-anchored required criteria remain unchanged.
- Map `F01-T02` to its existing F01-T02 profile. All three phases require architecture, boundary, harness, format and configured affected checks; exact `@project/shared-kernel` lint/typecheck/build/test targets; the F01-T02 behavioral command; and the phase-specific review/integration gates. No N/A for missing projects or empty tests.
- The behavioral command runs **only** `src/kernel.behavior.spec.ts` through `@project/shared-kernel:test` using uncached Vitest JSON output; it requires a passing, nonempty suite under `libs/shared/kernel/src/kernel.behavior.spec.ts`, at least two passing assertions, and passing cases named for immutable ordered domain events and clock-injected UUIDv7. A missing project/file, empty/failed/skipped suite or unrelated passing titles fails closed. Preserve and independently review the actual report, assertions and public Nx tags/import boundaries; titles/fixture tests alone are not proof of implementation behavior.
- `@project/shared-kernel` and its behavior file **do not yet exist**. Creating them is a deliverable of F01-T02, not a pre-reservation prerequisite. The mandatory target/behavior checks must exist and pass on its final candidate before implementation registration; no product library or tests are added by this activation branch. Eight other unresolved F01 task mappings and 27 unrefined tasks remain ineligible. Legacy F01-T01/UX-T01 completion still requires separately approved current-target audits/reconciliation before F01-T02 dependency admission.

## Review and cutover gates

1. Review the entire uncommitted diff from merged target `5d8a850` and this exact policy digest. A disposable fixture proves the behavioral command rejects missing/generic tests and accepts a synthetic matching report; **that does not validate a real shared-kernel suite**.
2. Independently confirm cessation of all legacy workers/old CLI copies, worktrees, remote PRs and task state. The freeze and this branch's clean base are not cessation evidence.
3. Human separately authorizes any activation commit/push/PR/merge. Observe a newly merged target and recheck policy/spec/overlay bytes; do not migrate from an unmerged checkout. Human separately authorizes any migration dry-run, actual migration, legacy reconciliation and scheduling restart in that order.

No operational database, legacy JSON, external service, remote branch or PR is changed by this candidate preparation.
