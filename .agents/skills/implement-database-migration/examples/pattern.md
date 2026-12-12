# Illustrative pattern

This fragment is intentionally incomplete and is not a new contract. Names, imports, types and APIs must be adapted to the repository. Do not copy it blindly.

```sql
-- Example additive migration, not a prescribed new column.
ALTER TABLE orders.orders ADD COLUMN example_note text;
-- Backfill and tighten constraints in later approved steps if required.
```
