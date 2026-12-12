# Illustrative pattern

This fragment is intentionally incomplete and is not a new contract. Names, imports, types and APIs must be adapted to the repository. Do not copy it blindly.

```ts
return uow.run(scope, async () => {
  const order = await orders.get(command.orderId);
  await permissions.assertCanAccept(scope, order);
  order.accept(clock.now());
  orders.save(order); // register deferred write
  return { orderId: order.id };
});
```
