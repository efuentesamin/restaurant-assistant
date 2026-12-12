# Illustrative pattern

This fragment is intentionally incomplete and is not a new contract. Names, imports, types and APIs must be adapted to the repository. Do not copy it blindly.

```ts
try {
  return mapResponse(await provider.send(request, { signal: AbortSignal.timeout(5000) }));
} catch (error) {
  throw classifyProviderFailure(error); // timeout may mean UNKNOWN, not safe retry
}
```
