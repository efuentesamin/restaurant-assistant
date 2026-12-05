# Restaurants

## Agregados
Restaurant, Location. Los límites no aprobados expresamente son candidatos de implementación.

## Reglas y decisiones
Política de aceptación por restaurante compartida por sucursales. Sucursal posee horarios, excepciones, zona horaria, pausa, zonas y tarifas manuales, métodos de pago. Pedido mínimo y domicilio gratuito sobre subtotal después de descuentos. Un número por sucursal (Channels posee conexión).

## Commands candidatos
- `CreateRestaurantCommand`
- `CreateLocationCommand`
- `UpdateOperatingHoursCommand`
- `PauseLocationCommand`
- `ResumeLocationCommand`
- `UpdateDeliveryZonesCommand`
- `UpdateOrderPolicyCommand`

## Queries candidatas
- `GetLocationQuery`
- `GetOperatingStatusQuery`
- `ListDeliveryZonesQuery`

## Domain Events candidatos
`RestaurantCreated`, `LocationCreated`, `OperatingPolicyChanged`, `LocationPaused`

## Public API candidata
`getLocation`, `getOperatingStatus`, `quoteDelivery`, `getOrderPolicy`

## Persistencia
Schema propio, UoW local, inbox/outbox independientes, auditoría local para cambios sensibles. Referencias externas débiles. Ver revisión transversal para protocolos y límites de consistencia. No constituye diseño SQL ni contrato compilado.


## Ejemplo ilustrativo (v3.1)

```mermaid
erDiagram
 RESTAURANT ||--o{ LOCATION : opera
 LOCATION ||--o{ BUSINESS_HOURS : programa
 LOCATION ||--o{ DELIVERY_ZONE : atiende
```
Horario 22:00–02:00 cruza medianoche; una excepción del día sustituye el horario efectivo de ese día.
Modelo lógico ilustrativo; no implica FKs entre contextos.
