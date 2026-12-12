# Illustrative pattern

This fragment is intentionally incomplete and is not a new contract. Names, imports, types and APIs must be adapted to the repository. Do not copy it blindly.

```ts
const claim = await store.claim(job.data.operationId);
if (!claim) return;
try { await execute(claim); }
catch (error) { await store.recordFailure(claim, classify(error)); throw error; }
// Configure a single retry authority; do not multiply PG and BullMQ attempts.
```
