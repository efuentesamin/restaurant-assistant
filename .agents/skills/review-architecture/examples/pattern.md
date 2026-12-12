# Illustrative pattern

This fragment is intentionally incomplete and is not a new contract. Names, imports, types and APIs must be adapted to the repository. Do not copy it blindly.

```ts
// Review fixture: should be rejected by actual boundary enforcement.
// orders/domain -> catalog/infrastructure (forbidden)
// orders/infrastructure -> catalog/public-api (allowed if context map permits)
```
