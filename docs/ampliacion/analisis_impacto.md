# Registro de análisis de impacto de la ampliación (anexo 1, corte 3)

- **Fecha:** 2026-11-19, antes del primer commit de implementación.
- **Opciones seleccionadas:** **A1. Canasta comparada** (bloque A) y **B2. Entrega continua con controles de calidad** (bloque B).
- **Línea base:** commit `88aec8e` de `main` (núcleo, módulo comercial y planes integrados y desplegados en Azure).
- **ADR de la ampliación:** ADR-0033, ADR-0034, ADR-0035 y ADR-0036.

## 1. Por qué estas opciones

- **A1** es una funcionalidad que el diseño del núcleo no conocía y que se apoya en la proyección `precio_vigente`, de modo que mide de nuevo la capacidad de evolución (EC-05). Las opciones A3 (reputación) y A4 (registro sin conexión) ya estaban cubiertas por el núcleo desde el corte 2 (ADR-0009, ADR-0014, ADR-0019, ADR-0023), por lo que no habrían medido un cambio; A2 (historial) se descartó porque la pregunta sobre Event Sourcing ya se respondió en ADR-0003.
- **B2** extiende la integración continua existente (ADR-0017) y el despliegue en Azure hasta un entorno de staging con promoción manual. B3 exigía, además de la ingesta del SIPSA, una API pública para comercios con *gateway*, credenciales y un cliente de punto de venta, con más riesgo de no completar el mínimo en dos semanas; B1 (observabilidad) no se apoya en nada existente.

## 2. Escenarios de calidad refinados

La guía numera EC-01 a EC-06 y el equipo ya usa EC-07 a EC-16 para escenarios propios (MC-E2). Para no duplicar identificadores, los escenarios del anexo que corresponden a las opciones elegidas se registran como **EC-17** (EC-07 del anexo) y **EC-18** (EC-12 del anexo).

### EC-17. Canasta comparada bajo carga (EC-07 del anexo)

| Parte | Contenido |
|---|---|
| Fuente del estímulo | 200 consumidores concurrentes |
| Estímulo | Cada uno compara una canasta de 20 productos distintos, elegidos al azar del catálogo, con cantidades entre 0,5 y 5 unidades base |
| Artefacto | API `POST /api/v1/canastas/comparacion`, módulo `canasta`, proyección `precio_vigente` |
| Entorno | Fin de semana de quincena simulado: despliegue de referencia (dos réplicas de la API), datos de demostración (41 productos, 30 establecimientos), caché de 30 s activa, durante 5 minutos sostenidos |
| Respuesta | Calcula el total por establecimiento con precios normalizados por unidad y lista los productos sin precio de cada uno |
| Medida de la respuesta | p95 ≤ 3 s; tasa de error < 1 %; en el 100 % de las respuestas, disponibles + faltantes = productos de la canasta y el total es la suma de las líneas con precio (ningún faltante suma cero) |

**Refinamiento:** se agregaron la tasa de error, la duración y la verificación de corrección en cada respuesta, para que la medida no se cumpla con respuestas rápidas pero incorrectas.

### EC-18. Entrega continua con controles (EC-12 del anexo)

| Parte | Contenido |
|---|---|
| Fuente del estímulo | Un integrante del equipo |
| Estímulo | Integra a `main` un cambio que rompe una prueba, que introduce una vulnerabilidad crítica en la imagen o que incumple el *quality gate*; o un cambio válido |
| Artefacto | Flujos de GitHub Actions `ci.yml` y `entrega.yml`, entorno de staging en la máquina de Azure |
| Entorno | Desarrollo normal; producción en servicio en la misma máquina |
| Respuesta | El pipeline bloquea el cambio defectuoso antes de staging; el cambio válido llega a staging y pasa la prueba de humo; la promoción a producción es manual y la reversión es un solo flujo |
| Medida de la respuesta | 100 % de los cambios defectuosos inyectados bloqueados (3 casos); un cambio válido llega a staging con la prueba de humo aprobada en ≤ 15 min desde la integración, sin pasos manuales; la reversión deja producción en la versión anterior en ≤ 5 min |

**Refinamiento:** se fijaron los tres tipos de defecto que se inyectan y se agregó la medida de la reversión, que el anexo pide documentar.

## 3. Componentes afectados y esfuerzo (plantilla 8.3)

Estimación de tres puntos (optimista, más probable, pesimista) con el valor esperado PERT = (O + 4M + P) / 6, el mismo método del AS2-E4. El esfuerzo real se diligencia al cierre.

| Componente | Tipo de cambio | O | M | P | Esfuerzo estimado (h) | Esfuerzo real (h) | Observaciones |
|---|---|:---:|:---:|:---:|:---:|:---:|---|
| Dominio: reglas de la canasta RN-K01 a RN-K05 (TDD) | Nuevo (`canasta.ts`) y modificado (`index.ts`) | 2 | 4 | 7 | 4,2 | | Función pura; reutiliza `ordenarComparacion` como referencia de desempate estable |
| Contratos: consulta y respuesta de la canasta | Modificado (aditivo) | 1 | 1,5 | 3 | 1,7 | | Esquemas Zod y OpenAPI |
| Lectura de precios: filas vigentes de varios productos en una consulta | Modificado (`lectura-precios.ts`) | 1 | 2 | 4 | 2,2 | | Una sola consulta con `producto_id = ANY(...)` |
| Módulo `canasta` de la API (servicio, controlador, caché) y registro en `AppModulo` | Nuevo y modificado (`app.modulo.ts`) | 2 | 3 | 6 | 3,3 | | Depende solo de `precios` |
| Pruebas de integración de la canasta | Nuevo | 1,5 | 2,5 | 4 | 2,6 | | Testcontainers + PostGIS |
| PWA: vista de la canasta, almacenamiento local, ruta y navegación | Nuevo (`Canasta.tsx`) y modificado (`rutas.ts`, `App.tsx`, `api.ts`) | 3 | 5 | 9 | 5,3 | | La canasta vive en `localStorage` |
| Prueba de sistema y accesibilidad de la canasta | Nuevo | 1 | 2 | 4 | 2,2 | | Playwright + axe-core |
| Prueba de carga de EC-17 | Nuevo | 1 | 2 | 4 | 2,2 | | k6 |
| **Subtotal A1** | | | | | **23,7** | **0,8** | Construcción asistida por IA (`docs/AI_USAGE.md`), incluida la prueba de carga |
| Imágenes versionadas por commit y `compose.yaml` parametrizado | Modificado | 1 | 1,5 | 3 | 1,7 | | `VERSION` y réplicas configurables |
| Escaneo de imágenes con Trivy | Nuevo | 0,5 | 1 | 2 | 1,1 | | |
| *Quality gate* con SonarQube efímero en el pipeline | Nuevo | 1,5 | 3 | 6 | 3,3 | | Contenedor de servicio |
| Despliegue automático a staging (transferencia, carga, Compose) | Nuevo | 2 | 4 | 8 | 4,3 | | `entrega.yml` |
| Prueba de humo con k6 en staging | Nuevo | 1 | 1,5 | 3 | 1,7 | | |
| Promoción manual y reversión | Nuevo | 1,5 | 2,5 | 5 | 2,8 | | `promover.yml`, `revertir.yml` y procedimiento |
| Secretos y preparación de la máquina | Nuevo | 0,5 | 1 | 2 | 1,1 | | Llave de despliegue dedicada |
| Medición de EC-18 | Nuevo | 1 | 2 | 3 | 2,0 | | Tres defectos inyectados, tiempos |
| **Subtotal B2** | | | | | **18,0** | **1,2** | Construcción asistida por IA, incluidas la configuración de Azure y la medición de EC-18 |
| Análisis de impacto, ADR y escenarios (este registro) | Nuevo | 2 | 3 | 4 | 3,0 | 0,3 | Asistido por IA |
| Actualización de entregables del corte 3 | Modificado | 3 | 5 | 8 | 5,2 | 0,6 | AS2-E5/E6, MC-E5/E6, resumen; asistido por IA |
| Revisión, validación y decisiones del equipo | — | | | | — | 9,0 | No estimado aparte: lectura y revisión del código y de los documentos, verificación en Azure, decisiones y preparación de la sustentación |
| **Total del mínimo exigible** | | | | | **49,9** | **11,9** | Desviación −76 % |
| Extensión opcional de A1: mejor combinación de dos establecimientos (RN-K06) | Nuevo | 1 | 2 | 4 | 2,2 | | Solo si el mínimo está completo |

## 4. Impacto previsto sobre el núcleo (segunda medición de EC-05)

Se mide con la misma definición del AS2-E6: archivos de la línea base del núcleo (los 69 de la etiqueta `fin-rediseno-web`) modificados por la ampliación. Se prevén **6 archivos (8,7 %)**: `src/domain/src/index.ts`, `src/contracts/src/index.ts`, `src/api/src/modulos/precios/lectura-precios.ts`, `src/api/src/app.modulo.ts`, `src/web/src/rutas.ts` y `src/web/src/App.tsx`. La opción B2 no modifica código fuente del núcleo, solo `compose.yaml` y los flujos de GitHub Actions.

## 5. Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|:---:|:---:|---|
| La consulta de 20 productos supera 3 s con 200 usuarios (EC-17) | Baja | Alto | Una sola consulta indexada por `producto_id`; caché de 30 s; plan B: vista materializada por producto y establecimiento |
| El *quality gate* de SonarQube alarga el pipeline más allá de 15 min (EC-18) | Media | Medio | Ejecutarlo en paralelo con las pruebas; medir el tiempo real |
| Staging consume memoria de producción en la máquina de 4 GB | Media | Medio | Una réplica de API en staging, sin exposición pública; memoria de intercambio de 2 GB |
| Una reversión no deshace una migración de base de datos | Baja | Alto | Migraciones solo aditivas (ADR-0035) |
| Exponer la llave SSH de despliegue | Baja | Alto | Llave dedicada solo para despliegue, guardada en los secretos de GitHub |

## 6. Resultado al cierre (2026-11-19)

- **EC-05 (segunda medición):** 7 de los 69 archivos de la línea base del núcleo modificados (**10,1 %**, umbral 20 %), frente a 6 previstos. El no previsto es `src/api/src/openapi/documento.ts`, el registro de rutas del contrato OpenAPI. Archivos nuevos: 7 (módulo `canasta`, `canasta.ts` del dominio y la vista de la PWA). Sin rediseño estructural: la canasta es un módulo opcional y una regla de dependency-cruiser impide que el núcleo dependa de él.
- **EC-17:** p95 2,16 s con 200 usuarios y canastas de 20 productos (≤ 3 s), 0 % de errores, 23 611 de 23 611 respuestas correctas (`docs/evidencias/carga/pc05-ec17-ampliacion.txt`). Cumple, con poco margen.
- **EC-18:** 3 de 3 cambios defectuosos bloqueados; un cambio válido llegó a staging en 7 min 7 s; la reversión de producción tardó 17 s (`docs/evidencias/entrega/`). Cumple.
- **Esfuerzo real:** 11,9 horas-persona frente a 49,9 estimadas (desviación −76 %, umbral de MP-20: ±30 %). La construcción, las pruebas y la documentación se hicieron con un asistente de IA (declarado en `docs/AI_USAGE.md`) y tomaron 2,9 h; el equipo dedicó unas 9 h a revisar, validar y decidir. El tiempo de construcción se tomó de las marcas de tiempo de los commits y de las ejecuciones de GitHub Actions del 2026-11-19; el del equipo es una estimación de los integrantes al cierre.
- **Causa de la desviación:** la estimación PERT se hizo, como la del módulo comercial, para trabajo sin asistencia. Con asistencia, el costo se desplaza: la construcción casi desaparece (5,8 % de lo estimado) y la revisión humana pasa a ser el 76 % del esfuerzo real, una tarea que la estimación no separó.
- **Estimación calibrada para el próximo cambio** (hecha al cierre, no antes de construir): estimar por separado la construcción asistida, alrededor del 6 % del PERT sin asistencia, y la revisión y validación del equipo, alrededor del 18 % del PERT, con un margen de ±50 % mientras haya un solo dato de calibración. Para un cambio como este daría unas 12 h (entre 6 y 18 h). Corresponde a la mejora MEJ-PR-04 (MC-E6).
