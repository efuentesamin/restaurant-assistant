# Infrastructure — especificación física v3.2

Especificación de implementación reconstruida: las reglas de negocio provienen del diseño aprobado; nombres normalizados, columnas auxiliares, tipos y defaults concretos son propuestas a validar en el vertical slice. No es una migración ejecutada.



## Inventario detallado

### `outbox_events`

Evento durable. **Clasificación:** MIXED_SCOPE.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | Sí | — |
| `event_type` | `text` | No | — |
| `event_version` | `integer` | No | — |
| `aggregate_type` | `text` | No | — |
| `aggregate_id` | `uuid` | No | — |
| `aggregate_version` | `bigint` | Sí | — |
| `correlation_id` | `uuid` | No | — |
| `causation_id` | `uuid` | Sí | — |
| `payload` | `jsonb` | No | — |
| `occurred_at` | `timestamptz` | No | — |
| `routing_status` | `text` | No | PENDING |
| `routed_at` | `timestamptz` | Sí | — |
| `routing_attempts` | `integer` | No | 0 |
| `next_routing_at` | `timestamptz` | Sí | — |
| `error` | `jsonb` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- Índice B-tree: `routing_status,next_routing_at`.
- CHECK enum: `routing_status:PENDING,ROUTED,FAILED`.

**Acceso:** Scope explícito; rama NULL solo mediante operación privilegiada separada, nunca wildcard.

### `outbox_deliveries`

Fan-out durable. **Clasificación:** MIXED_SCOPE.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | Sí | — |
| `event_id` | `uuid` | No | — |
| `subscription_id` | `text` | No | — |
| `queue` | `text` | No | — |
| `status` | `text` | No | PENDING |
| `dispatch_attempts` | `integer` | No | 0 |
| `processing_attempts` | `integer` | No | 0 |
| `dispatch_generation` | `bigint` | No | 0 |
| `next_attempt_at` | `timestamptz` | Sí | — |
| `lease_token` | `uuid` | Sí | — |
| `lease_expires_at` | `timestamptz` | Sí | — |
| `enqueued_at` | `timestamptz` | Sí | — |
| `acknowledged_at` | `timestamptz` | Sí | — |
| `error` | `jsonb` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- FK `event_id` → `outbox_events.id`; NO ACTION. Validar igualdad de scope explícitamente, incluido NULL.
- UNIQUE: `event_id,subscription_id`.
- Índice B-tree: `status,next_attempt_at`.
- Índice B-tree: `status,lease_expires_at`.
- CHECK enum: `status:PENDING,CLAIMED,ENQUEUED,ACKNOWLEDGED,RETRY_WAIT,DEAD`.

**Acceso:** Scope explícito; rama NULL solo mediante operación privilegiada separada, nunca wildcard.

### `inbox_events`

Deduplicación consumidor. **Clasificación:** MIXED_SCOPE.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | Sí | — |
| `event_id` | `uuid` | No | — |
| `subscription_id` | `text` | No | — |
| `source` | `text` | No | — |
| `event_type` | `text` | No | — |
| `event_version` | `integer` | No | — |
| `correlation_id` | `uuid` | No | — |
| `processed_at` | `timestamptz` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE: `event_id,subscription_id`.

**Acceso:** Scope explícito; rama NULL solo mediante operación privilegiada separada, nunca wildcard.

### `command_idempotency`

Idempotencia comando. **Clasificación:** MIXED_SCOPE.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | Sí | — |
| `actor_scope` | `text` | No | — |
| `command_type` | `text` | No | — |
| `key` | `text` | No | — |
| `request_hash` | `text` | No | — |
| `status` | `text` | No | — |
| `result_reference` | `jsonb` | Sí | — |
| `completed_at` | `timestamptz` | Sí | — |
| `expires_at` | `timestamptz` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- Índice B-tree: `expires_at`.
- UNIQUE NULLS NOT DISTINCT (`organization_id, actor_scope, command_type, key`).

**Acceso:** Scope explícito; rama NULL solo mediante operación privilegiada separada, nunca wildcard.

### `audit_entries`

Auditoría append-only. **Clasificación:** MIXED_SCOPE.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | Sí | — |
| `restaurant_id` | `uuid` | Sí | — |
| `location_id` | `uuid` | Sí | — |
| `actor_type` | `text` | No | — |
| `actor_id` | `uuid` | Sí | — |
| `action` | `text` | No | — |
| `resource_type` | `text` | No | — |
| `resource_id` | `uuid` | No | — |
| `correlation_id` | `uuid` | No | — |
| `causation_id` | `uuid` | Sí | — |
| `changes` | `jsonb` | Sí | — |
| `metadata` | `jsonb` | Sí | — |
| `reason` | `text` | Sí | — |
| `occurred_at` | `timestamptz` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- Índice B-tree: `organization_id,resource_type,resource_id,occurred_at`.

**Acceso:** Scope explícito; rama NULL solo mediante operación privilegiada separada, nunca wildcard.

### `dead_letters`

Fallo durable. **Clasificación:** MIXED_SCOPE.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | Sí | — |
| `failure_type` | `text` | No | — |
| `reference_id` | `uuid` | No | — |
| `subscription_id` | `text` | Sí | — |
| `queue` | `text` | Sí | — |
| `error` | `jsonb` | No | — |
| `details` | `jsonb` | Sí | — |
| `attempts` | `integer` | No | — |
| `status` | `text` | No | — |
| `first_failure_at` | `timestamptz` | No | — |
| `last_failure_at` | `timestamptz` | No | — |
| `resolved_at` | `timestamptz` | Sí | — |
| `resolved_by` | `uuid` | Sí | — |
| `reason` | `text` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- Índice B-tree: `status,last_failure_at`.
- CHECK enum: `status:OPEN,REDRIVE_REQUESTED,RESOLVED,DISCARDED`.

**Acceso:** Scope explícito; rama NULL solo mediante operación privilegiada separada, nunca wildcard.

### `process_instances`

Proceso sencillo versionado. **Clasificación:** MIXED_SCOPE.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | Sí | — |
| `process_type` | `text` | No | — |
| `business_key` | `text` | No | — |
| `correlation_id` | `uuid` | No | — |
| `status` | `text` | No | — |
| `step` | `text` | No | — |
| `state` | `jsonb` | No | — |
| `state_version` | `integer` | No | — |
| `version` | `bigint` | No | 0 |
| `attempts` | `integer` | No | 0 |
| `next_action_at` | `timestamptz` | Sí | — |
| `error` | `jsonb` | Sí | — |
| `completed_at` | `timestamptz` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- Índice B-tree: `status,next_action_at`.
- UNIQUE NULLS NOT DISTINCT (`organization_id, process_type, business_key`).

**Acceso:** Scope explícito; rama NULL solo mediante operación privilegiada separada, nunca wildcard.

## Diagrama ER

Relaciones locales principales; no representa referencias débiles entre contextos.
```mermaid
erDiagram
    audit_entries {
        uuid id PK
    }
    command_idempotency {
        uuid id PK
    }
    dead_letters {
        uuid id PK
    }
    inbox_events {
        uuid id PK
    }
    outbox_deliveries {
        uuid id PK
    }
    outbox_events {
        uuid id PK
    }
    process_instances {
        uuid id PK
    }
    outbox_events ||--o{ outbox_deliveries : event_id
```

## Reglas de implementación

- Aplicar [convenciones](DATABASE-CONVENTIONS.md).
- UUID externos sin FK entre contextos; validar vía contrato público. Los estados sin CHECK enumerado y estructuras JSONB requieren concretar su contrato en el slice.
- Los índices propuestos no sustituyen EXPLAIN ni pruebas de concurrencia. Inmutabilidad y transiciones requieren dominio y, cuando corresponda, triggers.
