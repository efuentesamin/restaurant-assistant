# Máquinas de estado candidatas

- User: PENDING_VERIFICATION → ACTIVE ↔ SUSPENDED → DEACTIVATED; verificación de cambio de email independiente.
- Organization: PENDING_ACTIVATION → ACTIVE ↔ SUSPENDED → CLOSED. Billing independiente.
- Invitation: PENDING → ACCEPTED / EXPIRED / REVOKED.
- Cart: ACTIVE → CONVERTED / EXPIRED; 12h, criterio de inicio o renovación pendiente.
- Order: PENDING_ACCEPTANCE → ACCEPTED → PREPARING → READY → COMPLETED; REJECTED desde pendiente; CANCELLED según autorización y motivo. Despacho no es estado duplicado de Order.
- Revision: CONFIRMED y propuesta PENDING; confirmar sustituye revisión vigente, conservar historial; aceptar solo versión vigente sin propuesta pendiente.
- Fulfillment: PENDING → IN_TRANSIT → DELIVERED o FAILED_ATTEMPT → IN_TRANSIT; recogida registra entrega al consumidor.
- Payment: PENDING → PAID; corrección/VOIDED/REFUNDED requiere política pendiente. Un pago por pedido.
- Conversation: OPEN/CLOSED independiente de AI_ACTIVE/HUMAN_REQUIRED/HUMAN_ACTIVE; reabrir no implica reactivar IA.
- Agent config: DRAFT → PUBLISHED; versiones publicadas inmutables.
- Notification: PENDING → PROCESSING → DISPATCHED → COMPLETED/FAILED; SUPPRESSED/EXPIRED antes de envío. Resultado por medio.
- ExportJob: PENDING → PROCESSING → COMPLETED/FAILED; COMPLETED → EXPIRED.

Estados de suscripción, obligación y reserva de consumo requieren tabla de transición específica antes de código.
