# Messaging Infrastructure — aprobado
Eventos de dominio FIFO síncronos dentro del contexto hasta agotar cola, sin IO externo. UoW local, ALS, identity map, changeset explícito, rollbackOnly en comandos anidados fallidos; flush final, outbox y audit atómicos. Integration events después de commit, fan-out estático por suscriptor lógico, BullMQ como transporte no autoritativo. PostgreSQL outbox_events, outbox_deliveries, inbox_events, command_idempotency, dead_letters, audit_entries, process_instances por contexto según necesidad. Outbox: event_id, organization_id, event_type/version, aggregate_type/id/version, correlation/causation, payload, occurred/created_at, routing status/attempts/next_at. Delivery: event+subscription único, queue, status, dispatch/processing attempts, generation, lease token/expiry, next_attempt, enqueued/ack timestamps, error. Estados PENDING/CLAIMED/ENQUEUED/ACKNOWLEDGED/RETRY_WAIT/DEAD. Inbox PK event+subscription, mismo commit que efecto. ACK durable posterior al commit por API del productor. SKIP LOCKED para claims; no Redis IO dentro de transacción. Reconstruir Redis desde entregas no confirmadas. Sin orden global; secuencia específica donde necesaria; versiones de agregado no son secuencia de eventos.
Envelope: eventId, eventType sin sufijo, eventVersion, source, organizationId nullable, aggregateType, aggregateId, aggregateVersion string, occurredAt, correlationId, causationId nullable, payload. Nombre derivado orders.order-placed.v1 (canónico). Payload sin PII innecesaria. Idempotencia técnica no sustituye identidad comercial. Command idempotency unique NULLS NOT DISTINCT por org/actor/command/key, hash de solicitud y referencia de resultado. PM typed tables para complejos, JSONB versionado para simples, business key único por org/tipo. PG due timestamps, BullMQ wakeups. 8 intentos totales, base 5s exponencial jitter, distinguir transitorio/permanente/ambiguo; DLQ durable y redrive auditado. Redis completados 24h/fallidos 7d, outbox ACK 30d, inbox mínimo 90d, command 90d, PM completados 90d, DLQ resuelto 90d; nunca eliminar pendientes y coordinar dedup con redrive; reconciliar redrive antiguo. Nombres físicos canónicos inbox_events y audit_entries; alias anteriores no implican tablas adicionales.
## Coordinación
Checkout: revalidación semántica Catalog/Restaurants, permiso específico Conversations, reserva Billing, commit Cart+Order+outbox, liquidación idempotente. Timestamp comercial fijado al inicio final autorizado con vigencia acotada; reconciliar antes de liberar reserva incierta. Última validación comercial autorizada sin locks distribuidos ni stock. Confirmación de revisión PM específico. Autoridad monotónica, permiso por operación con inicio, invalidación y reconciliación; transferir a humano bloquea nuevos inicios, no garantiza detener commits ya iniciados. Fencing local, mostrar operaciones críticas en curso. Cierre org y privacidad PM específicos. No prometer exactly-once.


## Ejemplo ilustrativo (v3.1)

```mermaid
sequenceDiagram
  participant A as Productor
  participant P as PG productor
  participant R as Dispatcher / BullMQ
  participant B as Consumidor
  participant Q as PG consumidor
  A->>P: commit hecho + outbox
  R->>P: claim delivery
  R->>B: job por suscripción
  B->>Q: BEGIN + inbox + efecto
  B->>Q: COMMIT
  B->>P: ACK por API pública
  Note over R,Q: Si se pierde ACK, reentrega; inbox evita duplicado
```
```ts
interface IntegrationEvent<T> {
  eventId: string;
  eventType: string;
  eventVersion: number;
  source: string;
  organizationId: string | null;
  aggregateType: string;
  aggregateId: string;
  aggregateVersion: string;
  occurredAt: string;
  correlationId: string;
  causationId: string | null;
  payload: T;
}
// eventType: orders.order-placed; eventVersion: 1
```
```ts
await consumerUow.run(context, async () => {
  if (!(await inbox.tryInsert(event.eventId, subscriptionId))) return;
  await handler.handle(event);
});
await producerApi.acknowledge(event.eventId, subscriptionId);
```
tryInsert usa unicidad atómica en la misma transacción; si el handler falla, también se revierte inbox. ACK se reintenta sin repetir efecto. El dispatcher nunca mantiene una transacción abierta mientras llama Redis.


## Ejemplo ilustrativo (v3.1)

```mermaid
sequenceDiagram
  participant A as Productor
  participant P as PG productor
  participant R as Dispatcher / BullMQ
  participant B as Consumidor
  participant Q as PG consumidor
  A->>P: commit hecho + outbox
  R->>P: claim delivery
  R->>B: job por suscripción
  B->>Q: BEGIN + inbox + efecto
  B->>Q: COMMIT
  B->>P: ACK por API pública
  Note over R,Q: Si se pierde ACK, reentrega; inbox evita duplicado
```
```ts
interface IntegrationEvent<T> {
  eventId: string;
  eventType: string;
  eventVersion: number;
  source: string;
  organizationId: string | null;
  aggregateType: string;
  aggregateId: string;
  aggregateVersion: string;
  occurredAt: string;
  correlationId: string;
  causationId: string | null;
  payload: T;
}
// eventType: orders.order-placed; eventVersion: 1
```
```ts
await consumerUow.run(context, async () => {
  if (!(await inbox.tryInsert(event.eventId, subscriptionId))) return;
  await handler.handle(event);
});
await producerApi.acknowledge(event.eventId, subscriptionId);
```
tryInsert usa unicidad atómica en la misma transacción; si el handler falla, también se revierte inbox. ACK se reintenta sin repetir efecto. El dispatcher nunca mantiene una transacción abierta mientras llama Redis.
