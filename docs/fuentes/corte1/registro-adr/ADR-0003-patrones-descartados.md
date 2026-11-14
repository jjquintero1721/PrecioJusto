# ADR-0003: Patrones descartados — CQRS completo, Event Sourcing, Saga, BFF y Strangler Fig

- **Estado:** Aceptado
- **Fecha:** 2026-10-21
- **Escenarios relacionados:** EC-02, EC-03, EC-04, EC-05
- **ADR relacionados:** ADR-0001, ADR-0002, ADR-0004, ADR-0007

### Contexto y problema

El repertorio del curso incluye CQRS, Event Sourcing, Saga, Strangler Fig, Backend for Frontend (BFF) y Circuit Breaker. La guía pide justificar tanto lo que se incorpora como lo que se descarta y prefiere una arquitectura sencilla y bien justificada. Este ADR registra los patrones evaluados y no adoptados (o adoptados de forma parcial).

### Evaluación por patrón

| Patrón | Decisión | Razón |
|---|---|---|
| CQRS completo (modelos y almacenes separados, sincronizados por eventos) | **Descartado**; se adopta solo la separación de la ruta de lectura mediante una proyección en la misma base (ADR-0002) | La asimetría lectura/escritura se resuelve con una proyección transaccional; un almacén separado introduciría consistencia eventual que dificulta EC-02 y EC-03 sin beneficio medible para 500 usuarios concurrentes. |
| Event Sourcing | **Descartado** | La trazabilidad que exige ISO/IEC 25012 se logra conservando todos los reportes y votos (son inmutables por diseño) y una bitácora de auditoría de moderación; reconstruir estado desde eventos añade complejidad de versionado de eventos y de proyecciones sin un escenario que lo pida. |
| Saga | **Descartado** | No hay transacciones distribuidas: con un monolito y una base, las operaciones críticas son transacciones locales. |
| Backend for Frontend | **Descartado por ahora** | Hay un único cliente (PWA) que sirve a todos los roles; el portal de comercios del corte 3 se implementa en la misma PWA con rutas protegidas. Se reconsidera si aparece un cliente con necesidades muy distintas (p. ej., integración de puntos de venta). |
| Strangler Fig | **No aplica ahora; vía de evolución documentada** | Si un módulo necesitara escalar por separado, su fachada permite extraerlo gradualmente detrás del proxy. |
| Circuit Breaker | **Adoptado de forma acotada** | Solo en los adaptadores hacia proveedores externos (geocodificación, teselas en el cliente, correo): tiempo de espera, reintento limitado y degradación elegante (EC-08). No se usa entre módulos internos porque son llamadas en proceso. |
| Microservicios | Descartado (ADR-0001) | — |
| GraphQL, gRPC, WebSockets | Descartados (ADR-0005) | — |

### Consecuencias

- **Positivas:** menos piezas móviles, menor costo de operación y menor superficie de errores; las decisiones adoptadas responden a escenarios concretos.
- **Negativas:** si en el futuro se exigiera auditoría temporal completa del estado o escalado independiente, habría que introducir mecanismos adicionales.
- La evaluación de arquitectura (corte 3) revisará si algún escenario exigió reconsiderar estos descartes.
