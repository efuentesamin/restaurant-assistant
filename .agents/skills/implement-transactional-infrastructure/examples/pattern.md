# Illustrative pattern

This fragment is intentionally incomplete and is not a new contract. Names, imports, types and APIs must be adapted to the repository. Do not copy it blindly.

```ts
const active = storage.getStore();
if (active) {
  if (active.context !== context) throw new Error('Cross-context transaction');
  try { return await work(active); }
  catch (error) { active.rollbackOnly = true; throw error; }
}
// Outer owner checks rollbackOnly before flush/commit and always releases client.
```
