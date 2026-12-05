# Notifications

## Agregados
Notification, NotificationTemplate, NotificationPolicy, NotificationPreference. Los límites no aprobados expresamente son candidatos de implementación.

## Reglas y decisiones
WhatsApp, bandeja interna y email. Plantillas de plataforma con personalización limitada. Políticas plataforma/organización/restaurante, sucursales heredan. No reenviar suprimidas por control humano; solo comunicaciones automáticas al consumidor de esa conversación. Validar vigencia antes de enviar. Preferencias por tipo y medio con obligatorias. Bandeja persistente con lectura y descarte.

## Commands candidatos
- `CreateNotificationCommand`
- `EvaluateNotificationCommand`
- `DispatchNotificationCommand`
- `SuppressNotificationCommand`
- `RecordDeliveryResultCommand`
- `PublishTemplateVersionCommand`
- `UpdateNotificationPolicyCommand`
- `UpdateNotificationPreferencesCommand`
- `MarkNotificationAsReadCommand`
- `DismissNotificationCommand`

## Queries candidatas
- `ListUserNotificationsQuery`
- `GetUnreadNotificationCountQuery`
- `GetNotificationQuery`
- `PreviewNotificationTemplateQuery`

## Domain Events candidatos
`NotificationCreated`, `NotificationSuppressed`, `NotificationCompleted`, `NotificationFailed`, `InAppNotificationCreated`

## Public API candidata
`requestNotification`, `getNotificationStatus`

## Persistencia
Schema propio, UoW local, inbox/outbox independientes, auditoría local para cambios sensibles. Referencias externas débiles. Ver revisión transversal para protocolos y límites de consistencia. No constituye diseño SQL ni contrato compilado.


## Ejemplo ilustrativo (v3.1)

```mermaid
erDiagram
 NOTIFICATION ||--o{ DELIVERY : distribuye
 DELIVERY ||--o{ DELIVERY_ATTEMPT : registra
```
Ejemplo: pedido listo durante atención humana; suprimir WhatsApp automático, conservar bandeja interna aplicable; no reproducir al reactivar IA.
Modelo lógico ilustrativo; no implica FKs entre contextos.
