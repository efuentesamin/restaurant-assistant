# Orders — especificación física v3.2

Especificación de implementación reconstruida: las reglas de negocio provienen del diseño aprobado; nombres normalizados, columnas auxiliares, tipos y defaults concretos son propuestas a validar en el vertical slice. No es una migración ejecutada.

Cart y Order AR, Payment y Fulfillment entidades. Carrito activo único por conversación (manual puede no tener conversación), expira 12h actividad comercial. Versión técnica y comercial independientes. Cotizaciones inmutables 15min configurable, puntero activo, fingerprint determinista, revalidación semántica. Snapshots híbridos relacional/JSONB versionado. Revisiones inmutables, decisiones append-only, una pendiente bloquea aceptación, evidencia exacta cliente u operador. FK circulares diferibles selectivas SQL. Cargar estado operativo, históricos explícitos. PM confirmación revisiones. Un Payment por pedido, movimientos append-only, ajustes por revisiones; registrar entrega física aunque saldo pendiente, completar solo reconciliado. Numeración transaccional sucursal sin saltos rollback. Estados PENDING_ACCEPTANCE/ACCEPTED/PREPARING/READY/COMPLETED/REJECTED/CANCELLED; dispatch en Fulfillment. Evento orders.order-placed.v1. Tablas candidatas carts, cart_items, cart_quotes, orders, order_revisions, order_revision_decisions, payments, payment_movements, fulfillments, delivery_attempts, order_number_sequences, checkout_processes, revision_confirmation_processes. Descuento global fijo/% autorizado, no edición comercial tras aceptación; validar reglas financieras de casos límite en implementación.

## Inventario detallado

### `carts`

Carrito activo. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `restaurant_id` | `uuid` | No | — |
| `location_id` | `uuid` | No | — |
| `conversation_id` | `uuid` | Sí | — |
| `customer_id` | `uuid` | Sí | — |
| `source` | `text` | No | — |
| `status` | `text` | No | ACTIVE |
| `version` | `bigint` | No | 0 |
| `commercial_version` | `bigint` | No | 0 |
| `active_quote_id` | `uuid` | Sí | — |
| `converted_order_id` | `uuid` | Sí | — |
| `fulfillment` | `jsonb` | Sí | — |
| `payment_method` | `jsonb` | Sí | — |
| `discount` | `jsonb` | Sí | — |
| `last_commercial_activity` | `timestamptz` | No | — |
| `expires_at` | `timestamptz` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `active_quote_id` → `cart_quotes.id` compuesta con `organization_id`; NO ACTION. 
- FK `converted_order_id` → `orders.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE parcial: `organization_id,conversation_id:status='ACTIVE' AND conversation_id IS NOT NULL`.
- Índice B-tree: `organization_id,status,expires_at`.
- CHECK enum: `status:ACTIVE,CONVERTED,ABANDONED,EXPIRED`.
- Punteros circulares: FK DEFERRABLE INITIALLY DEFERRED y clave compuesta que compruebe pertenencia al agregado; no basta la FK tenant.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `cart_items`

Selecciones del carrito. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `cart_id` | `uuid` | No | — |
| `product_id` | `uuid` | No | — |
| `variant_id` | `uuid` | No | — |
| `quantity` | `integer` | No | — |
| `selection` | `jsonb` | No | — |
| `notes` | `text` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `cart_id` → `carts.id` compuesta con `organization_id`; NO ACTION. 
- CHECK: `quantity > 0`.
- Índice B-tree: `organization_id,cart_id`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `cart_quotes`

Cotización inmutable. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `cart_id` | `uuid` | No | — |
| `commercial_version` | `bigint` | No | — |
| `fingerprint` | `text` | No | — |
| `currency` | `char(3)` | No | — |
| `subtotal` | `bigint` | No | — |
| `discount` | `bigint` | No | — |
| `delivery_fee` | `bigint` | No | — |
| `total` | `bigint` | No | — |
| `commercial_versions` | `jsonb` | No | — |
| `quoted_at` | `timestamptz` | No | — |
| `expires_at` | `timestamptz` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `cart_id` → `carts.id` compuesta con `organization_id`; NO ACTION. 
- Índice B-tree: `organization_id,cart_id,quoted_at`.
- CHECK: `total = subtotal - discount + delivery_fee`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `cart_quote_items`

Snapshot de línea cotizada. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `quote_id` | `uuid` | No | — |
| `logical_line_id` | `uuid` | No | — |
| `quantity` | `integer` | No | — |
| `unit_price` | `bigint` | No | — |
| `line_total` | `bigint` | No | — |
| `snapshot` | `jsonb` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `quote_id` → `cart_quotes.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,quote_id,logical_line_id`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `orders`

Pedido raíz. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `restaurant_id` | `uuid` | No | — |
| `location_id` | `uuid` | No | — |
| `number` | `bigint` | No | — |
| `source` | `text` | No | — |
| `source_cart_id` | `uuid` | Sí | — |
| `conversation_id` | `uuid` | Sí | — |
| `customer_id` | `uuid` | Sí | — |
| `active_revision_id` | `uuid` | No | — |
| `pending_revision_id` | `uuid` | Sí | — |
| `status` | `text` | No | PENDING_ACCEPTANCE |
| `acceptance_mode` | `text` | No | — |
| `accepted_by` | `uuid` | Sí | — |
| `version` | `bigint` | No | 0 |
| `placed_at` | `timestamptz` | No | — |
| `completed_at` | `timestamptz` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `source_cart_id` → `carts.id` compuesta con `organization_id`; NO ACTION. 
- FK `active_revision_id` → `order_revisions.id` compuesta con `organization_id`; NO ACTION. 
- FK `pending_revision_id` → `order_revisions.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,location_id,number`.
- UNIQUE parcial: `organization_id,source_cart_id:source_cart_id IS NOT NULL`.
- CHECK enum: `status:PENDING_ACCEPTANCE,ACCEPTED,PREPARING,READY,COMPLETED,REJECTED,CANCELLED`.
- Punteros circulares: FK DEFERRABLE INITIALLY DEFERRED y clave compuesta que compruebe pertenencia al agregado; no basta la FK tenant.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `location_order_sequences`

Numeración transaccional. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `location_id` | `uuid` | No | — |
| `last_number` | `bigint` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,location_id`.
- CHECK: `last_number > 0`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `order_revisions`

Revisión comercial inmutable. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `order_id` | `uuid` | No | — |
| `revision_number` | `integer` | No | — |
| `currency` | `char(3)` | No | — |
| `subtotal` | `bigint` | No | — |
| `discount` | `bigint` | No | — |
| `delivery_fee` | `bigint` | No | — |
| `total` | `bigint` | No | — |
| `recipient` | `jsonb` | No | — |
| `fulfillment` | `jsonb` | No | — |
| `payment_method` | `jsonb` | No | — |
| `fingerprint` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `order_id` → `orders.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,order_id,revision_number`.
- CHECK: `total = subtotal - discount + delivery_fee`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `order_revision_items`

Línea de revisión. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `revision_id` | `uuid` | No | — |
| `logical_line_id` | `uuid` | No | — |
| `product_id` | `uuid` | No | — |
| `variant_id` | `uuid` | No | — |
| `quantity` | `integer` | No | — |
| `unit_price` | `bigint` | No | — |
| `line_total` | `bigint` | No | — |
| `snapshot` | `jsonb` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `revision_id` → `order_revisions.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,revision_id,logical_line_id`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `order_revision_decisions`

Decisiones append-only. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `revision_id` | `uuid` | No | — |
| `decision` | `text` | No | — |
| `actor_id` | `uuid` | Sí | — |
| `reason` | `text` | Sí | — |
| `occurred_at` | `timestamptz` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `revision_id` → `order_revisions.id` compuesta con `organization_id`; NO ACTION. 
- CHECK enum: `decision:PROPOSED,CONFIRMED,REJECTED,DISCARDED,SUPERSEDED`.
- Índice B-tree: `organization_id,revision_id,occurred_at`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `commercial_confirmations`

Evidencia exacta. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `quote_id` | `uuid` | Sí | — |
| `revision_id` | `uuid` | Sí | — |
| `customer_id` | `uuid` | Sí | — |
| `conversation_id` | `uuid` | Sí | — |
| `method` | `text` | No | — |
| `fingerprint` | `text` | No | — |
| `evidence` | `jsonb` | No | — |
| `actor_id` | `uuid` | Sí | — |
| `confirmed_at` | `timestamptz` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `quote_id` → `cart_quotes.id` compuesta con `organization_id`; NO ACTION. 
- FK `revision_id` → `order_revisions.id` compuesta con `organization_id`; NO ACTION. 
- CHECK: `num_nonnulls(quote_id,revision_id) = 1`.
- CHECK enum: `method:CUSTOMER_MESSAGE,OPERATOR_ATTESTATION`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `order_payments`

Pago único. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `order_id` | `uuid` | No | — |
| `currency` | `char(3)` | No | — |
| `status` | `text` | No | — |
| `received` | `bigint` | No | 0 |
| `refunded` | `bigint` | No | 0 |
| `reversed` | `bigint` | No | 0 |
| `settled_at` | `timestamptz` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `order_id` → `orders.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,order_id`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `payment_entries`

Movimiento financiero. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `payment_id` | `uuid` | No | — |
| `kind` | `text` | No | — |
| `amount` | `bigint` | No | — |
| `currency` | `char(3)` | No | — |
| `related_entry_id` | `uuid` | Sí | — |
| `method_snapshot` | `jsonb` | No | — |
| `reference` | `text` | Sí | — |
| `reason` | `text` | Sí | — |
| `actor_id` | `uuid` | No | — |
| `operation_id` | `uuid` | No | — |
| `occurred_at` | `timestamptz` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `payment_id` → `order_payments.id` compuesta con `organization_id`; NO ACTION. 
- FK `related_entry_id` → `payment_entries.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,operation_id`.
- CHECK enum: `kind:RECEIPT,REVERSAL,REFUND`.
- CHECK: `amount > 0`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `order_fulfillments`

Entrega o recogida. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `order_id` | `uuid` | No | — |
| `modality` | `text` | No | — |
| `status` | `text` | No | PENDING |
| `delivered_at` | `timestamptz` | Sí | — |
| `collected_at` | `timestamptz` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `order_id` → `orders.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,order_id`.
- CHECK enum: `status:PENDING,READY,IN_TRANSIT,DELIVERY_FAILED,DELIVERED,COLLECTED,CANCELLED`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `delivery_attempts`

Intentos entrega. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `fulfillment_id` | `uuid` | No | — |
| `started_at` | `timestamptz` | No | — |
| `ended_at` | `timestamptz` | Sí | — |
| `outcome` | `text` | Sí | — |
| `reason` | `text` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `fulfillment_id` → `order_fulfillments.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE parcial: `organization_id,fulfillment_id:ended_at IS NULL`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `order_status_history`

Historial operativo. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `order_id` | `uuid` | No | — |
| `from_status` | `text` | Sí | — |
| `to_status` | `text` | No | — |
| `actor_id` | `uuid` | Sí | — |
| `reason` | `text` | Sí | — |
| `occurred_at` | `timestamptz` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `order_id` → `orders.id` compuesta con `organization_id`; NO ACTION. 
- Índice B-tree: `organization_id,order_id,occurred_at`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `order_internal_notes`

Notas internas. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `order_id` | `uuid` | No | — |
| `author_id` | `uuid` | No | — |
| `body` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `order_id` → `orders.id` compuesta con `organization_id`; NO ACTION. 
- Índice B-tree: `organization_id,order_id`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `checkout_processes`

Proceso durable checkout. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `cart_id` | `uuid` | No | — |
| `quote_id` | `uuid` | No | — |
| `confirmation_id` | `uuid` | No | — |
| `operation_id` | `uuid` | No | — |
| `expected_commercial_version` | `bigint` | No | — |
| `permit_id` | `uuid` | Sí | — |
| `reservation_id` | `uuid` | Sí | — |
| `order_id` | `uuid` | Sí | — |
| `status` | `text` | No | — |
| `attempts` | `integer` | No | 0 |
| `next_action_at` | `timestamptz` | Sí | — |
| `lease_token` | `uuid` | Sí | — |
| `lease_expires_at` | `timestamptz` | Sí | — |
| `version` | `bigint` | No | 0 |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `cart_id` → `carts.id` compuesta con `organization_id`; NO ACTION. 
- FK `quote_id` → `cart_quotes.id` compuesta con `organization_id`; NO ACTION. 
- FK `confirmation_id` → `commercial_confirmations.id` compuesta con `organization_id`; NO ACTION. 
- FK `order_id` → `orders.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,operation_id`.
- Índice B-tree: `status,next_action_at`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `order_revision_processes`

Confirmación durable revisión. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `order_id` | `uuid` | No | — |
| `revision_id` | `uuid` | No | — |
| `confirmation_id` | `uuid` | No | — |
| `operation_id` | `uuid` | No | — |
| `expected_order_version` | `bigint` | No | — |
| `permit_id` | `uuid` | Sí | — |
| `status` | `text` | No | — |
| `failure` | `text` | Sí | — |
| `version` | `bigint` | No | 0 |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `order_id` → `orders.id` compuesta con `organization_id`; NO ACTION. 
- FK `revision_id` → `order_revisions.id` compuesta con `organization_id`; NO ACTION. 
- FK `confirmation_id` → `commercial_confirmations.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,operation_id`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

## Diagrama ER

Relaciones locales principales; no representa referencias débiles entre contextos.
```mermaid
erDiagram
    cart_items {
        uuid id PK
    }
    cart_quote_items {
        uuid id PK
    }
    cart_quotes {
        uuid id PK
    }
    carts {
        uuid id PK
    }
    checkout_processes {
        uuid id PK
    }
    commercial_confirmations {
        uuid id PK
    }
    delivery_attempts {
        uuid id PK
    }
    location_order_sequences {
        uuid id PK
    }
    order_fulfillments {
        uuid id PK
    }
    order_internal_notes {
        uuid id PK
    }
    order_payments {
        uuid id PK
    }
    order_revision_decisions {
        uuid id PK
    }
    order_revision_items {
        uuid id PK
    }
    order_revision_processes {
        uuid id PK
    }
    order_revisions {
        uuid id PK
    }
    order_status_history {
        uuid id PK
    }
    orders {
        uuid id PK
    }
    payment_entries {
        uuid id PK
    }
    cart_quotes |o--o{ carts : active_quote_id
    orders |o--o{ carts : converted_order_id
    carts ||--o{ cart_items : cart_id
    carts ||--o{ cart_quotes : cart_id
    cart_quotes ||--o{ cart_quote_items : quote_id
    carts |o--o{ orders : source_cart_id
    order_revisions ||--o{ orders : active_revision_id
    order_revisions |o--o{ orders : pending_revision_id
    orders ||--o{ order_revisions : order_id
    order_revisions ||--o{ order_revision_items : revision_id
    order_revisions ||--o{ order_revision_decisions : revision_id
    cart_quotes |o--o{ commercial_confirmations : quote_id
    order_revisions |o--o{ commercial_confirmations : revision_id
    orders ||--o{ order_payments : order_id
    order_payments ||--o{ payment_entries : payment_id
    payment_entries |o--o{ payment_entries : related_entry_id
    orders ||--o{ order_fulfillments : order_id
    order_fulfillments ||--o{ delivery_attempts : fulfillment_id
    orders ||--o{ order_status_history : order_id
    orders ||--o{ order_internal_notes : order_id
    carts ||--o{ checkout_processes : cart_id
    cart_quotes ||--o{ checkout_processes : quote_id
    commercial_confirmations ||--o{ checkout_processes : confirmation_id
    orders |o--o{ checkout_processes : order_id
    orders ||--o{ order_revision_processes : order_id
    order_revisions ||--o{ order_revision_processes : revision_id
    commercial_confirmations ||--o{ order_revision_processes : confirmation_id
```

## Reglas de implementación

- Aplicar [convenciones](../DATABASE-CONVENTIONS.md).
- UUID externos sin FK entre contextos; validar vía contrato público. Los estados sin CHECK enumerado y estructuras JSONB requieren concretar su contrato en el slice.
- Los índices propuestos no sustituyen EXPLAIN ni pruebas de concurrencia. Inmutabilidad y transiciones requieren dominio y, cuando corresponda, triggers.
