# Notifications — especificación física v3.2

Especificación de implementación reconstruida: las reglas de negocio provienen del diseño aprobado; nombres normalizados, columnas auxiliares, tipos y defaults concretos son propuestas a validar en el vertical slice. No es una migración ejecutada.

Catálogo tipos versionado código+PG. Plantillas/versiones/contenidos inmutables dominio/triggers, personalización campos autorizados por versión y revalidación. Preferencias usuario/org y globales. Dedup semántica destinatario/hecho. Estado Notification derivado deliveries, PARTIALLY_COMPLETED. Validadores vigencia por tipo. WhatsApp mediante Conversations y permisos operación; bindings en Channels. Email adapter externo con email_dispatches durable. Bandeja persistente usuario, acciones tipadas, Socket.IO señalización. Tablas candidatas notification_types, notification_templates, notification_template_versions, notification_template_contents, notification_policies, notification_preferences, notifications, notification_deliveries, email_dispatches, inbox_items. No reenviar suprimidas ni obsoletas.

## Inventario detallado

### `notification_templates`

Plantilla global. **Clasificación:** GLOBAL.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `logical_key` | `text` | No | — |
| `notification_type` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE: `logical_key`.

**Acceso:** Sin RLS tenant; acceso restringido por rol propietario del contexto.

### `notification_template_versions`

Versión inmutable. **Clasificación:** GLOBAL.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `template_id` | `uuid` | No | — |
| `revision` | `integer` | No | — |
| `allowed_fields` | `jsonb` | No | — |
| `published_at` | `timestamptz` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- FK `template_id` → `notification_templates.id`; NO ACTION. 
- UNIQUE: `template_id,revision`.

**Acceso:** Sin RLS tenant; acceso restringido por rol propietario del contexto.

### `notification_template_contents`

Contenido localizado. **Clasificación:** GLOBAL.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `version_id` | `uuid` | No | — |
| `locale` | `text` | No | — |
| `medium` | `text` | No | — |
| `content` | `jsonb` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- FK `version_id` → `notification_template_versions.id`; NO ACTION. 
- UNIQUE: `version_id,locale,medium`.

**Acceso:** Sin RLS tenant; acceso restringido por rol propietario del contexto.

### `notification_template_customizations`

Personalización. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `restaurant_id` | `uuid` | Sí | — |
| `version_id` | `uuid` | No | — |
| `locale` | `text` | No | — |
| `medium` | `text` | No | — |
| `overrides` | `jsonb` | No | — |
| `status` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `version_id` → `notification_template_versions.id`; NO ACTION. 
- Índice B-tree: `organization_id,restaurant_id`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `notification_policies`

Política por ámbito. **Clasificación:** MIXED_SCOPE.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | Sí | — |
| `restaurant_id` | `uuid` | Sí | — |
| `scope_type` | `text` | No | — |
| `version` | `bigint` | No | 0 |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- Índice B-tree: `organization_id,restaurant_id`.

**Acceso:** Scope explícito; rama NULL solo mediante operación privilegiada separada, nunca wildcard.

### `notification_policy_rules`

Regla de política. **Clasificación:** MIXED_SCOPE.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | Sí | — |
| `policy_id` | `uuid` | No | — |
| `notification_type` | `text` | No | — |
| `medium` | `text` | No | — |
| `enabled` | `boolean` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- FK `policy_id` → `notification_policies.id`; NO ACTION. Validar igualdad de scope explícitamente, incluido NULL.
- UNIQUE: `policy_id,notification_type,medium`.

**Acceso:** Scope explícito; rama NULL solo mediante operación privilegiada separada, nunca wildcard.

### `notification_preferences`

Preferencia individual. **Clasificación:** MIXED_SCOPE.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | Sí | — |
| `user_id` | `uuid` | No | — |
| `notification_type` | `text` | No | — |
| `medium` | `text` | No | — |
| `enabled` | `boolean` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- Índice B-tree: `user_id,organization_id`.
- UNIQUE NULLS NOT DISTINCT (`organization_id, user_id, notification_type, medium`).

**Acceso:** Scope explícito; rama NULL solo mediante operación privilegiada separada, nunca wildcard.

### `notifications`

Notificación lógica. **Clasificación:** MIXED_SCOPE.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | Sí | — |
| `semantic_key` | `text` | No | — |
| `notification_type` | `text` | No | — |
| `recipient_type` | `text` | No | — |
| `recipient_id` | `uuid` | Sí | — |
| `recipient_ref` | `jsonb` | Sí | — |
| `status` | `text` | No | — |
| `payload` | `jsonb` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- Índice B-tree: `organization_id,semantic_key`.
- CHECK enum: `recipient_type:CUSTOMER,USER,INVITEE`.
- UNIQUE NULLS NOT DISTINCT (`organization_id, semantic_key`).

**Acceso:** Scope explícito; rama NULL solo mediante operación privilegiada separada, nunca wildcard.

### `notification_deliveries`

Entrega por medio. **Clasificación:** MIXED_SCOPE.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | Sí | — |
| `notification_id` | `uuid` | No | — |
| `medium` | `text` | No | — |
| `operation_id` | `uuid` | No | — |
| `status` | `text` | No | — |
| `template_version_id` | `uuid` | Sí | — |
| `next_action_at` | `timestamptz` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- FK `notification_id` → `notifications.id`; NO ACTION. Validar igualdad de scope explícitamente, incluido NULL.
- FK `template_version_id` → `notification_template_versions.id`; NO ACTION. Validar igualdad de scope explícitamente, incluido NULL.
- UNIQUE: `notification_id,medium`.
- UNIQUE: `operation_id`.
- CHECK enum: `status:PENDING,EVALUATING,DISPATCHING,DISPATCHED,COMPLETED,SUPPRESSED,EXPIRED,FAILED,UNKNOWN`.

**Acceso:** Scope explícito; rama NULL solo mediante operación privilegiada separada, nunca wildcard.

### `notification_decisions`

Decisión vigencia. **Clasificación:** MIXED_SCOPE.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | Sí | — |
| `delivery_id` | `uuid` | No | — |
| `decision` | `text` | No | — |
| `reason` | `text` | No | — |
| `occurred_at` | `timestamptz` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- FK `delivery_id` → `notification_deliveries.id`; NO ACTION. Validar igualdad de scope explícitamente, incluido NULL.
- Índice B-tree: `delivery_id,occurred_at`.

**Acceso:** Scope explícito; rama NULL solo mediante operación privilegiada separada, nunca wildcard.

### `notification_delivery_attempts`

Intento entrega. **Clasificación:** MIXED_SCOPE.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | Sí | — |
| `delivery_id` | `uuid` | No | — |
| `attempt` | `integer` | No | — |
| `status` | `text` | No | — |
| `error` | `jsonb` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- FK `delivery_id` → `notification_deliveries.id`; NO ACTION. Validar igualdad de scope explícitamente, incluido NULL.
- UNIQUE: `delivery_id,attempt`.

**Acceso:** Scope explícito; rama NULL solo mediante operación privilegiada separada, nunca wildcard.

### `email_dispatches`

Email durable. **Clasificación:** MIXED_SCOPE.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | Sí | — |
| `delivery_id` | `uuid` | No | — |
| `operation_id` | `uuid` | No | — |
| `recipient` | `text` | No | — |
| `payload` | `jsonb` | No | — |
| `status` | `text` | No | — |
| `provider_id` | `text` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- FK `delivery_id` → `notification_deliveries.id`; NO ACTION. Validar igualdad de scope explícitamente, incluido NULL.
- UNIQUE: `operation_id`.
- CHECK enum: `status:QUEUED,SENDING,ACCEPTED,DELIVERED,BOUNCED,FAILED,UNKNOWN,CANCELLED`.

**Acceso:** Scope explícito; rama NULL solo mediante operación privilegiada separada, nunca wildcard.

### `in_app_notifications`

Bandeja persistente. **Clasificación:** MIXED_SCOPE.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | Sí | — |
| `delivery_id` | `uuid` | No | — |
| `user_id` | `uuid` | No | — |
| `content` | `jsonb` | No | — |
| `action` | `jsonb` | Sí | — |
| `read_at` | `timestamptz` | Sí | — |
| `dismissed_at` | `timestamptz` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- FK `delivery_id` → `notification_deliveries.id`; NO ACTION. Validar igualdad de scope explícitamente, incluido NULL.
- UNIQUE: `delivery_id`.
- Índice B-tree: `user_id,organization_id,created_at`.

**Acceso:** Scope explícito; rama NULL solo mediante operación privilegiada separada, nunca wildcard.

## Diagrama ER

Relaciones locales principales; no representa referencias débiles entre contextos.
```mermaid
erDiagram
    email_dispatches {
        uuid id PK
    }
    in_app_notifications {
        uuid id PK
    }
    notification_decisions {
        uuid id PK
    }
    notification_deliveries {
        uuid id PK
    }
    notification_delivery_attempts {
        uuid id PK
    }
    notification_policies {
        uuid id PK
    }
    notification_policy_rules {
        uuid id PK
    }
    notification_preferences {
        uuid id PK
    }
    notification_template_contents {
        uuid id PK
    }
    notification_template_customizations {
        uuid id PK
    }
    notification_template_versions {
        uuid id PK
    }
    notification_templates {
        uuid id PK
    }
    notifications {
        uuid id PK
    }
    notification_templates ||--o{ notification_template_versions : template_id
    notification_template_versions ||--o{ notification_template_contents : version_id
    notification_template_versions ||--o{ notification_template_customizations : version_id
    notification_policies ||--o{ notification_policy_rules : policy_id
    notifications ||--o{ notification_deliveries : notification_id
    notification_template_versions |o--o{ notification_deliveries : template_version_id
    notification_deliveries ||--o{ notification_decisions : delivery_id
    notification_deliveries ||--o{ notification_delivery_attempts : delivery_id
    notification_deliveries ||--o{ email_dispatches : delivery_id
    notification_deliveries ||--o{ in_app_notifications : delivery_id
```

## Reglas de implementación

- Aplicar [convenciones](../DATABASE-CONVENTIONS.md).
- UUID externos sin FK entre contextos; validar vía contrato público. Los estados sin CHECK enumerado y estructuras JSONB requieren concretar su contrato en el slice.
- Los índices propuestos no sustituyen EXPLAIN ni pruebas de concurrencia. Inmutabilidad y transiciones requieren dominio y, cuando corresponda, triggers.
