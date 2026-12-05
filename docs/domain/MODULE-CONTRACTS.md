# MODULE-CONTRACTS

Inventario candidato; firmas, DTOs, permisos y errores se definirán antes de implementar. No importar handlers o repositorios ajenos.

## Identity
- `resolveIdentity`
- `getUser`
- `getUserStatus`

## Tenancy
- `getOrganization`
- `resolveMembership`
- `authorize`

## Restaurants
- `getLocation`
- `getOperatingStatus`
- `quoteDelivery`
- `getOrderPolicy`

## Catalog
- `searchProducts`
- `getProduct`
- `quoteItems`
- `validateSelection`

## Customers
- `resolveCustomer`
- `getCustomer`
- `getAddress`

## Orders
- `createCart`
- `modifyCart`
- `quoteCart`
- `submitOrder`
- `getOrder`
- `getOrderSnapshots`
- `getOrderLifecycleRecords`

## Channels
- `getConnection`
- `sendMessage`
- `downloadMedia`

## Conversations
- `getConversation`
- `getMessages`
- `requestHumanHandoff`
- `requestOutgoingMessage`
- `evaluateAutomaticMessaging`

## Agents
- `getAgentConfiguration`
- `executeAgent`
- `testAgent`

## Billing
- `checkEntitlement`
- `reserveUsage`
- `commitUsage`
- `releaseUsage`
- `getSubscription`
- `recordUsage`

## Notifications
- `requestNotification`
- `getNotificationStatus`

## Analytics
- `getSalesMetrics`
- `getOperationalMetrics`
- `getAutomationMetrics`
- `getPlatformMetrics`
- `requestExport`
