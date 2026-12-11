# Restaurant Platform — documentación v2.0

28 noviembre 2026. Baseline conceptual consolidada; no implementación ni pruebas.

- [PRD](product/PRD.md) · [MVP](product/MVP-SCOPE.md) · [Decisiones iniciales](product/PRODUCT-DECISIONS.md)
- [STACK](architecture/STACK.md) · [SAD](architecture/SAD.md) · [Context Map](architecture/CONTEXT-MAP.md) · [Revisión transversal](architecture/CROSS-CONTEXT-REVIEW.md) · [ADRs](architecture/adr/README.md)
- [Modelo de dominio y 12 contextos](domain/DOMAIN-MODEL.md) · [Reglas aprobadas](domain/BUSINESS-RULES.md) · [Lenguaje ubicuo](domain/UBIQUITOUS-LANGUAGE.md)
- [Commands](domain/COMMANDS.md) · [Queries](domain/QUERIES.md) · [Domain Events](domain/DOMAIN-EVENTS.md) · [Integration Events](domain/INTEGRATION-EVENTS.md) · [Contratos candidatos](domain/MODULE-CONTRACTS.md)
- [Estados](domain/STATE-MACHINES.md) · [Métricas](domain/METRIC-DEFINITIONS.md) · [Trazabilidad](domain/TRACEABILITY.md)
- [Roadmap](planning/IMPLEMENTATION-ROADMAP.md) · [Guía de ingeniería](architecture/ENGINEERING-GUIDELINES.md) · [Estructura](architecture/PROJECT-STRUCTURE.md)

Precedencia: decisiones aprobadas en reglas de dominio y PRD actualizado sobre propuestas históricas; revisión transversal identifica mecanismos propuestos. Inventarios técnicos resumidos, no especificaciones exhaustivas de DTOs ni DDL.

## Actualización v2.1

- [Persistence Architecture](architecture/PERSISTENCE-ARCHITECTURE.md): propuesta de primera iteración.
- [Cross-context review](architecture/CROSS-CONTEXT-REVIEW.md): aprobación de las siete decisiones transversales; prevalece sobre propuestas anteriores contradictorias.

## v3.0 — entradas prioritarias

- [Diseño físico](persistence/PHYSICAL-DATABASE-DESIGN.md)
- [Convenciones](persistence/DATABASE-CONVENTIONS.md)
- [Messaging](integration/MESSAGING-INFRASTRUCTURE.md)
- [Roadmap actualizado](planning/IMPLEMENTATION-ROADMAP.md)
  Los documentos v3.0 prevalecen sobre propuestas anteriores.

## Ejemplo ilustrativo (v3.2)

### Índice de ayudas v3.2

- [Scaffolding y ejemplos](planning/SCAFFOLDING-EXAMPLES.md)
- [Guía de POCs](planning/POCs-restaurant-platform.md)
- [Arquitectura de procesos](architecture/SAD.md), [puertos y adaptadores](architecture/PROJECT-STRUCTURE.md), [UoW y RLS](architecture/PERSISTENCE-ARCHITECTURE.md)
- [Mensajería durable](integration/MESSAGING-INFRASTRUCTURE.md), [checkout y estados](domain/contexts/orders.md), [modelo físico de pedidos](persistence/contexts/orders.md)
- Los doce documentos de contexto incluyen ejemplos o diagramas locales. Mermaid requiere un visor compatible. Los ejemplos no reemplazan reglas aprobadas ni son migraciones listas para ejecutar.

Diseño físico v3.2: consultar `docs/persistence/PHYSICAL-DATABASE-DESIGN.md` desde la raíz y `V32-REVIEW.md` en ese directorio antes de implementar migraciones. Las fichas son propuestas incrementales, no DDL validado.
