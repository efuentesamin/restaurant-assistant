# Alcance y aceptación del MVP v1.0
Criterios propuestos verificables, vinculados al PRD; todos F01–F16 forman parte del alcance funcional.

| ID | Criterio de aceptación |
|---|---|
| F01 | Registro guarda progreso; tenant pendiente no opera en producción; admin activa con auditoría; dos sucursales con números autorizados se resuelven correctamente sin cruces. |
| F02 | CSV inválido informa errores; producto con variante y combo valida selección y precio; agotado en A sigue disponible en B; archivado no se vende. |
| F03 | Texto y audio transcrito construyen carrito equivalente; ambigüedad exige aclaración; fallo de audio no inventa contenido. |
| F04 | Domicilio exige nombre, teléfono, dirección y zona válida; recogida manual admite anonimato; total incluye tarifa; fuera de cobertura escala o rechaza. |
| F05 | Duplicado no crea pedido adicional; modificación invalida revisión previa; carrera edición/aceptación no acepta revisión obsoleta; modo automático y manual respetan política. |
| F06 | Operador crea pedido manual, procesa domicilio y recogida; transiciones inválidas rechazadas; recuperación realtime sin perder pedidos. |
| F07 | Handoff detiene nuevas respuestas; intervención oficial sincronizada; solo reactivación explícita devuelve control al agente. |
| F08 | Fuera de horario o pausa no se aceptan pedidos inmediatos; pedidos existentes permanecen gestionables. |
| F09 | Admin activa/suspende, registra suscripción y diagnostica conexión con auditoría; secretos no visibles. |
| F10 | Cada cambio aprobado genera intención de notificación tras commit; no duplicar intención; respetar reglas Meta y registrar fallo. |
| F11 | Dashboard y CSV concuerdan con filtros, zona horaria y permisos; costos incluyen conversaciones sin pedido. |
| F12 | Usuario sin permiso no aplica descuento ni accede a otra sucursal por API, realtime o exportación. |
| F13 | Instrucción adicional no elude reglas; FAQ autorizada; playground no crea pedidos ni envía mensajes reales. |
| F14 | Pago manual auditado, independiente de estado de pedido; descuento autorizado recalcula total; comprobante no marca pago automáticamente. |
| F15 | Directorio muestra datos básicos e historial del alcance autorizado; no exige registro al consumidor. |
| F16 | Agotamiento bloquea automatización; gracia permite pedidos manuales; vencimiento bloquea nuevas operaciones y permite cierre; renovación restaura permisos sin reactivar chats humanos. |

## Puerta de salida a piloto
Demostrar F01–F16, prueba Meta real (incluida Coexistence), aislamiento y autorización, concurrencia, duplicados, recuperación de colas, restauración de backup, revisión privacidad y seguridad, procedimiento de soporte, medición de costos y aceptación del restaurante. No migrar número operativo sin consentimiento. Si una dependencia externa impide un requisito aprobado, registrar bloqueo y acordar cambio de alcance antes de activar.

## Fuera de alcance
Ver PRD sección 12. No confundir registro manual de pagos de pedidos con registro manual de cobros de suscripción SaaS.
