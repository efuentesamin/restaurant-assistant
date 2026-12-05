# Convenciones aprobadas
PostgreSQL 18, pg, Drizzle ORM/Kit; UUID v7 generado en aplicación, branded IDs y validación runtime. PK UUID; claves compuestas tenant para FK internas; RESTRICT/NO ACTION por defecto, CASCADE selectivo. No FK, joins ni transacciones entre contextos. Schemas propietarios, platform_audit, platform_migrations, extensions; agent_checkpoints sujeto a POC. Clasificar tablas GLOBAL, TENANT, MIXED_SCOPE, PLATFORM_PRIVATE, TECHNICAL. Tenant obligatorio en tablas tenant; mixed scope explícito. RLS transaction-local y autorización de sucursal independiente. Workers descubren trabajo con privilegios limitados y ejecutan bajo scope tenant. Admin mediante operaciones específicas auditadas. Roles por contexto sujetos a POC.
Money bigint unidades menores ISO 4217, numeric(30,12) costes, basis points, versiones bigint; JSON strings decimales para bigint/numeric; codecs compartidos. HALF_UP no negativos; ajustes negativos requieren regla explícita. Precios finales del restaurante, sin motor fiscal ni emisión fiscal MVP. timestamptz, date/time local, IANA timezone, intervalos semiabiertos. Clock inyectable; reloj PG para coordinación técnica. Estados text CHECK, JSONB versionado selectivo. No deleted_at universal. Identidades históricas no reutilizables, incluidos SKU y códigos de sucursal.
READ COMMITTED por defecto, SERIALIZABLE selectivo; CAS y locks ordenados. Timeouts iniciales lock 2s, statement 10s, idle in transaction 15s, reintentos deadlock hasta 3 si idempotente. Leases token/generación/expiración; fencing local no revierte efectos externos. Migraciones independientes, SQL explícito para RLS, FK diferibles, exclusion constraints y triggers selectivos. Expand-contract; sin push en producción. Crear tablas por vertical slice. Cierre y privacidad mediante PM específicos; retención legal pendiente. Sin particionamiento inicial.


## Ejemplo ilustrativo (v3.1)

```ts
// 25.000 COP, expresado en unidades menores ISO 4217.
const subtotal = 2_500_000n;
const basisPoints = 1000n; // 10 %
const discount = (subtotal * basisPoints + 5000n) / 10000n;
const total = subtotal - discount;
const dto = { currency: 'COP', amountMinor: total.toString() };
```
Resultado: 2250000 unidades menores. HALF_UP para importes no negativos; validar límites del descuento y tratar ajustes negativos explícitamente.
