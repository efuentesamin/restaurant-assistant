# Illustrative pattern

This fragment is intentionally incomplete and is not a new contract. Names, imports, types and APIs must be adapted to the repository. Do not copy it blindly.

```ts
const rows = await reads.list(scope, { after: cursor, limit: Math.min(limit, 100) });
return rows.map(row => ({ id: row.id, total: row.total.toString(), createdAt: row.createdAt.toISOString() }));
```
