# Illustrative pattern

This fragment is intentionally incomplete and is not a new contract. Names, imports, types and APIs must be adapted to the repository. Do not copy it blindly.

```ts
const input = toolSchema.parse(rawInput);
return ordersApi.execute({ ...input, operationId: execution.operationId }, execution.trustedScope);
// Authority must be enforced by the application operation, not just the tool.
```
