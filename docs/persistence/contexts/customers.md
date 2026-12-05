# Customers — especificación física v3.2

Especificación de implementación reconstruida: las reglas de negocio provienen del diseño aprobado; nombres normalizados, columnas auxiliares, tipos y defaults concretos son propuestas a validar en el vertical slice. No es una migración ejecutada.

Customer AR, identidades externas por org/provider/namespace/externalId, contactos E.164, direcciones múltiples y autorizaciones/revocaciones históricas independientes. No fusionar automáticamente identidades ambiguas; posponer fusión administrativa. Registro primera interacción identificable. Dirección no guarda zona definitiva; confirmar cada pedido. Historial y estadísticas como proyección local por consumidor/sucursal/moneda; agregación superior bajo demanda, autorización de ámbito. Archivado distinto de anonimización. Tablas candidatas customers, customer_identities, customer_contact_points, customer_addresses, address_authorizations, customer_order_history, customer_statistics; nombres a verificar al implementar.

## Inventario detallado

### `customers`

Cliente canónico. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `name` | `text` | Sí | — |
| `locale` | `text` | Sí | — |
| `status` | `text` | No | ACTIVE |
| `version` | `bigint` | No | 0 |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- CHECK enum: `status:ACTIVE,ARCHIVED,ANONYMIZED`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `customer_identities`

Identidad externa. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `customer_id` | `uuid` | No | — |
| `provider` | `text` | No | — |
| `namespace` | `text` | No | — |
| `external_id` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `customer_id` → `customers.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,provider,namespace,external_id`.
- Índice B-tree: `organization_id,customer_id`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `customer_contacts`

Contacto. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `customer_id` | `uuid` | No | — |
| `kind` | `text` | No | — |
| `value` | `text` | No | — |
| `is_primary` | `boolean` | No | false |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `customer_id` → `customers.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,customer_id,kind,value`.
- UNIQUE parcial: `organization_id,customer_id,kind:is_primary`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `customer_addresses`

Dirección guardada. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `customer_id` | `uuid` | No | — |
| `label` | `text` | Sí | — |
| `address` | `jsonb` | No | — |
| `is_default` | `boolean` | No | false |
| `archived_at` | `timestamptz` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `customer_id` → `customers.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE parcial: `organization_id,customer_id:is_default AND archived_at IS NULL`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `customer_address_consents`

Historial de consentimiento. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `address_id` | `uuid` | No | — |
| `decision` | `text` | No | — |
| `method` | `text` | No | — |
| `evidence` | `jsonb` | No | — |
| `policy_version` | `text` | No | — |
| `actor_id` | `uuid` | Sí | — |
| `occurred_at` | `timestamptz` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `address_id` → `customer_addresses.id` compuesta con `organization_id`; NO ACTION. 
- CHECK enum: `decision:GRANTED,REVOKED`.
- Índice B-tree: `organization_id,address_id,occurred_at`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `customer_order_history`

Proyección pedidos. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `order_id` | `uuid` | No | — |
| `customer_id` | `uuid` | No | — |
| `location_id` | `uuid` | No | — |
| `currency` | `char(3)` | No | — |
| `total` | `bigint` | No | — |
| `status` | `text` | No | — |
| `source_version` | `bigint` | No | — |
| `placed_at` | `timestamptz` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `customer_id` → `customers.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,order_id`.
- Índice B-tree: `organization_id,customer_id,placed_at`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `customer_statistics`

Estadística por sucursal. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `customer_id` | `uuid` | No | — |
| `location_id` | `uuid` | No | — |
| `currency` | `char(3)` | No | — |
| `order_count` | `bigint` | No | 0 |
| `completed_total` | `bigint` | No | 0 |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `customer_id` → `customers.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,customer_id,location_id,currency`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

## Diagrama ER

Relaciones locales principales; no representa referencias débiles entre contextos.
```mermaid
erDiagram
    customer_address_consents {
        uuid id PK
    }
    customer_addresses {
        uuid id PK
    }
    customer_contacts {
        uuid id PK
    }
    customer_identities {
        uuid id PK
    }
    customer_order_history {
        uuid id PK
    }
    customer_statistics {
        uuid id PK
    }
    customers {
        uuid id PK
    }
    customers ||--o{ customer_identities : customer_id
    customers ||--o{ customer_contacts : customer_id
    customers ||--o{ customer_addresses : customer_id
    customer_addresses ||--o{ customer_address_consents : address_id
    customers ||--o{ customer_order_history : customer_id
    customers ||--o{ customer_statistics : customer_id
```

## Reglas de implementación

- Aplicar [convenciones](../DATABASE-CONVENTIONS.md).
- UUID externos sin FK entre contextos; validar vía contrato público. Los estados sin CHECK enumerado y estructuras JSONB requieren concretar su contrato en el slice.
- Los índices propuestos no sustituyen EXPLAIN ni pruebas de concurrencia. Inmutabilidad y transiciones requieren dominio y, cuando corresponda, triggers.
