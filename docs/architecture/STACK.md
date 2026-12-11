# Restaurant Platform — Stack tecnológico

Resumen de las decisiones acordadas. Las versiones corresponden al baseline del scaffolding, no necesariamente a las últimas disponibles.

## 1. Toolchain y monorepo

| Responsabilidad                    | Tecnología                                               |
| ---------------------------------- | -------------------------------------------------------- |
| Monorepo                           | Nx 24.1.0                                                |
| Package manager                    | Bun 1.4.2                                                |
| Runtime backend                    | Bun                                                      |
| Runtime alternativo y herramientas | Node.js 24 LTS (24.16.0)                                 |
| Lenguaje                           | TypeScript 6.0.3                                         |
| Module system                      | ESM                                                      |
| Backend bundler                    | ESbuild                                                  |
| Transpilación backend              | Nativa de Bun                                            |
| Frontend bundler y dev server      | Vite                                                     |
| Type checking                      | TypeScript (`tsc`)                                       |
| Linter                             | Oxlint (^1.75.0)                                         |
| Formatter                          | Oxfmt (^0.72.0)                                          |
| Module boundaries                  | `@nx/oxlint/boundaries-plugin` (pendiente de validación) |
| Resolución entre packages          | Bun Workspaces                                           |
| Referencias TypeScript             | TypeScript Project References                            |

### Runtime y bundling

- Backend: ejecutar TypeScript directamente con `bun src/main.ts` y `bun --watch src/main.ts` en desarrollo.
- Frontend: Vite gestiona HMR, transpilación y bundling; el runtime de la aplicación es el navegador.
- Librerías internas: packages del workspace con referencias TypeScript.
- Node.js permanece disponible para herramientas y como fallback ante incompatibilidades.
- El type checking es independiente de la transpilación.
- Nx orquesta targets explícitos mediante scripts de cada package y aprovecha inferencia y caché.

## 2. Backend

| Responsabilidad         | Tecnología                |
| ----------------------- | ------------------------- |
| HTTP framework          | Express 5                 |
| API                     | REST                      |
| Validación              | Zod                       |
| Autenticación           | Better Auth               |
| OAuth                   | Google OAuth              |
| WebSockets              | Socket.IO                 |
| Logging                 | Pino                      |
| Dependency injection    | Explícita por constructor |
| Composition Root        | Propio                    |
| Context propagation     | AsyncLocalStorage         |
| Unit of Work            | Propio                    |
| Command Bus / Query Bus | Propios                   |
| Domain Event Dispatcher | Propio                    |

No utilizar NestJS ni frameworks que condicionen el modelo de dominio.

## 3. Frontend

| Responsabilidad      | Tecnología           |
| -------------------- | -------------------- |
| UI                   | React 19             |
| Build tool           | Vite                 |
| Routing              | TanStack Router      |
| Server state         | TanStack Query       |
| CSS                  | Tailwind CSS         |
| Componentes          | shadcn/ui            |
| Validación           | Zod                  |
| Tiempo real          | Socket.IO Client     |
| Internacionalización | i18n desde el inicio |

Next.js queda como alternativa para una futura web pública, no para los portales administrativos. No se ha seleccionado una librería específica de i18n, formularios o estado global del cliente.

## 4. Persistencia

| Responsabilidad        | Tecnología                      |
| ---------------------- | ------------------------------- |
| Base de datos          | PostgreSQL 18                   |
| Driver                 | node-postgres (`pg`)            |
| ORM                    | Drizzle ORM                     |
| Migraciones            | Drizzle Kit + SQL explícito     |
| Identificadores        | UUID v7 generados en aplicación |
| Multi-tenancy          | PostgreSQL RLS                  |
| Full text search       | PostgreSQL FTS                  |
| Búsqueda aproximada    | `pg_trgm`                       |
| Object storage         | S3-compatible                   |
| Concurrencia           | Optimistic locking por defecto  |
| Contexto transaccional | AsyncLocalStorage               |

Drizzle es una herramienta de persistencia; los agregados no dependen del ORM.

## 5. Mensajería y procesamiento asíncrono

| Responsabilidad         | Tecnología                              |
| ----------------------- | --------------------------------------- |
| Job queue               | BullMQ                                  |
| Almacenamiento de colas | Redis                                   |
| Entrega durable         | Transactional Outbox                    |
| Idempotencia            | Transactional Inbox                     |
| Fan-out                 | Implementación sobre BullMQ             |
| Dead letter             | PostgreSQL                              |
| Process Managers        | Propios                                 |
| Event envelope          | Formato propio inspirado en CloudEvents |

PostgreSQL es la fuente durable de eventos pendientes; Redis distribuye y ejecuta trabajos.

## 6. IA e integraciones

| Responsabilidad         | Tecnología                             |
| ----------------------- | -------------------------------------- |
| Orquestación de agentes | LangGraph.js                           |
| Checkpointing           | LangGraph PostgreSQL Checkpointer      |
| Knowledge base          | PostgreSQL FTS + `pg_trgm`             |
| Proveedores LLM         | Adaptadores reemplazables              |
| Tool calling            | LangGraph.js + servicios de aplicación |
| WhatsApp                | Meta WhatsApp Cloud API                |
| Onboarding WhatsApp     | Meta Embedded Signup                   |
| Gestión de cuentas      | Meta Tech Provider                     |
| Transcripción           | Adaptador de proveedor externo         |

No se ha fijado un proveedor único de LLM o transcripción.

## 7. Testing

| Responsabilidad            | Tecnología            |
| -------------------------- | --------------------- |
| Unit e integration testing | Vitest 5.1.2          |
| HTTP testing               | Supertest             |
| React component testing    | React Testing Library |
| DOM environment            | jsdom                 |
| E2E                        | Playwright            |
| Servicios de integración   | Testcontainers        |
| Orquestación               | Nx                    |

Mantener Vitest; no sustituirlo por `bun:test`. Para validar el runtime, ejecutar `bun --bun vitest run` y comprobar `process.versions.bun` dentro de las pruebas.

## 8. Vista tecnológica

```mermaid
flowchart TD
    RP[Restaurant Portal: React / Vite / TanStack] --> API[Core API: Bun / Express / Better Auth]
    AP[Admin Portal: React / Vite / TanStack] --> API
    API --> M[Shared domain and application modules]
    W[Worker: Bun / BullMQ / LangGraph] --> M
    M --> P[Persistence: Drizzle / pg]
    P --> PG[(PostgreSQL 18)]
    API --> R[(Redis)]
    W --> R
    API --> S3[(S3)]
    W --> S3
    API <--> WA[WhatsApp Cloud API]
    W --> LLM[LLM providers]
```

## 9. Estructura del repositorio

```text
restaurant-platform/
├── apps/
│   ├── core-api/
│   ├── worker/
│   ├── restaurant-portal/
│   └── admin-portal/
├── libs/
│   ├── shared/
│   ├── identity/
│   ├── tenancy/
│   ├── restaurants/
│   ├── catalog/
│   ├── customers/
│   ├── orders/
│   ├── channels/
│   ├── conversations/
│   ├── agents/
│   ├── billing/
│   ├── notifications/
│   └── analytics/
├── docs/
├── tools/
├── AGENTS.md
├── nx.json
├── package.json
├── bun.lock
├── tsconfig.base.json
├── .oxlintrc.json
└── .oxfmtrc.json
```

Crear proyectos y librerías conforme sean necesarios; evitar estructuras vacías anticipadas.

## 10. Principios tecnológicos

- Bun-first, Node-compatible.
- Monolito modular basado en DDD.
- CQRS lógico, sin Event Sourcing.
- Dependencias entre bounded contexts mediante contratos públicos.
- Dominio independiente de frameworks, ORM y runtime.
- Preferir librerías especializadas frente a frameworks prescriptivos.
- No sustituir librerías por equivalentes nativos de Bun.
- Configuración explícita de targets Nx mediante scripts de cada package.
- Validación incremental mediante POCs.

## 11. Estado de validación conocido

| Integración                     | Estado                                                   |
| ------------------------------- | -------------------------------------------------------- |
| Nx + Bun                        | Validado                                                 |
| Express 5 + Bun                 | Validado                                                 |
| Vitest + Bun + Supertest        | Validado (3 pruebas sin caché)                           |
| TypeScript                      | Validado según reporte previo; última ejecución cacheada |
| Oxlint + Oxfmt                  | Validado según reporte previo                            |
| React + Vite + Bun              | Pendiente de confirmación                                |
| Module Boundaries + Oxlint      | Pendiente de confirmación                                |
| PostgreSQL + pg + Drizzle + ALS | POC-02                                                   |
| Better Auth                     | POC-03                                                   |
| Redis + BullMQ                  | POC-04                                                   |
| LangGraph.js + Checkpointer     | POC-05                                                   |
| Meta WhatsApp Cloud API         | Durante implementación de Channels                       |

El estado refleja los últimos resultados comunicados, no una inspección actual del repositorio. Las versiones de Oxlint y Oxfmt son los rangos declarados en package.json; consultar bun.lock para las versiones efectivamente resueltas. Las tecnologías pendientes de POC son decisiones de stack, no garantías de compatibilidad ya demostradas.

**Nx orquesta, Bun ejecuta, TypeScript verifica tipos, Vite empaqueta los frontends y Oxc se encarga del linting y formato. No se requiere bundling adicional del backend en esta etapa.**
