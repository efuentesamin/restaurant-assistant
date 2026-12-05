# Identity — especificación física v3.2

Especificación de implementación reconstruida: las reglas de negocio provienen del diseño aprobado; nombres normalizados, columnas auxiliares, tipos y defaults concretos son propuestas a validar en el vertical slice. No es una migración ejecutada.

users, accounts, sessions, verifications, email_change_requests, platform_role_assignments. Usuario canónico, email normalizado único incluso desactivado; Better Auth adapter sujeto a POC. Email verificado para ACTIVE; cambio explícito con una solicitud pendiente. Roles plataforma ADMIN/SUPPORT/BILLING separados, revocación histórica. Identidad global restringida.

## Inventario detallado

### `users`

Identidad canónica. **Clasificación:** GLOBAL.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `email` | `text` | No | — |
| `name` | `text` | Sí | — |
| `status` | `text` | No | PENDING_VERIFICATION |
| `email_verified_at` | `timestamptz` | Sí | — |
| `image_url` | `text` | Sí | — |
| `version` | `bigint` | No | 0 |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE: `email`.
- CHECK enum: `status:PENDING_VERIFICATION,ACTIVE,SUSPENDED,DEACTIVATED`.

**Acceso:** Sin RLS tenant; acceso restringido por rol propietario del contexto.

### `accounts`

Credenciales y cuentas externas. **Clasificación:** GLOBAL.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `user_id` | `uuid` | No | — |
| `provider` | `text` | No | — |
| `external_id` | `text` | No | — |
| `password_hash` | `text` | Sí | — |
| `access_token_encrypted` | `bytea` | Sí | — |
| `refresh_token_encrypted` | `bytea` | Sí | — |
| `expires_at` | `timestamptz` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- FK `user_id` → `users.id`; NO ACTION. 
- UNIQUE: `provider,external_id`.
- Índice B-tree: `user_id`.

**Acceso:** Sin RLS tenant; acceso restringido por rol propietario del contexto.

### `sessions`

Sesiones autenticadas. **Clasificación:** GLOBAL.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `user_id` | `uuid` | No | — |
| `token_hash` | `text` | No | — |
| `expires_at` | `timestamptz` | No | — |
| `ip_address` | `text` | Sí | — |
| `user_agent` | `text` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- FK `user_id` → `users.id`; NO ACTION. 
- UNIQUE: `token_hash`.
- Índice B-tree: `user_id,expires_at`.

**Acceso:** Sin RLS tenant; acceso restringido por rol propietario del contexto.

### `verifications`

Desafíos de verificación. **Clasificación:** GLOBAL.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `identifier` | `text` | No | — |
| `token_hash` | `text` | No | — |
| `purpose` | `text` | No | — |
| `expires_at` | `timestamptz` | No | — |
| `consumed_at` | `timestamptz` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE: `token_hash`.
- Índice B-tree: `identifier,purpose`.

**Acceso:** Sin RLS tenant; acceso restringido por rol propietario del contexto.

### `email_change_requests`

Cambio explícito de correo. **Clasificación:** GLOBAL.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `user_id` | `uuid` | No | — |
| `new_email` | `text` | No | — |
| `token_hash` | `text` | No | — |
| `status` | `text` | No | PENDING |
| `expires_at` | `timestamptz` | No | — |
| `resolved_at` | `timestamptz` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- FK `user_id` → `users.id`; NO ACTION. 
- UNIQUE: `token_hash`.
- UNIQUE parcial: `user_id:status='PENDING'`.

**Acceso:** Sin RLS tenant; acceso restringido por rol propietario del contexto.

### `platform_role_assignments`

Roles de plataforma. **Clasificación:** GLOBAL.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `user_id` | `uuid` | No | — |
| `role` | `text` | No | — |
| `granted_by` | `uuid` | No | — |
| `revoked_at` | `timestamptz` | Sí | — |
| `revoked_by` | `uuid` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- FK `user_id` → `users.id`; NO ACTION. 
- UNIQUE parcial: `user_id,role:revoked_at IS NULL`.
- CHECK enum: `role:ADMIN,SUPPORT,BILLING`.

**Acceso:** Sin RLS tenant; acceso restringido por rol propietario del contexto.

## Diagrama ER

Relaciones locales principales; no representa referencias débiles entre contextos.
```mermaid
erDiagram
    accounts {
        uuid id PK
    }
    email_change_requests {
        uuid id PK
    }
    platform_role_assignments {
        uuid id PK
    }
    sessions {
        uuid id PK
    }
    users {
        uuid id PK
    }
    verifications {
        uuid id PK
    }
    users ||--o{ accounts : user_id
    users ||--o{ sessions : user_id
    users ||--o{ email_change_requests : user_id
    users ||--o{ platform_role_assignments : user_id
```

## Reglas de implementación

- Aplicar [convenciones](../DATABASE-CONVENTIONS.md).
- UUID externos sin FK entre contextos; validar vía contrato público. Los estados sin CHECK enumerado y estructuras JSONB requieren concretar su contrato en el slice.
- Los índices propuestos no sustituyen EXPLAIN ni pruebas de concurrencia. Inmutabilidad y transiciones requieren dominio y, cuando corresponda, triggers.
