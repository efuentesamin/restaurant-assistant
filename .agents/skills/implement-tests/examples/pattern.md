# Illustrative pattern

This fragment is intentionally incomplete and is not a new contract. Names, imports, types and APIs must be adapted to the repository. Do not copy it blindly.

```ts
it('rolls back when a nested command fails even if caught', async () => {
  await expect(uow.run(scope, async () => {
    try { await nestedFailingCommand(); } catch { /* intentionally caught */ }
  })).rejects.toThrow();
  expect(await readCommittedEffects()).toEqual([]);
});
```
