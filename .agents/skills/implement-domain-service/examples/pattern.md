# Illustrative pattern

This fragment is intentionally incomplete and is not a new contract. Names, imports, types and APIs must be adapted to the repository. Do not copy it blindly.

```ts
function deliveryFee(subtotalAfterDiscount: bigint, threshold: bigint, fee: bigint): bigint {
  return subtotalAfterDiscount >= threshold ? 0n : fee;
} // Only free-delivery threshold; minimum-order validation is separate.
```
