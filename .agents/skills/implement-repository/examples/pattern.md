# Illustrative pattern

This fragment is intentionally incomplete and is not a new contract. Names, imports, types and APIs must be adapted to the repository. Do not copy it blindly.

```ts
const result = await client.query(
  'UPDATE orders.orders SET status=$1, version=version+1 WHERE organization_id=$2 AND id=$3 AND version=$4',
  [status, organizationId, id, expectedVersion],
);
if (result.rowCount !== 1) throw new ConcurrencyConflict();
```
