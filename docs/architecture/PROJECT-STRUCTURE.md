# Estructura del monorepo

Principio aprobado: dominio primero, capas después, tanto en apps como libs. Los nombres siguientes son propuesta de scaffolding.

```text
apps/
  core-api/src/
    orders/{routes,controllers,mappers}/
    catalog/{routes,controllers}/
    conversations/
    channels/
    platform/{http,bootstrap}/
  worker/src/
    conversations/{jobs,handlers}/
    channels/{jobs,handlers}/
    orders/{consumers}/
    platform/{queues,bootstrap}/
  restaurant-portal/src/
    orders/{pages,components,hooks,api}/
    catalog/{pages,components,hooks,api}/
    conversations/
    settings/
    platform/{routing,providers}/
  admin-portal/src/
    tenancy/{pages,components,api}/
    channels/
    platform/
libs/
  orders/{domain,application,infrastructure,public-api,composition}/
  catalog/{domain,application,infrastructure,public-api,composition}/
  customers/ ...
  shared/{kernel,application,messaging,persistence,infrastructure}/
  ui/
  api-client/
infra/{docker,scripts}/
docs/
AGENTS.md
```

Chrome extension y website se agregan cuando se implementen. `platform` es excepción para bootstrap y preocupaciones transversales, no depósito de lógica de negocio. Cada capa de librería relevante es proyecto Nx independiente con exports explícitos. Apps son adaptadores y composition roots, no dueñas de reglas de negocio.

## Reglas Nx
Tags `scope:orders`, `scope:catalog`, `scope:shared`, etc. y `type:domain|application|infrastructure|public-api|composition|app|ui`. Domain solo depende de su dominio y kernel puro; application de su dominio, puertos y abstracciones compartidas; infrastructure implementa puertos y puede consumir API pública externa; composition ensambla. Ningún módulo importa internals de otro. Frontends solo contratos serializables, UI y API client. No import entre apps. Prohibir deep imports, ciclos y acceso a schemas ajenos; validar con lint y pruebas de arquitectura. Las reglas concretas de Nx se probarán con fixtures permitidos y prohibidos, pues tags por sí solos no garantizan todas las restricciones.

## Contratos
API pública del proveedor expone DTOs y operaciones Promise; consumidor define su propio puerto y mapea mediante adaptador local. Composition root conecta implementaciones. OpenAPI para HTTP, eventos versionados para integración. No exportar entidades, repositorios ni objetos Drizzle. Generar cliente HTTP tipado y verificar cambios incompatibles en CI.


## Ejemplo ilustrativo (v3.1)

Ejemplo de puerto propiedad del consumidor (nombres candidatos):

```ts
// orders/application/ports/catalog.ts
export interface CatalogPricingPort {
  quote(input: QuoteRequest): Promise<CommercialQuote>;
}
// orders/infrastructure/catalog-adapter.ts
export class CatalogAdapter implements CatalogPricingPort {
  constructor(private readonly catalog: CatalogPublicApi) {}
  async quote(input: QuoteRequest): Promise<CommercialQuote> {
    return mapQuote(await this.catalog.quote(mapRequest(input)));
  }
}
```
```mermaid
flowchart LR
  App[Orders application] --> Port[Orders port]
  Adapter[Orders infrastructure] -. implements .-> Port
  Adapter --> Public[Catalog public API]
  Public --> Internal[Catalog internals]
  Root[Composition root] --> Adapter
  Root --> App
```
DTOs y mappers omitidos. El dominio no conoce al adaptador. Validar imports permitidos/prohibidos con Oxlint; no confiar solo en tags.


## Ejemplo ilustrativo (v3.1)

Ejemplo de puerto propiedad del consumidor (nombres candidatos):

```ts
// orders/application/ports/catalog.ts
export interface CatalogPricingPort {
  quote(input: QuoteRequest): Promise<CommercialQuote>;
}
// orders/infrastructure/catalog-adapter.ts
export class CatalogAdapter implements CatalogPricingPort {
  constructor(private readonly catalog: CatalogPublicApi) {}
  async quote(input: QuoteRequest): Promise<CommercialQuote> {
    return mapQuote(await this.catalog.quote(mapRequest(input)));
  }
}
```
```mermaid
flowchart LR
  App[Orders application] --> Port[Orders port]
  Adapter[Orders infrastructure] -. implements .-> Port
  Adapter --> Public[Catalog public API]
  Public --> Internal[Catalog internals]
  Root[Composition root] --> Adapter
  Root --> App
```
DTOs y mappers omitidos. El dominio no conoce al adaptador. Validar imports permitidos/prohibidos con Oxlint; no confiar solo en tags.
