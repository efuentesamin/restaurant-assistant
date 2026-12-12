# Illustrative pattern

This fragment is intentionally incomplete and is not a new contract. Names, imports, types and APIs must be adapted to the repository. Do not copy it blindly.

```ts
// composition/create-module.ts (illustrative)
export function createModule(deps: ModuleDependencies): ModulePublicApi {
  const handler = new RegisterHandler(deps.repository, deps.clock);
  return { register: input => deps.commands.execute(handler, input) };
}
```
