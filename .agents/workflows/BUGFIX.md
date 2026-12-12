# Fix a defect

1. Capture expected vs observed behavior, reproduction, environment and affected scope. Check approved rules and task dependencies.
2. Reproduce with a minimal failing test when feasible; if not reproducible, report evidence and uncertainty rather than claiming root cause.
3. Trace the cause across relevant boundaries; select matching specialist skills and implement-tests. Do not hide failures with retries, broad catches, disabled RLS or weakened assertions.
4. Apply the smallest correction preserving contracts. If expected behavior conflicts with approved design, request a decision. Do not bundle unrelated refactoring.
5. Run regression and affected checks, including failure, tenant isolation or idempotency cases where relevant. Compare before/after evidence.
6. Report cause, fix, tests and residual risk. Use IMPLEMENTATION lifecycle for tracked tasks; do not silently reopen completed tasks or change their acceptance criteria.
