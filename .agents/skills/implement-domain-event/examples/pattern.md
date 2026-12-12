# Illustrative pattern

This fragment is intentionally incomplete and is not a new contract. Names, imports, types and APIs must be adapted to the repository. Do not copy it blindly.

```ts
while (pending.length > 0) {
  const event = pending.shift()!; // queue checked above
  for (const handler of registry.handlersFor(event)) await handler(event);
  pending.push(...trackedAggregates.pullEvents());
}
```
