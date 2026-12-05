# Tenancy

## Agregados
Organization, Membership, Invitation. Los límites no aprobados expresamente son candidatos de implementación.

## Reglas y decisiones
Múltiples roles con diferentes ámbitos; múltiples propietarios, al menos uno activo; invitación por correo y aceptación explícita. Roles predefinidos; Owner solo organización. Serializar cambios de propietarios con bloqueo de organización. Invitación de uso único, email verificado coincidente, aceptación y membresía en UoW local.

## Commands candidatos
- `RegisterOrganizationCommand`
- `ActivateOrganizationCommand`
- `SuspendOrganizationCommand`
- `AssignRoleCommand`
- `RevokeRoleCommand`
- `InviteMemberCommand`
- `AcceptInvitationCommand`
- `TransferOwnershipCommand`

## Queries candidatas
- `GetOrganizationQuery`
- `ListUserOrganizationsQuery`
- `ListOrganizationMembersQuery`
- `GetEffectivePermissionsQuery`

## Domain Events candidatos
`OrganizationRegistered`, `OrganizationActivated`, `OrganizationSuspended`, `MembershipCreated`, `MembershipAccessChanged`, `MemberInvited`

## Public API candidata
`getOrganization`, `resolveMembership`, `authorize`

## Persistencia
Schema propio, UoW local, inbox/outbox independientes, auditoría local para cambios sensibles. Referencias externas débiles. Ver revisión transversal para protocolos y límites de consistencia. No constituye diseño SQL ni contrato compilado.


## Ejemplo ilustrativo (v3.1)

```mermaid
erDiagram
 ORGANIZATION ||--o{ MEMBERSHIP : contiene
 MEMBERSHIP ||--o{ ROLE_ASSIGNMENT : autoriza
 ORGANIZATION ||--o{ INVITATION : emite
```
El último owner activo no se elimina; serializar cambios de owner mediante lock de organización.
Modelo lógico ilustrativo; no implica FKs entre contextos.
