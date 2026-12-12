# Illustrative pattern

This fragment is intentionally incomplete and is not a new contract. Names, imports, types and APIs must be adapted to the repository. Do not copy it blindly.

```ts
// Extract a pure mapping without changing serialized contract.
const toDto = (row: Row): OrderDto => ({ id: row.id, total: row.total.toString() });
```
