# Catalog

## Agregados
Category, Product, ModifierGroup, LocationAvailability (candidatos). Los límites no aprobados expresamente son candidatos de implementación.

## Reglas y decisiones
Categorías planas, producto en múltiples categorías. Todo producto tiene variante interna. Grupos reutilizables con reglas y precios compartidos. Combos de un nivel, componentes con modificadores simples. Disponibilidad de modificadores compartida por sucursal con ajustes específicos por producto; disponible por defecto salvo excepciones. Revalidar precios y reconfirmar si cambian. CSV de productos, categorías y variantes; transacción por producto y reporte de errores.

## Commands candidatos
- `CreateCategoryCommand`
- `CreateProductCommand`
- `UpdateVariantCommand`
- `PublishProductCommand`
- `UpdateModifierGroupCommand`
- `SetLocationAvailabilityCommand`
- `ImportCatalogProductCommand`

## Queries candidatas
- `SearchProductsQuery`
- `GetProductQuery`
- `ListCatalogQuery`
- `PreviewCatalogImportQuery`

## Domain Events candidatos
`ProductCreated`, `ProductPublished`, `ProductPriceChanged`, `AvailabilityChanged`, `ModifierGroupChanged`

## Public API candidata
`searchProducts`, `getProduct`, `quoteItems`, `validateSelection`

## Persistencia
Schema propio, UoW local, inbox/outbox independientes, auditoría local para cambios sensibles. Referencias externas débiles. Ver revisión transversal para protocolos y límites de consistencia. No constituye diseño SQL ni contrato compilado.


## Ejemplo ilustrativo (v3.1)

```mermaid
erDiagram
 PRODUCT ||--|{ VARIANT : ofrece
 PRODUCT }o--o{ CATEGORY : clasifica
 PRODUCT }o--o{ MODIFIER_GROUP : asigna
 MODIFIER_GROUP ||--o{ MODIFIER_OPTION : contiene
```
Ejemplo: hamburguesa con variante única interna y grupo de extras reutilizable. Agotado a nivel superior prevalece sobre disponibilidad inferior.
Modelo lógico ilustrativo; no implica FKs entre contextos.
