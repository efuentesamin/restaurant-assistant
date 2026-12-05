# DOMAIN-EVENTS

Inventario candidato; firmas, DTOs, permisos y errores se definirán antes de implementar. No importar handlers o repositorios ajenos.

## Identity
- `UserRegistered`
- `UserEmailVerified`
- `UserSuspended`
- `UserReactivated`

## Tenancy
- `OrganizationRegistered`
- `OrganizationActivated`
- `OrganizationSuspended`
- `MembershipCreated`
- `MembershipAccessChanged`
- `MemberInvited`

## Restaurants
- `RestaurantCreated`
- `LocationCreated`
- `OperatingPolicyChanged`
- `LocationPaused`

## Catalog
- `ProductCreated`
- `ProductPublished`
- `ProductPriceChanged`
- `AvailabilityChanged`
- `ModifierGroupChanged`

## Customers
- `CustomerRegistered`
- `CustomerUpdated`
- `AddressSaved`
- `AddressRemoved`

## Orders
- `CartCreated`
- `CartConverted`
- `OrderCreated`
- `OrderRevisionProposed`
- `OrderRevisionConfirmed`
- `OrderAccepted`
- `OrderRejected`
- `OrderReady`
- `OrderDispatched`
- `DeliveryFailed`
- `PaymentRecorded`
- `OrderCompleted`
- `OrderCancelled`

## Channels
- `ConnectionConnected`
- `ConnectionDisconnected`
- `ConnectionRestored`
- `InboundMessageReceived`
- `MessageDeliveryUpdated`
- `ExternalHumanActivityDetected`

## Conversations
- `ConversationOpened`
- `ConversationClosed`
- `HumanControlTaken`
- `HumanHandoffRequested`
- `AgentResponseRequested`
- `OutgoingMessageRequested`

## Agents
- `AgentVersionPublished`
- `AgentExecutionStarted`
- `AgentExecutionCompleted`
- `AgentExecutionFailed`
- `AgentUsageReported`

## Billing
- `SubscriptionActivated`
- `EntitlementsChanged`
- `QuotaThresholdReached`
- `QuotaExhausted`
- `UsageRecorded`
- `GracePeriodExpired`
- `SubscriptionPastDue`

## Notifications
- `NotificationCreated`
- `NotificationSuppressed`
- `NotificationCompleted`
- `NotificationFailed`
- `InAppNotificationCreated`

## Analytics
- `ReportExportCompleted`
- `ReportExportFailed`
- `ProjectionRebuildCompleted`
