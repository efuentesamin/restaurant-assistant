# Context Map

Core: Orders, Catalog, Conversations, Agents. Supporting: Restaurants, Customers, Channels, Notifications. Generic: Identity, Tenancy, Billing, Analytics. Audit transversal.

Dependencias síncronas candidatas (consumidor → proveedor):

```mermaid
graph LR
Tenancy --> Identity
Restaurants --> Tenancy
Catalog --> Restaurants
Customers --> Tenancy
Billing --> Tenancy
Orders --> Catalog
Orders --> Restaurants
Orders --> Customers
Orders --> Billing
Channels --> Restaurants
Conversations --> Channels
Conversations --> Customers
Agents --> Conversations
Agents --> Orders
Agents --> Catalog
Agents --> Restaurants
Agents --> Billing
Notifications --> Conversations
Notifications --> Channels
Notifications --> Orders
Notifications --> Tenancy
Notifications --> Identity
Notifications --> Billing
```

Analytics consume eventos; reconciliación por APIs públicas sin dependencia inversa. Validación de ámbito mediante coordinador de aplicación, no Tenancy → Restaurants. Channels recibe autoridad de envío mediante protocolo de aplicación sin llamada circular a Conversations. Identity emite solicitudes seguras asíncronas, no llama a Notifications si esta consulta Identity. Las aristas representan llamadas, no imports de implementación. Ver revisión transversal.
