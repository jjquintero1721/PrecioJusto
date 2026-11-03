---
titulo: Registro inicial de decisiones arquitectónicas (ADR)
subtitulo: Decisiones estructurales del núcleo con su contexto, alternativas, decisión y consecuencias
codigo: AS2-E2
asignatura: Arquitectura de Software II
corte: "1"
version: "1.2"
fecha: 2026-10-23
salida: entregables/corte1/arquitectura/AS2_E2_Registro_Inicial_ADRs.docx
historial:
  - version: "1.0"
    fecha: 2026-10-21
    descripcion: Registro inicial con ADR-0001 a ADR-0020.
  - version: "1.1"
    fecha: 2026-10-22
    descripcion: Se agregan al índice los ADR-0021 a ADR-0030 (construcción del núcleo, módulo comercial y modelo de ingresos); ADR-0016 queda modificado parcialmente por ADR-0028.
  - version: "1.2"
    fecha: 2026-10-23
    descripcion: ADR-0031 (checkout propio con la API de Wompi); ADR-0029 queda reemplazado parcialmente.
---

# Introducción

Este documento compila el registro de decisiones arquitectónicas (ADR) del núcleo de PrecioJusto al cierre del corte 1, actualizado con las decisiones tomadas después (ADR-0021 a ADR-0031). Corresponde al entregable 2 de Arquitectura de Software II. Cada ADR documenta una decisión estructural con su contexto, los factores de decisión, las alternativas consideradas y descartadas con su razón, la decisión adoptada, sus consecuencias y la forma de verificarla.

## Formato y gobierno de los ADR

- **Plantilla:** MADR adaptada al español, inspirada en la propuesta de Nygard [1].
- **Fuente:** un archivo Markdown por ADR en `docs/adr/`, versionado en Git; este documento se genera a partir de esos archivos.
- **Inmutabilidad:** un ADR aceptado no se reescribe. Si la decisión cambia, su estado pasa a «Reemplazado por ADR-XXXX» y se crea un ADR nuevo, de modo que el historial de decisiones —incluidas las que resultaron inadecuadas— queda trazable.
- **Estados:** Propuesto, Aceptado, Rechazado, Obsoleto, Reemplazado.
- **Trazabilidad:** cada ADR cita los escenarios de calidad (EC) que atiende y las pruebas que lo verifican (matriz de trazabilidad en MC-E2).

## Índice de decisiones

Tabla: Índice del registro de decisiones {#tab:indice}

| ADR | Decisión | Estado | Escenarios | Pregunta de diseño |
|---|---|---|---|:---:|
| 0001 | Estilo arquitectónico: monolito modular (descarta microservicios y BaaS) | Aceptado | EC-04, EC-05, EC-02, EC-03 | — |
| 0002 | Proyección de lectura `precio_vigente` y caché corta | Aceptado | EC-04, EC-07, EC-02 | 8 |
| 0003 | Patrones descartados: CQRS completo, Event Sourcing, Saga, BFF, Strangler Fig; Circuit Breaker acotado | Aceptado | EC-02, EC-03, EC-04, EC-05 | — |
| 0004 | Cálculo de confianza síncrono y tareas diferidas en PostgreSQL | Aceptado | EC-03, EC-02, EC-01 | 8 |
| 0005 | API REST con OpenAPI 3.1 (descarta GraphQL, gRPC, WebSockets) | Aceptado | EC-04, EC-10, EC-02 | — |
| 0006 | Stack TypeScript y límites de módulos | Aceptado | EC-05, EC-10 | — |
| 0007 | Mapas y geocodificación detrás de puertos (descarta Google Maps) | Aceptado | EC-07, EC-08, EC-09 | — |
| 0008 | Establecimiento y perfil de comercio separados; deduplicación | Aceptado | EC-05, EC-11, EC-09 | — |
| 0009 | Modelo de confianza de precios | Aceptado | EC-03 | 2, 3 |
| 0010 | Vigencia de precios por categoría | Aceptado | EC-02, EC-03 | 2 |
| 0011 | Catálogo, coincidencia y normalización por unidad | Aceptado | EC-04, EC-06 | 4 |
| 0012 | Conflicto entre precio oficial y reportado | Propuesto | EC-02, EC-03, EC-06 | 1 |
| 0013 | Neutralidad del orden de la comparación | Aceptado | EC-06, EC-07 | 7 |
| 0014 | Qué responde de inmediato y qué se actualiza con retraso | Aceptado | EC-01, EC-02, EC-10 | 8 |
| 0015 | Datos iniciales y arranque en frío (SIPSA como referencia) | Aceptado | EC-03 | 5 |
| 0016 | Participación del comercio pequeño y corrección | Aceptado; modificado parcialmente por ADR-0028 | EC-11 | 6 |
| 0017 | Despliegue con Docker Compose en IaaS e integración continua (descarta Kubernetes) | Aceptado | EC-04, RNF-14 | — |
| 0018 | Privacidad de la ubicación | Aceptado | EC-09 | — |
| 0019 | Autenticación, roles, límites de aportes y moderación auditada | Aceptado | EC-03, EC-12 | 3 |
| 0020 | Persistencia en PostgreSQL con PostGIS | Aceptado | EC-04, EC-07 | — |
| 0021 | Estadísticas de anomalías calculadas en línea | Aceptado | EC-03, EC-01 | — |
| 0022 | Caché en la API y en el navegador, no en el proxy | Aceptado | EC-02, EC-04, EC-09 | — |
| 0023 | Modelo de confianza v2 tras la evaluación de EC-03 | Aceptado | EC-03, EC-02, EC-06 | — |
| 0024 | Módulo comercial dentro del monolito con puertos de extensión | Propuesto | EC-05, EC-02, EC-06 | — |
| 0025 | Neutralidad de la comparación frente a las promociones | Propuesto | EC-06, EC-02 | 7 |
| 0026 | Alertas de bajada de precio | Rechazado para este periodo | EC-09, EC-05 | — |
| 0027 | Verificación del reclamo de perfil de comercio | Propuesto | EC-03, EC-11 | — |
| 0028 | Modelo de ingresos freemium para comercios | Aceptado (alcance sujeto a aprobación del docente) | EC-06, EC-14, EC-15, EC-16 | — |
| 0029 | Suscripción prepagada con pasarela detrás de un puerto (Wompi en sandbox) | Aceptado; reemplazado parcialmente por ADR-0031 | EC-05, EC-14, EC-15, EC-16 | — |
| 0030 | Confirmación de pagos: verificación de eventos e idempotencia | Aceptado | EC-14, EC-15 | — |
| 0031 | Checkout propio con la API de Wompi, métodos guardados y renovación automática | Aceptado | EC-14, EC-15, EC-16, EC-09 | — |

# Registro de decisiones

<!-- incluir: ../../adr nivel=1 -->

# Referencias {-}

1. M. Nygard, «Documenting architecture decisions», Cognitect, 2011. [En línea]. Disponible: https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions [Consultado: 21-oct-2026].
2. MADR, «Markdown Architectural Decision Records». [En línea]. Disponible: https://adr.github.io/madr/ [Consultado: 21-oct-2026].
3. L. Bass, P. Clements y R. Kazman, *Software Architecture in Practice*, 4.ª ed. Boston, MA, EE. UU.: Addison-Wesley Professional, 2021.
