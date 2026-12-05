# Customers

## Agregados
Customer. Los límites no aprobados expresamente son candidatos de implementación.

## Reglas y decisiones
Cliente compartido por organización, registrado desde primera interacción identificable. Múltiples direcciones guardadas con autorización del consumidor. Identidad de contacto normalizada por tenant; no fusionar por nombre.

## Commands candidatos
- `ResolveCustomerCommand`
- `RegisterCustomerCommand`
- `UpdateCustomerCommand`
- `SaveAddressCommand`
- `RemoveAddressCommand`

## Queries candidatas
- `GetCustomerQuery`
- `FindCustomerQuery`
- `ListCustomerAddressesQuery`

## Domain Events candidatos
`CustomerRegistered`, `CustomerUpdated`, `AddressSaved`, `AddressRemoved`

## Public API candidata
`resolveCustomer`, `getCustomer`, `getAddress`

## Persistencia
Schema propio, UoW local, inbox/outbox independientes, auditoría local para cambios sensibles. Referencias externas débiles. Ver revisión transversal para protocolos y límites de consistencia. No constituye diseño SQL ni contrato compilado.


## Ejemplo ilustrativo (v3.1)

```mermaid
erDiagram
 CUSTOMER ||--o{ CUSTOMER_IDENTITY : identifica
 CUSTOMER ||--o{ CUSTOMER_ADDRESS : guarda
 CUSTOMER_ADDRESS ||--o{ CONSENT : registra
```
Dos identidades ambiguas con el mismo teléfono no se fusionan automáticamente. Confirmar dirección y tarifa en cada pedido.
Modelo lógico ilustrativo; no implica FKs entre contextos.
