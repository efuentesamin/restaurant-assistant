# Catalog — especificación física v3.2

Especificación de implementación reconstruida: las reglas de negocio provienen del diseño aprobado; nombres normalizados, columnas auxiliares, tipos y defaults concretos son propuestas a validar en el vertical slice. No es una migración ejecutada.

categories, products, product_categories, product_images, product_aliases, product_variants, modifier_groups, modifier_options, product_modifier_groups, product_modifier_group_variants, combo_components, combo_component_choices, combo_choice_modifier_groups, product_availability, variant_availability, modifier_group_availability, modifier_option_availability, product_option_availability, product_search_documents, catalog_import_jobs, catalog_import_items, catalog_coordination. Categorías planas múltiples, variante interna obligatoria y default activo, SKU opcional único restaurante incluso archivado. Grupos reutilizables; ajustes no negativos; combos un nivel, alternativas estándar y asignación explícita de grupos existentes. Disponibilidad dispersa default available, restricciones superiores dominan, sellability por factibilidad. FTS + pg_trgm proyección local. CSV CREATE_ONLY/UPSERT_BY_ID con versión, preview y UoW por producto. Lock fila coordinación restaurante para estructura. Cotización consistente y fingerprint semántico; sin reservas de inventario.

## Inventario detallado

### `categories`

Categoría plana. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `restaurant_id` | `uuid` | No | — |
| `name` | `text` | No | — |
| `status` | `text` | No | — |
| `version` | `bigint` | No | 0 |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- Índice B-tree: `organization_id,restaurant_id`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `products`

Producto raíz. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `restaurant_id` | `uuid` | No | — |
| `name` | `text` | No | — |
| `description` | `text` | Sí | — |
| `kind` | `text` | No | — |
| `status` | `text` | No | DRAFT |
| `version` | `bigint` | No | 0 |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- CHECK enum: `kind:STANDARD,COMBO`.
- CHECK enum: `status:DRAFT,PUBLISHED,UNPUBLISHED,ARCHIVED`.
- Índice B-tree: `organization_id,restaurant_id,status`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `product_categories`

Clasificación múltiple. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `product_id` | `uuid` | No | — |
| `category_id` | `uuid` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `product_id` → `products.id` compuesta con `organization_id`; NO ACTION. 
- FK `category_id` → `categories.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,product_id,category_id`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `product_images`

Imágenes. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `product_id` | `uuid` | No | — |
| `object_key` | `text` | No | — |
| `position` | `integer` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `product_id` → `products.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,product_id,position`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `product_aliases`

Alias de búsqueda. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `product_id` | `uuid` | No | — |
| `alias` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `product_id` → `products.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,product_id,alias`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `product_variants`

Variante interna. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `product_id` | `uuid` | No | — |
| `restaurant_id` | `uuid` | No | — |
| `name` | `text` | No | — |
| `sku` | `text` | Sí | — |
| `price` | `bigint` | No | — |
| `is_default` | `boolean` | No | false |
| `status` | `text` | No | — |
| `version` | `bigint` | No | 0 |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `product_id` → `products.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE parcial: `organization_id,restaurant_id,sku:sku IS NOT NULL`.
- UNIQUE parcial: `organization_id,product_id:is_default AND status='ACTIVE'`.
- CHECK: `price >= 0`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `modifier_groups`

Grupo reutilizable. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `restaurant_id` | `uuid` | No | — |
| `name` | `text` | No | — |
| `min_selections` | `integer` | No | 0 |
| `max_selections` | `integer` | No | — |
| `version` | `bigint` | No | 0 |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- CHECK: `min_selections >= 0 AND max_selections >= min_selections`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `modifier_options`

Opción de grupo. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `group_id` | `uuid` | No | — |
| `name` | `text` | No | — |
| `kind` | `text` | No | — |
| `referenced_product_id` | `uuid` | Sí | — |
| `price_delta` | `bigint` | No | 0 |
| `status` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `group_id` → `modifier_groups.id` compuesta con `organization_id`; NO ACTION. 
- FK `referenced_product_id` → `products.id` compuesta con `organization_id`; NO ACTION. 
- CHECK enum: `kind:ADD_ON,EXCLUSION,PRODUCT_REFERENCE`.
- CHECK: `price_delta >= 0`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `product_modifier_groups`

Asignación de grupo. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `product_id` | `uuid` | No | — |
| `group_id` | `uuid` | No | — |
| `applicability` | `text` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `product_id` → `products.id` compuesta con `organization_id`; NO ACTION. 
- FK `group_id` → `modifier_groups.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,product_id,group_id`.
- CHECK enum: `applicability:ALL_VARIANTS,SELECTED_VARIANTS`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `product_modifier_group_variants`

Variantes aplicables. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `assignment_id` | `uuid` | No | — |
| `variant_id` | `uuid` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `assignment_id` → `product_modifier_groups.id` compuesta con `organization_id`; NO ACTION. 
- FK `variant_id` → `product_variants.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,assignment_id,variant_id`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `combo_components`

Componente de combo. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `product_id` | `uuid` | No | — |
| `name` | `text` | No | — |
| `quantity` | `integer` | No | — |
| `position` | `integer` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `product_id` → `products.id` compuesta con `organization_id`; NO ACTION. 
- CHECK: `quantity > 0`.
- UNIQUE: `organization_id,product_id,position`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `combo_component_choices`

Alternativa estándar. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `component_id` | `uuid` | No | — |
| `variant_id` | `uuid` | No | — |
| `price_delta` | `bigint` | No | 0 |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `component_id` → `combo_components.id` compuesta con `organization_id`; NO ACTION. 
- FK `variant_id` → `product_variants.id` compuesta con `organization_id`; NO ACTION. 
- CHECK: `price_delta >= 0`.
- UNIQUE: `organization_id,component_id,variant_id`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `combo_choice_modifier_groups`

Grupos de alternativa. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `choice_id` | `uuid` | No | — |
| `group_id` | `uuid` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `choice_id` → `combo_component_choices.id` compuesta con `organization_id`; NO ACTION. 
- FK `group_id` → `modifier_groups.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,choice_id,group_id`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `product_availability`

Disponibilidad producto. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `location_id` | `uuid` | No | — |
| `product_id` | `uuid` | No | — |
| `available` | `boolean` | No | true |
| `version` | `bigint` | No | 0 |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `product_id` → `products.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,location_id,product_id`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `variant_availability`

Disponibilidad variante. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `location_id` | `uuid` | No | — |
| `variant_id` | `uuid` | No | — |
| `available` | `boolean` | No | true |
| `version` | `bigint` | No | 0 |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `variant_id` → `product_variants.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,location_id,variant_id`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `modifier_group_availability`

Disponibilidad grupo. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `location_id` | `uuid` | No | — |
| `group_id` | `uuid` | No | — |
| `available` | `boolean` | No | true |
| `version` | `bigint` | No | 0 |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `group_id` → `modifier_groups.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,location_id,group_id`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `modifier_option_availability`

Disponibilidad opción. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `location_id` | `uuid` | No | — |
| `option_id` | `uuid` | No | — |
| `available` | `boolean` | No | true |
| `version` | `bigint` | No | 0 |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `option_id` → `modifier_options.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,location_id,option_id`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `product_option_availability`

Ajuste por producto. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `location_id` | `uuid` | No | — |
| `product_id` | `uuid` | No | — |
| `option_id` | `uuid` | No | — |
| `available` | `boolean` | No | true |
| `version` | `bigint` | No | 0 |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `product_id` → `products.id` compuesta con `organization_id`; NO ACTION. 
- FK `option_id` → `modifier_options.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,location_id,product_id,option_id`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `product_search_documents`

Proyección de búsqueda. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `product_id` | `uuid` | No | — |
| `restaurant_id` | `uuid` | No | — |
| `search_text` | `text` | No | — |
| `search_vector` | `tsvector` | No | — |
| `source_version` | `bigint` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `product_id` → `products.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,product_id`.
- GIN: `search_vector`.
- GIN gin_trgm_ops: `search_text`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `catalog_import_jobs`

Importación CSV. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `restaurant_id` | `uuid` | No | — |
| `mode` | `text` | No | — |
| `status` | `text` | No | — |
| `object_key` | `text` | No | — |
| `requested_by` | `uuid` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- CHECK enum: `mode:CREATE_ONLY,UPSERT_BY_ID`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `catalog_import_items`

Resultado por producto. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `job_id` | `uuid` | No | — |
| `row_number` | `integer` | No | — |
| `normalized_data` | `jsonb` | No | — |
| `expected_version` | `bigint` | Sí | — |
| `status` | `text` | No | — |
| `error` | `jsonb` | Sí | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- FK `job_id` → `catalog_import_jobs.id` compuesta con `organization_id`; NO ACTION. 
- UNIQUE: `organization_id,job_id,row_number`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

### `catalog_coordination`

Fila de lock estructural. **Clasificación:** TENANT.

| Columna | PostgreSQL | NULL | Default |
|---|---|---|---|
| `id` | `uuid` | No | — |
| `created_at` | `timestamptz` | No | now() |
| `organization_id` | `uuid` | No | — |
| `restaurant_id` | `uuid` | No | — |

**Constraints e índices:** PK `id` (UUID v7 aplicación).
- UNIQUE `(organization_id, id)`; índice de scope por prefijo tenant.
- UNIQUE: `organization_id,restaurant_id`.

**Acceso:** RLS tenant fail-closed; autorización adicional por sucursal cuando aplique.

## Diagrama ER

Relaciones locales principales; no representa referencias débiles entre contextos.
```mermaid
erDiagram
    catalog_coordination {
        uuid id PK
    }
    catalog_import_items {
        uuid id PK
    }
    catalog_import_jobs {
        uuid id PK
    }
    categories {
        uuid id PK
    }
    combo_choice_modifier_groups {
        uuid id PK
    }
    combo_component_choices {
        uuid id PK
    }
    combo_components {
        uuid id PK
    }
    modifier_group_availability {
        uuid id PK
    }
    modifier_groups {
        uuid id PK
    }
    modifier_option_availability {
        uuid id PK
    }
    modifier_options {
        uuid id PK
    }
    product_aliases {
        uuid id PK
    }
    product_availability {
        uuid id PK
    }
    product_categories {
        uuid id PK
    }
    product_images {
        uuid id PK
    }
    product_modifier_group_variants {
        uuid id PK
    }
    product_modifier_groups {
        uuid id PK
    }
    product_option_availability {
        uuid id PK
    }
    product_search_documents {
        uuid id PK
    }
    product_variants {
        uuid id PK
    }
    products {
        uuid id PK
    }
    variant_availability {
        uuid id PK
    }
    products ||--o{ product_categories : product_id
    categories ||--o{ product_categories : category_id
    products ||--o{ product_images : product_id
    products ||--o{ product_aliases : product_id
    products ||--o{ product_variants : product_id
    modifier_groups ||--o{ modifier_options : group_id
    products |o--o{ modifier_options : referenced_product_id
    products ||--o{ product_modifier_groups : product_id
    modifier_groups ||--o{ product_modifier_groups : group_id
    product_modifier_groups ||--o{ product_modifier_group_variants : assignment_id
    product_variants ||--o{ product_modifier_group_variants : variant_id
    products ||--o{ combo_components : product_id
    combo_components ||--o{ combo_component_choices : component_id
    product_variants ||--o{ combo_component_choices : variant_id
    combo_component_choices ||--o{ combo_choice_modifier_groups : choice_id
    modifier_groups ||--o{ combo_choice_modifier_groups : group_id
    products ||--o{ product_availability : product_id
    product_variants ||--o{ variant_availability : variant_id
    modifier_groups ||--o{ modifier_group_availability : group_id
    modifier_options ||--o{ modifier_option_availability : option_id
    products ||--o{ product_option_availability : product_id
    modifier_options ||--o{ product_option_availability : option_id
    products ||--o{ product_search_documents : product_id
    catalog_import_jobs ||--o{ catalog_import_items : job_id
```

## Reglas de implementación

- Aplicar [convenciones](../DATABASE-CONVENTIONS.md).
- UUID externos sin FK entre contextos; validar vía contrato público. Los estados sin CHECK enumerado y estructuras JSONB requieren concretar su contrato en el slice.
- Los índices propuestos no sustituyen EXPLAIN ni pruebas de concurrencia. Inmutabilidad y transiciones requieren dominio y, cuando corresponda, triggers.
