# Harness v1.1 · final policy candidate and activation preflight

**Decision: preparation PR only; operational activation remains blocked.** The human confirmed independent acceptance of H11-05b, repository/refs, and the exact future overlay/policy scope, then authorized a separate, versioned **preparation** change on `harness-upgrade` and a Draft PR to `dev`. Scheduling is frozen, but positive writer/PR cessation, refreshed remote facts and matching target preimages are still pending. This candidate remains **inactive**: do not apply the overlay, install policy, migrate, merge or resume scheduling. A preparation commit/PR is not cutover authorization.

## Review the exact policy candidate

| Item | Value |
| --- | --- |
| Candidate envelope | [`validation-policy.proposal.json`](validation-policy.proposal.json), `approval: PENDING_EXPLICIT_HUMAN_REVIEW` |
| Envelope SHA-256 (whole file, including newline) | `f87b4ece69cef381146de1e7ceb6f008e99af577c5aaf3602213d2d05934cce8` |
| Hypothetical runtime policy-object SHA-256 | `f24b22422f6802d306c3b310be5f39a873694f3560db8b8b3d04124207709b98` (bytes: `JSON.stringify(envelope.policy, null, 4) + '\n'`). Human confirmation recorded in conversation; **not installed or active**. |
| Future installation destination, only if separately authorized | `docs/implementation/harness-v1.1/validation-policy.json` |
| Current runtime policy file | Absent; not created by this preparation |

### Concise diff against `21bae16`

- Consolidated identical project commands into shared `project.<project>.<target>` checks: **106 → 47** catalog entries, keeping mandatory `.test` IDs so nonempty test-report validation remains required. The UX-only affected check uses a separate, statically logged command and **explicit** `NO_AFFECTED_PROJECTS` proof; general `configured-checks` still forbids N/A for code tasks.
- Deduplicated future `(taskId, project)` entries: **23 → 16**; F01-T08 creates `shared-messaging`, F01-T02/T03/T04 create their own project, and upstream projects are not recreated. Removed proposed F01-T10 `shared-infrastructure` because its HTTP/composition task does not require that extra library. No library or suite was created.
- Runtime candidate maps **only F01-T01 and UX-T01**. The nine future F01-T02–T10 mappings stay as envelope-only `proposedTaskMappings`; they and the 27 unrefined tasks are **36 ineligible tasks** until their exact behavioral suites/target contracts receive separate approval. A creation deliverable is not a pre-reservation target, but missing approved behavioral authority remains a blocker. No criteria or source digests were fabricated.
- F01-T01 audit: `task-harness:lint` and `task-harness:test` resolve and the exact test command returned **489 passed** with positive, archivable JSON at `/tmp/tmp.fby9FlX0dI/result.json` (SHA-256 `80989e861daebc0c05d4c650f9225b7d65dcc4394fc1d13eea4e60d91f0572ba`). The separate workspace `nx run-many -t typecheck` and `build` commands ran **8** and **4** configured projects; they do **not** typecheck/build task-harness or reconstruct historical test results. The exact configured affected command was also exercised against the **feature HEAD**, comparing its first-parent root `2c1cc70c4800c78ed64226dd8b65a8588326c1f4` with `21bae16a21540337b99c968d6f200491fcb36d05`: 10 affected projects, configured targets passed. This is a preflight of configured commands, **not** the future versioned target audit or independent historical evidence. The actual future audit target SHA and sidecar still require independent evidence.
- UX-T01 permits N/A for its **affected Nx aggregate only** when a base/commit-pinned `bunx nx show projects --affected --base=<base> --head=<commit> --json` returns an empty list and supplies the contract's proof. Mandatory technical assessment, formatting, visual human approval and scope guards remain. The current *legacy-completion audit* registration does **not** accept N/A: if its current-target comparison has zero affected projects, hold UX-T01 reconciliation; no synthetic pass or general exemption. This remains an explicit readiness limitation.

## Preconditions and local inventory

| Check | Observed fact / remaining authority |
| --- | --- |
| H11-05b | Implementation `c064751`, reviewer corrections committed at `21bae16a21540337b99c968d6f200491fcb36d05` (`fix(harness): H11-05b fixed`). The human **confirmed independent acceptance in conversation**; no reviewer artifact/identity is available in this checkout. Preserve that distinction in release review. |
| Full configured suite | `NX_DAEMON=false bunx nx run-many -t lint typecheck test build --skip-nx-cache --output-style=static` **passed across 10 projects** after candidate edits, task-harness **489/489 tests**. `@project/worker:test` found no test files but exited 0; two portal scaffold lint warnings. Neither is behavioral proof for a future worker suite. Browser/service integrations were not run. |
| Feature checkout at preflight | Branch `harness-upgrade`, HEAD `21bae16a21540337b99c968d6f200491fcb36d05` before the preparation-only commit; candidate, report and policy regression tests were uncommitted at this snapshot. See Git for the current branch tip. |
| Operational checkout | `/home/efuentesamin/Projects/restaurant-assistant`, branch `dev`, HEAD `e6127a85286da2885ef0b733b20274095be8916e`; clean. No operational file edited. |
| Logical target | `refs/heads/dev` → `e6127a85286da2885ef0b733b20274095be8916e` (local observation only). |
| Proposed observation | `refs/remotes/origin/dev` currently → the same SHA. **Not fetched/refreshed here; no proof of remote freshness.** CLI supports distinct logical `refs/heads/` and observed `refs/remotes/` refs (validation, migration and pinned snapshot); a disposable CLI test exercises remote observation. Human **confirmed this choice in conversation**; refresh/check the remote authority and SHA before operational operations (not done here). |
| Repository identity | `origin` fetch/push URL `git@github.com:efuentesamin/restaurant-assistant.git`; proposal requests `efuentesamin/restaurant-assistant`. Human **confirmed the repository identity in conversation**; the local URL alone does not authenticate GitHub ownership or enumerate PRs. |
| Worktrees | Exactly two registered: operational `dev` above and clean feature `harness-upgrade` before preparation. This does **not** establish absence of external participants. |
| Legacy source | `.git/restaurant-tasks/state.json`: `refs/heads/dev`, `F01-T01` and `UX-T01` both `COMPLETED`, no active record. SHA-256 `e0b5298abb4d01636b3d417ab1515251015369de6d51a31f1bf023066d4c22a5`. No operational `released.jsonl`, lock or SQLite DB observed. Must recheck byte digest/inventory at freeze; old completion labels are not current audit evidence. |

### Overlay destination preimages (SHA-256)

The exact prepared bytes and hashes for **all 23** destinations are in [`overlay-manifest.json`](overlay-manifest.json). Generator output matches the tracked manifest and [`cutover.patch`](cutover.patch). The preimages below all match the feature checkout; `ABSENT` means the destination must not exist. **On the operational `dev` checkout, `tools/tasks/cli.mjs` differs** (`919f207e36e8e47a3f8ddc1eb218f65ec5ff57980050eb1e87c5c32bc0eb9a2c` versus required `38d9548a8a3605a0b753adbc1560c6eb93c8c91bad9f3dc5804ed555cc6a1e0d`); `git apply --check` fails there. All other preimages match. Integrate the reviewed v1.1 code on target, re-inventory, and recheck/review the manifest before **any** authorized overlay application; never force it onto current dev.

| Destination | Required previous digest |
| --- | --- |
| `.agents/AGENT-INTEGRATION.md` | `763a4a3d2dedfd598f791d4f06a03de83ac6cb606f19491d17885901562ffc90` |
| `.agents/GUARDRAILS.md` | `5566eece368bb3c6ed1f96537b267dac3e0e7c9dd0e9e1602f3b56a02ea6425c` |
| `.agents/SKILLS.md` | `9f6e8f04bbccb07a65704ca1463fd04af8dabcac2b69fae543d15df9abf73a44` |
| `.agents/WORKFLOWS.md` | `b18334a72114a2862519ce55f47f62af502c44456bd9ec28707d84c976b47835` |
| `.agents/templates/HANDOFF.md` | `0a4d8c537a06d4dd8dbedc65d2c29423d8a73d505ea7b01d60e86d5cd8524f3c` |
| `.agents/templates/REVIEW-REPORT.md` | `2060d41fe759b0610fb226b6dfa0eeab124171e725451f359db32b85da5fb1d6` |
| `.agents/templates/TASK.md` | `c6940d6a506ee8ef59ead0eb03feaf421944703e5bf723ac8b27ecf5f9063d4f` |
| `.agents/templates/VALIDATION-REPORT.md` | `e3473a1d9ba8f06c396372f9684340f3d2efc53cafd0fff6f2d9b0639c47e741` |
| `.agents/workflows/CORRECTION.md` | `ABSENT` |
| `.agents/workflows/EXECUTION-PROTOCOL.md` | `ABSENT` |
| `.agents/workflows/IMPLEMENTATION.md` | `01e8ec052e4fc094692c58535d0b3ac034b5ea78bca7bd419516c1a814e1269d` |
| `.agents/workflows/INTEGRATION-VALIDATION.md` | `ABSENT` |
| `.agents/workflows/INTEGRATION.md` | `ab141a2c25cef5511475dbb849150aa1463085bb80729b56f10370c927d8cdb0` |
| `.agents/workflows/NEXT-TASK.md` | `f7e4fbb410a328317e7d8727a2ef9dbc55c253df8d99aa6f302bb72b86975414` |
| `.agents/workflows/PARALLEL-WORK.md` | `0e166268f22344d30cea5bf88697ed00d59b5802b6bb6545b335bfe303080250` |
| `.agents/workflows/REVIEW.md` | `de3bfe59300b19db64d8675ff8830c7b4f5e9829a88ec501e172516c4dc3eb76` |
| `.agents/workflows/TASK-LIFECYCLE.md` | `f1b61fac1eac0e3731a1c4bab43aa6348c0bc8ee80fa8cba3573b411667dd772` |
| `AGENTS.md` | `bb17e9e67448b15c86624715a0f200083ba27078ad2b42de64cae09c88a5e4f7` |
| `docs/implementation/COORDINATION.md` | `42868efa52c4c25323c06ecefe783a539054a699c776ecbad21bf30f609bf2d3` |
| `docs/implementation/harness-v1.1/EXECUTION-CONTRACT.md` | `ABSENT` |
| `docs/implementation/harness-v1.1/HUMAN-INTERVENTION.md` | `ABSENT` |
| `docs/implementation/harness-v1.1/TASK-CLI.md` | `ABSENT` |
| `tools/tasks/cli.mjs` | `38d9548a8a3605a0b753adbc1560c6eb93c8c91bad9f3dc5804ed555cc6a1e0d` |

## Human gates before a versioned activation commit

1. **Human-confirmed in conversation:** independent H11-05b acceptance, repository `efuentesamin/restaurant-assistant`, logical target `refs/heads/dev`, observation `refs/remotes/origin/dev`, and reviewed policy digest/scope. A preparation-only commit and Draft PR to `dev` are separately authorized. This does not supply reviewer artifacts or establish remote freshness; the later activation commit remains a separate reviewed change.
2. Refresh and verify the remote authority/observed SHA **separately** before migration/reconciliation; rerun target-pinned checks if SHA changes. The staged MANUAL/runbook examples still default to local observation and would require reviewed, authorized updates for the confirmed choice.
3. Scheduling is **human-confirmed frozen**. Human will provide the verified inventory and positive cessation of **all** workers/agents/old CLI copies and open GitHub PRs; do not treat the freeze, local clean worktrees, absence of lock or remote URL as cessation or PR closure. These gates remain open for the activation PR and migration.
4. The human **confirmed the exact future 23-destination overlay scope** (including `tools/tasks/cli.mjs`, active `.agents/**`, `AGENTS.md` and coordination docs) and separate policy destination/digest, **but instructed a preparation-only first PR**. Current `dev` preimage still fails. After human merge of that PR, refresh target/observation, verify every preimage, and separately review the activation PR; do not replace an active entrypoint while writer/PR cessation is unknown. This report does not authorize operational migration or merge.
5. After a separately authorized, reviewed, versioned installation on target, inspect PRs and observed refs again, back up original bytes, explicitly authorize dry-run then actual migration, perform independent current-target historical audits (including exact human UX visual approval), verify retained gates/dependencies and separately authorize resuming scheduling. Human alone approves final PR, merge, migration and resume.
