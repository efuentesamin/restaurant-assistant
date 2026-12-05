# Instrucciones para agentes de desarrollo

Leer docs/README.md, PRD, SAD y ADRs antes de implementar. No convertir propuestas en decisiones aprobadas; documentar desviaciones y pedir revisión si afectan contratos, seguridad o ownership.

- Usar Nx, Bun como package manager y runtime backend, Oxlint/Oxfmt, TypeScript y Express; no introducir NestJS, n8n o Supabase.
- Organizar apps y libs por dominio primero. No crear carpetas globales de capas salvo infraestructura transversal explícita.
- Mantener reglas de negocio en agregados y casos de uso, nunca en controllers, tools, UI o jobs.
- No importar internals de otros módulos ni acceder a sus tablas. Usar Public API, consumer port y adaptador. No FKs físicas ni JOINs cruzados.
- Commands de una responsabilidad; eventos de dominio registrados por agregados. UoW controla commit. No efectos externos antes del commit; no transacciones cruzadas.
- Preservar tenant context y autorización en cada entrada, job y tool. No confiar en tenant proporcionado por LLM o cliente sin validación.
- Usar outbox/inbox e idempotencia para operaciones reintentables según ADRs; no prometer exactly-once.
- No inventar precios, estados ni datos. No usar APIs privadas de WhatsApp.
- Añadir pruebas de invariantes, aislamiento y fallos. Ejecutar lint/typecheck/test/build afectados; reportar lo no ejecutado.
- Mantener secretos fuera del repositorio y logs. Actualizar documentación y contratos junto con cambios.

No implementar funcionalidades fuera del MVP sin aprobación. Las decisiones de implementación pendientes se resuelven mediante spikes y ADRs, no por elección silenciosa del agente.

## Baseline v2.0
Leer docs/domain/BUSINESS-RULES.md, DOMAIN-MODEL.md y docs/architecture/CROSS-CONTEXT-REVIEW.md antes de modificar un contexto. Decisiones aprobadas prevalecen sobre propuestas antiguas. No tratar contratos candidatos como código validado. No implementar cambios comerciales pendientes sin aprobación. Audit local, inbox/outbox por contexto, Payment/Fulfillment dentro de Order, Usage dentro de Billing.

## Decisiones transversales aprobadas (v2.1)
Reservas atómicas de consumo con confirmación y reconciliación; autoridad conversacional monotónica y coordinación crítica; contador transaccional por sucursal; fan-out durable por suscriptor BullMQ; cotización 15 min configurable; carrito 12h desde actividad comercial; Process Managers específicos idempotentes con compensaciones. Consultar docs/architecture/PERSISTENCE-ARCHITECTURE.md como propuesta, no como implementación validada.

## Baseline v3.0 (prevalece sobre gates anteriores)
Leer docs/persistence/DATABASE-CONVENTIONS.md, PHYSICAL-DATABASE-DESIGN.md, docs/integration/MESSAGING-INFRASTRUCTURE.md y roadmap actualizado. Implementar por vertical slice; POCs mínimos de compatibilidad, pruebas de invariantes durante implementación. No ampliar operación ni exigir diseño perfecto. No configurar servicios del usuario. Resolver detalles físicos locales con tests; pedir aprobación solo para cambios materiales de negocio, seguridad o contratos.


Diseño físico v3.2: consultar `docs/persistence/PHYSICAL-DATABASE-DESIGN.md` desde la raíz y `V32-REVIEW.md` en ese directorio antes de implementar migraciones. Las fichas son propuestas incrementales, no DDL validado.
