# Illustrative pattern

This fragment is intentionally incomplete and is not a new contract. Names, imports, types and APIs must be adapted to the repository. Do not copy it blindly.

```ts
socket.on('notification.changed', () => {
  void queryClient.invalidateQueries({ queryKey: ['notifications', organizationId] });
});
// Server derives authorized room from trusted scope; REST recovers missed events.
```
