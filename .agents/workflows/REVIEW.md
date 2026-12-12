# Review a candidate

Read task spec, acceptance criteria, relevant approved docs and candidate diff against the stated baseline. Review only the requested scope, but flag material adjacent risks. Load review-implementation, review-architecture and relevant specialist skills. Review is read-only unless fixes are explicitly requested.

Check behavior and invariants, public contracts, module boundaries, tenant authorization/RLS, transaction atomicity, concurrency, event idempotency, migration compatibility, error handling, secrets/PII and test adequacy as applicable. Verify tests actually exercise claimed cases. Run permitted relevant checks and distinguish observed failures from inferred risks.

Use REVIEW-REPORT. Findings first, with severity, file/line, evidence, impact and actionable correction. BLOCKER: security/data integrity or acceptance failure; HIGH: material regression or architecture violation; MEDIUM: meaningful risk; LOW: minor issue. Do not invent findings. If no findings, state scope and residual untested areas. Approval is not integration or completion. Return changes to implementer when blocking findings remain.
