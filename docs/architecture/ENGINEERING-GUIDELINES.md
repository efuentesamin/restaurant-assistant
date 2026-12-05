# Guías de ingeniería

## Commands, queries y eventos
Un command expresa una intención; handler coordina un caso de uso. Agregados registran hechos inmutables sin conocer dispatcher. Eventos internos síncronos pueden lanzar commands del mismo módulo dentro del UoW; drenar hasta quiescencia con límite de seguridad contra ciclos. Los efectos externos se representan por integración/outbox post-commit. No esconder invariantes del agregado en handlers. CQRS lógico, no Event Sourcing.

## Unit of Work
Contrato `execute<T>(operation: () => Promise<T>): Promise<T>`. Drizzle `db.transaction` es adaptador propuesto. Repositorios registran cambios explícitos (new/dirty/deleted), UoW coordina flush y commit. No implementar change tracking automático. Contexto por módulo mediante AsyncLocalStorage propuesto; commands anidados locales reutilizan scope, y los fallos abortan scope completo. Prohibir reutilizar tx de otro módulo. Identity Map por scope para lecturas por ID; consultas por filtros no ven automáticamente escrituras diferidas: definir flush controlado o prohibir esas lecturas hasta commit. Orden de flush explícito, IDs generados antes de persistir, optimistic locking con UPDATE condicionado por versión y verificación de filas afectadas. Limpiar eventos y contexto tras commit; descartar agregados modificados si rollback. No hacer llamadas LLM/HTTP dentro de transacción. Validar en spike con PostgreSQL real.

## Eventos fiables
Envelope propuesto: eventId, type, version, tenantId, aggregateId, aggregateVersion, occurredAt, correlationId, causationId, payload. Outbox por módulo en misma transacción. Relay con leasing/locking, reintentos y recuperación; consumidores con inbox único por consumer/eventId y escritura de negocio atómica. Efectos externos requieren estrategia de deduplicación y manejo de resultado ambiguo. No confiar en orden global de BullMQ; controlar secuencia por agregado/conversación. Eventos no contienen secretos ni PII innecesaria.

## Seguridad
Autorización en casos de uso y adaptadores; contexto tenant derivado de identidad o canal verificado. Repositorios exigen tenant; RLS y restricciones compuestas internas. Logs estructurados redactados; nunca tokens ni prompts completos por defecto. Admin con mínimo privilegio y auditoría. Validar payloads REST, webhooks y tools con Zod. Configuración tipada al iniciar.

## Pruebas y CI
Unitarias para agregados y transiciones; integración con PostgreSQL/Redis reales para UoW, rollback, outbox, concurrencia y aislamiento; contratos para APIs públicas y eventos; Supertest para REST/webhook; Playwright para flujos portal; evaluaciones de agente con catálogo fijo, ambigüedad, prompt injection y handoff. CI: bun install --frozen-lockfile, lint, typecheck, test, build, pruebas de migración y arquitectura. No publicar si falla aislamiento. Versiones fijadas y lockfile en git. No se han ejecutado estas pruebas todavía.
