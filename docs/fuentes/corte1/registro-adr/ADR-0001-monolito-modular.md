# ADR-0001: Estilo arquitectónico — monolito modular

- **Estado:** Aceptado
- **Fecha:** 2026-10-21
- **Escenarios relacionados:** EC-04, EC-05, EC-02, EC-03
- **ADR relacionados:** ADR-0002, ADR-0003, ADR-0004, ADR-0006, ADR-0017

### Contexto y problema

El núcleo debe soportar consultas de comparación mucho más frecuentes que los registros (EC-04), mantener actualizados los precios (EC-02), calcular la confianza de datos colaborativos (EC-03) y absorber en el corte 3 un módulo comercial sin rediseño estructural (EC-05). El equipo tiene cuatro integrantes, un periodo académico y un presupuesto de despliegue bajo. Se necesita decidir el estilo y la granularidad del sistema.

### Factores de decisión

- Modificabilidad ante el módulo comercial (EC-05), con peso alto porque se evalúa explícitamente.
- Rendimiento de lectura (EC-04) y actualidad (EC-02).
- Consistencia entre el reporte, su confianza y la comparación (EC-03).
- Costo de operación y esfuerzo del equipo (restricciones R-07 y R-08).

### Alternativas consideradas

1. **A — Monolito modular** con módulos alineados a contextos del dominio (catálogo, establecimientos, precios, confianza, comparación, moderación, identidad), un único despliegue, una base PostgreSQL y un proceso *worker* de la misma base de código.
2. **B — Microservicios** por contexto, con base de datos por servicio, broker de mensajes, cálculo de confianza asíncrono por eventos y almacén de lectura separado.
3. **C — Backend como servicio (BaaS) y funciones** (p. ej., Supabase o Firebase con funciones en la nube).

La comparación ponderada se presenta en el documento de arquitectura (AS2-E1, sección «Alternativas candidatas»): A obtuvo 4,35; B y C, 3,20 cada una, sobre 5.

### Decisión

Se adopta **A — monolito modular**. Cada módulo expone una fachada pública (puertos) y oculta su persistencia; las reglas de negocio viven en un paquete de dominio sin dependencias de infraestructura. Las reglas de dependencia entre módulos se verifican automáticamente en integración continua (ADR-0006).

**Razones para descartar B:** la independencia de despliegue y de escalado por servicio no responde a ningún escenario priorizado (la carga esperada, 500 usuarios concurrentes, cabe en una sola instancia con réplicas); introduce consistencia eventual entre reporte y confianza que complica EC-03 y EC-02; multiplica el costo de operación (broker, varias bases) y el esfuerzo de un equipo pequeño. **Razones para descartar C:** dependencia fuerte del proveedor, lógica de confianza repartida entre reglas de la base y funciones (difícil de probar con TDD), y menor visibilidad de las decisiones estructurales que el proyecto debe evaluar.

### Consecuencias

- **Positivas:** transacciones locales entre reporte, confianza y proyección (consistencia fuerte en la ruta crítica); un solo artefacto que desplegar; pruebas de integración sencillas; refactorización entre módulos de bajo costo.
- **Negativas:** el escalado es del sistema completo, no por módulo; la disciplina de límites depende de reglas automáticas (si se relajan, el monolito se acopla).
- **Riesgo y mitigación:** si un módulo requiere escalado independiente (p. ej., comparación bajo carga muy superior), la fachada por módulo permite extraerlo como servicio aplicando *Strangler Fig*; esta vía queda documentada pero no se implementa (ADR-0003).

### Verificación

- PA-ARQ-01: reglas de dependency-cruiser en CI (ningún módulo importa internos de otro; el dominio no importa infraestructura).
- EC-05: conteo de archivos del núcleo modificados al incorporar el módulo comercial (corte 3).
- PC-01: prueba de carga EC-04 contra el despliegue de referencia.
