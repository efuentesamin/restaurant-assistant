# Channels

## Agregados
WhatsAppConnection, InboundMessage, OutboundMessage (candidatos). Los límites no aprobados expresamente son candidatos de implementación.

## Reglas y decisiones
Cloud API oficial; un número por sucursal. Verificar firma raw body, persistir antes de ACK, deduplicar por proveedor/conexión. Coexistence y detección de actividad humana externa pendientes de POC. Credenciales protegidas; transporte e intentos técnicos son autoridad local.

## Commands candidatos
- `ConnectWhatsAppCommand`
- `DisconnectChannelCommand`
- `ReceiveInboundMessageCommand`
- `RequestOutboundMessageCommand`
- `RecordDeliveryStatusCommand`

## Queries candidatas
- `GetConnectionQuery`
- `GetMessageDeliveryQuery`

## Domain Events candidatos
`ConnectionConnected`, `ConnectionDisconnected`, `ConnectionRestored`, `InboundMessageReceived`, `MessageDeliveryUpdated`, `ExternalHumanActivityDetected`

## Public API candidata
`getConnection`, `sendMessage`, `downloadMedia`

## Persistencia
Schema propio, UoW local, inbox/outbox independientes, auditoría local para cambios sensibles. Referencias externas débiles. Ver revisión transversal para protocolos y límites de consistencia. No constituye diseño SQL ni contrato compilado.


## Ejemplo ilustrativo (v3.1)

```mermaid
erDiagram
 CHANNEL_CONNECTION ||--o| WHATSAPP_CONNECTION : especializa
 CHANNEL_CONNECTION ||--o{ INBOUND_MESSAGE : recibe
 CHANNEL_CONNECTION ||--o{ OUTBOUND_MESSAGE : envia
```
Timeout ambiguo de envío: UNKNOWN, reconciliar antes de reintentar; no asumir que el proveedor no recibió el mensaje.
Modelo lógico ilustrativo; no implica FKs entre contextos.
