# Illustrative pattern

This fragment is intentionally incomplete and is not a new contract. Names, imports, types and APIs must be adapted to the repository. Do not copy it blindly.

```ts
// package.json excerpt (names illustrative)
// { "name": "@restaurant-platform/orders-domain", "exports": { ".": "./src/index.ts" },
//   "nx": { "tags": ["scope:orders", "type:domain"] } }
export { Order } from './order'; // internal layer entry, not cross-context API
```
