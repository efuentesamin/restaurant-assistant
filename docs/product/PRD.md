# PRD — Asistente comercial y operativo para restaurantes

Versión 1.0 · 27 de noviembre de 2026 · Nombre provisional: restaurant-platform.
Baseline funcional: 30 decisiones aprobadas en tres iteraciones. Las políticas detalladas y objetivos cuantitativos marcados como propuestas requieren validación; no son compromisos comerciales.

## 1. Visión y mercado
SaaS WhatsApp-first para automatizar atención y recepción de pedidos, con control humano y gestión operativa. Mercado inicial colombiano, español, COP; internacionalización prevista (moneda, idioma, zona horaria, formatos y políticas locales). Cliente objetivo: restaurante pequeño o mediano con pedidos recurrentes por WhatsApp Business. No es POS, ERP ni plataforma de reparto. Hipótesis: menos errores, espera y trabajo manual, más conversión. Validar con cinco entrevistas y dos o tres clientes pagos; precio exploratorio COP 70.000–120.000/mes, no aprobado.

## 2. Actores
Consumidor sin registro obligatorio; operador de pedidos y chats; manager de sucursal; administrador de organización; propietario; administrador SaaS separado; agente con identidad de servicio y permisos mínimos. Roles predeterminados, alcance por sucursal, membresías por organización. Permisos específicos para descuentos, pagos, configuración y administración. No editor de roles en MVP. Acceso de soporte excepcional y auditado.

## 3. Requisitos funcionales
| ID | Requisito MVP |
|---|---|
| F01 | Registro autónomo, activación administrativa, onboarding persistente, organización/restaurante/sucursal y conexión oficial WhatsApp: un número por sucursal. |
| F02 | Catálogo compartido por restaurante, disponibilidad por sucursal, variantes, modificadores, combos de un nivel, creación manual e importación CSV. |
| F03 | Conversación natural, texto y notas de voz, búsqueda, recomendaciones, carrito editable. |
| F04 | Domicilio o recogida inmediata, zonas y tarifas manuales, cotización determinista, datos de cliente y pago. |
| F05 | Confirmación explícita de revisión vigente, aceptación configurable, edición previa a aceptación, idempotencia. |
| F06 | Pedidos manuales y automatizados, cola operativa, preparación, listo, despacho, entrega/recogida, rechazo y cancelación. |
| F07 | Atención humana desde portal y WhatsApp Business mediante Coexistence elegible; reactivación explícita. |
| F08 | Horarios, pausa, disponibilidad, configuración comercial por sucursal. |
| F09 | Admin Portal: activación, organizaciones, conexiones, suscripciones, consumo y soporte auditado. |
| F10 | Notificaciones de aceptación, rechazo, listo, despacho y cancelación; consulta de estado. |
| F11 | Métricas operativas, comerciales, errores, consumo y costos; exportación CSV. |
| F12 | Roles predeterminados y alcance por sucursal. |
| F13 | Agente configurable por parámetros e instrucciones controladas, FAQ y playground para restaurante y admin. |
| F14 | Métodos y estados de pago registrados manualmente; descuentos manuales autorizados. |
| F15 | Directorio básico de clientes e historial. |
| F16 | Suscripciones y cobros SaaS manuales; límites de consumo con gracia finita y cierre operativo. |

## 4. Onboarding y configuración
Registro, verificación de correo (propuesta), alta de negocio, sucursal, horarios, cobertura, pagos, catálogo, conexión Meta, configuración y simulación del agente, solicitud de activación. Activación administrativa obligatoria antes de producción. No confundir aprobación comercial con elegibilidad Meta. Guardar progreso. Objetivo propuesto: configuración básica en 30 minutos con menú preparado, excluyendo aprobaciones externas.

Organización posee suscripción y miembros; restaurante posee marca, catálogo, personalidad y política de aceptación; sucursal posee horarios, disponibilidad, dirección, zonas/tarifas, métodos de pago y número conectado. UI simple para negocio de una sucursal; modelo multisucursal. Precios compartidos inicialmente (propuesta). Horarios con franjas y excepciones, zona horaria local, pausa temporal; fuera de horario no aceptar pedidos inmediatos. Pedidos existentes siguen gestionables. Zonas manuales; ante dirección ambigua solicitar aclaración o escalar, nunca inventar tarifa. Pedido mínimo, domicilio gratis y estimaciones configurables son propuestas.

## 5. Catálogo
Categorías, nombre, descripción, imagen opcional, alias, precio, variantes comercializables y modificadores con mínimos/máximos, repetición y sobrecostos. Opciones simples o referencias a productos para combos; no combos anidados. Publicado/archivado separado de disponible/agotado; disponibilidad por sucursal, incluyendo variantes/opciones cuando corresponda (propuesta). No inventario cuantitativo. Validar selecciones obligatorias y disponibilidad de componentes. Ingredientes/alérgenos solo según información autorizada; ante incertidumbre escalar. CSV con previsualización, validación por fila y reporte de errores (propuesta); no asumir importación de PDF/fotos.

## 6. Pedidos y pagos
Carrito no es pedido; puede modificarse y abandonarse. Cotizar antes de confirmar, usando catálogo y políticas vigentes. Cliente confirma resumen, modalidad, total y datos de entrega. Domicilio exige nombre, teléfono y dirección; recogida manual permite omitir nombre/teléfono. WhatsApp aporta identificador de contacto; no exigir cuenta. Para pedido manual operador registra consentimiento del cliente y origen, sin simular mensaje WhatsApp. Descuentos solo por operador autorizado, auditados y recalculados; agente no los concede.

Estados propuestos: PENDING_ACCEPTANCE → ACCEPTED → PREPARING → READY → COMPLETED. REJECTED desde pendiente; CANCELLED según política y permisos por definir. Domicilio requiere despacho y entrega registrada; recogida requiere entrega en local. Fulfillment separado: pendiente, en camino, entregado, fallido; no duplicar fuentes de verdad para despacho. Pago separado: PENDING, PAID, REFUNDED, VOIDED (propuesta); efectivo, transferencia, tarjeta presencial u otros configurados. No verificar transferencias por imagen ni ejecutar reembolsos. No integración de pasarela.

Agente y operador pueden editar antes de aceptación. Cambios comerciales invalidan confirmación previa y requieren reconfirmación de nueva revisión; aceptar solo revisión vigente confirmada. Resolver carreras con versión optimista. Después de aceptación no editar por agente; política de cambios/cancelación posterior pendiente. Aceptación automática puede eliminar ventana de edición; no prometer modificaciones posteriores. Conservar snapshots de productos, variantes, modificadores, precio, moneda, dirección y tarifas; historial de actor, origen, revisión y transiciones. Orígenes: WhatsApp agente, WhatsApp humano, teléfono, presencial para recogida, otro manual. No enviar notificaciones WhatsApp a pedidos sin contacto autorizado.

## 7. Agente y conversaciones
Modos manual, semiautomático y automático; automatización y aceptación son controles distintos. Agente consulta información, recomienda, modifica carrito, cotiza mediante tools, recopila datos, confirma y consulta estado; no inventa precios, disponibilidad, descuentos, pagos ni estados. Transcribir notas de voz, responder texto (propuesta); si falla transcripción pedir texto o escalar. Parámetros estructurados: nombre, tono, emojis, saludos, recomendaciones, venta complementaria, atención fuera de horario; instrucciones adicionales controladas no pueden alterar permisos ni reglas. FAQ autorizadas; no RAG documental en MVP. Playground aislado de producción, sin mensajes reales ni pedidos comerciales, accesible a restaurante y admin.

Control de conversación: AI_ACTIVE, HUMAN_REQUIRED, HUMAN_ACTIVE (nombres propuestos). Handoff por solicitud, incertidumbre o intervención; bloquear nuevas respuestas automáticas y revalidar antes de envío; mensajes ya en tránsito no son revocables. Reactivación explícita. Portal y WhatsApp Business coexistente requieren sincronización oficial validada; no APIs privadas. Si Coexistence no es elegible, no activar bajo promesa de ambas vías sin resolver con cliente. Notificaciones post-commit, respetar ventanas y plantillas Meta, deduplicar y registrar fallos.

## 8. Portales
Restaurant Portal responsive: inicio operativo, pedidos (lista móvil/kanban escritorio propuestos, detalle, alta manual, historial), conversaciones (mensajes, audio, carrito, pedidos, control humano), catálogo (CSV, disponibilidad), clientes (datos básicos e historial), asistente (configuración, FAQ, playground), reportes y ajustes (sucursales, usuarios, canales, horarios, pagos, suscripción). Actualización realtime con recuperación; alertas de nuevos pedidos y handoff propuestas.

Admin Portal: dashboard, organizaciones y activación/suspensión, restaurantes, canales, planes/suscripciones manuales, consumo/costos, diagnóstico de agentes, soporte y auditoría. No acceso indiscriminado a conversaciones ni impersonación sin control. Registrar tokens, modelos, audio, costos de proveedor y atribución por tenant; incluir consumo sin pedido. Exportaciones autorizadas y limitadas al alcance.

## 9. Suscripciones y continuidad
Plan, suscripción y entitlements separados. Cobros y registro de pagos SaaS manuales. Límites configurables por consumo y capacidades; unidad de cuota y precios pendientes. Al agotar cuota, detener nueva automatización y permitir operación manual durante gracia finita. Al vencer, bloquear nuevos pedidos manuales y automatizados, mantener lectura y cierre/cancelación de pedidos existentes. Restaurar capacidades al renovar/ampliar cuota sin reactivar conversaciones bajo control humano. Aplicar controles en API, jobs y tools, no solo UI. Propuesta: alertas 80/95/100%, gracia 72 horas configurable, ampliaciones auditadas. Definir manejo de trabajos en tránsito, notificaciones de cierre y suspensiones por impago/seguridad antes de piloto; no equiparar todas las causas de suspensión.

## 10. Calidad y privacidad
Aislamiento tenant y sucursal, autorización por operación, auditoría de descuentos/pagos/estados/configuración, secretos protegidos, datos mínimos, retención y borrado definidos antes de piloto, transparencia sobre IA. Cumplimiento colombiano y políticas Meta pendientes de revisión. Objetivos técnicos propuestos: API simple p95 <500 ms, webhook durable p95 <1 s, RPO 24 h, RTO 4 h; medir bajo carga representativa. Latencia conversacional, disponibilidad y capacidad se fijarán con datos del piloto. Recuperación de colas, duplicados, fallos externos y restauración probadas.

## 11. Métricas de éxito
Medir por restaurante y período: pedidos completados / conversaciones con intención de compra; pedidos IA / pedidos totales; conversaciones resueltas sin humano / conversaciones elegibles; errores / pedidos; tiempo de primera respuesta y confirmación; ticket promedio sobre pedidos completados; ventas registradas diferenciadas de pagos verificados; costo total de IA y canal / pedidos, incluyendo conversaciones sin conversión; retención y disposición a pagar. Comparar con línea base manual. Umbrales comerciales pendientes; no confundir atribución con causalidad.

## 12. Exclusiones y pendientes
No pedidos programados, consumo en mesa, inventario, rutas/repartidores, POS, ERP, CRM avanzado, campañas, pagos online, facturación SaaS automática, extensión Chrome, otros canales o países iniciales. Pendientes: elegibilidad Meta, reglas de cancelación y entrega fallida, impuestos/redondeo, vigencia de cotización, retención, límites exactos y gracia, matriz granular RBAC, formato CSV, criterios de rendimiento y precios. Ver [MVP-SCOPE](MVP-SCOPE.md) y [PRODUCT-DECISIONS](PRODUCT-DECISIONS.md).

## Actualización normativa v2.0 — 28 noviembre 2026
Las decisiones tácticas posteriores aprobadas se consolidan en [Business Rules](../domain/BUSINESS-RULES.md) y prevalecen sobre propuestas anteriores incompatibles. En particular: pago único y saldo liquidado para completar pedido; revisiones inmutables; cuotas combinadas y gracia finita configurable (72h no es valor aprobado); obligaciones de suscripción generadas automáticamente con pagos parciales manuales; clientes por organización; catálogo compartido con variantes internas; control humano suprime solo comunicaciones automáticas al consumidor sin replay. No se amplía el MVP a pagos en línea ni cobro automático. Ver [trazabilidad](../domain/TRACEABILITY.md).
