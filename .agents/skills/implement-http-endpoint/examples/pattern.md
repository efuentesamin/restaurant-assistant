# Illustrative pattern

This fragment is intentionally incomplete and is not a new contract. Names, imports, types and APIs must be adapted to the repository. Do not copy it blindly.

```ts
router.post('/orders/:id/accept', async (req, res) => {
  const { id } = paramsSchema.parse(req.params);
  const result = await orders.accept({ orderId: id }, trustedScope(req));
  res.status(200).json(result);
}); // Express 5 propagates rejected promises.
```
