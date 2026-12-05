# Diseño físico incremental

Doce contextos aprobados conceptualmente. Inventario y decisiones por contexto; nombres candidatos no son contrato SQL definitivo.

- [identity](contexts/identity.md)
- [tenancy](contexts/tenancy.md)
- [restaurants](contexts/restaurants.md)
- [catalog](contexts/catalog.md)
- [customers](contexts/customers.md)
- [orders](contexts/orders.md)
- [channels](contexts/channels.md)
- [conversations](contexts/conversations.md)
- [agents](contexts/agents.md)
- [billing](contexts/billing.md)
- [notifications](contexts/notifications.md)
- [analytics](contexts/analytics.md)

Consultar DATABASE-CONVENTIONS.md y ../integration/MESSAGING-INFRASTRUCTURE.md.

## Ampliación v3.2

- [Infraestructura transversal](INFRASTRUCTURE.md): replicar tablas por contexto propietario cuando sean necesarias, no crear un schema compartido de negocio.
- [Auditoría consolidada](PLATFORM_AUDIT.md).
- [Ejemplos SQL y Drizzle](IMPLEMENTATION-EXAMPLES.md).
- [Pendientes y normalización](V32-REVIEW.md).

Las fichas detalladas sustituyen los inventarios candidatos cuando difieren los nombres. Los ejemplos son orientativos, no migraciones certificadas.
