# Tenancy — especificación física v3.2

Especificación de implementación reconstruida: las reglas de negocio provienen del diseño aprobado; nombres normalizados, columnas auxiliares, tipos y defaults concretos son propuestas a validar en el vertical slice. No es una migración ejecutada.

organizations, memberships, membership_role_assignments, invitations, invitation_role_assignments. Org timezone y locale propios. Membership único org/user incluso removido; restaurar mediante nueva invitación. Roles en código OWNER/ADMIN/MANAGER/OPERATOR, scopes org/rest/location; OWNER solo org. Lock fila org para último propietario activo. Invitación pendiente única org/email, token hash, aceptación explícita verificada, múltiples asignaciones, historial de revocación. Descubrimiento de membresías limitado antes de scope.

## Inventario detallado

### `organizations`

Organización raíz. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `name` | `text` | No | — |
| `status` | `text` | No | PENDING_ACTIVATION |
| `timezone` | `text` | No | — |
| `locale` | `text` | No | — |
| `version` | `bigint` | No | 0 |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- CHECK enum: `status:PENDING_ACTIVATION,ACTIVE,SUSPENDED,CLOSED`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `memberships`

Vínculo histórico usuario organización. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `user_id` | `uuid` | No | — |
| `status` | `text` | No | — |
| `version` | `bigint` | No | 0 |
| `removed_at` | `timestamptz` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,user_id`.
- Índice B-tree: `user_id,status`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `membership_role_assignments`

Roles con ámbito. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `membership_id` | `uuid` | No | — |
| `role` | `text` | No | — |
| `scope_type` | `text` | No | — |
| `scope_id` | `uuid` | No | — |
| `granted_by` | `uuid` | No | — |
| `revoked_at` | `timestamptz` | Sí | — |
| `revoked_by` | `uuid` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `membership_id` → `memberships.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE parcial: `organization_id,membership_id,role,scope_type,scope_id:revoked_at IS NULL`.
- CHECK enum: `scope_type:ORGANIZATION,RESTAURANT,LOCATION`.
- CHECK enum: `role:OWNER,ADMIN,MANAGER,OPERATOR`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `invitations`

Invitación explícita. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `email` | `text` | No | — |
| `token_hash` | `text` | No | — |
| `status` | `text` | No | PENDING |
| `expires_at` | `timestamptz` | No | — |
| `invited_by` | `uuid` | No | — |
| `accepted_at` | `timestamptz` | Sí | — |
| `membership_id` | `uuid` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `membership_id` → `memberships.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `token_hash`.
- UNIQUE parcial: `organization_id,email:status='PENDING'`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `invitation_role_assignments`

Roles propuestos. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `invitation_id` | `uuid` | No | — |
| `role` | `text` | No | — |
| `scope_type` | `text` | No | — |
| `scope_id` | `uuid` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `invitation_id` → `invitations.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,invitation_id,role,scope_type,scope_id`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

## Diagrama ER

Relaciones locales principales; no representa referencias débiles entre contextos.
```mermaid
erDiagram
    invitation_role_assignments {
        uuid id PK
    }
    invitations {
        uuid id PK
    }
    membership_role_assignments {
        uuid id PK
    }
    memberships {
        uuid id PK
    }
    organizations {
        uuid id PK
    }
    memberships ||--o{ membership_role_assignments : membership_id
    memberships |o--o{ invitations : membership_id
    invitations ||--o{ invitation_role_assignments : invitation_id
```

## Reglas de implementación

- Aplicar [convenciones](../DATABASE-CONVENTIONS.md).
- UUID externos sin FK entre contextos; validar vía contrato público. Los estados sin CHECK enumerado y estructuras JSONB requieren concretar su contrato en el slice.
- Los índices propuestos no sustituyen EXPLAIN ni pruebas de concurrencia. Inmutabilidad y transiciones requieren dominio y, cuando corresponda, triggers.
