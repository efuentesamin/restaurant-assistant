# Identity

## Agregados
User. Los límites no aprobados expresamente son candidatos de implementación.

## Reglas y decisiones
Correo y contraseña + Google OAuth; identidad global compartida con administración de plataforma, autorización administrativa independiente. Email único y verificado; suspensión invalida acceso. Better Auth candidato, integración transaccional pendiente.

## Commands candidatos
- `RegisterUserCommand`
- `VerifyUserEmailCommand`
- `RequestEmailChangeCommand`
- `ConfirmEmailChangeCommand`
- `SuspendUserCommand`
- `ReactivateUserCommand`

## Queries candidatas
- `GetUserQuery`
- `GetCurrentUserQuery`

## Domain Events candidatos
`UserRegistered`, `UserEmailVerified`, `UserSuspended`, `UserReactivated`

## Public API candidata
`resolveIdentity`, `getUser`, `getUserStatus`

## Persistencia
Schema propio, UoW local, inbox/outbox independientes, auditoría local para cambios sensibles. Referencias externas débiles. Ver revisión transversal para protocolos y límites de consistencia. No constituye diseño SQL ni contrato compilado.


## Ejemplo ilustrativo (v3.1)

```mermaid
erDiagram
 USER ||--o{ ACCOUNT : autentica
 USER ||--o{ SESSION : mantiene
```
Una identidad canónica; sesiones y cuentas de proveedor no son usuarios adicionales.
Modelo lógico ilustrativo; no implica FKs entre contextos.
