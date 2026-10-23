---
titulo: Plan de aseguramiento de calidad
subtitulo: Modelo de calidad adoptado, características priorizadas, métricas, umbrales de aceptación y estrategia de pruebas
codigo: MC-E1
asignatura: Modelos de Calidad
corte: "1"
version: "1.1"
fecha: 2026-10-22
salida: entregables/corte1/calidad/MC_E1_Plan_Aseguramiento_Calidad.docx
historial:
  - version: "1.0"
    fecha: 2026-10-21
    descripcion: Versión inicial del plan para los tres cortes.
  - version: "1.1"
    fecha: 2026-10-22
    descripcion: Métricas MP-24 a MP-27 y pruebas del modelo de ingresos (suscripciones y pagos, EC-14 a EC-16).
---

# Introducción

## Propósito

Este plan define cómo el equipo hará que la calidad de PrecioJusto sea un **objetivo explícito y verificable desde el inicio** y no una revisión al final. Establece el modelo de calidad adoptado y su justificación frente a modelos clásicos, las características y subcaracterísticas de ISO/IEC 25010:2023 priorizadas, las métricas con sus umbrales de aceptación, la estrategia de pruebas y las actividades de aseguramiento del proceso. Corresponde al entregable 1 de Modelos de Calidad (corte 1) y se complementa con la especificación de requisitos y calidad de datos (MC-E2).

## Alcance

El plan cubre la calidad del **producto** (software y datos) y la del **proceso** con que el equipo lo construye, durante los tres cortes del periodo II-2026: diseño del núcleo (corte 1), construcción del núcleo y análisis del cambio (corte 2), módulo comercial y evaluación final (corte 3).

## Conceptos base

Tabla: Conceptos de calidad usados en el plan {#tab:conceptos}

| Concepto | Significado en este proyecto |
|---|---|
| Calidad del producto | Grado en que la plataforma satisface las necesidades declaradas e implícitas de sus actores, medido con ISO/IEC 25010:2023 (software) e ISO/IEC 25012 (datos) |
| Calidad del proceso | Grado en que la forma de trabajo del equipo es definida, repetible y mejora con el tiempo; se reflexiona con referencia a ISO/IEC 33000 y CMMI V3.0 en el corte 3 |
| Gestión de la calidad | Planificación, aseguramiento, control y mejora de la calidad (este plan y sus revisiones) |
| Aseguramiento de la calidad (QA) | Actividades preventivas sobre el proceso que dan confianza en que el producto cumplirá: revisiones, definición de terminado, puertas de calidad en integración continua |
| Control de la calidad (QC) | Actividades que verifican el producto: pruebas, análisis estático, mediciones |

# Modelo de calidad adoptado

## Evolución de los modelos de calidad

Los modelos de calidad del software han evolucionado desde jerarquías de factores propuestas por organizaciones particulares hasta normas internacionales con métricas y procesos de evaluación asociados:

- **McCall (1977)** organizó la calidad en 11 factores agrupados en tres perspectivas del producto (operación, revisión y transición), descompuestos en criterios y métricas [1].
- **Boehm (1978)** propuso un árbol jerárquico de características centrado en la utilidad general, la mantenibilidad y la portabilidad, con características primitivas medibles [2].
- **FURPS / FURPS+ (Grady, Hewlett-Packard)** clasificó los requisitos en funcionalidad, usabilidad, confiabilidad, rendimiento y soportabilidad, y el «+» agregó restricciones de diseño, implementación, interfaz y física [3].
- **ISO/IEC 9126 (1991, 2001)** unificó estas propuestas en un modelo internacional, reemplazado por la familia **SQuaRE (ISO/IEC 25000)**: **ISO/IEC 25010:2011** y su revisión **ISO/IEC 25010:2023** para el producto [4], **ISO/IEC 25012:2008** para los datos [5] e **ISO/IEC 25040:2024** para el proceso de evaluación [6].
- La revisión de 2023 renombró *usabilidad* como **capacidad de interacción** (incorporando inclusividad, asistencia al usuario y autodescriptividad), *portabilidad* como **flexibilidad** (incorporando escalabilidad), *madurez* como **ausencia de fallos**, agregó **resistencia** a la seguridad y una nueva característica, **protección** (*safety*).

## Comparación y justificación

Tabla: Comparación de modelos de calidad para este proyecto {#tab:modelos}

| Criterio | McCall | Boehm | FURPS+ | ISO/IEC 25010:2023 + 25012 |
|---|---|---|---|---|
| Cubre calidad de datos | No | No | No | **Sí (25012)** |
| Seguridad y privacidad como característica | Integridad (parcial) | No explícita | No explícita | **Confidencialidad, integridad, autenticidad, resistencia** |
| Accesibilidad / inclusividad | No | Parcial (humanización) | Parcial (usabilidad) | **Inclusividad (capacidad de interacción)** |
| Escalabilidad y despliegue | Portabilidad | Portabilidad | Soportabilidad | **Flexibilidad: escalabilidad, instalabilidad** |
| Métricas normalizadas | Propias | Propias | No normalizadas | **ISO/IEC 25023 y 25024** |
| Proceso de evaluación asociado | No | No | No | **ISO/IEC 25040** |
| Vigencia y reconocimiento | Histórico | Histórico | Uso en la industria | Norma internacional vigente exigida por la guía |
| Utilidad para expresar requisitos | Media | Media | **Alta** (clasificación simple) | Alta |

**Decisión.** Se adopta **ISO/IEC 25010:2023** para la calidad del producto, **ISO/IEC 25012** para la calidad de los datos e **ISO/IEC 25040** como marco de evaluación. Las razones son: (a) la plataforma depende tanto de la calidad de los datos como de la del software, y solo la familia SQuaRE cubre ambas; (b) los riesgos críticos del proyecto —credibilidad, privacidad, neutralidad, accesibilidad— tienen subcaracterísticas explícitas en la versión 2023; (c) existe un proceso de evaluación normalizado y métricas de referencia (ISO/IEC 25023); y (d) es el marco que exige la guía. De **FURPS+** se conserva la práctica de clasificar las **restricciones** («+») de diseño, implementación e interfaz, que ISO/IEC 25010 no modela como características y que el proyecto registra aparte (restricciones R-01 a R-09 de MC-E2). McCall y Boehm se reconocen como antecedentes: su descomposición jerárquica característica → criterio → métrica inspira la estructura de la @tab:metricas.

# Características priorizadas

No todas las características son críticas en la misma medida. La prioridad se asignó según el impacto en la razón de ser de la plataforma (un comparador colaborativo e informativo), los escenarios de calidad (EC-01 a EC-13 de MC-E2) y las obligaciones éticas y legales de la guía (§12).

Tabla: Características y subcaracterísticas de ISO/IEC 25010:2023 priorizadas {#tab:caracteristicas}

| Característica | Subcaracterísticas priorizadas | Prioridad | Razón | Escenarios |
|---|---|:---:|---|---|
| Seguridad | Integridad, confidencialidad, resistencia, autenticidad, responsabilidad | Crítica | Los datos colaborativos pueden falsearse; la ubicación y la actividad son datos personales | EC-03, EC-09, EC-12 |
| Adecuación funcional | Corrección, completitud | Crítica | La comparación debe ser correcta (normalización por unidad) y neutral | EC-06 |
| Eficiencia de desempeño | Comportamiento temporal, capacidad | Alta | Las consultas son mucho más frecuentes que los registros y hay picos de quincena | EC-04, EC-07 |
| Capacidad de interacción | Operabilidad, protección contra errores del usuario, inclusividad, autodescriptividad | Alta | Registro en segundos con red limitada; usuarios diversos; WCAG 2.2 AA | EC-01, EC-13 |
| Mantenibilidad | Modularidad, modificabilidad, capacidad de prueba, analizabilidad | Alta | El módulo comercial se incorpora en el corte 3 (EC-05); TDD obligatorio | EC-05 |
| Fiabilidad | Tolerancia a fallos, recuperabilidad, disponibilidad | Media | Dependencias externas (mapas); conectividad intermitente | EC-08, EC-10 |
| Flexibilidad | Instalabilidad, escalabilidad | Media | Despliegue reproducible con un comando; crecimiento de usuarios | RNF-14 |
| Compatibilidad | Interoperabilidad | Baja | Sin integraciones obligatorias en el núcleo (SIPSA es importación unidireccional) | — |
| Protección (*safety*) | — | Baja | La plataforma no controla sistemas físicos ni pone en riesgo la integridad de las personas | — |

Las características de datos priorizadas según ISO/IEC 25012 (credibilidad, actualidad y exactitud como críticas) y sus métricas se especifican en MC-E2 (sección «Calidad de datos»).

# Métricas y umbrales de aceptación {#sec:metricas}

Cada métrica tiene una fórmula, un umbral de aceptación, un instrumento de medición y el momento en que se mide. Las métricas de datos (RCD-01 a RCD-14) se encuentran en MC-E2.

Tabla: Métricas de calidad del producto con umbrales de aceptación {#tab:metricas}

| ID | Subcaracterística | Métrica | Umbral | Instrumento | Corte |
|:---:|---|---|:---:|---|:---:|
| MP-01 | Operabilidad | % de registros completados en ≤ 15 s con red 3G limitada | ≥ 80 % | Prueba con usuarios (≥ 8) + medición automatizada con Playwright | 2 |
| MP-02 | Autodescriptividad | % de participantes que interpretan correctamente el estado de un precio | ≥ 80 % | Prueba con usuarios | 2 |
| MP-03 | Satisfacción en el uso | Puntaje SUS promedio | ≥ 70 | Cuestionario SUS | 2 |
| MP-04 | Inclusividad | Violaciones críticas o graves de WCAG 2.2 AA en flujos principales | 0 | axe-core + revisión manual con teclado | 2, 3 |
| MP-05 | Comportamiento temporal | p95 de la consulta de comparación con 500 usuarios concurrentes | ≤ 2 s | k6 | 2, 3 |
| MP-06 | Capacidad | Tasa de error con 500 usuarios concurrentes | < 1 % | k6 | 3 |
| MP-07 | Comportamiento temporal | p95 de cercanos con 200 usuarios concurrentes | ≤ 2 s | k6 | 3 |
| MP-08 | Comportamiento temporal | p95 del registro de un precio (servidor) | ≤ 1 s | k6 | 3 |
| MP-09 | Corrección | % de casos de prueba de normalización y orden que pasan | 100 % | Vitest | 2 |
| MP-10 | Corrección (neutralidad) | Respuestas con contenido promocional no distinguido | 0 | Prueba de sistema automatizada | 3 |
| MP-11 | Integridad | Tasa de detección de reportes anómalos en el conjunto sintético | ≥ 90 % | Prueba de evaluación del algoritmo | 2, 3 |
| MP-12 | Integridad | Tasa de falsos positivos sobre reportes legítimos | ≤ 5 % | Prueba de evaluación del algoritmo | 2, 3 |
| MP-13 | Confidencialidad | Coordenadas de usuarios en base de datos y bitácoras | 0 | Auditoría automatizada PA-PRV-01 | 2, 3 |
| MP-14 | Resistencia | % de ráfagas por encima del límite rechazadas | 100 % | Prueba de integración y k6 | 3 |
| MP-15 | Seguridad (análisis estático) | Vulnerabilidades y *security hotspots* críticos sin tratar | 0 | SonarQube / ESLint security / `pnpm audit` | 2, 3 |
| MP-16 | Capacidad de prueba | Cobertura de líneas del paquete de dominio / global | ≥ 90 % / ≥ 70 % | `@vitest/coverage-v8` | 2, 3 |
| MP-17 | Modularidad | Violaciones de reglas de dependencia entre módulos | 0 | dependency-cruiser | 2, 3 |
| MP-18 | Analizabilidad | Deuda técnica (índice SQALE) y duplicación | Calificación A; duplicación < 3 % | SonarQube | 2, 3 |
| MP-19 | Modificabilidad | % de archivos del núcleo modificados al agregar el módulo comercial | ≤ 20 % | `git diff --stat` contra la línea base | 3 |
| MP-20 | Modificabilidad | Desviación del esfuerzo real frente al estimado | ≤ 30 % | Registro de esfuerzo | 3 |
| MP-21 | Tolerancia a fallos | Disponibilidad de la comparación con el proveedor de mapas caído | 100 % | Prueba de sistema con proveedor bloqueado | 2 |
| MP-22 | Recuperabilidad | Registros encolados sin conexión sincronizados sin duplicados | 100 % | Prueba de sistema (modo sin conexión) | 2 |
| MP-23 | Instalabilidad | Tiempo para levantar el sistema desde un clon limpio | ≤ 10 min, 1 comando | Prueba manual cronometrada | 2 |
| MP-24 | Autenticidad | Eventos de pago con firma inválida aceptados | 0 | Prueba de integración PI-PAG-01 | 3 |
| MP-25 | Madurez (integridad de los cobros) | Periodos acreditados de más ante eventos repetidos y conciliación | 0 | Prueba de integración PI-PAG-02 | 3 |
| MP-26 | Tolerancia a fallos | Disponibilidad de la comparación y del registro con la pasarela caída | 100 % | Prueba de integración PI-PAG-03 | 3 |
| MP-27 | Confidencialidad | Datos de tarjeta o llaves de la pasarela en el repositorio, la base de datos o las bitácoras | 0 | Revisión PA-SEC-01 (búsqueda de secretos y esquema) | 3 |

**Regla de aceptación.** Una métrica con prioridad crítica que no alcanza su umbral bloquea la entrega del incremento hasta tener un plan de tratamiento registrado en el registro de incidencias; una métrica de prioridad alta o media se reporta con su análisis de causa y su acción de mejora.

# Estrategia de pruebas {#sec:pruebas}

## Niveles de prueba

La estrategia sigue la pirámide de pruebas [7]: muchas pruebas unitarias rápidas en el dominio, menos pruebas de integración contra una base real y pocas pruebas de sistema de extremo a extremo, complementadas con pruebas no funcionales dirigidas a los escenarios.

Tabla: Niveles y tipos de prueba {#tab:niveles}

| Nivel / tipo | Objeto | Herramienta | Entorno | Prefijo | Frecuencia |
|---|---|---|---|:---:|---|
| Unitarias (TDD) | Reglas de negocio puras del paquete de dominio | Vitest | Local y CI | PU | Cada cambio |
| Integración | Casos de uso con PostgreSQL + PostGIS real, repositorios, proyección, tareas; eventos de pago firmados, repetidos o falsos | Vitest + Testcontainers | Local y CI | PI | Cada cambio |
| Contrato | Respuestas de la API frente al esquema OpenAPI | Vitest + validador OpenAPI | CI | PI | Cada cambio |
| Sistema (extremo a extremo) | Flujos de registro, comparación, cercanos, moderación, sin conexión, proveedor caído; desde el corte 3, contratación de un plan con la pasarela simulada | Playwright | Despliegue local (Compose) | PS | Antes de cada entrega |
| Carga | EC-04, EC-07, EC-12 | k6 | Despliegue local de referencia | PC | Corte 2 (línea base) y corte 3 |
| Usabilidad | EC-01 y comprensión del estado | Protocolo con usuarios + Playwright con red limitada | Teléfonos de gama media | PUX | Corte 2 |
| Accesibilidad | WCAG 2.2 AA | axe-core en Playwright + revisión manual | Local | PA | Corte 2 y 3 |
| Auditorías automatizadas | Privacidad (PA-PRV-01), arquitectura (PA-ARQ-01), detección de anomalías (PA-ANO-01) | Scripts propios, dependency-cruiser | CI | PA | Cada cambio / corte |
| Análisis estático | Defectos, olores, seguridad, duplicación | tsc estricto, ESLint, SonarQube | CI | — | Cada cambio |

## Desarrollo guiado por pruebas (TDD)

Las reglas de negocio del dominio se desarrollan con el ciclo **rojo → verde → refactorizar** de Beck [8], y el historial de Git debe evidenciarlo con tres commits por regla: `test:` (prueba que falla), `feat:` (implementación mínima que la hace pasar) y `refactor:` (mejora sin cambiar el comportamiento).

Tabla: Reglas de negocio desarrolladas con TDD {#tab:tdd}

| Regla | Casos representativos | Corte |
|---|---|:---:|
| RN-01 Normalización por unidad | g→kg, ml→L, libra colombiana, docena, dimensiones incompatibles, valores no positivos | 2 |
| RN-03 Vigencia | Límites exactos de vida media y máxima por tipo de categoría | 2 |
| RN-04/05 Corroboración y confianza | Tolerancia de coincidencia, reputación acotada, decaimiento, refutaciones, cuentas nuevas | 2 |
| RN-02 Coincidencia de productos | GTIN, nombre normalizado, similitud | 2 |
| RN-07/08 Anomalías e independencia | Desviación robusta, banda de referencia, pocos datos, corroboración de pendientes | 2 |
| RN-10 Deduplicación de establecimientos | Distancia y similitud de nombre | 2 |
| RN-12 Orden neutral | Invariancia ante atributos comerciales, orden total y estable | 2 |
| Promociones y conflicto oficial/reportado | Descuento %, precio especial, pague X lleve Y, vigencia; superación de reportes | 3 |

## Criterios de entrada y salida

- **Entrada a pruebas de sistema:** compilación sin errores, pruebas unitarias e integración en verde, migraciones aplicadas, datos semilla cargados.
- **Salida de un incremento:** todas las pruebas en verde; umbrales críticos cumplidos (o tratamiento registrado); cobertura y análisis estático reportados; documentación y ADR actualizados.

## Puertas de calidad en integración continua

Cada cambio integrado debe pasar, en este orden: (1) `tsc --noEmit` sin errores; (2) ESLint sin errores; (3) dependency-cruiser sin violaciones; (4) pruebas unitarias e integración; (5) cobertura mínima (MP-16); (6) `pnpm audit` sin vulnerabilidades altas o críticas; (7) construcción de imágenes. En la rama principal se ejecuta además el análisis de SonarQube con su puerta de calidad.

# Aseguramiento del proceso

## Definición de terminado

Una tarea se considera terminada cuando: el código está integrado y pasa todas las puertas de CI; las reglas de negocio nuevas tienen pruebas escritas primero; los documentos y ADR afectados están actualizados; la matriz de trazabilidad refleja los requisitos y pruebas nuevos; y otro integrante revisó el cambio.

## Prácticas

- **Control de versiones:** Git con commits pequeños en formato *Conventional Commits* en español; cada integrante trabaja en ramas cortas e integra mediante solicitud de revisión.
- **Revisión por pares:** lista de verificación con corrección, pruebas, seguridad (validación de entradas, datos personales), neutralidad y legibilidad.
- **Documentación viva:** documentos generados desde Markdown versionado; los ADR no se reescriben, se reemplazan.
- **Gestión de riesgos:** revisión del registro de riesgos al inicio de cada corte.
- **Retrospectiva** al cierre de cada corte con acciones de mejora medibles.

## Métricas del proceso

Tabla: Métricas del proceso {#tab:metricas-proceso}

| ID | Métrica | Umbral / uso |
|:---:|---|---|
| MPR-01 | % de reglas de negocio con commit de prueba previo al de implementación | 100 % |
| MPR-02 | Defectos encontrados después de integrar (escapados) por corte | Tendencia decreciente |
| MPR-03 | Tiempo medio entre detección y cierre de incidencias críticas | ≤ 3 días |
| MPR-04 | % de commits con mensaje conforme a la convención | ≥ 95 % |
| MPR-05 | Precisión de la estimación (esfuerzo real / estimado) del módulo comercial | 0,7–1,3 |
| MPR-06 | Distribución de commits entre integrantes | Evidencia de trabajo de todos |

# Plan de evaluación conforme a ISO/IEC 25040

ISO/IEC 25040 organiza la evaluación de la calidad en actividades que el proyecto distribuye en los cortes:

Tabla: Actividades de evaluación (ISO/IEC 25040) y su ubicación en el proyecto {#tab:25040}

| Actividad | Qué se hace en el proyecto | Entregable | Corte |
|---|---|---|:---:|
| Establecer los requisitos de la evaluación | Propósito, partes interesadas, características priorizadas | MC-E1, MC-E2 | 1 |
| Especificar la evaluación | Métricas, umbrales y criterios de decisión | MC-E1 (@tab:metricas), MC-E2 | 1 |
| Diseñar la evaluación | Plan de pruebas, conjuntos de datos (incluido el sintético de anomalías), entornos | MC-E1, MC-E3 | 1–2 |
| Ejecutar la evaluación | Mediciones, pruebas de integración, sistema y carga, prueba de usabilidad | MC-E3, MC-E4, MC-E5 | 2–3 |
| Concluir la evaluación | Comparación con umbrales, incidencias, recomendaciones | MC-E5 | 3 |

# Gestión de incidencias

Toda falla, umbral incumplido u hallazgo crítico de análisis estático se registra con: identificador, fecha, origen (prueba, medición, revisión), descripción, severidad (crítica, alta, media, baja), característica afectada, causa raíz, tratamiento y verificación del cierre. El registro de incidencias se reporta en MC-E3 (corte 2) y MC-E5 (corte 3).

Tabla: Criterios de severidad {#tab:severidad}

| Severidad | Criterio | Tiempo objetivo de tratamiento |
|---|---|---|
| Crítica | Compromete un escenario crítico (EC-03, EC-06, EC-09) o pierde datos | Antes de la siguiente integración |
| Alta | Incumple un umbral de prioridad alta | En el mismo corte |
| Media | Degradación sin incumplir umbrales | Plan de mejora |
| Baja | Cosmética o de mantenimiento menor | Según capacidad |

# Roles y responsabilidades

Tabla: Responsabilidades de calidad (propuesta, a ajustar por el equipo) {#tab:roles}

| Rol | Responsabilidades | Integrante |
|---|---|---|
| Responsable de calidad y de datos | Mantener este plan, métricas, registro de incidencias y puertas de CI; calidad de datos (ISO/IEC 25012), privacidad y documentos legales | Juan Jose Quintero Velasquez |
| Responsable de arquitectura y pruebas | ADR, documento de arquitectura, reglas de dependencia, evaluación tipo ATAM; estrategia de pruebas, carga y usabilidad | Nicolas Santiago Carmona |

Ambos integrantes escriben código con TDD y revisan el trabajo del otro.

# Cronograma de actividades de calidad

Tabla: Actividades de calidad por corte {#tab:cronograma}

| Corte | Actividades |
|:---:|---|
| 1 | Plan de calidad; especificación de requisitos y calidad de datos; escenarios refinados; matriz de trazabilidad; revisión de diseño en clase |
| 2 | TDD de reglas de negocio; CI con puertas de calidad; análisis estático y tratamiento de hallazgos; cobertura; prototipo y prueba de usabilidad (EC-01); prueba de carga de línea base; conjunto sintético de anomalías |
| 3 | Pruebas de integración, sistema y carga del sistema integrado; evaluación ISO/IEC 25040 y 25012; registro de incidencias; reflexión del proceso (ISO/IEC 33000, CMMI) y plan de mejora |

# Referencias {-}

1. J. A. McCall, P. K. Richards y G. F. Walters, «Factors in Software Quality», Rome Air Development Center, Griffiss AFB, NY, EE. UU., Rep. RADC-TR-77-369, 1977.
2. B. W. Boehm, J. R. Brown, H. Kaspar, M. Lipow, G. J. MacLeod y M. J. Merritt, *Characteristics of Software Quality*. Ámsterdam, Países Bajos: North-Holland, 1978.
3. R. B. Grady, *Practical Software Metrics for Project Management and Process Improvement*. Englewood Cliffs, NJ, EE. UU.: Prentice Hall, 1992.
4. ISO/IEC 25010:2023, *Systems and software engineering — Systems and software Quality Requirements and Evaluation (SQuaRE) — Product quality model*. Ginebra, Suiza: ISO, 2023.
5. ISO/IEC 25012:2008, *Software engineering — Software product Quality Requirements and Evaluation (SQuaRE) — Data quality model*. Ginebra, Suiza: ISO, 2008.
6. ISO/IEC 25040:2024, *Systems and software engineering — Systems and software Quality Requirements and Evaluation (SQuaRE) — Quality evaluation framework*. Ginebra, Suiza: ISO, 2024.
7. M. Cohn, *Succeeding with Agile: Software Development Using Scrum*. Boston, MA, EE. UU.: Addison-Wesley, 2009.
8. K. Beck, *Test-Driven Development: By Example*. Boston, MA, EE. UU.: Addison-Wesley, 2003.
9. ISO/IEC 25023:2016, *Systems and software engineering — Systems and software Quality Requirements and Evaluation (SQuaRE) — Measurement of system and software product quality*. Ginebra, Suiza: ISO, 2016.
10. M. Piattini et al., *Calidad de sistemas de información*, 5.ª ed. Madrid, España: RA-MA Editorial, 2020.
11. J. Brooke, «SUS: A quick and dirty usability scale», en *Usability Evaluation in Industry*, P. W. Jordan et al., Eds. Londres, Reino Unido: Taylor & Francis, 1996, pp. 189–194.
12. W3C, *Web Content Accessibility Guidelines (WCAG) 2.2*, 2023. [En línea]. Disponible: https://www.w3.org/TR/WCAG22/
