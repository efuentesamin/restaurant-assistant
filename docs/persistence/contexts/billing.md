# Billing — especificación física v3.2

Especificación de implementación reconstruida: las reglas de negocio provienen del diseño aprobado; nombres normalizados, columnas auxiliares, tipos y defaults concretos son propuestas a validar en el vertical slice. No es una migración ejecutada.

Plan versions inmutables dominio/triggers selectivos; métricas/capacidades registro versionado código+PG. Una suscripción org, asignaciones durables de recursos y reservas lock suscripción. Ventanas diaria/mensual calendario, ciclo, intervalo anclado, lifetime; no móviles. Períodos independientes exclusion constraint btree_gist; conservar día original anclaje mensual. Upgrade inmediato obligación adicional manual, downgrade siguiente ciclo. Ledger identidad semántica y ajustes append-only, movimientos contadores append-only. Locks ordenados contadores y configuración compartido/exclusivo. Timestamp comercial inicio final autorizado. Reserva IA conservadora por llamada, liquidar real. Capacidad base primero, grants por expiración, paquetes mensuales/ciclo. Overrides tipados temporales sin conflicto. Gracia 72h configurable por política, no general. Entitlements dinámicos, restricciones materializadas, cache no autoritativa. Vencimiento derivado saldo/fecha. Pagos SaaS parciales append-only sin sobrepago; renovación idempotente obligación inicio. Tarifas proveedor versionadas numeric(30,12), revisiones sin doble contabilizar. Tablas candidatas plans, plan_versions, plan_policies, subscriptions, subscription_periods, resource_allocations, quota_counters, usage_reservations, usage_ledger, quota_counter_movements, capacity_grants, commercial_overrides, billing_statements, billing_payment_movements, provider_rates, provider_cost_facts. Cancelar pedido no devuelve cuota automáticamente.

## Inventario detallado

### `plans`

Catálogo global. **Clasificación:** GLOBAL.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `code` | `text` | No | — |
| `name` | `text` | No | — |
| `status` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE: `code`.

**Acceso:** Sin RLS tenant; acceso restringido por rol propietario del contexto.

### `plan_versions`

Versión inmutable. **Clasificación:** GLOBAL.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `plan_id` | `uuid` | No | — |
| `revision` | `integer` | No | — |
| `currency` | `char(3)` | No | — |
| `price` | `bigint` | No | — |
| `published_at` | `timestamptz` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- FK `plan_id` → `plans.id`; NO ACTION. 
- UNIQUE: `plan_id,revision`.

**Acceso:** Sin RLS tenant; acceso restringido por rol propietario del contexto.

### `plan_capabilities`

Capacidad incluida. **Clasificación:** GLOBAL.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `plan_version_id` | `uuid` | No | — |
| `capability` | `text` | No | — |
| `enabled` | `boolean` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- FK `plan_version_id` → `plan_versions.id`; NO ACTION. 
- UNIQUE: `plan_version_id,capability`.

**Acceso:** Sin RLS tenant; acceso restringido por rol propietario del contexto.

### `plan_resource_limits`

Límite de ocupación. **Clasificación:** GLOBAL.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `plan_version_id` | `uuid` | No | — |
| `resource` | `text` | No | — |
| `maximum` | `bigint` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- FK `plan_version_id` → `plan_versions.id`; NO ACTION. 
- UNIQUE: `plan_version_id,resource`.
- CHECK: `maximum >= 0`.

**Acceso:** Sin RLS tenant; acceso restringido por rol propietario del contexto.

### `plan_quota_policies`

Política de cuota. **Clasificación:** GLOBAL.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `plan_version_id` | `uuid` | No | — |
| `policy_key` | `text` | No | — |
| `metric` | `text` | No | — |
| `scope` | `text` | No | — |
| `window_kind` | `text` | No | — |
| `maximum` | `bigint` | No | — |
| `configuration` | `jsonb` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- FK `plan_version_id` → `plan_versions.id`; NO ACTION. 
- UNIQUE: `plan_version_id,policy_key`.
- CHECK: `maximum >= 0`.

**Acceso:** Sin RLS tenant; acceso restringido por rol propietario del contexto.

### `quota_policy_capabilities`

Capacidades afectadas. **Clasificación:** GLOBAL.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `policy_id` | `uuid` | No | — |
| `capability` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- FK `policy_id` → `plan_quota_policies.id`; NO ACTION. 
- UNIQUE: `policy_id,capability`.

**Acceso:** Sin RLS tenant; acceso restringido por rol propietario del contexto.

### `subscriptions`

Suscripción organización. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `plan_version_id` | `uuid` | No | — |
| `status` | `text` | No | — |
| `timezone` | `text` | No | — |
| `anchor_day` | `integer` | No | — |
| `version` | `bigint` | No | 0 |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `plan_version_id` → `plan_versions.id`; NO ACTION. 
- UNIQUE: `organization_id`.
- CHECK enum: `status:PENDING_ACTIVATION,TRIALING,ACTIVE,PAST_DUE,SUSPENDED,CANCELLED`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `resource_allocations`

Ocupación durable. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `subscription_id` | `uuid` | No | — |
| `resource` | `text` | No | — |
| `resource_id` | `uuid` | No | — |
| `status` | `text` | No | — |
| `expires_at` | `timestamptz` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `subscription_id` → `subscriptions.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,subscription_id,resource,resource_id`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `subscription_periods`

Período comercial. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `subscription_id` | `uuid` | No | — |
| `starts_at` | `timestamptz` | No | — |
| `ends_at` | `timestamptz` | No | — |
| `status` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `subscription_id` → `subscriptions.id` compuesta con `organization_id`; NO ACTION. 
- CHECK: `ends_at > starts_at`.
- Índice B-tree: `organization_id,subscription_id,starts_at`.
- EXCLUDE USING gist (subscription_id WITH =, tstzrange(starts_at, ends_at, '[)') WITH &&) WHERE (status <> 'CANCELLED'); btree_gist.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `subscription_status_history`

Historial suscripción. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `subscription_id` | `uuid` | No | — |
| `status` | `text` | No | — |
| `occurred_at` | `timestamptz` | No | — |
| `reason` | `text` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `subscription_id` → `subscriptions.id` compuesta con `organization_id`; NO ACTION. 
- Índice B-tree: `organization_id,subscription_id,occurred_at`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `subscription_plan_changes`

Cambio plan. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `subscription_id` | `uuid` | No | — |
| `target_plan_version_id` | `uuid` | No | — |
| `effective_at` | `timestamptz` | No | — |
| `status` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `subscription_id` → `subscriptions.id` compuesta con `organization_id`; NO ACTION. 
- FK `target_plan_version_id` → `plan_versions.id`; NO ACTION. 
- Índice B-tree: `organization_id,subscription_id,effective_at`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `usage_ledger`

Hecho consumo. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `metric` | `text` | No | — |
| `environment` | `text` | No | — |
| `semantic_key` | `text` | No | — |
| `location_id` | `uuid` | Sí | — |
| `quantity` | `numeric(30,12)` | No | — |
| `occurred_at` | `timestamptz` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,metric,environment,semantic_key`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `usage_adjustments`

Corrección append-only. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `usage_id` | `uuid` | No | — |
| `delta` | `numeric(30,12)` | No | — |
| `reason` | `text` | No | — |
| `actor_id` | `uuid` | No | — |
| `operation_id` | `uuid` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `usage_id` → `usage_ledger.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,operation_id`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `quota_counters`

Contador ventana. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `subscription_id` | `uuid` | No | — |
| `policy_key` | `text` | No | — |
| `scope` | `text` | No | — |
| `scope_ref` | `uuid` | No | — |
| `window_key` | `text` | No | — |
| `window_start` | `timestamptz` | Sí | — |
| `window_end` | `timestamptz` | Sí | — |
| `reserved` | `numeric(30,12)` | No | 0 |
| `consumed` | `numeric(30,12)` | No | 0 |
| `version` | `bigint` | No | 0 |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `subscription_id` → `subscriptions.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,subscription_id,policy_key,scope,scope_ref,window_key`.
- CHECK: `reserved >= 0 AND consumed >= 0`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `usage_reservations`

Reserva atómica. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `subscription_id` | `uuid` | No | — |
| `operation_id` | `uuid` | No | — |
| `metric` | `text` | No | — |
| `quantity` | `numeric(30,12)` | No | — |
| `status` | `text` | No | — |
| `expires_at` | `timestamptz` | No | — |
| `commercial_at` | `timestamptz` | Sí | — |
| `owner_process_id` | `uuid` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `subscription_id` → `subscriptions.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,operation_id`.
- CHECK enum: `status:RESERVED,COMMITTED,RELEASED,EXPIRED`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `usage_reservation_allocations`

Reserva por contador. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `reservation_id` | `uuid` | No | — |
| `counter_id` | `uuid` | No | — |
| `quantity` | `numeric(30,12)` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `reservation_id` → `usage_reservations.id` compuesta con `organization_id`; NO ACTION. 
- FK `counter_id` → `quota_counters.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,reservation_id,counter_id`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `usage_counter_movements`

Historial contador. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `counter_id` | `uuid` | No | — |
| `operation_key` | `text` | No | — |
| `reserved_delta` | `numeric(30,12)` | No | — |
| `consumed_delta` | `numeric(30,12)` | No | — |
| `occurred_at` | `timestamptz` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `counter_id` → `quota_counters.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,counter_id,operation_key`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `capacity_grants`

Concesión adicional. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `subscription_id` | `uuid` | No | — |
| `metric` | `text` | No | — |
| `quantity` | `numeric(30,12)` | No | — |
| `starts_at` | `timestamptz` | No | — |
| `expires_at` | `timestamptz` | No | — |
| `granted_by` | `uuid` | No | — |
| `reason` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `subscription_id` → `subscriptions.id` compuesta con `organization_id`; NO ACTION. 
- CHECK: `quantity > 0 AND expires_at > starts_at`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `capacity_grant_allocations`

Asignación concesión. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `grant_id` | `uuid` | No | — |
| `reservation_id` | `uuid` | No | — |
| `quantity` | `numeric(30,12)` | No | — |
| `status` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `grant_id` → `capacity_grants.id` compuesta con `organization_id`; NO ACTION. 
- FK `reservation_id` → `usage_reservations.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,grant_id,reservation_id`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `subscription_overrides`

Excepción tipada. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `subscription_id` | `uuid` | No | — |
| `override_type` | `text` | No | — |
| `target_key` | `text` | No | — |
| `value` | `jsonb` | No | — |
| `starts_at` | `timestamptz` | No | — |
| `ends_at` | `timestamptz` | No | — |
| `actor_id` | `uuid` | No | — |
| `reason` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `subscription_id` → `subscriptions.id` compuesta con `organization_id`; NO ACTION. 
- CHECK: `ends_at > starts_at`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `plan_grace_policies`

Política gracia. **Clasificación:** GLOBAL.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `plan_version_id` | `uuid` | No | — |
| `policy_key` | `text` | No | — |
| `duration_seconds` | `integer` | No | — |
| `capability` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- FK `plan_version_id` → `plan_versions.id`; NO ACTION. 
- UNIQUE: `plan_version_id,policy_key`.

**Acceso:** Sin RLS tenant; acceso restringido por rol propietario del contexto.

### `grace_periods`

Gracia efectiva. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `subscription_id` | `uuid` | No | — |
| `policy_key` | `text` | No | — |
| `starts_at` | `timestamptz` | No | — |
| `ends_at` | `timestamptz` | No | — |
| `status` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `subscription_id` → `subscriptions.id` compuesta con `organization_id`; NO ACTION. 
- CHECK: `ends_at > starts_at`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `capability_restrictions`

Restricción materializada. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `subscription_id` | `uuid` | No | — |
| `capability` | `text` | No | — |
| `reason_key` | `text` | No | — |
| `starts_at` | `timestamptz` | No | — |
| `released_at` | `timestamptz` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `subscription_id` → `subscriptions.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE parcial: `organization_id,subscription_id,capability,reason_key:released_at IS NULL`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `billing_statements`

Obligación interna. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `subscription_id` | `uuid` | No | — |
| `period_id` | `uuid` | Sí | — |
| `semantic_key` | `text` | No | — |
| `currency` | `char(3)` | No | — |
| `total` | `bigint` | No | — |
| `due_at` | `timestamptz` | No | — |
| `status` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `subscription_id` → `subscriptions.id` compuesta con `organization_id`; NO ACTION. 
- FK `period_id` → `subscription_periods.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,semantic_key`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `billing_statement_items`

Detalle obligación. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `statement_id` | `uuid` | No | — |
| `description` | `text` | No | — |
| `amount` | `bigint` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `statement_id` → `billing_statements.id` compuesta con `organization_id`; NO ACTION. 
- Índice B-tree: `organization_id,statement_id`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `subscription_payments`

Pago SaaS. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `statement_id` | `uuid` | No | — |
| `currency` | `char(3)` | No | — |
| `amount` | `bigint` | No | — |
| `received_at` | `timestamptz` | No | — |
| `operation_id` | `uuid` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `statement_id` → `billing_statements.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,operation_id`.
- CHECK: `amount > 0`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `subscription_payment_movements`

Corrección pago. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `payment_id` | `uuid` | No | — |
| `kind` | `text` | No | — |
| `amount` | `bigint` | No | — |
| `operation_id` | `uuid` | No | — |
| `reason` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `payment_id` → `subscription_payments.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,operation_id`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `provider_tariff_versions`

Tarifa global privada. **Clasificación:** PLATFORM_PRIVATE.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `provider` | `text` | No | — |
| `metric` | `text` | No | — |
| `currency` | `char(3)` | No | — |
| `rate` | `numeric(30,12)` | No | — |
| `starts_at` | `timestamptz` | No | — |
| `ends_at` | `timestamptz` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- Índice B-tree: `provider,metric,starts_at`.

**Acceso:** Acceso exclusivo a roles técnicos/plataforma autorizados; aplicar RLS si existe tenant.

### `provider_cost_records`

Coste técnico privado. **Clasificación:** PLATFORM_PRIVATE.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `semantic_key` | `text` | No | — |
| `provider` | `text` | No | — |
| `metric` | `text` | No | — |
| `quantity` | `numeric(30,12)` | No | — |
| `cost` | `numeric(30,12)` | No | — |
| `currency` | `char(3)` | No | — |
| `occurred_at` | `timestamptz` | No | — |
| `tariff_id` | `uuid` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `tariff_id` → `provider_tariff_versions.id`; NO ACTION. 
- UNIQUE: `organization_id,semantic_key`.

**Acceso:** Acceso exclusivo a roles técnicos/plataforma autorizados; aplicar RLS si existe tenant.

### `provider_cost_revisions`

Corrección coste. **Clasificación:** PLATFORM_PRIVATE.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `cost_id` | `uuid` | No | — |
| `revision` | `integer` | No | — |
| `corrected_cost` | `numeric(30,12)` | No | — |
| `reason` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `cost_id` → `provider_cost_records.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,cost_id,revision`.

**Acceso:** Acceso exclusivo a roles técnicos/plataforma autorizados; aplicar RLS si existe tenant.

### `usage_reconciliation_runs`

Reconciliación. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `mode` | `text` | No | — |
| `status` | `text` | No | — |
| `result` | `jsonb` | Sí | — |
| `started_at` | `timestamptz` | No | — |
| `finished_at` | `timestamptz` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- Índice B-tree: `organization_id,started_at`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

## Diagrama ER

Relaciones locales principales; no representa referencias débiles entre contextos.
```mermaid
erDiagram
    billing_statement_items {
        uuid id PK
    }
    billing_statements {
        uuid id PK
    }
    capability_restrictions {
        uuid id PK
    }
    capacity_grant_allocations {
        uuid id PK
    }
    capacity_grants {
        uuid id PK
    }
    grace_periods {
        uuid id PK
    }
    plan_capabilities {
        uuid id PK
    }
    plan_grace_policies {
        uuid id PK
    }
    plan_quota_policies {
        uuid id PK
    }
    plan_resource_limits {
        uuid id PK
    }
    plan_versions {
        uuid id PK
    }
    plans {
        uuid id PK
    }
    provider_cost_records {
        uuid id PK
    }
    provider_cost_revisions {
        uuid id PK
    }
    provider_tariff_versions {
        uuid id PK
    }
    quota_counters {
        uuid id PK
    }
    quota_policy_capabilities {
        uuid id PK
    }
    resource_allocations {
        uuid id PK
    }
    subscription_overrides {
        uuid id PK
    }
    subscription_payment_movements {
        uuid id PK
    }
    subscription_payments {
        uuid id PK
    }
    subscription_periods {
        uuid id PK
    }
    subscription_plan_changes {
        uuid id PK
    }
    subscription_status_history {
        uuid id PK
    }
    subscriptions {
        uuid id PK
    }
    usage_adjustments {
        uuid id PK
    }
    usage_counter_movements {
        uuid id PK
    }
    usage_ledger {
        uuid id PK
    }
    usage_reconciliation_runs {
        uuid id PK
    }
    usage_reservation_allocations {
        uuid id PK
    }
    usage_reservations {
        uuid id PK
    }
    plans ||--o{ plan_versions : plan_id
    plan_versions ||--o{ plan_capabilities : plan_version_id
    plan_versions ||--o{ plan_resource_limits : plan_version_id
    plan_versions ||--o{ plan_quota_policies : plan_version_id
    plan_quota_policies ||--o{ quota_policy_capabilities : policy_id
    plan_versions ||--o{ subscriptions : plan_version_id
    subscriptions ||--o{ resource_allocations : subscription_id
    subscriptions ||--o{ subscription_periods : subscription_id
    subscriptions ||--o{ subscription_status_history : subscription_id
    subscriptions ||--o{ subscription_plan_changes : subscription_id
    plan_versions ||--o{ subscription_plan_changes : target_plan_version_id
    usage_ledger ||--o{ usage_adjustments : usage_id
    subscriptions ||--o{ quota_counters : subscription_id
    subscriptions ||--o{ usage_reservations : subscription_id
    usage_reservations ||--o{ usage_reservation_allocations : reservation_id
    quota_counters ||--o{ usage_reservation_allocations : counter_id
    quota_counters ||--o{ usage_counter_movements : counter_id
    subscriptions ||--o{ capacity_grants : subscription_id
    capacity_grants ||--o{ capacity_grant_allocations : grant_id
    usage_reservations ||--o{ capacity_grant_allocations : reservation_id
    subscriptions ||--o{ subscription_overrides : subscription_id
    plan_versions ||--o{ plan_grace_policies : plan_version_id
    subscriptions ||--o{ grace_periods : subscription_id
    subscriptions ||--o{ capability_restrictions : subscription_id
    subscriptions ||--o{ billing_statements : subscription_id
    subscription_periods |o--o{ billing_statements : period_id
    billing_statements ||--o{ billing_statement_items : statement_id
    billing_statements ||--o{ subscription_payments : statement_id
    subscription_payments ||--o{ subscription_payment_movements : payment_id
    provider_tariff_versions |o--o{ provider_cost_records : tariff_id
    provider_cost_records ||--o{ provider_cost_revisions : cost_id
```

## Reglas de implementación

- Aplicar [convenciones](../DATABASE-CONVENTIONS.md).
- UUID externos sin FK entre contextos; validar vía contrato público. Los estados sin CHECK enumerado y estructuras JSONB requieren concretar su contrato en el slice.
- Los índices propuestos no sustituyen EXPLAIN ni pruebas de concurrencia. Inmutabilidad y transiciones requieren dominio y, cuando corresponda, triggers.
