# Restaurants — especificación física v3.2

Especificación de implementación reconstruida: las reglas de negocio provienen del diseño aprobado; nombres normalizados, columnas auxiliares, tipos y defaults concretos son propuestas a validar en el vertical slice. No es una migración ejecutada.

restaurants, locations, business_hours, schedule_exceptions, schedule_exception_hours, payment_methods, delivery_zones, delivery_zone_areas, delivery_zone_area_aliases. Moneda inmutable tras configuración comercial inicial; código sucursal único por restaurante no reutilizable. Horarios múltiples semanales overnight, excepciones sustituyen fecha local completa incluso spill. Control NORMAL/PAUSED/FORCED_CLOSED con expiración; estado efectivo calculado. Modalidades y métodos por sucursal, mínimo y envío gratis tras descuento. Zonas manuales con aliases, ambigüedad explícita. FK internas compuestas tenant.

## Inventario detallado

### `restaurants`

Restaurante. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `name` | `text` | No | — |
| `currency` | `char(3)` | No | — |
| `status` | `text` | No | DRAFT |
| `acceptance_mode` | `text` | No | MANUAL |
| `version` | `bigint` | No | 0 |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- CHECK enum: `status:DRAFT,ACTIVE,INACTIVE,ARCHIVED`.
- CHECK enum: `acceptance_mode:MANUAL,AUTOMATIC`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `locations`

Sucursal. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `restaurant_id` | `uuid` | No | — |
| `code` | `text` | No | — |
| `name` | `text` | No | — |
| `address` | `jsonb` | No | — |
| `timezone` | `text` | No | — |
| `status` | `text` | No | DRAFT |
| `operational_control` | `text` | No | NORMAL |
| `control_until` | `timestamptz` | Sí | — |
| `delivery_enabled` | `boolean` | No | false |
| `pickup_enabled` | `boolean` | No | true |
| `minimum_order` | `bigint` | No | 0 |
| `free_delivery_threshold` | `bigint` | Sí | — |
| `prep_minutes` | `integer` | Sí | — |
| `version` | `bigint` | No | 0 |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `restaurant_id` → `restaurants.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,restaurant_id,code`.
- CHECK enum: `operational_control:NORMAL,PAUSED,FORCED_CLOSED`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `business_hours`

Intervalos semanales. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `location_id` | `uuid` | No | — |
| `weekday` | `integer` | No | — |
| `opens_at` | `time` | No | — |
| `closes_at` | `time` | No | — |
| `next_day` | `boolean` | No | false |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `location_id` → `locations.id` compuesta con `organization_id`; NO ACTION. 
- Índice B-tree: `organization_id,location_id,weekday`.
- CHECK: `weekday BETWEEN 1 AND 7`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `schedule_exceptions`

Excepción por fecha local. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `location_id` | `uuid` | No | — |
| `local_date` | `date` | No | — |
| `kind` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `location_id` → `locations.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,location_id,local_date`.
- CHECK enum: `kind:CLOSED,CUSTOM_HOURS`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `schedule_exception_hours`

Intervalos excepcionales. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `exception_id` | `uuid` | No | — |
| `opens_at` | `time` | No | — |
| `closes_at` | `time` | No | — |
| `next_day` | `boolean` | No | false |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `exception_id` → `schedule_exceptions.id` compuesta con `organization_id`; NO ACTION. 
- Índice B-tree: `organization_id,exception_id`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `payment_methods`

Métodos habilitados. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `location_id` | `uuid` | No | — |
| `code` | `text` | No | — |
| `label` | `text` | No | — |
| `enabled` | `boolean` | No | true |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `location_id` → `locations.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,location_id,code`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `delivery_zones`

Zona manual. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `location_id` | `uuid` | No | — |
| `name` | `text` | No | — |
| `fee` | `bigint` | No | — |
| `eta_minutes` | `integer` | Sí | — |
| `enabled` | `boolean` | No | true |
| `version` | `bigint` | No | 0 |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `location_id` → `locations.id` compuesta con `organization_id`; NO ACTION. 
- Índice B-tree: `organization_id,location_id`.
- CHECK: `fee >= 0`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `delivery_zone_areas`

Barrios de zona. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `zone_id` | `uuid` | No | — |
| `name` | `text` | No | — |
| `normalized_name` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `zone_id` → `delivery_zones.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,zone_id,normalized_name`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `delivery_zone_area_aliases`

Alias de barrio. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `area_id` | `uuid` | No | — |
| `alias` | `text` | No | — |
| `normalized_alias` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `area_id` → `delivery_zone_areas.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,area_id,normalized_alias`.
- Índice B-tree: `organization_id,normalized_alias`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

## Diagrama ER

Relaciones locales principales; no representa referencias débiles entre contextos.
```mermaid
erDiagram
    business_hours {
        uuid id PK
    }
    delivery_zone_area_aliases {
        uuid id PK
    }
    delivery_zone_areas {
        uuid id PK
    }
    delivery_zones {
        uuid id PK
    }
    locations {
        uuid id PK
    }
    payment_methods {
        uuid id PK
    }
    restaurants {
        uuid id PK
    }
    schedule_exception_hours {
        uuid id PK
    }
    schedule_exceptions {
        uuid id PK
    }
    restaurants ||--o{ locations : restaurant_id
    locations ||--o{ business_hours : location_id
    locations ||--o{ schedule_exceptions : location_id
    schedule_exceptions ||--o{ schedule_exception_hours : exception_id
    locations ||--o{ payment_methods : location_id
    locations ||--o{ delivery_zones : location_id
    delivery_zones ||--o{ delivery_zone_areas : zone_id
    delivery_zone_areas ||--o{ delivery_zone_area_aliases : area_id
```

## Reglas de implementación

- Aplicar [convenciones](../DATABASE-CONVENTIONS.md).
- UUID externos sin FK entre contextos; validar vía contrato público. Los estados sin CHECK enumerado y estructuras JSONB requieren concretar su contrato en el slice.
- Los índices propuestos no sustituyen EXPLAIN ni pruebas de concurrencia. Inmutabilidad y transiciones requieren dominio y, cuando corresponda, triggers.
