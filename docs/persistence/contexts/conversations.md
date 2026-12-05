# Conversations — especificación física v3.2

Especificación de implementación reconstruida: las reglas de negocio provienen del diseño aprobado; nombres normalizados, columnas auxiliares, tipos y defaults concretos son propuestas a validar en el vertical slice. No es una migración ejecutada.

Conversación persistente cliente/conexión, OPEN/CLOSED, reapertura inbound, AI_ACTIVE/HUMAN_REQUIRED/HUMAN_ACTIVE, controlVersion monotónica. Asignación manual, autoasignación takeover, actividad humana externa transfiere, resume explícito. Secuencia transaccional por conversación y timestamp original separado. Debounce 5s máximo 15s, transcripción espera máximo 30s configurable, solo agente activo. Permiso específico por operación con inicio autorizado, invalidación y reconciliación. Lectura independiente por usuario/conversación. Suprimir notificaciones automáticas consumidor durante atención humana sin replay. Tablas candidatas conversations, messages, conversation_turns, conversation_operation_permits, conversation_read_positions, conversation_authority_history.

## Inventario detallado

### `conversations`

Conversación persistente. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `connection_id` | `uuid` | No | — |
| `customer_id` | `uuid` | No | — |
| `location_id` | `uuid` | No | — |
| `status` | `text` | No | OPEN |
| `control` | `text` | No | AI_ACTIVE |
| `control_version` | `bigint` | No | 0 |
| `version` | `bigint` | No | 0 |
| `last_activity_at` | `timestamptz` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,connection_id,customer_id`.
- CHECK enum: `status:OPEN,CLOSED`.
- CHECK enum: `control:AI_ACTIVE,HUMAN_REQUIRED,HUMAN_ACTIVE`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `messages`

Mensaje original. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `conversation_id` | `uuid` | No | — |
| `sequence` | `bigint` | No | — |
| `direction` | `text` | No | — |
| `author_type` | `text` | No | — |
| `external_id` | `text` | Sí | — |
| `content` | `jsonb` | No | — |
| `occurred_at` | `timestamptz` | No | — |
| `recorded_at` | `timestamptz` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `conversation_id` → `conversations.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,conversation_id,sequence`.
- UNIQUE parcial: `organization_id,conversation_id,external_id:external_id IS NOT NULL`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `conversation_message_sequences`

Secuencia local. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `conversation_id` | `uuid` | No | — |
| `last_number` | `bigint` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `conversation_id` → `conversations.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,conversation_id`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `conversation_assignments`

Asignación humana. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `conversation_id` | `uuid` | No | — |
| `user_id` | `uuid` | No | — |
| `assigned_at` | `timestamptz` | No | — |
| `released_at` | `timestamptz` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `conversation_id` → `conversations.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE parcial: `organization_id,conversation_id:released_at IS NULL`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `conversation_control_history`

Cambios autoridad. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `conversation_id` | `uuid` | No | — |
| `control_version` | `bigint` | No | — |
| `control` | `text` | No | — |
| `actor_id` | `uuid` | Sí | — |
| `occurred_at` | `timestamptz` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `conversation_id` → `conversations.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,conversation_id,control_version`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `conversation_status_history`

Apertura cierre. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `conversation_id` | `uuid` | No | — |
| `status` | `text` | No | — |
| `occurred_at` | `timestamptz` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `conversation_id` → `conversations.id` compuesta con `organization_id`; NO ACTION. 
- Índice B-tree: `organization_id,conversation_id,occurred_at`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `conversation_turns`

Turno durable. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `conversation_id` | `uuid` | No | — |
| `status` | `text` | No | — |
| `first_message_at` | `timestamptz` | No | — |
| `seal_at` | `timestamptz` | No | — |
| `media_deadline` | `timestamptz` | Sí | — |
| `control_version` | `bigint` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `conversation_id` → `conversations.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE parcial: `organization_id,conversation_id:status='COLLECTING'`.
- CHECK enum: `status:COLLECTING,WAITING_FOR_MEDIA,SEALED,DISPATCHED,COMPLETED,CANCELLED,FAILED`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `conversation_turn_messages`

Miembros congelados. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `turn_id` | `uuid` | No | — |
| `message_id` | `uuid` | No | — |
| `position` | `integer` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `turn_id` → `conversation_turns.id` compuesta con `organization_id`; NO ACTION. 
- FK `message_id` → `messages.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,message_id`.
- UNIQUE: `organization_id,turn_id,position`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `conversation_operation_permits`

Permiso por operación. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `conversation_id` | `uuid` | No | — |
| `control_version` | `bigint` | No | — |
| `operation_id` | `uuid` | No | — |
| `operation_type` | `text` | No | — |
| `actor_id` | `uuid` | Sí | — |
| `owner_context` | `text` | No | — |
| `process_id` | `uuid` | Sí | — |
| `status` | `text` | No | — |
| `fingerprint` | `text` | No | — |
| `result` | `jsonb` | Sí | — |
| `granted_at` | `timestamptz` | No | — |
| `started_at` | `timestamptz` | Sí | — |
| `expires_at` | `timestamptz` | No | — |
| `invalidation_requested_at` | `timestamptz` | Sí | — |
| `resolved_at` | `timestamptz` | Sí | — |
| `version` | `bigint` | No | 0 |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `conversation_id` → `conversations.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,operation_id`.
- CHECK enum: `status:GRANTED,IN_PROGRESS,COMMITTED,ABORTED,REVOKED,RECONCILING,EXPIRED`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `message_transcriptions`

Resultado transcripción. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `message_id` | `uuid` | No | — |
| `text` | `text` | Sí | — |
| `status` | `text` | No | — |
| `selected` | `boolean` | No | false |
| `provider` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `message_id` → `messages.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE parcial: `organization_id,message_id:selected`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `message_processing_jobs`

Trabajo de media. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `message_id` | `uuid` | No | — |
| `kind` | `text` | No | — |
| `status` | `text` | No | — |
| `next_action_at` | `timestamptz` | Sí | — |
| `attempts` | `integer` | No | 0 |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `message_id` → `messages.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,message_id,kind`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `conversation_summaries`

Resumen versionado. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `conversation_id` | `uuid` | No | — |
| `through_sequence` | `bigint` | No | — |
| `content` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `conversation_id` → `conversations.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,conversation_id,through_sequence`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `conversation_read_positions`

Lectura por usuario. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `conversation_id` | `uuid` | No | — |
| `user_id` | `uuid` | No | — |
| `last_sequence` | `bigint` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `conversation_id` → `conversations.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,conversation_id,user_id`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

## Diagrama ER

Relaciones locales principales; no representa referencias débiles entre contextos.
```mermaid
erDiagram
    conversation_assignments {
        uuid id PK
    }
    conversation_control_history {
        uuid id PK
    }
    conversation_message_sequences {
        uuid id PK
    }
    conversation_operation_permits {
        uuid id PK
    }
    conversation_read_positions {
        uuid id PK
    }
    conversation_status_history {
        uuid id PK
    }
    conversation_summaries {
        uuid id PK
    }
    conversation_turn_messages {
        uuid id PK
    }
    conversation_turns {
        uuid id PK
    }
    conversations {
        uuid id PK
    }
    message_processing_jobs {
        uuid id PK
    }
    message_transcriptions {
        uuid id PK
    }
    messages {
        uuid id PK
    }
    conversations ||--o{ messages : conversation_id
    conversations ||--o{ conversation_message_sequences : conversation_id
    conversations ||--o{ conversation_assignments : conversation_id
    conversations ||--o{ conversation_control_history : conversation_id
    conversations ||--o{ conversation_status_history : conversation_id
    conversations ||--o{ conversation_turns : conversation_id
    conversation_turns ||--o{ conversation_turn_messages : turn_id
    messages ||--o{ conversation_turn_messages : message_id
    conversations ||--o{ conversation_operation_permits : conversation_id
    messages ||--o{ message_transcriptions : message_id
    messages ||--o{ message_processing_jobs : message_id
    conversations ||--o{ conversation_summaries : conversation_id
    conversations ||--o{ conversation_read_positions : conversation_id
```

## Reglas de implementación

- Aplicar [convenciones](../DATABASE-CONVENTIONS.md).
- UUID externos sin FK entre contextos; validar vía contrato público. Los estados sin CHECK enumerado y estructuras JSONB requieren concretar su contrato en el slice.
- Los índices propuestos no sustituyen EXPLAIN ni pruebas de concurrencia. Inmutabilidad y transiciones requieren dominio y, cuando corresponda, triggers.
