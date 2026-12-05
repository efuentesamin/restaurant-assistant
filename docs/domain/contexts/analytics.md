# Analytics

## Agregados
ExportJob, ProjectionRebuildJob. Los límites no aprobados expresamente son candidatos de implementación.

## Reglas y decisiones
Sesiones analíticas por cierre explícito o 60 minutos de inactividad configurable. Ventas por pedidos completados; pagos independientes. Origen IA y captura sin intervención separados. Facts individuales y agregaciones diarias. CSV asíncrono, S3 y descarga temporal. Reconstrucción local y reconciliación mediante Public APIs. Metadatos mínimos sin contenido conversacional.

## Commands candidatos
- `RequestReportExportCommand`
- `GenerateReportExportCommand`
- `CompleteReportExportCommand`
- `FailReportExportCommand`
- `RequestProjectionRebuildCommand`
- `ReconcileProjectionCommand`

## Queries candidatas
- `GetSalesDashboardQuery`
- `GetOperationalDashboardQuery`
- `GetAutomationDashboardQuery`
- `GetProductRankingQuery`
- `GetPlatformOverviewQuery`
- `GetExportStatusQuery`
- `GetProjectionHealthQuery`

## Domain Events candidatos
`ReportExportCompleted`, `ReportExportFailed`, `ProjectionRebuildCompleted`

## Public API candidata
`getSalesMetrics`, `getOperationalMetrics`, `getAutomationMetrics`, `getPlatformMetrics`, `requestExport`

## Persistencia
Schema propio, UoW local, inbox/outbox independientes, auditoría local para cambios sensibles. Referencias externas débiles. Ver revisión transversal para protocolos y límites de consistencia. No constituye diseño SQL ni contrato compilado.


## Ejemplo ilustrativo (v3.1)

```mermaid
erDiagram
 ORDER_FACT ||--o{ ORDER_ITEM_FACT : desglosa
 ORDER_FACT ||--o{ PAYMENT_FACT : registra
```
Ejemplo: pedido de 30.000 COP pagado hoy y completado mañana. Pago se mide hoy; venta reconocida mañana. No sumar monedas distintas.
Modelo lógico ilustrativo; no implica FKs entre contextos.
