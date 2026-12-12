# Illustrative pattern

This fragment is intentionally incomplete and is not a new contract. Names, imports, types and APIs must be adapted to the repository. Do not copy it blindly.

```ts
if (!membership.active || membership.organizationId !== resource.organizationId) throw new Forbidden();
if (!policy.allows(membership.assignments, permission, resource)) throw new Forbidden();
```
