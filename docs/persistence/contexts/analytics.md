# Analytics — especificación física v3.2

Especificación de implementación reconstruida: las reglas de negocio provienen del diseño aprobado; nombres normalizados, columnas auxiliares, tipos y defaults concretos son propuestas a validar en el vertical slice. No es una migración ejecutada.

Dimensiones actualizables, snapshots históricos facts. Fecha histórica sucursal para operación, Billing para consumo. Descuento proporcional mayor resto desempate determinista. Ingreso combo, componentes separados. Sesión inicia inbound, actividad conversacional excluye notificaciones automáticas, 60min configurable, reconstrucción selectiva. Respuesta timestamp envío, aceptación proveedor separada, ausencia explícita. Agregados sucursal/ámbito natural, superiores bajo demanda. Incremental + dirty buckets generaciones monotónicas. Reconstrucción facts locales, Public APIs, shadow generations. CSV REPEATABLE READ acotado, streaming S3 privado, archivo 24h URL 5min, autorización request/ejecución/download. Auditoría consolidada platform_audit separada. Retención configurable, sin partición inicial, revisión legal pendiente. Tablas candidatas order_facts, order_line_facts, combo_component_facts, payment_facts, conversation_message_facts, conversation_session_facts, usage_facts, daily_aggregates, dirty_buckets, projection_generations, export_jobs. Ventas completadas, pagos independientes, sandbox excluido.

## Inventario detallado

### `organization_dimensions`

Dimensión actualizable organization. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `source_id` | `uuid` | No | — |
| `label` | `text` | No | — |
| `source_version` | `bigint` | No | — |
| `attributes` | `jsonb` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,source_id`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `restaurant_dimensions`

Dimensión actualizable restaurant. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `source_id` | `uuid` | No | — |
| `label` | `text` | No | — |
| `source_version` | `bigint` | No | — |
| `attributes` | `jsonb` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,source_id`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `location_dimensions`

Dimensión actualizable location. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `source_id` | `uuid` | No | — |
| `label` | `text` | No | — |
| `source_version` | `bigint` | No | — |
| `attributes` | `jsonb` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,source_id`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `product_dimensions`

Dimensión actualizable product. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `source_id` | `uuid` | No | — |
| `label` | `text` | No | — |
| `source_version` | `bigint` | No | — |
| `attributes` | `jsonb` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,source_id`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `variant_dimensions`

Dimensión actualizable variant. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `source_id` | `uuid` | No | — |
| `label` | `text` | No | — |
| `source_version` | `bigint` | No | — |
| `attributes` | `jsonb` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,source_id`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `order_facts`

Hecho analítico order. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `order_id` | `uuid` | No | — |
| `location_id` | `uuid` | No | — |
| `revision_id` | `uuid` | No | — |
| `currency` | `char(3)` | No | — |
| `total` | `bigint` | No | — |
| `status` | `text` | No | — |
| `completed_at` | `timestamptz` | Sí | — |
| `source_key` | `text` | No | — |
| `source_version` | `bigint` | No | — |
| `occurred_at` | `timestamptz` | No | — |
| `local_date` | `date` | No | — |
| `timezone` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,source_key`.
- Índice B-tree: `organization_id,local_date`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `order_item_facts`

Hecho analítico order_item. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `revision_id` | `uuid` | No | — |
| `logical_line_id` | `uuid` | No | — |
| `product_id` | `uuid` | No | — |
| `quantity` | `integer` | No | — |
| `net_total` | `bigint` | No | — |
| `currency` | `char(3)` | No | — |
| `source_key` | `text` | No | — |
| `source_version` | `bigint` | No | — |
| `occurred_at` | `timestamptz` | No | — |
| `local_date` | `date` | No | — |
| `timezone` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,source_key`.
- Índice B-tree: `organization_id,local_date`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `component_facts`

Hecho analítico component. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `revision_id` | `uuid` | No | — |
| `logical_line_id` | `uuid` | No | — |
| `component_key` | `text` | No | — |
| `quantity` | `integer` | No | — |
| `product_id` | `uuid` | No | — |
| `source_key` | `text` | No | — |
| `source_version` | `bigint` | No | — |
| `occurred_at` | `timestamptz` | No | — |
| `local_date` | `date` | No | — |
| `timezone` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,source_key`.
- Índice B-tree: `organization_id,local_date`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `lifecycle_facts`

Hecho analítico lifecycle. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `order_id` | `uuid` | No | — |
| `status` | `text` | No | — |
| `source_key` | `text` | No | — |
| `source_version` | `bigint` | No | — |
| `occurred_at` | `timestamptz` | No | — |
| `local_date` | `date` | No | — |
| `timezone` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,source_key`.
- Índice B-tree: `organization_id,local_date`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `payment_movement_facts`

Hecho analítico payment_movement. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `order_id` | `uuid` | No | — |
| `amount` | `bigint` | No | — |
| `currency` | `char(3)` | No | — |
| `kind` | `text` | No | — |
| `source_key` | `text` | No | — |
| `source_version` | `bigint` | No | — |
| `occurred_at` | `timestamptz` | No | — |
| `local_date` | `date` | No | — |
| `timezone` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,source_key`.
- Índice B-tree: `organization_id,local_date`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `fulfillment_attempt_facts`

Hecho analítico fulfillment_attempt. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `order_id` | `uuid` | No | — |
| `outcome` | `text` | No | — |
| `source_key` | `text` | No | — |
| `source_version` | `bigint` | No | — |
| `occurred_at` | `timestamptz` | No | — |
| `local_date` | `date` | No | — |
| `timezone` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,source_key`.
- Índice B-tree: `organization_id,local_date`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `cart_facts`

Hecho analítico cart. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `cart_id` | `uuid` | No | — |
| `status` | `text` | No | — |
| `source_key` | `text` | No | — |
| `source_version` | `bigint` | No | — |
| `occurred_at` | `timestamptz` | No | — |
| `local_date` | `date` | No | — |
| `timezone` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,source_key`.
- Índice B-tree: `organization_id,local_date`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `conversation_facts`

Hecho analítico conversation. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `conversation_id` | `uuid` | No | — |
| `location_id` | `uuid` | No | — |
| `source_key` | `text` | No | — |
| `source_version` | `bigint` | No | — |
| `occurred_at` | `timestamptz` | No | — |
| `local_date` | `date` | No | — |
| `timezone` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,source_key`.
- Índice B-tree: `organization_id,local_date`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `conversation_session_facts`

Hecho analítico conversation_session. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `conversation_id` | `uuid` | No | — |
| `started_at` | `timestamptz` | No | — |
| `ended_at` | `timestamptz` | Sí | — |
| `source_key` | `text` | No | — |
| `source_version` | `bigint` | No | — |
| `occurred_at` | `timestamptz` | No | — |
| `local_date` | `date` | No | — |
| `timezone` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,source_key`.
- Índice B-tree: `organization_id,local_date`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `message_facts`

Hecho analítico message. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `conversation_id` | `uuid` | No | — |
| `direction` | `text` | No | — |
| `author_type` | `text` | No | — |
| `sent_at` | `timestamptz` | Sí | — |
| `provider_accepted_at` | `timestamptz` | Sí | — |
| `source_key` | `text` | No | — |
| `source_version` | `bigint` | No | — |
| `occurred_at` | `timestamptz` | No | — |
| `local_date` | `date` | No | — |
| `timezone` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,source_key`.
- Índice B-tree: `organization_id,local_date`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `conversation_control_facts`

Hecho analítico conversation_control. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `conversation_id` | `uuid` | No | — |
| `control` | `text` | No | — |
| `source_key` | `text` | No | — |
| `source_version` | `bigint` | No | — |
| `occurred_at` | `timestamptz` | No | — |
| `local_date` | `date` | No | — |
| `timezone` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,source_key`.
- Índice B-tree: `organization_id,local_date`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `conversation_turn_facts`

Hecho analítico conversation_turn. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `conversation_id` | `uuid` | No | — |
| `turn_id` | `uuid` | No | — |
| `source_key` | `text` | No | — |
| `source_version` | `bigint` | No | — |
| `occurred_at` | `timestamptz` | No | — |
| `local_date` | `date` | No | — |
| `timezone` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,source_key`.
- Índice B-tree: `organization_id,local_date`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `agent_execution_facts`

Hecho analítico agent_execution. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `execution_id` | `uuid` | No | — |
| `status` | `text` | No | — |
| `source_key` | `text` | No | — |
| `source_version` | `bigint` | No | — |
| `occurred_at` | `timestamptz` | No | — |
| `local_date` | `date` | No | — |
| `timezone` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,source_key`.
- Índice B-tree: `organization_id,local_date`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `agent_model_call_facts`

Hecho analítico agent_model_call. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `execution_id` | `uuid` | No | — |
| `tokens_in` | `bigint` | Sí | — |
| `tokens_out` | `bigint` | Sí | — |
| `source_key` | `text` | No | — |
| `source_version` | `bigint` | No | — |
| `occurred_at` | `timestamptz` | No | — |
| `local_date` | `date` | No | — |
| `timezone` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,source_key`.
- Índice B-tree: `organization_id,local_date`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `usage_facts`

Hecho analítico usage. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `metric` | `text` | No | — |
| `quantity` | `numeric(30,12)` | No | — |
| `source_key` | `text` | No | — |
| `source_version` | `bigint` | No | — |
| `occurred_at` | `timestamptz` | No | — |
| `local_date` | `date` | No | — |
| `timezone` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,source_key`.
- Índice B-tree: `organization_id,local_date`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `usage_adjustment_facts`

Hecho analítico usage_adjustment. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `metric` | `text` | No | — |
| `delta` | `numeric(30,12)` | No | — |
| `source_key` | `text` | No | — |
| `source_version` | `bigint` | No | — |
| `occurred_at` | `timestamptz` | No | — |
| `local_date` | `date` | No | — |
| `timezone` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,source_key`.
- Índice B-tree: `organization_id,local_date`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `provider_cost_facts`

Hecho analítico provider_cost. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `currency` | `char(3)` | No | — |
| `cost` | `numeric(30,12)` | No | — |
| `source_key` | `text` | No | — |
| `source_version` | `bigint` | No | — |
| `occurred_at` | `timestamptz` | No | — |
| `local_date` | `date` | No | — |
| `timezone` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,source_key`.
- Índice B-tree: `organization_id,local_date`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `subscription_facts`

Hecho analítico subscription. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `subscription_id` | `uuid` | No | — |
| `status` | `text` | No | — |
| `source_key` | `text` | No | — |
| `source_version` | `bigint` | No | — |
| `occurred_at` | `timestamptz` | No | — |
| `local_date` | `date` | No | — |
| `timezone` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,source_key`.
- Índice B-tree: `organization_id,local_date`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `subscription_lifecycle_facts`

Hecho analítico subscription_lifecycle. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `subscription_id` | `uuid` | No | — |
| `status` | `text` | No | — |
| `source_key` | `text` | No | — |
| `source_version` | `bigint` | No | — |
| `occurred_at` | `timestamptz` | No | — |
| `local_date` | `date` | No | — |
| `timezone` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,source_key`.
- Índice B-tree: `organization_id,local_date`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `billing_statement_facts`

Hecho analítico billing_statement. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `statement_id` | `uuid` | No | — |
| `currency` | `char(3)` | No | — |
| `total` | `bigint` | No | — |
| `source_key` | `text` | No | — |
| `source_version` | `bigint` | No | — |
| `occurred_at` | `timestamptz` | No | — |
| `local_date` | `date` | No | — |
| `timezone` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,source_key`.
- Índice B-tree: `organization_id,local_date`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `subscription_payment_facts`

Hecho analítico subscription_payment. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `payment_id` | `uuid` | No | — |
| `currency` | `char(3)` | No | — |
| `amount` | `bigint` | No | — |
| `source_key` | `text` | No | — |
| `source_version` | `bigint` | No | — |
| `occurred_at` | `timestamptz` | No | — |
| `local_date` | `date` | No | — |
| `timezone` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,source_key`.
- Índice B-tree: `organization_id,local_date`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `notification_facts`

Hecho analítico notification. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `notification_id` | `uuid` | No | — |
| `status` | `text` | No | — |
| `source_key` | `text` | No | — |
| `source_version` | `bigint` | No | — |
| `occurred_at` | `timestamptz` | No | — |
| `local_date` | `date` | No | — |
| `timezone` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,source_key`.
- Índice B-tree: `organization_id,local_date`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `notification_delivery_facts`

Hecho analítico notification_delivery. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `delivery_id` | `uuid` | No | — |
| `medium` | `text` | No | — |
| `status` | `text` | No | — |
| `source_key` | `text` | No | — |
| `source_version` | `bigint` | No | — |
| `occurred_at` | `timestamptz` | No | — |
| `local_date` | `date` | No | — |
| `timezone` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,source_key`.
- Índice B-tree: `organization_id,local_date`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `sales_daily_aggregates`

Agregado diario sales. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `scope_key` | `text` | No | — |
| `local_date` | `date` | No | — |
| `dimension_key` | `text` | No | — |
| `generation` | `bigint` | No | — |
| `measures` | `jsonb` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,scope_key,local_date,dimension_key,generation`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `product_daily_aggregates`

Agregado diario product. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `scope_key` | `text` | No | — |
| `local_date` | `date` | No | — |
| `dimension_key` | `text` | No | — |
| `generation` | `bigint` | No | — |
| `measures` | `jsonb` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,scope_key,local_date,dimension_key,generation`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `conversation_daily_aggregates`

Agregado diario conversation. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `scope_key` | `text` | No | — |
| `local_date` | `date` | No | — |
| `dimension_key` | `text` | No | — |
| `generation` | `bigint` | No | — |
| `measures` | `jsonb` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,scope_key,local_date,dimension_key,generation`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `agent_daily_aggregates`

Agregado diario agent. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `scope_key` | `text` | No | — |
| `local_date` | `date` | No | — |
| `dimension_key` | `text` | No | — |
| `generation` | `bigint` | No | — |
| `measures` | `jsonb` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,scope_key,local_date,dimension_key,generation`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `usage_daily_aggregates`

Agregado diario usage. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `scope_key` | `text` | No | — |
| `local_date` | `date` | No | — |
| `dimension_key` | `text` | No | — |
| `generation` | `bigint` | No | — |
| `measures` | `jsonb` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,scope_key,local_date,dimension_key,generation`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `provider_cost_daily_aggregates`

Agregado diario provider_cost. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `scope_key` | `text` | No | — |
| `local_date` | `date` | No | — |
| `dimension_key` | `text` | No | — |
| `generation` | `bigint` | No | — |
| `measures` | `jsonb` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,scope_key,local_date,dimension_key,generation`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `subscription_daily_aggregates`

Agregado diario subscription. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `scope_key` | `text` | No | — |
| `local_date` | `date` | No | — |
| `dimension_key` | `text` | No | — |
| `generation` | `bigint` | No | — |
| `measures` | `jsonb` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,scope_key,local_date,dimension_key,generation`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `notification_daily_aggregates`

Agregado diario notification. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `scope_key` | `text` | No | — |
| `local_date` | `date` | No | — |
| `dimension_key` | `text` | No | — |
| `generation` | `bigint` | No | — |
| `measures` | `jsonb` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,scope_key,local_date,dimension_key,generation`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `dirty_buckets`

Recalcular bucket. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `bucket_key` | `text` | No | — |
| `generation` | `bigint` | No | — |
| `lease_token` | `uuid` | Sí | — |
| `lease_expires_at` | `timestamptz` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,bucket_key`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `projection_checkpoints`

Diagnóstico proyección. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `projection` | `text` | No | — |
| `source` | `text` | No | — |
| `last_event_id` | `uuid` | Sí | — |
| `processed_at` | `timestamptz` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,projection,source`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `projection_generations`

Generación sombra. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `projection` | `text` | No | — |
| `generation` | `bigint` | No | — |
| `status` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,projection,generation`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `rebuild_jobs`

Reconstrucción. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `projection` | `text` | No | — |
| `generation` | `bigint` | No | — |
| `status` | `text` | No | — |
| `cursor` | `jsonb` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- Índice B-tree: `organization_id,status`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `reconciliation_runs`

Reconciliación. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `status` | `text` | No | — |
| `result` | `jsonb` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- Índice B-tree: `organization_id,created_at`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `export_jobs`

Exportación CSV. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `requested_by` | `uuid` | No | — |
| `scope` | `jsonb` | No | — |
| `filters` | `jsonb` | No | — |
| `status` | `text` | No | — |
| `object_key` | `text` | Sí | — |
| `expires_at` | `timestamptz` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- Índice B-tree: `organization_id,status`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

## Diagrama ER

Relaciones locales principales; no representa referencias débiles entre contextos.
```mermaid
erDiagram
    agent_daily_aggregates {
        uuid id PK
    }
    agent_execution_facts {
        uuid id PK
    }
    agent_model_call_facts {
        uuid id PK
    }
    billing_statement_facts {
        uuid id PK
    }
    cart_facts {
        uuid id PK
    }
    component_facts {
        uuid id PK
    }
    conversation_control_facts {
        uuid id PK
    }
    conversation_daily_aggregates {
        uuid id PK
    }
    conversation_facts {
        uuid id PK
    }
    conversation_session_facts {
        uuid id PK
    }
    conversation_turn_facts {
        uuid id PK
    }
    dirty_buckets {
        uuid id PK
    }
    export_jobs {
        uuid id PK
    }
    fulfillment_attempt_facts {
        uuid id PK
    }
    lifecycle_facts {
        uuid id PK
    }
    location_dimensions {
        uuid id PK
    }
    message_facts {
        uuid id PK
    }
    notification_daily_aggregates {
        uuid id PK
    }
    notification_delivery_facts {
        uuid id PK
    }
    notification_facts {
        uuid id PK
    }
    order_facts {
        uuid id PK
    }
    order_item_facts {
        uuid id PK
    }
    organization_dimensions {
        uuid id PK
    }
    payment_movement_facts {
        uuid id PK
    }
    product_daily_aggregates {
        uuid id PK
    }
    product_dimensions {
        uuid id PK
    }
    projection_checkpoints {
        uuid id PK
    }
    projection_generations {
        uuid id PK
    }
    provider_cost_daily_aggregates {
        uuid id PK
    }
    provider_cost_facts {
        uuid id PK
    }
    rebuild_jobs {
        uuid id PK
    }
    reconciliation_runs {
        uuid id PK
    }
    restaurant_dimensions {
        uuid id PK
    }
    sales_daily_aggregates {
        uuid id PK
    }
    subscription_daily_aggregates {
        uuid id PK
    }
    subscription_facts {
        uuid id PK
    }
    subscription_lifecycle_facts {
        uuid id PK
    }
    subscription_payment_facts {
        uuid id PK
    }
    usage_adjustment_facts {
        uuid id PK
    }
    usage_daily_aggregates {
        uuid id PK
    }
    usage_facts {
        uuid id PK
    }
    variant_dimensions {
        uuid id PK
    }
```

## Reglas de implementación

- Aplicar [convenciones](../DATABASE-CONVENTIONS.md).
- UUID externos sin FK entre contextos; validar vía contrato público. Los estados sin CHECK enumerado y estructuras JSONB requieren concretar su contrato en el slice.
- Los índices propuestos no sustituyen EXPLAIN ni pruebas de concurrencia. Inmutabilidad y transiciones requieren dominio y, cuando corresponda, triggers.
