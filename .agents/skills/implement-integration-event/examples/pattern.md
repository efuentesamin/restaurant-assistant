# Illustrative pattern

This fragment is intentionally incomplete and is not a new contract. Names, imports, types and APIs must be adapted to the repository. Do not copy it blindly.

```ts
await consumerUow.run(scope, async () => {
  if (!(await inbox.tryInsert(event.eventId, subscriptionId))) return;
  await handler.handle(event);
});
await producerApi.acknowledge(event.eventId, subscriptionId);
```
