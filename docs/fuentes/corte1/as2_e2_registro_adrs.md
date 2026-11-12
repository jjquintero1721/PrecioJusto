---
titulo: Registro inicial de decisiones arquitectónicas (ADR)
subtitulo: Decisiones estructurales del núcleo con su contexto, alternativas, decisión y consecuencias
codigo: AS2-E2
asignatura: Arquitectura de Software II
corte: "1"
version: "1.0"
fecha: 2026-10-23
salida: entregables/corte1/arquitectura/AS2_E2_Registro_Inicial_ADRs.docx
historial:
  - version: "1.0"
    fecha: 2026-10-23
    descripcion: Entrega del corte 1.
---

# Introducción

Este documento reúne las decisiones arquitectónicas del núcleo de PrecioJusto tomadas en el corte 1. Corresponde al entregable 2 de Arquitectura de Software II. Cada decisión se registra como un ADR con su contexto, las alternativas consideradas y por qué se descartaron, la decisión adoptada y sus consecuencias.

## Formato

- **Plantilla:** MADR en español, basada en la propuesta de Nygard [1], [2]. Cada ADR es un archivo Markdown en `docs/adr/`, versionado en Git.
- **Inmutabilidad:** un ADR aceptado no se reescribe; si la decisión cambia, se crea un ADR nuevo y el anterior queda «Reemplazado por ADR-XXXX».
- **Estados:** Propuesto, Aceptado, Rechazado, Reemplazado.
- **Trazabilidad:** cada ADR cita los escenarios de calidad que atiende (MC-E2).

## Índice

Los ADR 0001 a 0020 definen el núcleo; los ADR 0028 a 0031 definen el modelo de ingresos con planes para comercios, que es parte del diseño desde el inicio. La numeración es cronológica: los números 0021 a 0027 se asignaron a decisiones de la construcción y del análisis del módulo comercial, que se presentan en el corte 2.

Tabla: Índice del registro de decisiones {#tab:indice}

| ADR | Decisión | Estado | Escenarios | Pregunta de diseño |
|---|---|---|---|:---:|
| 0001 | Estilo arquitectónico: monolito modular (descarta microservicios y BaaS) | Aceptado | EC-04, EC-05, EC-02, EC-03 | — |
| 0002 | Proyección de lectura `precio_vigente` y caché corta | Aceptado | EC-04, EC-07, EC-02 | 8 |
| 0003 | Patrones descartados: CQRS completo, *Event Sourcing*, Saga, BFF, *Strangler Fig*; *Circuit Breaker* acotado | Aceptado | EC-02 a EC-05 | — |
| 0004 | Cálculo de confianza síncrono y tareas diferidas en PostgreSQL | Aceptado | EC-03, EC-02, EC-01 | 8 |
| 0005 | API REST con OpenAPI 3.1 (descarta GraphQL, gRPC, WebSockets) | Aceptado | EC-04, EC-10, EC-02 | — |
| 0006 | *Stack* TypeScript y límites de módulos | Aceptado | EC-05, EC-10 | — |
| 0007 | Mapas y geocodificación detrás de puertos | Aceptado | EC-07, EC-08, EC-09 | — |
| 0008 | Establecimiento y perfil de comercio separados; deduplicación | Aceptado | EC-05, EC-11, EC-09 | — |
| 0009 | Modelo de confianza de precios | Aceptado | EC-03 | 2, 3 |
| 0010 | Vigencia de precios por categoría | Aceptado | EC-02, EC-03 | 2 |
| 0011 | Catálogo, coincidencia y normalización por unidad | Aceptado | EC-04, EC-06 | 4 |
| 0012 | Conflicto entre precio oficial y reportado | Propuesto | EC-02, EC-03, EC-06 | 1 |
| 0013 | Neutralidad del orden de la comparación | Aceptado | EC-06, EC-07 | 7 |
| 0014 | Qué responde de inmediato y qué se actualiza con retraso | Aceptado | EC-01, EC-02, EC-10 | 8 |
| 0015 | Datos iniciales y arranque en frío (SIPSA como referencia) | Aceptado | EC-03 | 5 |
| 0016 | Participación del comercio pequeño y corrección | Aceptado; modificado parcialmente por ADR-0028 | EC-11 | 6 |
| 0017 | Despliegue con Docker Compose e integración continua | Aceptado | EC-04 | — |
| 0018 | Privacidad de la ubicación | Aceptado | EC-09 | — |
| 0019 | Autenticación, roles, límites de aportes y moderación auditada | Aceptado | EC-03, EC-12 | 3 |
| 0020 | Persistencia en PostgreSQL con PostGIS | Aceptado | EC-04, EC-07 | — |
| 0028 | Modelo de ingresos *freemium* para comercios | Aceptado | EC-06, EC-14, EC-15, EC-16 | — |
| 0029 | Suscripción prepagada con la pasarela detrás de un puerto | Aceptado; reemplazado parcialmente por ADR-0031 | EC-05, EC-14 a EC-16 | — |
| 0030 | Confirmación de pagos: verificación de eventos e idempotencia | Aceptado | EC-14, EC-15 | — |
| 0031 | Checkout propio con la API de Wompi, métodos guardados y renovación automática | Aceptado | EC-14 a EC-16, EC-09 | — |

La columna «Pregunta de diseño» indica cuál de las preguntas abiertas de la guía (§4.4) responde cada ADR.

# Registro de decisiones

<!-- incluir: registro-adr nivel=1 -->

# Referencias {-}

1. M. Nygard, «Documenting architecture decisions», Cognitect, 2011. [En línea]. Disponible: https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions
2. MADR, «Markdown Architectural Decision Records». [En línea]. Disponible: https://adr.github.io/madr/
