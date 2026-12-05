# Reglas consolidadas

Las decisiones de usuario se recogen por contexto. Los protocolos técnicos adicionales son propuestas.

## Identity
Correo y contraseña + Google OAuth; identidad global compartida con administración de plataforma, autorización administrativa independiente. Email único y verificado; suspensión invalida acceso. Better Auth candidato, integración transaccional pendiente.

## Tenancy
Múltiples roles con diferentes ámbitos; múltiples propietarios, al menos uno activo; invitación por correo y aceptación explícita. Roles predefinidos; Owner solo organización. Serializar cambios de propietarios con bloqueo de organización. Invitación de uso único, email verificado coincidente, aceptación y membresía en UoW local.

## Restaurants
Política de aceptación por restaurante compartida por sucursales. Sucursal posee horarios, excepciones, zona horaria, pausa, zonas y tarifas manuales, métodos de pago. Pedido mínimo y domicilio gratuito sobre subtotal después de descuentos. Un número por sucursal (Channels posee conexión).

## Catalog
Categorías planas, producto en múltiples categorías. Todo producto tiene variante interna. Grupos reutilizables con reglas y precios compartidos. Combos de un nivel, componentes con modificadores simples. Disponibilidad de modificadores compartida por sucursal con ajustes específicos por producto; disponible por defecto salvo excepciones. Revalidar precios y reconfirmar si cambian. CSV de productos, categorías y variantes; transacción por producto y reporte de errores.

## Customers
Cliente compartido por organización, registrado desde primera interacción identificable. Múltiples direcciones guardadas con autorización del consumidor. Identidad de contacto normalizada por tenant; no fusionar por nombre.

## Orders
Un carrito activo por conversación, expiración 12 horas. Payment y Fulfillment entidades de Order. Revisiones inmutables, una propuesta pendiente y reconfirmación. Si aceptación automática no procede, mantener pendiente para intervención humana. Un pago por pedido; saldo liquidado para completar. Un descuento global fijo o porcentual. Cancelación durante preparación por Manager o autorizado con motivo. Intentos fallidos de entrega, reintento o cancelación autorizada. Secuencia consecutiva por sucursal sin reinicio. Manual: registrar confirmación y aceptar en operación coordinada.

## Channels
Cloud API oficial; un número por sucursal. Verificar firma raw body, persistir antes de ACK, deduplicar por proveedor/conexión. Coexistence y detección de actividad humana externa pendientes de POC. Credenciales protegidas; transporte e intentos técnicos son autoridad local.

## Conversations
Una conversación persistente por cliente y conexión. Asignación manual y autoasignación al tomar control. Cierre manual y reapertura automática al recibir mensajes. Actividad humana externa transfiere a control humano; reactivación explícita. Debounce 5s máximo 15s. Audio se transcribe automáticamente solo con agente activo. Registrar mensajes no soportados e informar limitación cuando corresponda. Suspender automatismos al consumidor durante control humano.

## Agents
Un agente por restaurante con contexto de sucursal. Borrador, pruebas, publicación explícita e historial. FAQ con búsqueda textual PostgreSQL. Agente principal y herramientas especializadas. Playground lee configuración y catálogo reales, escrituras aisladas; consumo separado y límites propios. Proveedores centralizados con adaptadores intercambiables.

## Billing
Una suscripción por organización; versiones de plan inmutables, migración explícita. Cuotas compartidas por organización, medición por sucursal; ventanas diarias, mensuales, ciclo y duración total. Todas las políticas obligatorias aplicables deben cumplirse. Consumen pedidos creados tras confirmación; cancelación no devuelve cuota automáticamente, ajuste autorizado. Trial administrativo configurable en duración y cuotas. Gracia finita por política y motivo. Restricción parcial por capacidad salvo políticas principales. Upgrade inmediato autorizado; downgrade siguiente ciclo. Concesiones y overrides tipados con vigencia y auditoría. Múltiples pagos parciales por obligación; obligaciones automáticas y pagos manuales. Excedentes monitorizados o restringidos sin cobro automático; no acumulación. Costes estimados y reportados solo administración.

## Notifications
WhatsApp, bandeja interna y email. Plantillas de plataforma con personalización limitada. Políticas plataforma/organización/restaurante, sucursales heredan. No reenviar suprimidas por control humano; solo comunicaciones automáticas al consumidor de esa conversación. Validar vigencia antes de enviar. Preferencias por tipo y medio con obligatorias. Bandeja persistente con lectura y descarte.

## Analytics
Sesiones analíticas por cierre explícito o 60 minutos de inactividad configurable. Ventas por pedidos completados; pagos independientes. Origen IA y captura sin intervención separados. Facts individuales y agregaciones diarias. CSV asíncrono, S3 y descarga temporal. Reconstrucción local y reconciliación mediante Public APIs. Metadatos mínimos sin contenido conversacional.

## Audit
Auditoría local por contexto, infraestructura compartida y proyección consolidada. Cambios sensibles y auditoría en misma transacción. Registrar denegaciones y lecturas sensibles por vía separada. No almacenar secretos.
