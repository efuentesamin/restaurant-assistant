# Roadmap v3.0 — implementación primero
No más rondas de diseño exhaustivo. Operación de servicios, hardware, ambientes, backups y monitorización de infraestructura a cargo del usuario; no gates de esta sesión. PostgreSQL administrado, servicios externos configurables. Topología de aplicación inicial un servidor; proveedor y dimensionamiento fuera de alcance. Decisiones operativas previas son referencia, pgBackRest depende de acceso del proveedor.
## POCs mínimos de compatibilidad
1. Nx + Bun package manager + Node LTS + TypeScript + Express 5 + React/Vite: instalación, build, test, ejecución y boundaries. Reutilizar scaffolding si funciona.
2. pg + Drizzle ORM/Kit + PostgreSQL 18: migración, UoW/ALS, rollback, CAS, RLS y pool; verificar SQL especializado cuando se use.
3. Better Auth: identidad canónica, sesiones, email/password y Google adapter; evitar duplicar User.
4. BullMQ + Redis: job, retry, outbox/inbox ACK, pérdida Redis en pruebas de integración del slice, no proyecto operativo independiente.
5. LangGraph.js + PostgreSQL checkpointer: tool y persistencia aislada, al iniciar slice IA. Meta Cloud API/Embedded Signup/Coexistence: validar cuando se disponga de cuenta y credenciales; no bloquear pedidos manuales.
## Vertical slices
A. Scaffolding y foundations (config validada, DI, boundaries, buses, UoW, tenant, test harness). B. Identity/Tenancy y activación. C. Restaurants/Catalog y Customers. D. Orders manual, pago y fulfillment, Billing mínimo y reservas. E. Channels/Conversations y handoff. F. Agents y Playground. G. Notifications, Analytics, CSV, administración y cuotas restantes. Integrar UI por slice. Pruebas de invariantes, concurrencia y fallos como parte de implementación, no POCs separados para cada regla. Crear tablas solo cuando se necesiten. Actualizar docs y ADR ante cambios materiales; no bloquear por documentación perfecta.


## Ejemplo ilustrativo (v3.1)

```mermaid
flowchart TD
  A[POC 01 Scaffolding] --> B[POC 02 Persistence]
  B --> C[POC 03 Better Auth]
  B --> D[POC 04 BullMQ]
  B --> E[POC 05 LangGraph]
```
Ver [guía de POCs](POCs-restaurant-platform.md). Backend del POC 01 validado parcialmente; no esperar todos los POCs para implementar módulos independientes.
