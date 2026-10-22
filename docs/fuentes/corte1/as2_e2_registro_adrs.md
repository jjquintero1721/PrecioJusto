---
titulo: Registro inicial de decisiones arquitectónicas (ADR)
subtitulo: Decisiones estructurales del núcleo con su contexto, alternativas, decisión y consecuencias
codigo: AS2-E2
asignatura: Arquitectura de Software II
corte: "1"
version: "1.0"
fecha: 2026-10-21
salida: entregables/corte1/arquitectura/AS2_E2_Registro_Inicial_ADRs.docx
historial:
  - version: "1.0"
    fecha: 2026-10-21
    descripcion: Registro inicial con ADR-0001 a ADR-0020.
---

# Introducción

Este documento compila el registro de decisiones arquitectónicas (ADR) del núcleo de PrecioJusto Quindío al cierre del corte 1. Corresponde al entregable 2 de Arquitectura de Software II. Cada ADR documenta una decisión estructural con su contexto, los factores de decisión, las alternativas consideradas y descartadas con su razón, la decisión adoptada, sus consecuencias y la forma de verificarla.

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
| 0016 | Participación del comercio pequeño y corrección | Aceptado | EC-11 | 6 |
| 0017 | Despliegue con Docker Compose en IaaS e integración continua (descarta Kubernetes) | Aceptado | EC-04, RNF-14 | — |
| 0018 | Privacidad de la ubicación | Aceptado | EC-09 | — |
| 0019 | Autenticación, roles, límites de aportes y moderación auditada | Aceptado | EC-03, EC-12 | 3 |
| 0020 | Persistencia en PostgreSQL con PostGIS | Aceptado | EC-04, EC-07 | — |

# Registro de decisiones

<!-- incluir: ../../adr nivel=1 -->

# Referencias {-}

1. M. Nygard, «Documenting architecture decisions», Cognitect, 2011. [En línea]. Disponible: https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions [Consultado: 21-oct-2026].
2. MADR, «Markdown Architectural Decision Records». [En línea]. Disponible: https://adr.github.io/madr/ [Consultado: 21-oct-2026].
3. L. Bass, P. Clements y R. Kazman, *Software Architecture in Practice*, 4.ª ed. Boston, MA, EE. UU.: Addison-Wesley Professional, 2021.
