# Illustrative pattern

This fragment is intentionally incomplete and is not a new contract. Names, imports, types and APIs must be adapted to the repository. Do not copy it blindly.

```ts
const operation = await store.claimDue(processId);
if (!operation) return;
const outcome = await billing.reserve(operation.request, operation.operationId);
await store.recordOutcome(operation.id, operation.generation, outcome);
// On ambiguous failure reconcile by operationId before retry/release.
```
