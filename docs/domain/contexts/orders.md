# Orders

## Agregados
Cart, Order. Los límites no aprobados expresamente son candidatos de implementación.

## Reglas y decisiones
Un carrito activo por conversación, expiración 12 horas. Payment y Fulfillment entidades de Order. Revisiones inmutables, una propuesta pendiente y reconfirmación. Si aceptación automática no procede, mantener pendiente para intervención humana. Un pago por pedido; saldo liquidado para completar. Un descuento global fijo o porcentual. Cancelación durante preparación por Manager o autorizado con motivo. Intentos fallidos de entrega, reintento o cancelación autorizada. Secuencia consecutiva por sucursal sin reinicio. Manual: registrar confirmación y aceptar en operación coordinada.

## Commands candidatos
- `CreateCartCommand`
- `AddCartItemCommand`
- `QuoteCartCommand`
- `SubmitOrderCommand`
- `ProposeOrderRevisionCommand`
- `ConfirmOrderRevisionCommand`
- `AcceptOrderCommand`
- `RejectOrderCommand`
- `StartPreparationCommand`
- `MarkOrderReadyCommand`
- `RegisterDispatchCommand`
- `RecordDeliveryFailureCommand`
- `RecordDeliveryCommand`
- `RegisterPaymentCommand`
- `CompleteOrderCommand`
- `CancelOrderCommand`

## Queries candidatas
- `GetCartQuery`
- `GetOrderQuery`
- `ListActiveOrdersQuery`
- `ListOrderHistoryQuery`

## Domain Events candidatos
`CartCreated`, `CartConverted`, `OrderCreated`, `OrderRevisionProposed`, `OrderRevisionConfirmed`, `OrderAccepted`, `OrderRejected`, `OrderReady`, `OrderDispatched`, `DeliveryFailed`, `PaymentRecorded`, `OrderCompleted`, `OrderCancelled`

## Public API candidata
`createCart`, `modifyCart`, `quoteCart`, `submitOrder`, `getOrder`, `getOrderSnapshots`, `getOrderLifecycleRecords`

## Persistencia
Schema propio, UoW local, inbox/outbox independientes, auditoría local para cambios sensibles. Referencias externas débiles. Ver revisión transversal para protocolos y límites de consistencia. No constituye diseño SQL ni contrato compilado.


## Ejemplo ilustrativo (v3.1)

```mermaid
stateDiagram-v2
  [*] --> PENDING_ACCEPTANCE
  PENDING_ACCEPTANCE --> ACCEPTED
  PENDING_ACCEPTANCE --> REJECTED
  ACCEPTED --> PREPARING
  PREPARING --> READY
  READY --> COMPLETED: entrega y saldo liquidado
  PENDING_ACCEPTANCE --> CANCELLED: autorizado
  ACCEPTED --> CANCELLED: autorizado
  PREPARING --> CANCELLED: autorizado y motivo
  READY --> CANCELLED: política aplicable
```
Despacho es estado de Fulfillment, no de Order. Cancelaciones excepcionales requieren reglas específicas.

```mermaid
sequenceDiagram
  participant C as Checkout PM
  participant V as Conversations
  participant B as Billing
  participant K as Catalog / Restaurants
  participant O as Orders
  C->>V: permiso de operación
  C->>B: reservar consumo
  C->>K: revalidar cotización
  alt condiciones cambiaron
    C->>B: liberar reserva segura
    C->>O: solicitar reconfirmación
  else confirmación vigente
    C->>V: autorizar inicio final
    C->>O: commit carrito + pedido + secuencia + outbox
    O-->>B: orders.order-placed.v1
    B->>B: confirmar reserva idempotente
  end
```
Si el resultado del commit es incierto, reconciliar antes de liberar. No hay transacción distribuida.

Ejemplo de revisión: pedido confirmado por 25.000 COP; cliente añade bebida de 5.000 COP antes de aceptación. La revisión vigente sigue en 25.000 COP hasta confirmar la propuesta de 30.000 COP. No se acepta mientras haya propuesta pendiente.


## Ejemplo ilustrativo (v3.1)

```mermaid
stateDiagram-v2
  [*] --> PENDING_ACCEPTANCE
  PENDING_ACCEPTANCE --> ACCEPTED
  PENDING_ACCEPTANCE --> REJECTED
  ACCEPTED --> PREPARING
  PREPARING --> READY
  READY --> COMPLETED: entrega y saldo liquidado
  PENDING_ACCEPTANCE --> CANCELLED: autorizado
  ACCEPTED --> CANCELLED: autorizado
  PREPARING --> CANCELLED: autorizado y motivo
  READY --> CANCELLED: política aplicable
```
Despacho es estado de Fulfillment, no de Order. Cancelaciones excepcionales requieren reglas específicas.

```mermaid
sequenceDiagram
  participant C as Checkout PM
  participant V as Conversations
  participant B as Billing
  participant K as Catalog / Restaurants
  participant O as Orders
  C->>V: permiso de operación
  C->>B: reservar consumo
  C->>K: revalidar cotización
  alt condiciones cambiaron
    C->>B: liberar reserva segura
    C->>O: solicitar reconfirmación
  else confirmación vigente
    C->>V: autorizar inicio final
    C->>O: commit carrito + pedido + secuencia + outbox
    O-->>B: orders.order-placed.v1
    B->>B: confirmar reserva idempotente
  end
```
Si el resultado del commit es incierto, reconciliar antes de liberar. No hay transacción distribuida.

Ejemplo de revisión: pedido confirmado por 25.000 COP; cliente añade bebida de 5.000 COP antes de aceptación. La revisión vigente sigue en 25.000 COP hasta confirmar la propuesta de 30.000 COP. No se acepta mientras haya propuesta pendiente.
