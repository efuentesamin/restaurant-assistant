# Revisión transversal v2.0 — 28 noviembre 2026

Estado: revisión conceptual; decisiones funcionales aprobadas, mecanismos nuevos propuestos. No pruebas ejecutadas.

| Riesgo | Resolución propuesta | Verificación pendiente |
|---|---|---|
| Cuotas concurrentes | Reserva atómica de todas las políticas restrictivas en Billing; operación estable; confirmar por evento de pedido, liberar solo tras resultado comprobado; no liberar a ciegas por TTL | Carrera última unidad, crash entre reserva y commit, cambio de ventana, costes variables |
| Autoridad humana | Versión monotónica por conversación; invalidar ejecuciones antiguas, comprobar antes de herramientas y envío; coordinador serializa admisión de acciones críticas sin transacción distribuida | Carrera takeover/envío, acciones ya confirmadas, Coexistence |
| Revisiones y precio | Cotización versionada; reconfirmación de cambios; CAS de revisión y versión de Order; sin propuesta pendiente al aceptar | Cambio simultáneo catálogo, aceptación y edición; vigencia pendiente |
| Numeración | Contador por sucursal en transacción de creación, unique location+number; no reutilizar números confirmados | Rollback, concurrencia y reintento |
| Fan-out | Entrega durable por suscriptor lógico; marcar publicación completa solo tras registrar todas; inbox por consumidor+evento | Crash durante fan-out, duplicados, DLQ |
| Dependencias | Coordinador de aplicación valida scope real; Tenancy no llama Restaurants; Channels no llama Conversations en ciclo; Identity solicita comunicación segura asíncrona | Grafo Nx y pruebas de arquitectura |
| UoW diferido | Identity map incluye nuevos agregados; flush ordenado; eventos internos drenan antes de commit; fallo anidado aborta; locks antes de leer invariantes concurrentes | Drizzle, ALS, Better Auth, restricciones y rollback |
| Owner mínimo | Serializar cambios de propietarios por organización; suspensión global puede exigir recuperación administrativa | Dos revocaciones simultáneas |
| Notificaciones | Vigencia y autoridad cerca de envío; no replay de suprimidas; transporte técnico en Channels; fallo no revierte pedido | Mensaje en vuelo no revocable, estados fuera de orden |
| Analytics | Facts e inbox atómicos; correcciones tardías, snapshots versionados; reconciliación por APIs; sin contenido conversacional | Reconstrucción, pérdida de evento, métricas no aditivas |
| Audit | Registro local en mismo UoW de cambio crítico; proyección consolidada; denegaciones por canal separado | Rollback y acceso administrativo |
| Seguridad | Scope derivado de recurso, RLS sin BYPASSRLS, identidad de servicio, autorización al generar y descargar CSV | Acceso cruzado, revocación, CSV injection |

## Escenarios de aceptación transversal (pendientes de ejecutar)
1. Registro autónomo: Identity verifica identidad, Tenancy crea organización+Owner atómicamente, activación administrativa, Billing inicializa trial/suscripción idempotente; sin capacidad hasta inicialización. Restaurants crea sucursal, Channels conecta número oficial, Agents publica versión.
2. Pedido WhatsApp: Channels valida firma y persiste, Conversations identifica cliente, agrupa 5s/15s, Agents usa herramientas, Orders cotiza con Catalog/Restaurants, confirma revisión, reserva cuota, crea pedido+contador+outbox, Billing confirma consumo, aceptación automática si procede o pendiente humano.
3. Intervención: actividad humana externa o toma explícita cambia autoridad, invalida ejecuciones, suprime mensajes automáticos al consumidor; alertas internas continúan; reactivación explícita sin replay.
4. Entrega: aceptar, preparar, listo, despacho, intento fallido/reintento, entrega, liquidación, completar; notificaciones vigentes; Analytics reconoce venta al completar, pago por separado.
5. Cuota: varias sucursales compiten por última unidad; restricción por capacidad, gracia finita, cierre de pedidos existentes; ajuste autorizado, sin devolución automática por cancelación.
6. Fallos: duplicar eventos, detener worker entre commit y publicación, perder respuesta de Meta, recuperar backup, reconciliar Billing y Analytics. No prometer exactly-once externo.

## Pendientes de definición
- Vigencia de cotización, política de disponibilidad concurrente, inicio/renovación de 12h de carrito, correcciones de pago y cancelación tras entrega.
- Matriz RBAC, recuperación de propietarios, vinculación segura Google OAuth, tokens de invitación y recuperación.
- Unidades de cuota, precios, reglas de gracia por capacidad, reserva de consumo variable, zonas horarias y límites de ventanas, tratamiento de obligaciones parciales.
- Contratos DTO/payload completos, estados detallados de Billing, retención, cumplimiento Colombia y Meta, proveedor email, elegibilidad de Coexistence.
- POCs Drizzle/UoW, Nx/Bun/Node, Better Auth, Meta con dos números, control humano y reintentos; RPO/RTO y carga reales.

## Aprobación posterior — 28 noviembre 2026
Las siguientes decisiones sustituyen cualquier propuesta contradictoria anterior: reserva atómica, confirmación y reconciliación; autoridad monotónica y coordinación de operaciones críticas; contador transaccional por sucursal sin saltos por rollback; fan-out durable por suscriptor lógico sobre BullMQ; cotización 15 minutos configurable; carrito 12 horas desde última actividad comercial; Process Managers específicos idempotentes con compensaciones. Los protocolos concretos y POCs siguen pendientes.
