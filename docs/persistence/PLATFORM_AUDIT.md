# Platform_Audit — especificación física v3.2

Especificación de implementación reconstruida: las reglas de negocio provienen del diseño aprobado; nombres normalizados, columnas auxiliares, tipos y defaults concretos son propuestas a validar en el vertical slice. No es una migración ejecutada.



## Inventario detallado

### `audit_record_projections`

Auditoría consolidada. **Clasificación:** MIXED_SCOPE.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | Sí | — |
| `source` | `text` | No | — |
| `source_id` | `uuid` | No | — |
| `actor_type` | `text` | No | — |
| `actor_id` | `uuid` | Sí | — |
| `action` | `text` | No | — |
| `resource_type` | `text` | No | — |
| `resource_id` | `uuid` | No | — |
| `occurred_at` | `timestamptz` | No | — |
| `metadata` | `jsonb` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE: `source,source_id`.
- Índice B-tree: `organization_id,occurred_at`.

**Acceso:** Scope explícito; rama NULL solo mediante operación privilegiada separada, nunca wildcard.

## Diagrama ER

Relaciones locales principales; no representa referencias débiles entre contextos.
```mermaid
erDiagram
    audit_record_projections {
        uuid id PK
    }
```

## Reglas de implementación

- Aplicar [convenciones](DATABASE-CONVENTIONS.md).
- UUID externos sin FK entre contextos; validar vía contrato público. Los estados sin CHECK enumerado y estructuras JSONB requieren concretar su contrato en el slice.
- Los índices propuestos no sustituyen EXPLAIN ni pruebas de concurrencia. Inmutabilidad y transiciones requieren dominio y, cuando corresponda, triggers.
