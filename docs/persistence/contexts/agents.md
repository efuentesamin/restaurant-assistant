# Agents — especificación física v3.2

Especificación de implementación reconstruida: las reglas de negocio provienen del diseño aprobado; nombres normalizados, columnas auxiliares, tipos y defaults concretos son propuestas a validar en el vertical slice. No es una migración ejecutada.

Un agente por restaurante, contexto sucursal. Borrador mutable separado, versiones publicadas inmutables. KB versiones por entrada, FTS/pg_trgm. Una ejecución productiva activa por conversación, leases/fencing. Tool invocations durables por invocación lógica, operationId estable. LangGraph checkpointer PG oficial encapsulado, schema técnico sujeto a POC; no autoridad de dominio. Playground composition root aislado, JSONB versionado, 24h inactividad, lecturas reales autorizadas y escrituras aisladas, consumo separado. Metadatos operativos y trazas temporales redactadas. Retención configurable, sin particionamiento inicial. Tablas candidatas agents, agent_drafts, agent_versions, knowledge_entries, knowledge_entry_versions, agent_executions, tool_invocations, playground_sessions, agent_traces.

## Inventario detallado

### `agents`

Agente restaurante. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `restaurant_id` | `uuid` | No | — |
| `status` | `text` | No | — |
| `archived_at` | `timestamptz` | Sí | — |
| `version` | `bigint` | No | 0 |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE parcial: `organization_id,restaurant_id:archived_at IS NULL`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `agent_configuration_drafts`

Borrador mutable. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `agent_id` | `uuid` | No | — |
| `configuration` | `jsonb` | No | — |
| `version` | `bigint` | No | 0 |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `agent_id` → `agents.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,agent_id`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `agent_configuration_versions`

Configuración publicada. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `agent_id` | `uuid` | No | — |
| `revision` | `integer` | No | — |
| `configuration` | `jsonb` | No | — |
| `published_at` | `timestamptz` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `agent_id` → `agents.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,agent_id,revision`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `knowledge_entries`

Entrada FAQ. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `agent_id` | `uuid` | No | — |
| `status` | `text` | No | — |
| `version` | `bigint` | No | 0 |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `agent_id` → `agents.id` compuesta con `organization_id`; NO ACTION. 
- Índice B-tree: `organization_id,agent_id`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `knowledge_entry_versions`

Snapshot FAQ. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `entry_id` | `uuid` | No | — |
| `revision` | `integer` | No | — |
| `question` | `text` | No | — |
| `answer` | `text` | No | — |
| `search_vector` | `tsvector` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `entry_id` → `knowledge_entries.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,entry_id,revision`.
- GIN: `search_vector`.
- GIN gin_trgm_ops: `question`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `agent_executions`

Ejecución lógica. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `agent_id` | `uuid` | No | — |
| `conversation_id` | `uuid` | Sí | — |
| `turn_id` | `uuid` | Sí | — |
| `configuration_version_id` | `uuid` | Sí | — |
| `configuration_snapshot` | `jsonb` | Sí | — |
| `environment` | `text` | No | — |
| `status` | `text` | No | — |
| `control_version` | `bigint` | Sí | — |
| `lease_token` | `uuid` | Sí | — |
| `lease_generation` | `bigint` | No | 0 |
| `lease_expires_at` | `timestamptz` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `agent_id` → `agents.id` compuesta con `organization_id`; NO ACTION. 
- FK `configuration_version_id` → `agent_configuration_versions.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE parcial: `organization_id,turn_id:environment='PRODUCTION'`.
- UNIQUE parcial: `organization_id,conversation_id:environment='PRODUCTION' AND status IN ('RUNNING','WAITING_RETRY')`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `agent_execution_attempts`

Intento ejecución. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `execution_id` | `uuid` | No | — |
| `attempt` | `integer` | No | — |
| `status` | `text` | No | — |
| `started_at` | `timestamptz` | No | — |
| `finished_at` | `timestamptz` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `execution_id` → `agent_executions.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,execution_id,attempt`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `agent_tool_invocations`

Invocación idempotente. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `execution_id` | `uuid` | No | — |
| `logical_key` | `text` | No | — |
| `operation_id` | `uuid` | No | — |
| `tool_name` | `text` | No | — |
| `input` | `jsonb` | No | — |
| `result` | `jsonb` | Sí | — |
| `status` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `execution_id` → `agent_executions.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,execution_id,logical_key`.
- UNIQUE: `organization_id,operation_id`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `agent_model_calls`

Uso modelo. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `execution_id` | `uuid` | No | — |
| `provider` | `text` | No | — |
| `model` | `text` | No | — |
| `input_tokens` | `bigint` | Sí | — |
| `output_tokens` | `bigint` | Sí | — |
| `status` | `text` | No | — |
| `cost` | `numeric(30,12)` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `execution_id` → `agent_executions.id` compuesta con `organization_id`; NO ACTION. 
- Índice B-tree: `organization_id,execution_id`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `agent_execution_steps`

Traza redactada. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `execution_id` | `uuid` | No | — |
| `sequence` | `bigint` | No | — |
| `kind` | `text` | No | — |
| `metadata` | `jsonb` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `execution_id` → `agent_executions.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,execution_id,sequence`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `agent_runtime_threads`

Mapeo checkpoint. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `conversation_id` | `uuid` | Sí | — |
| `playground_session_id` | `uuid` | Sí | — |
| `thread_id` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `playground_session_id` → `playground_sessions.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `thread_id`.
- CHECK: `num_nonnulls(conversation_id,playground_session_id) = 1`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `playground_sessions`

Sandbox aislado. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `agent_id` | `uuid` | No | — |
| `user_id` | `uuid` | No | — |
| `configuration_snapshot` | `jsonb` | No | — |
| `last_activity_at` | `timestamptz` | No | — |
| `expires_at` | `timestamptz` | No | — |
| `status` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `agent_id` → `agents.id` compuesta con `organization_id`; NO ACTION. 
- Índice B-tree: `organization_id,expires_at`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `playground_messages`

Mensaje sandbox. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `session_id` | `uuid` | No | — |
| `sequence` | `bigint` | No | — |
| `content` | `jsonb` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `session_id` → `playground_sessions.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,session_id,sequence`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `playground_state`

Estado simulado. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `session_id` | `uuid` | No | — |
| `state` | `jsonb` | No | — |
| `state_version` | `integer` | No | — |
| `version` | `bigint` | No | 0 |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `session_id` → `playground_sessions.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,session_id`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

## Diagrama ER

Relaciones locales principales; no representa referencias débiles entre contextos.
```mermaid
erDiagram
    agent_configuration_drafts {
        uuid id PK
    }
    agent_configuration_versions {
        uuid id PK
    }
    agent_execution_attempts {
        uuid id PK
    }
    agent_execution_steps {
        uuid id PK
    }
    agent_executions {
        uuid id PK
    }
    agent_model_calls {
        uuid id PK
    }
    agent_runtime_threads {
        uuid id PK
    }
    agent_tool_invocations {
        uuid id PK
    }
    agents {
        uuid id PK
    }
    knowledge_entries {
        uuid id PK
    }
    knowledge_entry_versions {
        uuid id PK
    }
    playground_messages {
        uuid id PK
    }
    playground_sessions {
        uuid id PK
    }
    playground_state {
        uuid id PK
    }
    agents ||--o{ agent_configuration_drafts : agent_id
    agents ||--o{ agent_configuration_versions : agent_id
    agents ||--o{ knowledge_entries : agent_id
    knowledge_entries ||--o{ knowledge_entry_versions : entry_id
    agents ||--o{ agent_executions : agent_id
    agent_configuration_versions |o--o{ agent_executions : configuration_version_id
    agent_executions ||--o{ agent_execution_attempts : execution_id
    agent_executions ||--o{ agent_tool_invocations : execution_id
    agent_executions ||--o{ agent_model_calls : execution_id
    agent_executions ||--o{ agent_execution_steps : execution_id
    playground_sessions |o--o{ agent_runtime_threads : playground_session_id
    agents ||--o{ playground_sessions : agent_id
    playground_sessions ||--o{ playground_messages : session_id
    playground_sessions ||--o{ playground_state : session_id
```

## Reglas de implementación

- Aplicar [convenciones](../DATABASE-CONVENTIONS.md).
- UUID externos sin FK entre contextos; validar vía contrato público. Los estados sin CHECK enumerado y estructuras JSONB requieren concretar su contrato en el slice.
- Los índices propuestos no sustituyen EXPLAIN ni pruebas de concurrencia. Inmutabilidad y transiciones requieren dominio y, cuando corresponda, triggers.
