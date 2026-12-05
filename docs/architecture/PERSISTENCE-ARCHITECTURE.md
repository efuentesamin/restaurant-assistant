# Persistence Architecture — v2.1

Estado: baseline aprobado conceptualmente; detalles sujetos a validación incremental. Las siete decisiones transversales del 28/11/2026 están aprobadas.

## Topología y convenciones
Una base PostgreSQL, doce schemas propietarios, Redis no autoritativo. PostgreSQL 18 y node-postgres (`pg`) aprobados; Drizzle ORM/Kit, Bun package manager y runtime; Node LTS para herramientas y fallback. UUID v7 en aplicación, snake_case SQL/camelCase TS, timestamptz para instantes, date/time para calendario local, IANA timezone por sucursal y organización comercial. Money bigint en unidades menores ISO 4217, JSON string; costes numeric exacto, porcentajes basis points, versiones bigint, estados text+CHECK. JSONB solo para documentos flexibles/versionados, no para ocultar relaciones críticas. HALF_UP no negativos y numeric(30,12) costes; ajustes negativos explícitos.

## Repositorios y UoW
Contratos por agregado, add/save registran cambios explícitamente; queries separadas devuelven DTOs. Data Mapper reconstituye sin eventos; dominio independiente de Drizzle. Una sesión ALS por contexto/transacción; Identity Map por tipo+ID incluye nuevos agregados; ChangeSet consolida INSERT/UPDATE/DELETE. No tracking automático ni flush intermedio genérico. Las consultas por criterios no ven cambios pendientes: repositorios especializados evalúan invariantes con locks y cambios pendientes. Operaciones técnicas inmediatas (locks, contador) dentro de la transacción están permitidas. No Promise.all sobre sesión, no reutilización tras cierre, no savepoints inicialmente. Fallo anidado marca rollbackOnly. No escrituras de otro contexto en sesión; llamadas externas fuera de transacción.

Pipeline: autorización y preparación externa → abrir transacción → contexto RLS → handler → drenar eventos internos con límite de ciclos → validar postcondiciones → flush ordenado → outbox/audit → commit → resultado. Fallo descarta sesión y objetos; nunca publicar antes de commit. No descartar eventos de cambios consolidados sin evaluar semántica. Repositorio persiste root CAS antes de hijos, revisiones/historial append-only; evitar reemplazo masivo de hijos históricos. Cargar agregado coherente mediante consulta única o snapshot consistente cuando varias consultas sean necesarias.

## Concurrencia e integridad
READ COMMITTED por defecto; CAS por id+organization_id+version; conflicto aborta toda transacción. Locks explícitos antes de leer invariantes (Owner, cuotas, contador), orden determinista, reintentos acotados solo para operaciones idempotentes. SERIALIZABLE selectivo. FK internas compuestas por tenant cuando aplique, referencias externas débiles, UNIQUE/CHECK/NOT NULL como defensa física. Índices según consultas, no duplicar índices de constraints. Contador por sucursal y pedido en misma transacción; no reutilizar números confirmados. Carrito activo único mediante índice parcial sobre estado ACTIVE, expiración explícita antes de crear otro; no predicado now().

## Seguridad y migraciones
RLS como defensa adicional, SET LOCAL mediante set_config(..., true) parametrizado en transacción, roles runtime sin ownership/BYPASSRLS, FORCE RLS donde proceda. Denegar contexto ausente. Queries también usan transacción con scope. Roles por contexto candidatos; pool y permisos por validar, roles migración separados. No asumir RLS sustituye autorización de sucursal. Migraciones por contexto, ledger independiente, orquestador de despliegue y revisión SQL; no drizzle push en producción. Expand/contract para cambios incompatibles. Operación fuera del alcance de implementación; RPO 5min/RTO 2h objetivos internos no verificados.

## POC obligatorio
Drizzle/pg real: rollback multi-tabla, nested rollbackOnly, identity map, CAS concurrente, locks y contador sin saltos, RLS sin fuga de pool, outbox/audit atómicos, coherencia de carga, errores SQL y reintentos. Better Auth y migraciones independientes requieren validación adicional. No código compilado ni pruebas ejecutadas.

Ver ../persistence/DATABASE-CONVENTIONS.md y ../integration/MESSAGING-INFRASTRUCTURE.md para decisiones posteriores.


## Ejemplo ilustrativo (v3.1)

### Pipeline transaccional
```mermaid
sequenceDiagram
  participant C as Command bus
  participant U as UoW / ALS
  participant H as Handler
  participant D as Domain events
  participant P as PostgreSQL
  C->>U: run(context, command)
  U->>P: BEGIN + tenant scope
  U->>H: execute
  H->>U: registrar cambios explícitos
  H->>D: registrar eventos
  U->>D: drenar FIFO hasta agotar
  D->>U: cambios adicionales
  U->>P: flush + outbox + audit
  alt éxito y no rollbackOnly
    U->>P: COMMIT
  else error
    U->>P: ROLLBACK
  end
```
### Esqueleto conceptual de UoW
```ts
async function run<T>(ctx: Context, work: () => Promise<T>): Promise<T> {
  const current = storage.getStore();
  if (current) {
    assertSameContext(current, ctx);
    try { return await work(); }
    catch (error) { current.rollbackOnly = true; throw error; }
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query("SELECT set_config('app.organization_id', $1, true)", [ctx.organizationId]);
    const session = createSession(client, ctx);
    return await storage.run(session, async () => {
      const result = await work();
      await session.drainDomainEvents();
      session.assertCommittable();
      await session.flush();
      await session.persistOutboxAndAudit();
      session.assertCommittable();
      await client.query('COMMIT');
      return result;
    });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
}
```
Pseudocódigo TypeScript: helpers no implementados. La versión real debe invalidar sesión al salir, descartar conexiones dañadas, tratar commit ambiguo y limitar ciclos. No ejecutar IO externo dentro del UoW.

### CAS y RLS (SQL ilustrativo)
```sql
UPDATE orders.orders SET version = version + 1
WHERE id = $1 AND organization_id = $2 AND version = $3
RETURNING version;
-- cero filas: conflicto o registro fuera del ámbito

ALTER TABLE orders.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders.orders FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON orders.orders
USING (organization_id = nullif(current_setting('app.organization_id', true), '')::uuid)
WITH CHECK (organization_id = nullif(current_setting('app.organization_id', true), '')::uuid);
```
Rol runtime sin ownership ni BYPASSRLS. Autorización de sucursal adicional. No es una migración completa.


## Ejemplo ilustrativo (v3.1)

### Pipeline transaccional
```mermaid
sequenceDiagram
  participant C as Command bus
  participant U as UoW / ALS
  participant H as Handler
  participant D as Domain events
  participant P as PostgreSQL
  C->>U: run(context, command)
  U->>P: BEGIN + tenant scope
  U->>H: execute
  H->>U: registrar cambios explícitos
  H->>D: registrar eventos
  U->>D: drenar FIFO hasta agotar
  D->>U: cambios adicionales
  U->>P: flush + outbox + audit
  alt éxito y no rollbackOnly
    U->>P: COMMIT
  else error
    U->>P: ROLLBACK
  end
```
### Esqueleto conceptual de UoW
```ts
async function run<T>(ctx: Context, work: () => Promise<T>): Promise<T> {
  const current = storage.getStore();
  if (current) {
    assertSameContext(current, ctx);
    try { return await work(); }
    catch (error) { current.rollbackOnly = true; throw error; }
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query("SELECT set_config('app.organization_id', $1, true)", [ctx.organizationId]);
    const session = createSession(client, ctx);
    return await storage.run(session, async () => {
      const result = await work();
      await session.drainDomainEvents();
      session.assertCommittable();
      await session.flush();
      await session.persistOutboxAndAudit();
      session.assertCommittable();
      await client.query('COMMIT');
      return result;
    });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
}
```
Pseudocódigo TypeScript: helpers no implementados. La versión real debe invalidar sesión al salir, descartar conexiones dañadas, tratar commit ambiguo y limitar ciclos. No ejecutar IO externo dentro del UoW.

### CAS y RLS (SQL ilustrativo)
```sql
UPDATE orders.orders SET version = version + 1
WHERE id = $1 AND organization_id = $2 AND version = $3
RETURNING version;
-- cero filas: conflicto o registro fuera del ámbito

ALTER TABLE orders.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders.orders FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON orders.orders
USING (organization_id = nullif(current_setting('app.organization_id', true), '')::uuid)
WITH CHECK (organization_id = nullif(current_setting('app.organization_id', true), '')::uuid);
```
Rol runtime sin ownership ni BYPASSRLS. Autorización de sucursal adicional. No es una migración completa.
