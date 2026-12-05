# Software Architecture Document

## Estilo y stack
Monolito modular TypeScript con procesos API y worker desplegables independientemente; Nx, Bun como gestor de paquetes y Express 5 son acuerdos. Bun como runtime de Core API y Worker; Node.js LTS para herramientas y fallback, PostgreSQL, Drizzle, Redis/BullMQ, LangGraph.js, Zod, OpenAPI, Socket.IO, Pino, React/Vite, TanStack Router/Query, Zustand cuando proceda, shadcn/ui/Tailwind, Docker Compose, GitHub Actions, Nginx/Cloudflare, S3 compatible, OpenTelemetry/Sentry y Vitest/Supertest/Playwright son selección inicial sujeta a pruebas. WXT/React y Next.js se reservan para extensión y sitio público. Better Auth seleccionado, sujeto a POC; Oxlint y Oxfmt sustituyen ESLint y Prettier. No n8n ni Supabase.

```mermaid
flowchart TD
  WA[WhatsApp Cloud API] --> API[Core API / Express]
  RP[Restaurant portal] --> API
  AP[Admin portal] --> API
  API --> DB[(PostgreSQL: schemas por módulo)]
  API --> Q[Redis / BullMQ]
  DB --> R[Outbox relay]
  R --> Q
  Q --> W[Worker / Agent runtime]
  W --> L[LLM provider]
  W --> DB
  W --> WA
```

API y worker componen las mismas librerías de negocio; el worker no accede a tablas ajenas ni invoca endpoints internos innecesariamente. Los tools ejecutan casos de uso mediante contratos autorizados. Los portales consumen API REST; realtime es señal de actualización, no fuente de verdad.

## Límites y consistencia
Cada módulo posee datos, migraciones, reglas y API pública. Puertos del consumidor y adaptadores locales permiten sustituir transporte. No imports de internals, JOINs ni FKs físicas entre módulos. Transacciones locales; coordinación entre módulos por eventos públicos posteriores al commit. Una extracción requiere además resolver latencia, fallos, migración de datos y consistencia, no solo cambiar adaptador.

## Pipeline de escritura
Contexto autenticado → autorización → UoW local → handler → agregado registra eventos → repositorio registra cambios → dispatcher síncrono drena eventos internos y commands secundarios → flush → outbox en misma transacción → commit → relay → consumers idempotentes. Un fallo pre-commit revierte todo. No IO externo irreversible dentro de transacción. Eventos de dominio internos no son contratos de integración. Commands anidados del mismo módulo reutilizan UoW; no commit independiente. Queries no modifican estado.

## Persistencia
PostgreSQL compartido con schema por módulo, FK fuertes internas, referencias lógicas externas y snapshots históricos. UUID propuesto; restricciones compuestas tenant/id donde aplique. RLS como defensa adicional con roles sin BYPASSRLS, contexto transaccional y pruebas de pooling. Migraciones por propietario, ejecución coordinada en despliegue. No asumir que RLS reemplaza autorización.

## Mensajería y agente
Webhook verifica firma sobre raw body, resuelve número autorizado, deduplica por identificador de proveedor y persiste mensaje y trabajo durable antes de responder 200. Relay publica jobs; serializar procesamiento por conversación, controlar concurrencia y orden, reintentos acotados y cola de fallos. Outbox e inbox con IDs estables; entrega al menos una vez. Un timeout ambiguo de envío externo puede producir duplicados: reconciliar cuando sea posible, no prometer exactly-once.

LangGraph interpreta lenguaje y orquesta; estado de pedido y precios son deterministas. Checkpointer PostgreSQL propuesto, separado de transacciones de negocio. Tools validan argumentos, permisos, tenant y versión de cotización. No confiar en instrucciones del cliente para cambiar políticas. Handoff con estado durable y comprobación antes de enviar; mensajes ya en tránsito no son revocables.

## Integración Meta
Una app, múltiples cuentas/números autorizados, webhook común y resolución por phone_number_id. Credenciales por conexión con referencias a secretos, revocación y rotación. Tech Provider, permisos, App Review, Embedded Signup y Coexistence sujetos a verificación vigente. Referencias: https://developers.facebook.com/documentation/business-messaging/whatsapp/overview y https://developers.facebook.com/docs/whatsapp/embedded-signup/ . No se verificaron en esta entrega. Extensión futura usa nuestro backend, no APIs privadas de WhatsApp.

## Seguridad y operación
RBAC por membresía y alcance de sucursal; admin SaaS separado y auditado. TLS, validación de entradas, rate limits, CORS restrictivo, CSRF si cookies, secretos fuera de logs, cifrado y política de retención/borrado. Aislar sesiones, colas y cache por tenant. Backups externos, prueba de restauración, health checks, métricas de colas y costos, trazas con correlation ID. Staging separado. Objetivos iniciales propuestos: API p95 < 500 ms para operaciones simples, webhook durable p95 < 1 s, RPO 24 h/RTO 4 h; medir antes de comprometer SLA. VPS 2 vCPU/4–8 GB es hipótesis de dimensionamiento.

## Ajustes de alcance funcional v1.0
Un número por sucursal; texto y transcripción de voz; playground aislado; registro autónomo con activación administrativa; suscripciones manuales, medición de consumo y entitlements con gracia finita. Aplicar restricciones en API, workers y tools. La definición de módulos y contratos específicos se realizará en el modelado detallado.

## Baseline de dominio v2.0
Consultar [Context Map](CONTEXT-MAP.md), [modelo consolidado](../domain/DOMAIN-MODEL.md) y [revisión transversal](CROSS-CONTEXT-REVIEW.md). Doce contextos, Usage dentro de Billing, Payment y Fulfillment dentro de Order, auditoría local transversal. Las propuestas de reserva, autoridad versionada y fan-out durable requieren POC; no constituyen implementación validada.


## Ejemplo ilustrativo (v3.1)

```mermaid
flowchart LR
  WA[WhatsApp Cloud API] --> API[Core API - Express / Bun]
  RP[Restaurant Portal] --> API
  AP[Admin Portal] --> API
  API --> PG[(PostgreSQL 18)]
  API --> R[(Redis / BullMQ)]
  R --> W[Worker - Bun]
  W --> PG
  W --> AI[LangGraph / proveedor IA]
  W --> WA
  W --> S3[(Media S3)]
  API -. Socket.IO .-> RP
```
Las flechas muestran interacción de procesos, no permiso para acceder a tablas ajenas. PostgreSQL conserva el estado durable; Redis transporta trabajo.


## Ejemplo ilustrativo (v3.1)

```mermaid
flowchart LR
  WA[WhatsApp Cloud API] --> API[Core API - Express / Bun]
  RP[Restaurant Portal] --> API
  AP[Admin Portal] --> API
  API --> PG[(PostgreSQL 18)]
  API --> R[(Redis / BullMQ)]
  R --> W[Worker - Bun]
  W --> PG
  W --> AI[LangGraph / proveedor IA]
  W --> WA
  W --> S3[(Media S3)]
  API -. Socket.IO .-> RP
```
Las flechas muestran interacción de procesos, no permiso para acceder a tablas ajenas. PostgreSQL conserva el estado durable; Redis transporta trabajo.
