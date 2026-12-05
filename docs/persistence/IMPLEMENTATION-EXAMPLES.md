# Ejemplos físicos PostgreSQL y Drizzle

## Factory de schema y FK tenant

```ts
import { pgSchema, uuid, text, bigint, unique, foreignKey } from 'drizzle-orm/pg-core';

export function createRestaurantSchema(schemaName = 'restaurants') {
  const schema = pgSchema(schemaName);
  const restaurants = schema.table('restaurants', {
    id: uuid('id').primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    name: text('name').notNull(),
    version: bigint('version', { mode: 'bigint' }).notNull().default(0n),
  }, t => [unique().on(t.organizationId, t.id)]);
  const locations = schema.table('locations', {
    id: uuid('id').primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    restaurantId: uuid('restaurant_id').notNull(),
    code: text('code').notNull(),
  }, t => [
    unique().on(t.organizationId, t.id),
    unique().on(t.organizationId, t.restaurantId, t.code),
    foreignKey({ columns: [t.organizationId, t.restaurantId],
      foreignColumns: [restaurants.organizationId, restaurants.id] }),
  ]);
  return { restaurants, locations };
}
```
Fragmento reducido, no definición completa de las tablas.

## RLS fail closed

```sql
ALTER TABLE restaurants.locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE restaurants.locations FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON restaurants.locations
USING (organization_id = NULLIF(current_setting('app.organization_id', true), '')::uuid)
WITH CHECK (organization_id = NULLIF(current_setting('app.organization_id', true), '')::uuid);
```

```ts
await client.query('BEGIN');
try {
  await client.query("SELECT set_config('app.organization_id', $1, true)", [organizationId]);
  // Todas las consultas del UoW utilizan client.
  await client.query('COMMIT');
} catch (error) {
  await client.query('ROLLBACK');
  throw error;
}
```
Rol de aplicación sin BYPASSRLS ni propiedad; validar UUID antes de establecer contexto. Liberar cliente en finally en el UoW propietario.

## Numeración de pedidos

```sql
INSERT INTO orders.location_order_sequences (id, organization_id, location_id, last_number)
VALUES ($1, $2, $3, 1)
ON CONFLICT (organization_id, location_id)
DO UPDATE SET last_number = location_order_sequences.last_number + 1
RETURNING last_number;
```
Misma transacción que Order; rollback revierte incremento.

## Concurrencia optimista

```sql
UPDATE orders.orders SET status = $1, version = version + 1
WHERE organization_id = $2 AND id = $3 AND version = $4
RETURNING version;
```
Cero filas implica conflicto o recurso no visible; no revelar existencia de otro tenant.

## Períodos comerciales

```sql
ALTER TABLE billing.subscription_periods ADD CONSTRAINT no_period_overlap
EXCLUDE USING gist (subscription_id WITH =,
  tstzrange(starts_at, ends_at, '[)') WITH &&)
WHERE (status <> 'CANCELLED');
```
Requiere btree_gist disponible en search_path de migración.

## Índices parciales y deduplicación

```sql
CREATE UNIQUE INDEX active_cart_per_conversation ON orders.carts
(organization_id, conversation_id)
WHERE status = 'ACTIVE' AND conversation_id IS NOT NULL;
CREATE UNIQUE INDEX notification_semantic_key ON notifications.notifications
(organization_id, semantic_key) NULLS NOT DISTINCT;
```

## Inmutabilidad selectiva

```sql
CREATE FUNCTION billing.reject_version_mutation() RETURNS trigger
LANGUAGE plpgsql AS $$ BEGIN
  RAISE EXCEPTION 'Published version is immutable';
END; $$;
CREATE TRIGGER immutable_plan_version BEFORE UPDATE OR DELETE ON billing.plan_versions
FOR EACH ROW EXECUTE FUNCTION billing.reject_version_mutation();
```
Aplicar únicamente a versiones publicadas, no a borradores. Definir procedimiento privilegiado de privacidad/retención cuando corresponda.

## Claim de outbox

```sql
WITH candidates AS (
 SELECT id FROM orders.outbox_deliveries
 WHERE status IN ('PENDING','RETRY_WAIT') AND next_attempt_at <= now()
 ORDER BY next_attempt_at, id FOR UPDATE SKIP LOCKED LIMIT 50
)
UPDATE orders.outbox_deliveries d SET status='CLAIMED',
 lease_token=$1, lease_expires_at=now()+interval '30 seconds',
 dispatch_generation=dispatch_generation+1
FROM candidates c WHERE d.id=c.id RETURNING d.*;
```
Ejemplo de claim; inicializar next_attempt_at al crear entrega, recuperar leases vencidos por separado y validar token/generación en ACK. Descubrimiento técnico restringido; publicar Redis fuera de transacción.
