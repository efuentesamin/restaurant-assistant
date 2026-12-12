# Illustrative pattern

This fragment is intentionally incomplete and is not a new contract. Names, imports, types and APIs must be adapted to the repository. Do not copy it blindly.

```ts
class Order {
  private status: 'PENDING_ACCEPTANCE' | 'ACCEPTED' = 'PENDING_ACCEPTANCE';
  private events: object[] = [];
  accept(at: Date) {
    if (this.status !== 'PENDING_ACCEPTANCE') throw new Error('Invalid transition');
    this.status = 'ACCEPTED';
    this.events.push({ type: 'OrderAccepted', at });
  }
} // Simplified; real acceptance also checks pending revision and authorization.
```
