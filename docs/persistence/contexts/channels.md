# Channels — especificación física v3.2

Especificación de implementación reconstruida: las reglas de negocio provienen del diseño aprobado; nombres normalizados, columnas auxiliares, tipos y defaults concretos son propuestas a validar en el vertical slice. No es una migración ejecutada.

Conexiones genéricas y configuración WhatsApp específica; nueva conexión tras desconexión definitiva, conservar identidad en suspensión/rotación. Credenciales cifradas clave maestra externa adapter reemplazable. Embedded Signup state único 15min configurable. Webhook raw firmado persistido antes ACK; PG ordinario/S3 excepcionalmente grande. Outbound UNKNOWN ante ambigüedad, reconciliar antes de reenvío. Un número activo sucursal; WABA/phone únicos según alcance. whatsapp_template_bindings por conexión/clave lógica/idioma. Tablas candidatas channel_connections, whatsapp_connections, channel_credentials, embedded_signup_sessions, webhook_receipts, inbound_messages, outbound_messages, message_delivery_receipts, whatsapp_template_bindings. API oficial, Coexistence sujeto a POC.

## Inventario detallado

### `channel_connections`

Conexión genérica. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `restaurant_id` | `uuid` | No | — |
| `location_id` | `uuid` | No | — |
| `kind` | `text` | No | — |
| `status` | `text` | No | — |
| `version` | `bigint` | No | 0 |
| `disconnected_at` | `timestamptz` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE parcial: `organization_id,location_id,kind:disconnected_at IS NULL`.
- CHECK enum: `status:PENDING_AUTHORIZATION,VERIFYING,CONNECTED,SUSPENDED,DISCONNECTED,ERROR`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `whatsapp_connections`

Activos Meta. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `connection_id` | `uuid` | No | — |
| `waba_id` | `text` | No | — |
| `phone_number_id` | `text` | No | — |
| `released_at` | `timestamptz` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `connection_id` → `channel_connections.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,connection_id`.
- UNIQUE parcial: `phone_number_id:released_at IS NULL`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `connection_credentials`

Credencial cifrada. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `connection_id` | `uuid` | No | — |
| `ciphertext` | `bytea` | No | — |
| `key_version` | `text` | No | — |
| `expires_at` | `timestamptz` | Sí | — |
| `revoked_at` | `timestamptz` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `connection_id` → `channel_connections.id` compuesta con `organization_id`; NO ACTION. 
- Índice B-tree: `organization_id,connection_id`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `embedded_signup_sessions`

Alta temporal. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `location_id` | `uuid` | No | — |
| `state_hash` | `text` | No | — |
| `expires_at` | `timestamptz` | No | — |
| `consumed_at` | `timestamptz` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `state_hash`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `webhook_receipts`

Recepción previa a ACK. **Clasificación:** PLATFORM_PRIVATE.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | Sí | — |
| `fingerprint` | `text` | No | — |
| `payload` | `jsonb` | Sí | — |
| `object_key` | `text` | Sí | — |
| `received_at` | `timestamptz` | No | — |
| `status` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE: `fingerprint`.
- CHECK: `num_nonnulls(payload,object_key) = 1`.

**Acceso:** Acceso exclusivo a roles técnicos/plataforma autorizados; aplicar RLS si existe tenant.

### `inbound_messages`

Mensaje normalizado. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `connection_id` | `uuid` | No | — |
| `external_id` | `text` | No | — |
| `sender_id` | `text` | No | — |
| `content` | `jsonb` | No | — |
| `occurred_at` | `timestamptz` | No | — |
| `received_at` | `timestamptz` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `connection_id` → `channel_connections.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,connection_id,external_id`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `media_assets`

Media privada. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `connection_id` | `uuid` | No | — |
| `external_id` | `text` | No | — |
| `object_key` | `text` | Sí | — |
| `mime_type` | `text` | No | — |
| `status` | `text` | No | — |
| `expires_at` | `timestamptz` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `connection_id` → `channel_connections.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,connection_id,external_id`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `outbound_messages`

Envío durable. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `connection_id` | `uuid` | No | — |
| `operation_id` | `uuid` | No | — |
| `conversation_message_id` | `uuid` | Sí | — |
| `external_id` | `text` | Sí | — |
| `payload` | `jsonb` | No | — |
| `status` | `text` | No | QUEUED |
| `version` | `bigint` | No | 0 |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `connection_id` → `channel_connections.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,operation_id`.
- UNIQUE parcial: `organization_id,connection_id,external_id:external_id IS NOT NULL`.
- UNIQUE parcial: `organization_id,connection_id,conversation_message_id:conversation_message_id IS NOT NULL`.
- CHECK enum: `status:QUEUED,SENDING,ACCEPTED_BY_PROVIDER,SENT,DELIVERED,READ,FAILED,UNKNOWN,CANCELLED`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `outbound_message_attempts`

Intento proveedor. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `message_id` | `uuid` | No | — |
| `attempt` | `integer` | No | — |
| `status` | `text` | No | — |
| `started_at` | `timestamptz` | No | — |
| `finished_at` | `timestamptz` | Sí | — |
| `error` | `jsonb` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `message_id` → `outbound_messages.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,message_id,attempt`.
- CHECK enum: `status:STARTED,ACCEPTED,REJECTED_RETRYABLE,REJECTED_PERMANENT,AMBIGUOUS`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `message_status_receipts`

Recibo proveedor. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `connection_id` | `uuid` | No | — |
| `fingerprint` | `text` | No | — |
| `external_id` | `text` | No | — |
| `status` | `text` | No | — |
| `occurred_at` | `timestamptz` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `connection_id` → `channel_connections.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,connection_id,fingerprint`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `connection_status_history`

Historial conexión. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `connection_id` | `uuid` | No | — |
| `status` | `text` | No | — |
| `reason` | `text` | Sí | — |
| `occurred_at` | `timestamptz` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `connection_id` → `channel_connections.id` compuesta con `organization_id`; NO ACTION. 
- Índice B-tree: `organization_id,connection_id,occurred_at`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `provider_usage_records`

Consumo proveedor. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `connection_id` | `uuid` | No | — |
| `semantic_key` | `text` | No | — |
| `metric` | `text` | No | — |
| `quantity` | `numeric(30,12)` | No | — |
| `occurred_at` | `timestamptz` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `connection_id` → `channel_connections.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,semantic_key`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `whatsapp_template_bindings`

Plantilla lógica por conexión. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `connection_id` | `uuid` | No | — |
| `logical_key` | `text` | No | — |
| `locale` | `text` | No | — |
| `provider_name` | `text` | No | — |
| `status` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `connection_id` → `channel_connections.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,connection_id,logical_key,locale`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

## Diagrama ER

Relaciones locales principales; no representa referencias débiles entre contextos.
```mermaid
erDiagram
    channel_connections {
        uuid id PK
    }
    connection_credentials {
        uuid id PK
    }
    connection_status_history {
        uuid id PK
    }
    embedded_signup_sessions {
        uuid id PK
    }
    inbound_messages {
        uuid id PK
    }
    media_assets {
        uuid id PK
    }
    message_status_receipts {
        uuid id PK
    }
    outbound_message_attempts {
        uuid id PK
    }
    outbound_messages {
        uuid id PK
    }
    provider_usage_records {
        uuid id PK
    }
    webhook_receipts {
        uuid id PK
    }
    whatsapp_connections {
        uuid id PK
    }
    whatsapp_template_bindings {
        uuid id PK
    }
    channel_connections ||--o{ whatsapp_connections : connection_id
    channel_connections ||--o{ connection_credentials : connection_id
    channel_connections ||--o{ inbound_messages : connection_id
    channel_connections ||--o{ media_assets : connection_id
    channel_connections ||--o{ outbound_messages : connection_id
    outbound_messages ||--o{ outbound_message_attempts : message_id
    channel_connections ||--o{ message_status_receipts : connection_id
    channel_connections ||--o{ connection_status_history : connection_id
    channel_connections ||--o{ provider_usage_records : connection_id
    channel_connections ||--o{ whatsapp_template_bindings : connection_id
```

## Reglas de implementación

- Aplicar [convenciones](../DATABASE-CONVENTIONS.md).
- UUID externos sin FK entre contextos; validar vía contrato público. Los estados sin CHECK enumerado y estructuras JSONB requieren concretar su contrato en el slice.
- Los índices propuestos no sustituyen EXPLAIN ni pruebas de concurrencia. Inmutabilidad y transiciones requieren dominio y, cuando corresponda, triggers.
