# Conversations

## Agregados
Conversation, Message (persistencia separada candidata). Los límites no aprobados expresamente son candidatos de implementación.

## Reglas y decisiones
Una conversación persistente por cliente y conexión. Asignación manual y autoasignación al tomar control. Cierre manual y reapertura automática al recibir mensajes. Actividad humana externa transfiere a control humano; reactivación explícita. Debounce 5s máximo 15s. Audio se transcribe automáticamente solo con agente activo. Registrar mensajes no soportados e informar limitación cuando corresponda. Suspender automatismos al consumidor durante control humano.

## Commands candidatos
- `AppendInboundMessageCommand`
- `AssignOperatorCommand`
- `TakeHumanControlCommand`
- `RequestHumanHandoffCommand`
- `ResumeAgentCommand`
- `CloseConversationCommand`
- `RequestOutgoingMessageCommand`

## Queries candidatas
- `GetConversationQuery`
- `ListConversationsQuery`
- `GetMessagesQuery`

## Domain Events candidatos
`ConversationOpened`, `ConversationClosed`, `HumanControlTaken`, `HumanHandoffRequested`, `AgentResponseRequested`, `OutgoingMessageRequested`

## Public API candidata
`getConversation`, `getMessages`, `requestHumanHandoff`, `requestOutgoingMessage`, `evaluateAutomaticMessaging`

## Persistencia
Schema propio, UoW local, inbox/outbox independientes, auditoría local para cambios sensibles. Referencias externas débiles. Ver revisión transversal para protocolos y límites de consistencia. No constituye diseño SQL ni contrato compilado.


## Ejemplo ilustrativo (v3.1)

```mermaid
stateDiagram-v2
  [*] --> AI_ACTIVE
  AI_ACTIVE --> HUMAN_REQUIRED: handoff solicitado
  AI_ACTIVE --> HUMAN_ACTIVE: operador o actividad externa
  HUMAN_REQUIRED --> HUMAN_ACTIVE: tomar control
  HUMAN_ACTIVE --> AI_ACTIVE: reactivación explícita
  HUMAN_REQUIRED --> AI_ACTIVE: reactivación explícita autorizada
```
OPEN/CLOSED es un eje independiente.
```mermaid
sequenceDiagram
  participant A as Agente
  participant C as Conversations
  participant H as Operador
  A->>C: permiso controlVersion 7
  H->>C: tomar control
  C->>C: incrementar a 8; revocar permisos no iniciados
  A->>C: iniciar operación con versión 7
  C-->>A: denegado
  Note over A,C: Operaciones ya iniciadas requieren reconciliación
```
Ejemplo debounce: mensajes a t=0, 3 y 7 s; sellar a t=12 s si no llegan más, con límite de 15 s desde el primero. Audio pendiente tiene espera acotada independiente.


## Ejemplo ilustrativo (v3.1)

```mermaid
stateDiagram-v2
  [*] --> AI_ACTIVE
  AI_ACTIVE --> HUMAN_REQUIRED: handoff solicitado
  AI_ACTIVE --> HUMAN_ACTIVE: operador o actividad externa
  HUMAN_REQUIRED --> HUMAN_ACTIVE: tomar control
  HUMAN_ACTIVE --> AI_ACTIVE: reactivación explícita
  HUMAN_REQUIRED --> AI_ACTIVE: reactivación explícita autorizada
```
OPEN/CLOSED es un eje independiente.
```mermaid
sequenceDiagram
  participant A as Agente
  participant C as Conversations
  participant H as Operador
  A->>C: permiso controlVersion 7
  H->>C: tomar control
  C->>C: incrementar a 8; revocar permisos no iniciados
  A->>C: iniciar operación con versión 7
  C-->>A: denegado
  Note over A,C: Operaciones ya iniciadas requieren reconciliación
```
Ejemplo debounce: mensajes a t=0, 3 y 7 s; sellar a t=12 s si no llegan más, con límite de 15 s desde el primero. Audio pendiente tiene espera acotada independiente.
