# COMMANDS

Inventario candidato; firmas, DTOs, permisos y errores se definirán antes de implementar. No importar handlers o repositorios ajenos.

## Identity
- `RegisterUserCommand`
- `VerifyUserEmailCommand`
- `RequestEmailChangeCommand`
- `ConfirmEmailChangeCommand`
- `SuspendUserCommand`
- `ReactivateUserCommand`

## Tenancy
- `RegisterOrganizationCommand`
- `ActivateOrganizationCommand`
- `SuspendOrganizationCommand`
- `AssignRoleCommand`
- `RevokeRoleCommand`
- `InviteMemberCommand`
- `AcceptInvitationCommand`
- `TransferOwnershipCommand`

## Restaurants
- `CreateRestaurantCommand`
- `CreateLocationCommand`
- `UpdateOperatingHoursCommand`
- `PauseLocationCommand`
- `ResumeLocationCommand`
- `UpdateDeliveryZonesCommand`
- `UpdateOrderPolicyCommand`

## Catalog
- `CreateCategoryCommand`
- `CreateProductCommand`
- `UpdateVariantCommand`
- `PublishProductCommand`
- `UpdateModifierGroupCommand`
- `SetLocationAvailabilityCommand`
- `ImportCatalogProductCommand`

## Customers
- `ResolveCustomerCommand`
- `RegisterCustomerCommand`
- `UpdateCustomerCommand`
- `SaveAddressCommand`
- `RemoveAddressCommand`

## Orders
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

## Channels
- `ConnectWhatsAppCommand`
- `DisconnectChannelCommand`
- `ReceiveInboundMessageCommand`
- `RequestOutboundMessageCommand`
- `RecordDeliveryStatusCommand`

## Conversations
- `AppendInboundMessageCommand`
- `AssignOperatorCommand`
- `TakeHumanControlCommand`
- `RequestHumanHandoffCommand`
- `ResumeAgentCommand`
- `CloseConversationCommand`
- `RequestOutgoingMessageCommand`

## Agents
- `CreateAgentDraftCommand`
- `UpdateAgentDraftCommand`
- `PublishAgentVersionCommand`
- `UpdateKnowledgeEntryCommand`
- `ExecuteAgentCommand`
- `TestAgentCommand`

## Billing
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

## Notifications
- `CreateNotificationCommand`
- `EvaluateNotificationCommand`
- `DispatchNotificationCommand`
- `SuppressNotificationCommand`
- `RecordDeliveryResultCommand`
- `PublishTemplateVersionCommand`
- `UpdateNotificationPolicyCommand`
- `UpdateNotificationPreferencesCommand`
- `MarkNotificationAsReadCommand`
- `DismissNotificationCommand`

## Analytics
- `RequestReportExportCommand`
- `GenerateReportExportCommand`
- `CompleteReportExportCommand`
- `FailReportExportCommand`
- `RequestProjectionRebuildCommand`
- `ReconcileProjectionCommand`
