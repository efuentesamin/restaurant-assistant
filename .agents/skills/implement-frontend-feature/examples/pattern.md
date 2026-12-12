# Illustrative pattern

This fragment is intentionally incomplete and is not a new contract. Names, imports, types and APIs must be adapted to the repository. Do not copy it blindly.

```ts
const query = useQuery({
  queryKey: ['orders', organizationId, locationId],
  queryFn: () => api.listOrders({ locationId }),
});
// Clear or segregate cached data on identity/tenant change.
```
