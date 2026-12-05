# Agents

## Agregados
AgentConfiguration, AgentExecution, KnowledgeEntry (candidatos). Los límites no aprobados expresamente son candidatos de implementación.

## Reglas y decisiones
Un agente por restaurante con contexto de sucursal. Borrador, pruebas, publicación explícita e historial. FAQ con búsqueda textual PostgreSQL. Agente principal y herramientas especializadas. Playground lee configuración y catálogo reales, escrituras aisladas; consumo separado y límites propios. Proveedores centralizados con adaptadores intercambiables.

## Commands candidatos
- `CreateAgentDraftCommand`
- `UpdateAgentDraftCommand`
- `PublishAgentVersionCommand`
- `UpdateKnowledgeEntryCommand`
- `ExecuteAgentCommand`
- `TestAgentCommand`

## Queries candidatas
- `GetAgentConfigurationQuery`
- `ListAgentVersionsQuery`
- `SearchKnowledgeQuery`
- `GetExecutionQuery`

## Domain Events candidatos
`AgentVersionPublished`, `AgentExecutionStarted`, `AgentExecutionCompleted`, `AgentExecutionFailed`, `AgentUsageReported`

## Public API candidata
`getAgentConfiguration`, `executeAgent`, `testAgent`

## Persistencia
Schema propio, UoW local, inbox/outbox independientes, auditoría local para cambios sensibles. Referencias externas débiles. Ver revisión transversal para protocolos y límites de consistencia. No constituye diseño SQL ni contrato compilado.


## Ejemplo ilustrativo (v3.1)

```mermaid
erDiagram
 AGENT ||--o{ CONFIG_VERSION : publica
 CONFIG_VERSION ||--o{ EXECUTION : fija
 EXECUTION ||--o{ TOOL_INVOCATION : registra
```
La herramienta recibe contexto autorizado del backend, no tenant elegido por el modelo. operationId estable para reintentos.
Modelo lógico ilustrativo; no implica FKs entre contextos.
