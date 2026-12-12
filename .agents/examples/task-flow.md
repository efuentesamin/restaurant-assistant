# Illustrative task flow (not actual project tasks)

A establishes domain primitives; B establishes command infrastructure; C establishes transaction infrastructure; D composes B and C. B and C depend on A. D depends on both B and C.

```mermaid
flowchart LR
 A --> B
 A --> C
 B --> D
 C --> D
```

After A is completed on target, B and C may be assigned to separate agents if their write scopes do not conflict. If both need to edit the root lockfile, coordinate a single owner or serialize that portion. B passing locally does not unlock D. After B and C are integrated and validated, D becomes eligible. If C fails target validation, D stays blocked. No example ID represents a real task or reservation.
