# Restaurant Platform — Guía de ejecución de POCs

## Alcance y protocolo

Validar compatibilidad del stack en el monorepo real, sin desarrollar funcionalidades completas ni abordar operación. Mantener Bun como runtime y package manager, sin sustituir librerías. Node queda disponible para herramientas y diagnóstico comparativo.

Baseline confirmado: Nx 24.1.0, Bun 1.4.2, Node 24.16.0, TypeScript 6.0.3, Vitest 5.1.2, Express 5, Oxlint y Oxfmt. Mantener las versiones de Nx alineadas y registrar dependencias resueltas en bun.lock.

- Implementar fixtures mínimos y reutilizar las primitivas que resulten útiles. No crear aplicaciones desechables adicionales.
- Usar servicios de prueba, datos sintéticos y secretos mediante variables de entorno. La configuración de servicios queda fuera del alcance.
- Ejecutar pruebas sin caché (`bunx nx run-many -t test --skip-nx-cache`), typecheck y lint sin caché, y `bun run format:check`. Los tests de integración deben tener aislamiento, limpieza y timeout.
- Comprobar `process.versions.bun` dentro del proceso que ejecuta el trabajo, no solo en el lanzador.
- PASS: todos los criterios obligatorios satisfechos. FAIL: resultado distinto. BLOCKED: prerrequisito externo no disponible. No considerar una prueba omitida como aprobada.
- Ante incompatibilidad, reproducir bajo Node con las mismas dependencias cuando sea viable. No sustituir herramientas automáticamente.

## POC-01 — Nx, Bun, Express, React y Vite

**Finalidad:** validar el toolchain y la ejecución de aplicaciones en el workspace.

**Objetivo:** cuatro proyectos detectados, backend bajo Bun, frontends funcionales y restricciones arquitectónicas verificadas.

**Estado:** Core API y Worker validados por el desarrollador; tres tests de Core API exitosos sin caché. Typecheck reportado desde caché. Frontends pendientes de confirmación.

| Prueba | Cómo probar | Resultado esperado |
|---|---|---|
| Descubrimiento | `bunx nx show projects` | core-api, worker, restaurant-portal, admin-portal |
| Backend | Ejecutar Core API y Worker; GET /health; comprobar runtime | HTTP 200 y Bun; Worker termina normalmente mientras no tenga consumidores |
| Frontends | Ejecutar Vite en 4200 y 4201, abrir navegador y editar componente | Render React y HMR correctos |
| Tests | Vitest + Supertest en API; Vitest + jsdom + Testing Library en portales | Tests HTTP y renderizado correctos; runtime Bun confirmado dentro de tests |
| Tipos y build | `bunx nx run-many -t typecheck --skip-nx-cache` y equivalente para build | Sin errores; dist de ambos portales |
| Calidad | Lint y format:check | Sin errores; artefactos generados excluidos |
| UI foundations | Al incorporar primera librería UI, probar Tailwind/shadcn, dos rutas TanStack Router y consulta TanStack Query | Estilos visibles, navegación y estados loading/success/error |
| Module Boundaries | Configurar tags y depConstraints; probar import permitido y otro prohibido, retirar este último | Permitido pasa; prohibido falla por regla arquitectónica, no por resolución |

**Aceptación:** todos los casos anteriores pasan. No repetir los tests backend ya validados salvo cambios relevantes. La integración experimental Nx/Oxlint debe verificarse realmente; depConstraints vacío no demuestra aislamiento. UI foundations y boundaries pueden verificarse al incorporar librerías reales, sin bloquear POC-02. No se exige E2E completo todavía.

## POC-02 — PostgreSQL 18, pg, Drizzle y AsyncLocalStorage

**Finalidad:** comprobar la compatibilidad de persistencia y las primitivas transaccionales bajo Bun.

**Objetivo:** demostrar transacciones, contexto concurrente, aislamiento multi-tenant y tipos de datos sin pérdida de precisión.

**Preparación:** PostgreSQL 18 de prueba; pg, drizzle-orm, drizzle-kit; schema mínimo con UUID v7 generado en aplicación, organization_id, version, bigint y numeric. Roles de migración y aplicación separados.

| Prueba | Cómo probar | Resultado esperado |
|---|---|---|
| Driver | Pool pg, SELECT version(), consulta parametrizada | PostgreSQL 18, conexión y cierre correctos |
| Migraciones | Generar SQL con Drizzle Kit, aplicar a DB vacía y repetir | Schema correcto, segunda ejecución sin pendientes |
| CRUD | Insertar, leer, actualizar y eliminar con Drizzle sobre pg | Persistencia correcta |
| Tipos | Round-trip UUID, bigint mayor a MAX_SAFE_INTEGER, numeric decimal, timestamptz, JSONB | Sin pérdida de precisión; codecs explícitos y JSON serializable |
| Atomicidad | Dos escrituras en una transacción; repetir lanzando error | Ambas persistidas o ninguna |
| ALS | Dos UoW concurrentes con awaits intercalados | Cada ejecución conserva su propio cliente y contexto |
| Nested commands | Comando interno reutiliza UoW; error interno capturado externamente | rollbackOnly impide commit pese a capturar error |
| Identity Map | Cargar mismo agregado dos veces dentro y fuera del UoW | Misma instancia dentro; distinta fuera |
| Escritura diferida | Modificar agregado; consultar antes y después de flush final | No hay flush automático; persistencia al finalizar |
| Optimistic locking | Dos clientes actualizan misma versión mediante WHERE version | Solo uno gana; otro detecta conflicto |
| Lock pesimista | Dos transacciones compiten por SELECT FOR UPDATE | Exclusión y liberación al terminar |
| Aislamiento | READ COMMITTED y caso SERIALIZABLE concurrente | Default correcto; conflicto 40001 identificable |
| RLS | set_config parametrizado y local a transacción; tenant A, B y sin contexto | A no accede a B; sin contexto no hay acceso; WITH CHECK impide escritura cruzada |
| Pool reuse | Reutilizar conexión tras commit y rollback | Sin fuga de contexto tenant |
| Roles | Intentar acceso a tablas privadas de otro contexto | Acceso rechazado |
| Testcontainers | Levantar PostgreSQL desde Vitest bajo Bun, migrar y destruir | Ciclo completo sin fugas |

**Aceptación:** pruebas críticas pasan bajo Bun. Todas las operaciones de un UoW usan el mismo cliente pg; rol de aplicación no propietario ni BYPASSRLS. RLS protege frente a errores de scoping, no frente a una conexión SQL comprometida. Si Docker no está disponible, marcar Testcontainers BLOCKED y continuar con PostgreSQL de prueba externo. No implementar todos los repositorios ni schemas de negocio.

## POC-03 — Better Auth

**Finalidad:** validar autenticación con Express 5, Bun y PostgreSQL/Drizzle.

**Objetivo:** identidad canónica, sesiones persistentes y Google OAuth sin duplicación de usuarios.

**Preparación:** Better Auth con adaptador Drizzle, tablas de prueba, secreto, URL base y trusted origins. Credenciales Google de desarrollo y redirect URI registrada para OAuth.

| Prueba | Cómo probar | Resultado esperado |
|---|---|---|
| Integración | Montar handler oficial compatible con Express 5; verificar orden de body parser | Requests de autenticación procesados correctamente |
| Registro | Email/contraseña, verificación de email controlada y registro duplicado | Usuario persistido, contraseña hasheada, unicidad |
| Login | Credenciales válidas e inválidas; endpoint protegido | Sesión válida autoriza; inválidas no |
| Sesiones | Logout, reutilizar cookie anterior, probar expiración y reinicio API | Revocadas/expiradas rechazadas; sesión válida sobrevive reinicio |
| Seguridad | Origen no autorizado y configuración cookies | Rechazo según política; cookies apropiadas al entorno |
| Google OAuth | Flujo real redirect/callback; state inválido; vinculación de cuenta | Sesión correcta, state inválido rechazado, sin vinculación insegura por email no verificado |
| Identidad | Probar UUID v7 canónico o adaptación soportada | Una identidad de usuario, sin dos registros canónicos independientes |

**Aceptación:** registro/login/logout y sesiones bajo Bun; OAuth correcto si hay credenciales, de lo contrario BLOCKED para esa parte. No implementar roles, invitaciones ni tenancy todavía. Better Auth autentica; autorización de negocio permanece en nuestros módulos.

## POC-04 — Redis, BullMQ y entrega durable

**Finalidad:** validar mensajería asíncrona bajo Bun y el mecanismo mínimo outbox/inbox.

**Objetivo:** productor y consumidor independientes, fan-out durable, reintentos, idempotencia y recuperación.

**Preparación:** Redis de prueba, PostgreSQL validado, BullMQ y conexiones compatibles (ioredis cuando corresponda), dos consumidores y tablas mínimas outbox/inbox. No sustituir por Bun.redis.

| Prueba | Cómo probar | Resultado esperado |
|---|---|---|
| Job básico | Publicar desde API y consumir en Worker | Payload correcto y runtime Bun |
| Retry | Fallar primeros intentos y luego completar | Reintentos observables y efecto único |
| Fallo definitivo | Agotar intentos | Dead letter persistida en PostgreSQL |
| Fan-out | Un evento, dos suscripciones, una falla | Entregas independientes |
| Outbox | Guardar hecho y evento en misma transacción; repetir con rollback | Ambos existen o ninguno |
| Inbox | Entregar mismo eventId/subscription dos veces, incluso concurrentemente | Un solo efecto; inbox y efecto atómicos |
| ACK | Interrumpir después del commit consumidor y antes de ACK | Reentrega segura, ACK recuperable |
| Redis caído | Confirmar hecho/outbox sin Redis; restaurarlo | Entrega posterior sin pérdida |
| Job perdido | Eliminar job pendiente en Redis aislado | Reconciliación desde PostgreSQL recupera entrega |
| Orden selectivo | Eventos de mismo agregado con concurrencia y retry | Orden donde se exige mediante mecanismo explícito; no asumir FIFO global |
| Reinicio | Detener Worker y reiniciar con pendientes | Recuperación y cierre correcto de conexiones |

**Aceptación:** PostgreSQL es fuente durable; ACK después de commit; duplicados de transporte permitidos pero efectos idempotentes. IDs de jobs compatibles con BullMQ; deduplicación de jobs no reemplaza inbox. Defaults acordados: 8 intentos totales, backoff exponencial base 5 s con jitter; reducir tiempos en tests. Basta un flujo técnico vertical, no implementar todos los Process Managers ni redrive administrativo.

**Smoke test asociado, no bloqueante:** Socket.IO bajo Bun, cliente recibe señal de API y reconecta. No usarlo como almacenamiento durable ni implementar adapter distribuido todavía.

## POC-05 — LangGraph.js y PostgreSQL Checkpointer

**Finalidad:** validar ejecución y recuperación de agentes bajo Bun.

**Objetivo:** grafo mínimo con herramientas, persistencia y reanudación entre procesos.

**Preparación:** LangGraph.js y checkpointer PostgreSQL oficial compatible; almacenamiento de prueba aislado; modelo simulado determinista y credencial de proveedor solo para smoke test real.

| Prueba | Cómo probar | Resultado esperado |
|---|---|---|
| Grafo | Estado tipado, dos nodos, transición condicional | Estado final correcto bajo Bun |
| Tools | Herramienta determinista con entrada validada | Invocación correcta; argumentos inválidos rechazados |
| Checkpoint | Inicializar tablas mediante API oficial; ejecutar thread A hasta interrupt; cerrar proceso | Estado persistido |
| Resume | Otro proceso, mismo thread y grafo compatible; API de reanudación soportada | Continúa desde estado guardado |
| Aislamiento | Ejecutar thread B | No hereda estado de A |
| Idempotencia | Fallo/reanudación alrededor de herramienta con escritura; operation_id estable externo al checkpoint | Un solo efecto persistente |
| Concurrencia | Dos solicitudes para misma conversación con coordinación mínima de ejecución | No se autorizan dos ejecuciones productivas simultáneas |
| Proveedor real | Una llamada con herramienta inocua | Respuesta, tool calling, errores y metadatos de uso cuando disponibles |
| Encapsulación | Cerrar recursos y reiniciar; acceder mediante adapter propio | Checkpoints recuperables y dependencia encapsulada |

**Aceptación:** grafo, herramientas y checkpointer funcionan bajo Bun; aislamiento y recuperación comprobados. No asumir que el checkpointer garantiza exclusión ni exactamente una ejecución de herramientas. Checkpoint no es fuente de verdad de pedidos. Proveedor real BLOCKED si faltan credenciales. No construir prompts definitivos, RAG, playground ni agente de pedidos.

## Validación diferida — Meta WhatsApp Cloud API

No es un sexto POC bloqueante. Ejecutar al implementar Channels, en paralelo con trámite Tech Provider si es posible.

- Webhook: challenge, firma sobre body crudo, persistencia antes de ACK y deduplicación.
- Enviar/recibir texto con número de prueba; correlacionar estados de entrega; probar audio y descarga autorizada de media.
- Embedded Signup: WABA propiedad del restaurante, asociación de phone_number_id y aislamiento entre dos conexiones autorizadas.
- Coexistence si hay elegibilidad: detectar actividad humana externa y transferir control.
- Ventana de atención y plantillas aprobadas.

Resultado esperado: transporte oficial y aislamiento entre conexiones. Aprobaciones Meta, activos y elegibilidad pueden bloquear casos concretos; no recurrir a APIs privadas.

## Orden de ejecución

POC-01 backend → POC-02 → POC-03, 04 y 05 (estos tres pueden hacerse en paralelo). Frontend y boundaries se completan al incorporar las piezas correspondientes. No esperar a todos los POCs para implementar módulos cuyos prerrequisitos ya estén validados.

## Reporte de incidencias

Si todo funciona, basta `POC-XX: PASS` y excepciones pendientes. No enviar logs completos de ejecuciones exitosas. Para discrepancias:

```text
POC / caso:
Estado: FAIL | BLOCKED
Versiones implicadas:
Comando y reproducción mínima:
Resultado esperado:
Resultado observado / error:
Runtime efectivo:
¿Se reproduce bajo Node con las mismas versiones?:
Cambios intentados:
```

## Límites

Esta guía establece criterios esperados, no certifica pruebas ejecutadas. Las APIs exactas de las dependencias que se instalen deberán verificarse con sus versiones resueltas. Los fixtures, nombres y configuración de servicios se delegan al desarrollador. Se excluyen dimensionamiento, despliegue, backups, operación y diseño exhaustivo. Ante incompatibilidad real, aislar y decidir antes de cambiar el stack.
