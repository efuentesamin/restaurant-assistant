# Billing

## Agregados
Plan, Subscription, UsageLedger, PaymentObligation, EntitlementGrant (candidatos). Los límites no aprobados expresamente son candidatos de implementación.

## Reglas y decisiones
Una suscripción por organización; versiones de plan inmutables, migración explícita. Cuotas compartidas por organización, medición por sucursal; ventanas diarias, mensuales, ciclo y duración total. Todas las políticas obligatorias aplicables deben cumplirse. Consumen pedidos creados tras confirmación; cancelación no devuelve cuota automáticamente, ajuste autorizado. Trial administrativo configurable en duración y cuotas. Gracia finita por política y motivo. Restricción parcial por capacidad salvo políticas principales. Upgrade inmediato autorizado; downgrade siguiente ciclo. Concesiones y overrides tipados con vigencia y auditoría. Múltiples pagos parciales por obligación; obligaciones automáticas y pagos manuales. Excedentes monitorizados o restringidos sin cobro automático; no acumulación. Costes estimados y reportados solo administración.

## Commands candidatos
- `PublishPlanVersionCommand`
- `ActivateTrialCommand`
- `ActivateSubscriptionCommand`
- `ChangePlanCommand`
- `GeneratePaymentObligationCommand`
- `RegisterSubscriptionPaymentCommand`
- `ReserveUsageCommand`
- `CommitUsageCommand`
- `ReleaseUsageCommand`
- `AdjustUsageCommand`
- `GrantCapacityCommand`
- `ApplyOverrideCommand`

## Queries candidatas
- `GetSubscriptionQuery`
- `GetEntitlementsQuery`
- `GetUsageQuery`
- `GetPaymentObligationsQuery`
- `GetProviderCostsQuery`

## Domain Events candidatos
`SubscriptionActivated`, `EntitlementsChanged`, `QuotaThresholdReached`, `QuotaExhausted`, `UsageRecorded`, `GracePeriodExpired`, `SubscriptionPastDue`

## Public API candidata
`checkEntitlement`, `reserveUsage`, `commitUsage`, `releaseUsage`, `getSubscription`, `recordUsage`

## Persistencia
Schema propio, UoW local, inbox/outbox independientes, auditoría local para cambios sensibles. Referencias externas débiles. Ver revisión transversal para protocolos y límites de consistencia. No constituye diseño SQL ni contrato compilado.


## Ejemplo ilustrativo (v3.1)

```mermaid
stateDiagram-v2
  [*] --> RESERVED
  RESERVED --> COMMITTED: hecho confirmado
  RESERVED --> RELEASED: no ocurrió el hecho
  RESERVED --> EXPIRED: reconciliación segura
```
Ejemplo: límite mensual 100 pedidos, diario 10. Con 99 mensuales y 9 diarios, una reserva de 1 es válida; una segunda simultánea debe rechazarse. Cancelar un pedido confirmado no devuelve cuota automáticamente. Bloquear contadores en orden determinista y reservar todas las políticas en una sola transacción.


## Ejemplo ilustrativo (v3.1)

```mermaid
stateDiagram-v2
  [*] --> RESERVED
  RESERVED --> COMMITTED: hecho confirmado
  RESERVED --> RELEASED: no ocurrió el hecho
  RESERVED --> EXPIRED: reconciliación segura
```
Ejemplo: límite mensual 100 pedidos, diario 10. Con 99 mensuales y 9 diarios, una reserva de 1 es válida; una segunda simultánea debe rechazarse. Cancelar un pedido confirmado no devuelve cuota automáticamente. Bloquear contadores en orden determinista y reservar todas las políticas en una sola transacción.
