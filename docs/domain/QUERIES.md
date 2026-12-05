# QUERIES

Inventario candidato; firmas, DTOs, permisos y errores se definirán antes de implementar. No importar handlers o repositorios ajenos.

## Identity
- `GetUserQuery`
- `GetCurrentUserQuery`

## Tenancy
- `GetOrganizationQuery`
- `ListUserOrganizationsQuery`
- `ListOrganizationMembersQuery`
- `GetEffectivePermissionsQuery`

## Restaurants
- `GetLocationQuery`
- `GetOperatingStatusQuery`
- `ListDeliveryZonesQuery`

## Catalog
- `SearchProductsQuery`
- `GetProductQuery`
- `ListCatalogQuery`
- `PreviewCatalogImportQuery`

## Customers
- `GetCustomerQuery`
- `FindCustomerQuery`
- `ListCustomerAddressesQuery`

## Orders
- `GetCartQuery`
- `GetOrderQuery`
- `ListActiveOrdersQuery`
- `ListOrderHistoryQuery`

## Channels
- `GetConnectionQuery`
- `GetMessageDeliveryQuery`

## Conversations
- `GetConversationQuery`
- `ListConversationsQuery`
- `GetMessagesQuery`

## Agents
- `GetAgentConfigurationQuery`
- `ListAgentVersionsQuery`
- `SearchKnowledgeQuery`
- `GetExecutionQuery`

## Billing
- `GetSubscriptionQuery`
- `GetEntitlementsQuery`
- `GetUsageQuery`
- `GetPaymentObligationsQuery`
- `GetProviderCostsQuery`

## Notifications
- `ListUserNotificationsQuery`
- `GetUnreadNotificationCountQuery`
- `GetNotificationQuery`
- `PreviewNotificationTemplateQuery`

## Analytics
- `GetSalesDashboardQuery`
- `GetOperationalDashboardQuery`
- `GetAutomationDashboardQuery`
- `GetProductRankingQuery`
- `GetPlatformOverviewQuery`
- `GetExportStatusQuery`
- `GetProjectionHealthQuery`
