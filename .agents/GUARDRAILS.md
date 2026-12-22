# Automated guardrails

Read only the relevant sections. These checks complement, not replace, AGENTS.md and approved design. If a proposed convention conflicts with existing code or documentation, report it before activation; do not silently rename packages or weaken rules.

## Static architecture

Run `bun run architecture:check` after installation (or `node tools/architecture/check.mjs`). Run `bun run architecture:test` when changing the checker. Nonzero exit blocks completion. Use Nx lint, typecheck, tests and build on affected projects, with correct base/head; inspect targets first. Run `bunx oxfmt --check` and report missing targets. Use no-cache runs for acceptance where evidence requires fresh execution.

The checker assumes one package per layer under `libs/<context>/<layer>` and package.json metadata. Context layers use `scope:<context>` and `type:<layer>`; shared packages use `scope:shared` and `type:shared` (proposed convention). `libs/ui` and `libs/api-client` use their corresponding scope/type. App packages are discovered under apps; their existing tags are not changed. No empty modules are required.

Domain and public API may use the pure shared kernel; application may use local domain/public contracts and shared application abstractions; infrastructure may use local application/domain and other contexts' public contracts; composition wires local layers. Frontends use serializable public contracts, UI and API client. Shared never imports business contexts. No cross-project relative/deep imports or cycles. E2E projects should exercise apps over public transport, not import app internals.

## Nx / Oxlint activation

Inspect installed Nx/Oxlint versions and existing configs. Keep the existing plugin and use its supported boundary rule configuration. Generate explicit scope/layer constraints only after confirming tag semantics; constraints with multiple matching source tags are intersections, not alternatives. Do not use a broad wildcard to bypass cross-context restrictions. Verify a permitted local import, a permitted consumer adapter -> provider public API, a forbidden cross-context internal import, a forbidden domain -> infrastructure import and a forbidden app -> app import. Run actual lint on temporary fixtures and remove them. A passing empty workspace is not evidence that boundary enforcement works. The standalone checker remains active even if the plugin cannot enforce every rule. Inspect `bunx nx graph` for project edges not represented by source imports.

## Behavioral gates (activate with relevant components)

| Area | Required evidence |
|---|---|
| Domain | Valid and invalid transitions; invariants; emitted events; no side effects |
| UoW | Commit/rollback; nested caught failure marks rollback-only; ALS concurrent isolation; same client; identity map; deferred writes |
| PostgreSQL | Optimistic conflict; selective locks; RLS non-owner/no bypass, tenant A/B/no scope, WITH CHECK and pooled reuse; context roles |
| Migrations | Fresh database and upgrade from previous schema; second migration run; constraints and indexes; no cross-context FK |
| Messaging | Atomic outbox/inbox; concurrent duplicate; crash after consumer commit before ACK; fan-out; Redis loss recovery; bounded retry and durable dead letter |
| Billing | Atomic all-policy reservation; concurrent quota exhaustion; reconciliation; window boundary; semantic dedup |
| Orders | Quote expiry/revalidation; exact confirmation; sequence rollback; payment/fulfillment invariants |
| Conversations | Control generation; stale permit rejection; in-flight reconciliation; lease/fencing |
| Agents | Checkpoint resume; tool authorization and idempotency; sandbox isolation |
| HTTP/UI | Invalid inputs; authorization; tenant isolation; error mapping; relevant component and E2E flows |

Use Vitest and existing integration infrastructure. Test real PostgreSQL/Redis semantics when required; mocks are not substitutes. Isolate databases/Redis namespaces per worktree. Missing service or credentials = BLOCKED, not PASS. No production data or secrets.

## Review-only gates

Check consumer-owned ports, DTO-only public exports, allowed context-map dependencies, no cross-context SQL/transactions, no external IO inside UoW, no direct LLM DB access, durable semantic idempotency, trusted tenant scope, error redaction and preservation of approved business rules. Review migrations and SQL manually for schema ownership. Never infer these guarantees from a green static check.

## Limitations

The checker is a first-pass AST guardrail, not a security boundary. It does not inspect package dependency declarations, arbitrary computed imports beyond direct import/require, SQL strings, exported DTO shapes, transitive external packages, Nx implicit edges or every tsconfig alias. Its external dependency restrictions are a targeted denylist, not proof of purity. It assumes package-based workspace layout; adapt explicitly if actual scaffold differs. Context-map call direction is reviewed separately because the graph describes calls, not necessarily imports. Do not disable checks or add broad exceptions; record narrow approved exceptions with rationale and regression fixtures.

## Completion

Report exact commands, exit codes, affected projects, skipped/blocked checks and remaining review findings. An implemented task cannot become COMPLETED until required checks pass on the integrated target under the integration workflow.

## Frontend-specific gates
For relevant UI changes follow [FRONTEND-GUARDRAILS.md](FRONTEND-GUARDRAILS.md). Backend-only work has no visual gate.

## Git Quality Hooks

- All developers and coding agents must use the repository's versioned Git hooks.
- Pre-commit runs staged lint autofixes and formatting.
- Pre-merge-commit applies the same staged checks.
- Pre-push runs architecture checks, type checking and configured tests.
- Never bypass hooks using `--no-verify` or disable hook configuration.
- Review automatic changes introduced by hooks.
- Hook failures must be resolved before proceeding.
- Passing Git hooks does not replace task-specific acceptance criteria or integrated validation.
- CI remains the authoritative quality gate.

## Harness v1.1 evidence gates

Freeze spec, policy, assignment, revision, scope and exact candidate before execution. Required future targets must have approved deterministic bindings before reservation and exist with meaningful nonempty tests at candidate validation. Never pass an empty/missing suite through a successful aggregate Nx command. Review and validation use independent clean exact snapshots. Evidence publishing uses the existing exclusive no-replace publisher outside linked worktrees; hashes bind bytes, not provider/human authenticity. Negative integrated validation retains ownership; repair needs pre-merge independent review, distinct applicable visual approval and human merge authorization. Unknown writers or ambiguous receipts require reconciliation, never takeover.
