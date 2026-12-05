# Integration Events

Catálogo candidato de eventos públicos; no publicar automáticamente todos los Domain Events. Envelope: eventId, eventType sin sufijo, eventVersion, source, organizationId, aggregateType, aggregateId, aggregateVersion, occurredAt, correlationId, causationId, payload. Identidad global puede no tener tenant. Sin secretos ni PII innecesaria.

| Evento | Consumidores |
|---|---|
| identity.user-suspended.v1 | Invalidación de acceso |
| tenancy.organization-registered.v1 | Billing, Analytics |
| tenancy.organization-activated.v1 | Billing, Notifications |
| tenancy.membership-access-changed.v1 | Invalidación de autorización |
| tenancy.member-invited.v1 | Notifications (referencia segura, no token) |
| restaurants.location-created.v1 | Analytics |
| catalog.product-price-changed.v1 | Analytics; Orders revalida al confirmar |
| orders.order-placed.v1 | Billing, Notifications, Analytics |
| orders.order-accepted.v1 | Notifications, Analytics |
| orders.order-rejected.v1 | Notifications, Analytics |
| orders.order-ready.v1 | Notifications, Analytics |
| orders.order-dispatched.v1 | Notifications, Analytics |
| orders.order-cancelled.v1 | Notifications, Analytics |
| orders.order-completed.v1 | Analytics |
| orders.payment-recorded.v1 | Analytics |
| channels.inbound-message-received.v1 | Conversations |
| channels.external-human-activity-detected.v1 | Conversations |
| channels.message-delivery-updated.v1 | Conversations, Notifications |
| conversations.agent-response-requested.v1 | Agents |
| conversations.outgoing-message-requested.v1 | Channels |
| conversations.human-handoff-requested.v1 | Notifications, Analytics |
| agents.agent-usage-reported.v1 | Billing |
| billing.usage-recorded.v1 | Analytics |
| billing.entitlements-changed.v1 | Proyecciones de capacidades |
| billing.quota-exhausted.v1 | Notifications |
| notifications.notification-completed.v1 | Analytics |
| analytics.report-export-completed.v1 | Notifications |

Faltan schemas de payload y catálogo exhaustivo de consumidores. Inbox por consumidor lógico, no solo por evento global. Procesar hechos históricos tardíos sin sobrescribir snapshots nuevos.
