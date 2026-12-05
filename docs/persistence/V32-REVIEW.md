# Revisión y pendientes v3.2

Se preserva la arquitectura v3.1. La especificación detallada reconstruye decisiones aprobadas y propone columnas auxiliares; no se ha contrastado cada campo con una transcripción literal ni ejecutado DDL. Las fichas usan id UUID y created_at como baseline propuesto; para secuencias, inbox y proyecciones se puede adoptar PK natural compuesta conforme al diseño previo (sin perder unicidad semántica). En outbox_events id representa event_id del envelope. No introducir dos identidades independientes.

## Normalización de nombres

Preferir customer_contacts/customer_address_consents, order_payments/payment_entries/order_fulfillments/location_order_sequences/order_revision_processes, connection_credentials/message_status_receipts, conversation_control_history, agent_configuration_drafts/agent_configuration_versions/agent_tool_invocations, usage_counter_movements/subscription_overrides/provider_tariff_versions/provider_cost_records e in_app_notifications. Los nombres candidatos antiguos en otros documentos son alias conceptuales, no tablas adicionales. Evento canónico orders.order-placed.v1; envelope event_type sin sufijo y event_version separado.

## Verificaciones por slice

- Identity: contrato exacto Better Auth, hashing de tokens y generación UUID, sesiones y OAuth según POC; no duplicar usuario.
- Tenancy: lock organización para último propietario; scope OWNER solo organización; descubrimiento restringido; estados de membership/invitation por concretar.
- Restaurants/Catalog: horarios overnight y excepciones, moneda inmutable, coherencia restaurante en FK locales, variante default obligatoria, factibilidad y disponibilidad jerárquica; normalización y FTS. Checks de importes y cantidades adicionales al implementar.
- Customers: consentimiento vigente, contactos E.164, fusión ambigua no automática, anonimización y retención.
- Orders: FK diferibles de punteros con pertenencia al agregado, confirmación inicial enlazada a quote, evidencia y fingerprint, estados financieros derivados y límites de reversión; revalidación antes de inicio autorizado, sin lock distribuido. Checkout y revisión con reconciliación. Cancelación no devuelve cuota automáticamente.
- Channels: exclusividad de conexión también en ERROR y suspensión; WABA compartible; liberación definitiva, ecos humanos y dedup; UNKNOWN no reenvío ciego. Validar bindings Meta y retención.
- Conversations: congelar miembros antes de esperar media, orden de turnos, debounce 5/15s, media 30s, controlVersion y permiso por operación; reconciliar in-flight. Lectura monotónica.
- Agents: head lógico por conversación incluso durante reintentos, fencing, configuración sandbox separada, KB versionada, checkpointer oficial sujeto a POC, trazas redactadas. No persistir razonamiento privado.
- Billing: policy_key estable entre versiones, migración explícita de contadores al cambiar semántica, locks ordenados, timestamp comercial al inicio autorizado acotado, grants expirados/in-flight, exclusión de overrides incompatibles, gracia manual específica, pagos parciales sin sobrepago, costes privados. Ventanas y ajustes sobre período original.
- Notifications: igualdad de scope NULL en relaciones mixtas mediante trigger o clave de scope no nula; preferencias globales, dedup semántica, vigencia y supresión sin replay, envío manual sin conversación, token invitación y revalidación de destinatario.
- Analytics: facts con identidad semántica específica, congelar revisión reconocida, atribución temporal histórica, descuento mayor resto, sesión y respuesta causal, rebuild con watermark, medidas JSONB tipadas por versión y moneda en clave de agregación; MRR/churn pendientes. Costes solo plataforma. Exportar con autorización en request/ejecución/download.
- Infraestructura: PK naturales de inbox y outbox según contrato, scope coherente, ACK postcommit, retención coordinada, redrive, índices parciales de due/lease, reconciliación de permisos y reservas. No crear todas las tablas en todos los contextos indiscriminadamente.

## Alcance

Los CHECK de estados no enumerados, defaults de negocio, estructuras JSONB, constraints inter-fila, índices de carga y políticas de roles exactas deben cerrarse al implementar. Los ER son relaciones locales, no diagramas completos de cardinalidades ni DDL. Los ejemplos Drizzle/SQL son representativos, no un schema ejecutable exhaustivo. No se requiere aprobar otra ronda de diseño antes de programar.
