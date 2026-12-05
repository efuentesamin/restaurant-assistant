# Modelo consolidado v2.0

Doce contextos aprobados. Los nombres técnicos y límites candidatos requieren validación.

| Contexto | Aggregate Roots / candidatos | Detalle |
|---|---|---|
| Identity | User | [Modelo](contexts/identity.md) |
| Tenancy | Organization, Membership, Invitation | [Modelo](contexts/tenancy.md) |
| Restaurants | Restaurant, Location | [Modelo](contexts/restaurants.md) |
| Catalog | Category, Product, ModifierGroup, LocationAvailability (candidatos) | [Modelo](contexts/catalog.md) |
| Customers | Customer | [Modelo](contexts/customers.md) |
| Orders | Cart, Order | [Modelo](contexts/orders.md) |
| Channels | WhatsAppConnection, InboundMessage, OutboundMessage (candidatos) | [Modelo](contexts/channels.md) |
| Conversations | Conversation, Message (persistencia separada candidata) | [Modelo](contexts/conversations.md) |
| Agents | AgentConfiguration, AgentExecution, KnowledgeEntry (candidatos) | [Modelo](contexts/agents.md) |
| Billing | Plan, Subscription, UsageLedger, PaymentObligation, EntitlementGrant (candidatos) | [Modelo](contexts/billing.md) |
| Notifications | Notification, NotificationTemplate, NotificationPolicy, NotificationPreference | [Modelo](contexts/notifications.md) |
| Analytics | ExportJob, ProjectionRebuildJob | [Modelo](contexts/analytics.md) |

Organization → Restaurant → Location; Customer pertenece a Organization; Conversation identifica Customer + Connection; Cart pertenece a Conversation o flujo manual; Order conserva snapshots y entidades Payment y Fulfillment. Usage pertenece a Billing. Audit transversal.
