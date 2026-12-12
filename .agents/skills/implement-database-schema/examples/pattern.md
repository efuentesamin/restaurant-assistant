# Illustrative pattern

This fragment is intentionally incomplete and is not a new contract. Names, imports, types and APIs must be adapted to the repository. Do not copy it blindly.

```sql
-- Illustrative tenant policy; use actual schema/table and role.
ALTER TABLE orders.carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders.carts FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON orders.carts
USING (organization_id = NULLIF(current_setting('app.organization_id', true), '')::uuid)
WITH CHECK (organization_id = NULLIF(current_setting('app.organization_id', true), '')::uuid);
```
