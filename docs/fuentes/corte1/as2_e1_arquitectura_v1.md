---
titulo: Documento de arquitectura v1 del núcleo
subtitulo: Contexto, impulsores arquitectónicos, alternativas candidatas, arquitectura seleccionada (C4) y contrato preliminar de la API
codigo: AS2-E1
asignatura: Arquitectura de Software II
corte: "1"
version: "1.2"
fecha: 2026-10-23
salida: entregables/corte1/arquitectura/AS2_E1_Documento_Arquitectura_v1.docx
simulado: true
historial:
  - version: "1.0"
    fecha: 2026-10-21
    descripcion: Versión inicial del núcleo (corte 1).
  - version: "1.1"
    fecha: 2026-10-22
    descripcion: Modelo de ingresos freemium para comercios — pasarela de pagos (sandbox) en el contexto y los contenedores, módulos comercial y de suscripciones previstos, restricción de alcance y riesgo R-A7.
  - version: "1.2"
    fecha: 2026-10-23
    descripcion: Checkout propio con la API de Wompi (ADR-0031) en el contexto y los contenedores.
---

# Introducción

## Propósito y alcance

Este documento describe la arquitectura del **núcleo** de PrecioJusto —catálogo de productos, registro colaborativo de precios, directorio de establecimientos con ubicación y comparación de precios— y la justifica frente a los escenarios de calidad priorizados. Corresponde al entregable 1 de Arquitectura de Software II (corte 1). El módulo comercial (perfiles, precios oficiales y promociones) se analiza en el corte 2 (AS2-E4); aquí solo se identifican los puntos de extensión que lo anticipan. La versión 1.1 incorpora el modelo de ingresos *freemium* para comercios (ADR-0028): el núcleo no cambia, y los módulos comercial y de suscripciones se agregan en el corte 3 como módulos opcionales del mismo monolito.

## Audiencia y convenciones

Está dirigido al docente, al equipo y a quien mantenga el sistema. Los diagramas siguen el modelo C4 [1] (contexto, contenedores y componentes de las partes críticas); las decisiones se registran en ADR con la plantilla MADR inspirada en Nygard [2] (documento AS2-E2). Los identificadores RF, RN, RNF y EC remiten a la especificación MC-E2.

# Contexto del problema

El costo de la canasta familiar preocupa a los hogares colombianos y la información de precios está dispersa: las cadenas la publican en sus canales, las tiendas de barrio no la publican en ningún medio y las promociones cambian con frecuencia. La plataforma propone que los propios usuarios registren los precios que observan y que cualquiera pueda compararlos; los comercios que lo deseen podrán publicar precios oficiales y promociones. El problema técnico de fondo es que la información proviene de **fuentes con distinta confiabilidad** y aun así debe presentarse de manera confiable, actualizada y neutral.

## Actores

Tabla: Actores y necesidades {#tab:actores}

| Actor | Necesidad principal | Implicación arquitectónica |
|---|---|---|
| Consumidor | Saber rápidamente dónde es más económico un producto, con información confiable | Ruta de lectura optimizada y cacheable (EC-04); estado y origen de cada precio visibles |
| Reportante | Registrar un precio en segundos, con conectividad limitada; saber que su aporte es útil | PWA liviana con cola sin conexión e idempotencia (EC-01, EC-10) |
| Comercio | Publicar precios y promociones; corregir información errónea | Punto de extensión para el módulo comercial (EC-05); canal de corrección desde el núcleo (EC-11) |
| Moderador | Atender reportes dudosos y preservar la integridad | Detección automática y cola priorizada con contexto (EC-03) |

## Hallazgos del trabajo de campo y del benchmarking

La investigación de campo (CAMPO-04, datos simulados) indica que el 60 % no dedicaría más de 20 s a registrar un precio, que el 58 % tiene señal regular o mala dentro de los establecimientos, que la señal de confianza más valorada es la confirmación por varias personas y que el 63 % quiere ver ambos precios cuando el oficial y el reportado no coinciden. El benchmarking de 14 soluciones (CAMPO-05) muestra que ninguna cubre tiendas de barrio en Colombia y que los sistemas colaborativos que funcionan combinan evidencia o cercanía, confirmación por terceros, reputación acotada y detección estadística de atípicos.

> [!SIMULADO] Las cifras de campo citadas en este documento provienen del informe CAMPO-04, cuyos datos son simulados.

# Impulsores arquitectónicos {#sec:impulsores}

## Requisitos funcionales que determinan la arquitectura

No todos los requisitos tienen el mismo peso arquitectónico. Los que condicionan la estructura son:

- **RF-02 / RF-10 — Comparación y cercanos:** lecturas muy frecuentes, con filtros geoespaciales y orden declarado.
- **RF-04 / RF-05 / RF-06 — Registro, cola sin conexión y votos:** escrituras poco frecuentes que cambian lo que se muestra como vigente.
- **RN-04 a RN-08 — Modelo de confianza y anomalías:** cálculo que debe ser correcto en el momento de publicar.
- **RF-14 / RF-16 — Moderación y correcciones:** integridad y equidad.
- **RF-C01 a RF-C05 — Módulo comercial (futuro):** el cambio de alcance anunciado por la guía.

## Escenarios de calidad priorizados

La @tab:escenarios resume los escenarios de MC-E2 con su prioridad (árbol de utilidad: importancia para el negocio y dificultad arquitectónica).

Tabla: Escenarios de calidad priorizados {#tab:escenarios}

| Prioridad | ID | Atributo | Medida |
|:---:|:---:|---|---|
| 1 | EC-03 | Credibilidad e integridad | No confiables nunca vigentes sin advertencia; detección ≥ 90 %, falsos positivos ≤ 5 % |
| 2 | EC-04 | Eficiencia de desempeño | p95 ≤ 2 s con 500 usuarios concurrentes; error < 1 % |
| 3 | EC-05 | Modificabilidad | Módulo comercial sin rediseño estructural; ≤ 20 % de archivos del núcleo modificados |
| 4 | EC-02 | Actualidad | Precio anterior deja de mostrarse como vigente en ≤ 60 s |
| 5 | EC-06 | Neutralidad | Orden solo por criterio declarado; promociones distinguibles en el 100 % |
| 6 | EC-01 | Capacidad de interacción | Registro ≤ 15 s en ≥ 80 % de intentos con red limitada |
| 7 | EC-09 | Privacidad de ubicación | 0 coordenadas de usuarios persistidas o en bitácoras |
| 8 | EC-07 | Desempeño de cercanos | p95 ≤ 2 s con 200 usuarios concurrentes |
| 9–13 | EC-10, EC-11, EC-12, EC-08, EC-13 | Recuperabilidad, equidad, resistencia, tolerancia a fallos, inclusividad | Ver MC-E2 |

## Restricciones

Plataforma informativa sin ventas de productos ni pagos entre consumidores y comercios; el cobro de planes a comercios es una ampliación sujeta a la aprobación del docente y opera solo en el entorno de pruebas de la pasarela (R-01, R-10); cumplimiento de las leyes 1581 de 2012, 1480 de 2011, 527 de 1999 y de libre competencia (R-02 a R-05); respeto de licencias y términos de datos y mapas (R-06); despliegue de bajo costo con un solo comando (R-07); equipo de dos personas, un periodo y stack TypeScript (R-08); accesibilidad WCAG 2.2 AA (R-09).

# Alternativas candidatas {#sec:alternativas}

Se formularon tres alternativas plausibles y realmente distintas para el núcleo.

## Alternativa A — Monolito modular con proyección de lectura

Un único servicio desplegable organizado en módulos alineados con los contextos del dominio, con una base PostgreSQL + PostGIS que contiene el modelo transaccional, una **proyección de lectura** `precio_vigente` actualizada en la misma transacción de cada escritura y una cola de tareas para el trabajo diferido, ejecutada por un *worker* de la misma base de código (@fig:alt-a).

![Alternativa A: monolito modular con proyección de lectura {#fig:alt-a}](../../diagramas/render/alternativa-a.png)

## Alternativa B — Microservicios orientados a eventos

Servicios independientes por contexto (catálogo, establecimientos, reportes, confianza, comparación, identidad), cada uno con su base de datos, detrás de una pasarela de API, comunicados por un broker de mensajes. El cálculo de confianza es asíncrono y la comparación lee de un almacén de lectura alimentado por eventos (CQRS completo) (@fig:alt-b).

![Alternativa B: microservicios orientados a eventos con almacén de lectura {#fig:alt-b}](../../diagramas/render/alternativa-b.png)

## Alternativa C — Backend como servicio y funciones

Base de datos gestionada con API generada automáticamente (por ejemplo, un BaaS sobre PostgreSQL), reglas de acceso en la base y la lógica de confianza en funciones en la nube que se disparan con cada inserción.

## Comparación con criterios ponderados

Cada alternativa se calificó de 1 (muy desfavorable) a 5 (muy favorable) frente a criterios derivados de los escenarios priorizados y de las restricciones. Los pesos reflejan la prioridad de la @tab:escenarios: EC-05 tiene el mayor peso porque la guía lo evalúa explícitamente en el corte 3, y EC-03 y EC-04 siguen por ser los escenarios de mayor prioridad.

Tabla: Matriz de decisión ponderada de alternativas {#tab:matriz}

| Criterio | Peso | A | B | C | Justificación de las calificaciones |
|---|:---:|:---:|:---:|:---:|---|
| Modificabilidad (EC-05) | 0,20 | 4 | 4 | 2 | A y B aíslan módulos; en B el cambio comercial cruza varios servicios y contratos de eventos; en C la lógica se dispersa entre reglas de la base y funciones |
| Credibilidad e integridad (EC-03) | 0,15 | 5 | 3 | 3 | A publica el estado correcto en una transacción; B y C tienen una ventana de consistencia eventual en la que un reporte no evaluado podría verse |
| Desempeño de lectura (EC-04, EC-07) | 0,15 | 4 | 4 | 4 | Las tres pueden servir lecturas desde una proyección o almacén de lectura con caché |
| Actualidad (EC-02) | 0,10 | 5 | 3 | 4 | A actualiza la proyección síncronamente; en B depende de la propagación de eventos |
| Costo de operación | 0,15 | 5 | 2 | 4 | A: una máquina virtual; B: broker, varias bases y orquestación; C: bajo costo inicial, variable con el uso |
| Esfuerzo y complejidad para el equipo | 0,15 | 4 | 2 | 3 | B exige trazabilidad distribuida, contratos de eventos e infraestructura; C exige dominar un proveedor y su modelo de seguridad |
| Privacidad y tolerancia a fallos (EC-08, EC-09) | 0,05 | 4 | 4 | 2 | En C los datos y las reglas quedan en un proveedor externo |
| Capacidad de escalar en el futuro | 0,05 | 3 | 5 | 4 | B escala por servicio; A escala el conjunto con réplicas |
| **Puntaje ponderado** | **1,00** | **4,35** | **3,20** | **3,20** | |

**Análisis de sensibilidad.** Si el peso de la capacidad de escalar se triplicara (0,15, restándolo del costo), A obtendría 4,15 y B 3,50: A sigue siendo preferida. B solo supera a A si el escalado independiente pesara más que la suma de credibilidad, actualidad y costo, lo cual no corresponde a ningún escenario priorizado. La decisión es, por tanto, **robusta** frente a variaciones razonables de los pesos.

## Decisión

Se selecciona la **alternativa A** (ADR-0001). Los patrones evaluados y no adoptados (CQRS completo, Event Sourcing, Saga, BFF y Strangler Fig) y la adopción acotada de Circuit Breaker en los adaptadores externos se justifican en ADR-0003.

# Arquitectura seleccionada {#sec:arquitectura}

## Vista de contexto (C4 nivel 1)

La @fig:c4-contexto muestra la plataforma como un único sistema que interactúa con los cuatro actores y con cinco sistemas externos: el proveedor de teselas del mapa, el servicio de geocodificación, el servicio de correo, SIPSA del DANE como fuente de referencia y, desde el corte 3, la pasarela de pagos Wompi (solo en su entorno de pruebas) para cobrar los planes de los comercios con tarjeta, Nequi o PSE desde un checkout propio; el navegador tokeniza las tarjetas directamente en Wompi, de modo que la plataforma nunca recibe sus números (ADR-0029, ADR-0031).

![Diagrama de contexto (C4, nivel 1) {#fig:c4-contexto}](../../diagramas/render/c4-contexto.png)

## Vista de contenedores (C4 nivel 2)

La @fig:c4-contenedores muestra los cinco contenedores: la **aplicación web progresiva** (PWA en React), el **proxy inverso** (Caddy: TLS, estáticos y caché HTTP), la **API** (NestJS, monolito modular), el **trabajador de tareas** (misma imagen, rol *worker*) y la **base de datos** PostgreSQL con PostGIS, que también aloja la cola de tareas.

![Diagrama de contenedores (C4, nivel 2) {#fig:c4-contenedores}](../../diagramas/render/c4-contenedores.png)

Tabla: Responsabilidades y tecnología de los contenedores {#tab:contenedores}

| Contenedor | Responsabilidad | Tecnología | Decisión |
|---|---|---|---|
| PWA | Interfaz mobile-first, cola de registros sin conexión, mapa | React, TypeScript, Vite, Service Worker, IndexedDB, Leaflet | ADR-0006, ADR-0007 |
| Proxy inverso | TLS, estáticos, compresión, caché de lecturas públicas (30 s), límite por IP | Caddy | ADR-0002, ADR-0019 |
| API | Casos de uso de todos los módulos, validación, autenticación, límites de aportes | NestJS sobre Fastify, Drizzle, Zod | ADR-0001, ADR-0005, ADR-0006 |
| Worker | Tareas diferidas: estadísticas, decaimiento, reputación, independencia, importación SIPSA; desde el corte 3, vencimientos de suscripciones y conciliación de pagos | Misma imagen que la API, pg-boss | ADR-0004, ADR-0014, ADR-0029 |
| Base de datos | Modelo transaccional, proyección `precio_vigente`, cola de tareas | PostgreSQL 16 + PostGIS | ADR-0020 |

## Módulos de la API

Tabla: Módulos del monolito y su responsabilidad {#tab:modulos}

| Módulo | Responsabilidad | Expone (fachada) | Depende de |
|---|---|---|---|
| identidad | Cuentas, seudónimos, roles, consentimiento, derechos del titular | Autenticación, consulta de rol | — |
| catalogo | Productos, presentaciones, sinónimos, búsqueda, coincidencia | Búsqueda, obtener presentación | — |
| establecimientos | Directorio, ubicación, deduplicación, geocodificación (puerto) | Obtener establecimiento, cercanos | — |
| precios | Reportes, votos, proyección `precio_vigente`, historial | Registrar, votar, leer vigentes | catalogo, establecimientos, confianza, identidad |
| confianza | Estadísticas por producto, reputación, independencia, referencia SIPSA | Parámetros para el cálculo | catalogo |
| comparacion | Consultas de comparación y cercanos, orden declarado, caché | Comparar, cercanos | precios (lectura) |
| moderacion | Denuncias, cola, decisiones, fusiones, correcciones, auditoría | Abrir caso, decidir | precios, establecimientos, catalogo, identidad |
| comercial (corte 3) | Perfil de comercio, precios oficiales, promociones | Puertos `FuenteEvidencias` y `ProveedorPromociones` del núcleo | precios, comparacion, establecimientos, suscripciones (límites) |
| suscripciones (corte 3, opcional) | Planes, checkout, métodos de pago guardados, renovación automática, pagos y eventos de la pasarela | Límites del plan vigente de una cuenta | identidad; pasarela por el puerto `PasarelaPagos` |

Las reglas de negocio puras (normalización, vigencia, confianza, anomalías, orden) viven en el paquete de dominio y no dependen de ningún módulo ni de la infraestructura. Las reglas de dependencia se verifican automáticamente en CI (ADR-0006).

## Vista de componentes (C4 nivel 3) de las partes críticas

**Registro y confianza.** La @fig:c4-precios detalla el módulo de precios: el controlador valida la entrada, aplica idempotencia y límites; el caso de uso `RegistrarReporte` consulta estadísticas y reputación, invoca las funciones del dominio y actualiza la proyección en la misma transacción; las tareas diferidas se encolan mediante el bus de eventos en proceso.

![Componentes del registro de precios y del cálculo de confianza (C4, nivel 3) {#fig:c4-precios}](../../diagramas/render/c4-componentes-precios.png)

**Comparación y catálogo.** La @fig:c4-comparacion detalla la ruta de lectura: caché en memoria y HTTP, lectura indexada de la proyección con filtro espacial `ST_DWithin` y orden aplicado por una función pura del dominio según el criterio elegido por el usuario.

![Componentes de la comparación y del catálogo (C4, nivel 3) {#fig:c4-comparacion}](../../diagramas/render/c4-componentes-comparacion.png)

<!-- horizontal -->

## Modelo de datos

La @fig:modelo presenta las entidades principales y sus relaciones; se muestran los atributos de las tablas centrales de la comparación. El detalle de atributos está en la @tab:entidades.

![Modelo de datos del núcleo (entidad–relación) {#fig:modelo}](../../diagramas/render/modelo-datos.png)

<!-- vertical -->

Tabla: Entidades del modelo de datos {#tab:entidades}

| Entidad | Atributos principales | Notas |
|---|---|---|
| USUARIO | id, seudonimo, correo_cifrado, rol, estado, creado_en | Sin ubicación; correo cifrado en reposo |
| REPUTACION | usuario_id, aceptados, rechazados, peso, actualizado_en | Privada; derivada del historial (ADR-0009) |
| CONSENTIMIENTO | usuario_id, finalidad, version_politica, otorgado_en, revocado_en | Ley 1581 (RF-19) |
| CATEGORIA | nombre, tipo_vigencia (fresco, empacado) | Determina la vida media (ADR-0010) |
| PRODUCTO | categoria_id, nombre_canonico, marca, estado | Producto canónico (ADR-0011) |
| PRESENTACION | producto_id, gtin, cantidad, unidad, dimension | Base de la normalización por unidad |
| SINONIMO | producto_id, texto | Búsqueda |
| ESTABLECIMIENTO | nombre, tipo, direccion, barrio, ubicacion (geography), estado, fusionado_en | Directorio propio (ADR-0008) |
| REPORTE_PRECIO | presentacion_id, establecimiento_id, usuario_id, valor_cop, observado_en, origen, cercania_verificada, evidencia_url, desviacion_robusta, estado, clave_idempotencia | Inmutable (solo inserción) |
| VOTO_PRECIO | reporte_id, usuario_id, tipo, cercania_verificada | Un voto por cuenta y precio |
| PRECIO_VIGENTE | presentacion_id, establecimiento_id, valor_cop, precio_unidad, confianza, estado, confirmaciones, observado_en, origen, ubicacion | Proyección de lectura (ADR-0002) |
| ESTADISTICA_PRODUCTO | presentacion_id, mediana, mad, n, ventana_desde | Calculada en diferido |
| REFERENCIA_MAYORISTA | producto_id, mercado, fecha, precio_kg | SIPSA (ADR-0015) |
| SOLICITUD_CORRECCION | establecimiento_id, descripcion, contacto_cifrado, estado | Equidad (ADR-0016) |
| CASO_MODERACION / AUDITORIA | tipo, objeto, motivo, prioridad, estado, decision / actor, accion, antes, despues | Trazabilidad (RCD-12) |

## Ciclo de vida de un precio

La @fig:estados muestra los estados de un precio y las transiciones que provocan los reportes, los votos, el paso del tiempo y la moderación.

![Estados de un precio reportado {#fig:estados}](../../diagramas/render/estados-precio.png)

## Flujos principales

**Registro de un precio.** El flujo de la @fig:flujo-registro privilegia la velocidad: búsqueda por texto o código de barras, establecimientos sugeridos por cercanía calculada en el dispositivo, valor y foto opcional. Sin conexión, el registro se encola localmente con su clave de idempotencia.

![Flujo de registro de un precio, con y sin conexión {#fig:flujo-registro}](../../diagramas/render/flujo-registro.png)

**Consulta y comparación.** En la @fig:flujo-comparacion, el consumidor elige el producto, decide si comparte su ubicación solo para esa consulta y elige el criterio de orden; la lista no depende del mapa.

![Flujo de consulta y comparación de precios {#fig:flujo-comparacion}](../../diagramas/render/flujo-comparacion.png)

<!-- horizontal -->

## Secuencias de los casos críticos

**Cálculo de confianza al registrar.** La @fig:seq-confianza muestra que la evaluación de anomalía, la agrupación de reportes coincidentes, el cálculo de confianza y la actualización de la proyección ocurren en una sola transacción, mientras el recálculo de estadísticas se encola.

![Secuencia del registro con cálculo de confianza {#fig:seq-confianza}](../../diagramas/render/secuencia-confianza.png)

<!-- salto -->

**Consulta de cercanos con mejor precio.** La @fig:seq-cercanos muestra el tratamiento efímero de la ubicación, la consulta espacial indexada, el orden por criterio declarado y la degradación elegante si el proveedor de teselas no responde.

![Secuencia de la consulta de cercanos con mejor precio {#fig:seq-cercanos}](../../diagramas/render/secuencia-cercanos.png)

<!-- vertical -->

## Vista de despliegue

La @fig:despliegue muestra el despliegue de referencia: Docker Compose sobre una máquina virtual Linux (IaaS) con dos réplicas de la API detrás del proxy, el *worker*, PostGIS con respaldo diario y la integración continua en GitHub Actions (ADR-0017). El mismo archivo de Compose levanta el sistema localmente.

![Vista de despliegue de referencia {#fig:despliegue}](../../diagramas/render/despliegue.png)

# Cómo responde la arquitectura a los escenarios {#sec:tacticas}

Tabla: Tácticas arquitectónicas por escenario {#tab:tacticas}

| Escenario | Tácticas aplicadas | ADR |
|---|---|---|
| EC-03 Credibilidad | Cálculo de confianza y detección de anomalías síncronos antes de publicar; independencia de fuentes; reputación derivada y acotada; separación de roles comercio/comunidad; moderación auditada | 0004, 0009, 0019 |
| EC-04 Desempeño | Proyección de lectura indexada; caché HTTP y en memoria de 30 s; réplicas de la API; paginación por cursor | 0002, 0017 |
| EC-05 Modificabilidad | Monolito modular con fachadas; dominio puro; reglas de dependencia en CI; origen del precio y evidencias genéricas como punto de extensión | 0001, 0006, 0012 |
| EC-02 Actualidad | Actualización síncrona de la proyección; caché corta e invalidación en moderación | 0002, 0014 |
| EC-06 Neutralidad | Orden por función pura con criterio declarado; contenido promocional separado; respuesta con el criterio aplicado | 0013 |
| EC-01 Interacción | PWA liviana, sugerencia de establecimientos por cercanía local, mínimo de campos | 0006, 0014 |
| EC-09 Privacidad | Ubicación efímera y redondeada; cercanía calculada en el dispositivo; bitácoras filtradas | 0018 |
| EC-07 Cercanos | Índice GiST y `ST_DWithin` sobre la proyección | 0002, 0020 |
| EC-08 Tolerancia | Lista independiente del mapa; tiempos de espera y degradación en adaptadores | 0003, 0007 |
| EC-10 Recuperabilidad | Cola en IndexedDB; `Idempotency-Key` | 0005, 0014 |
| EC-11 Equidad | Corrección sin cuenta; caso prioritario; precio «en revisión» | 0016 |
| EC-12 Resistencia | Límites de aportes por cuenta, par e IP | 0019 |
| EC-13 Inclusividad | Lista accesible equivalente al mapa; componentes con etiquetas y contraste AA | 0006, 0007 |

# Respuesta a las preguntas de diseño abiertas {#sec:preguntas}

Tabla: Respuesta a las preguntas de diseño de la guía (§4.4) {#tab:preguntas}

| # | Pregunta | Respuesta resumida | ADR |
|:---:|---|---|:---:|
| 1 | Si el precio oficial y el reportado difieren, ¿cuál se muestra y cómo se comunica? | Ambos, con su origen; el de mayor confianza es el principal y ordena; marca «precios en conflicto»; un cambio oficial supera los reportes anteriores | 0012 |
| 2 | ¿Cuándo deja de ser confiable un precio reportado? | Vida media y máxima por categoría (frescos 3/7 días; empacados 10/30 días) con decaimiento continuo de la confianza | 0010 |
| 3 | ¿Cómo se detectan y tratan reportes erróneos o malintencionados, incluidos los de competidores? | Desviación robusta frente a la mediana y banda SIPSA; corroboración independiente; reputación derivada; comercio sin voto; denuncias y moderación auditada | 0009, 0019 |
| 4 | ¿Cómo se reconoce el mismo producto y se comparan presentaciones distintas? | Catálogo producto → presentación con GTIN, nombre normalizado y similitud de trigramas; precio por unidad base con factores exactos | 0011 |
| 5 | ¿De dónde provienen los primeros datos? | SIPSA como referencia mayorista (no como precio de tienda); datos sintéticos etiquetados para demostración; campaña de siembra con personas y comercios | 0015 |
| 6 | ¿Cómo participa un comercio pequeño sin punto de venta? | Corrección sin cuenta desde el núcleo; en el corte 3, lista rápida «sigue igual» y carga CSV, sin costo | 0016 |
| 7 | ¿Cómo se garantiza que las promociones no alteren la neutralidad? | Orden por criterio declarado implementado como función pura; promociones en bloque separado y etiquetado; pruebas de invariancia | 0013 |
| 8 | ¿Qué responde de inmediato y qué se actualiza con retraso? | Inmediato: lo que cambia lo que se ve como vigente (registro, votos, moderación, precio oficial). Diferido: estadísticas, decaimiento, reputación, impacto, importaciones | 0014 |

# Contrato preliminar de la API {#sec:api}

La API sigue el estilo REST con JSON, versionado en la ruta y documentado con OpenAPI 3.1 (ADR-0005). El contrato completo está en `docs/api/openapi-v1-preliminar.yaml`; la @tab:api resume los recursos.

Tabla: Recursos del contrato preliminar de la API (/api/v1) {#tab:api}

| Método y ruta | Propósito | Acceso | Requisito |
|---|---|---|---|
| `GET /productos?q=` | Buscar productos y presentaciones | Público | RF-01 |
| `POST /productos/propuestas` | Proponer producto o presentación | Reportante | RF-11 |
| `GET /establecimientos` | Listar por área o cercanía | Público | RF-08 |
| `POST /establecimientos` | Proponer establecimiento (409 si hay duplicados probables) | Reportante | RF-09 |
| `GET /establecimientos/{id}` | Ficha con precios vigentes | Público | RF-08 |
| `GET /comparaciones` | Comparar con criterio de orden declarado | Público, cacheable | RF-02, RF-03 |
| `GET /comparaciones/cercanos` | Cercanos con mejor precio | Público, cacheable | RF-10 |
| `GET /presentaciones/{id}/historial` | Historial de precios | Público | RF-18 |
| `POST /reportes` | Registrar precio (`Idempotency-Key`) | Reportante | RF-04, RF-05 |
| `POST /reportes/{id}/votos` | Confirmar o refutar | Reportante | RF-06 |
| `POST /denuncias` | Denunciar contenido dudoso | Público | RF-13 |
| `POST /correcciones` | Solicitud de corrección de un comercio | Público | RF-16 |
| `GET /moderacion/casos` · `POST /moderacion/casos/{id}/decision` | Cola y decisiones auditadas | Moderador | RF-14 |
| `POST /auth/registro` · `POST /auth/sesion` | Cuenta y sesión | Público | RF-12, RF-19 |
| `GET /me/aportes` · `GET /me/datos` · `DELETE /me/datos` | Impacto, consulta y supresión de datos | Titular | RF-15, RF-19 |

Ejemplo de respuesta de la comparación, en la que el criterio aplicado viaja con los resultados:

```json
{
  "criterio": { "codigo": "precio_unidad", "descripcion": "Precio por kg, de menor a mayor" },
  "items": [
    {
      "establecimiento": { "id": "…", "nombre": "Tienda Don Hernando", "tipo": "tienda" },
      "valorCop": 4100, "precioUnidad": 8200, "unidadBase": "kg",
      "estado": "vigente", "confianza": 0.71, "fuentes": 3,
      "observadoEn": "2026-10-19T15:20:00-05:00", "origen": "comunidad",
      "explicacion": "3 fuentes · hace 2 días", "distanciaM": 640
    }
  ],
  "referenciaMayorista": { "precioKg": 3900, "mercado": "Armenia, Mercar", "fuente": "DANE, SIPSA" }
}
```

# Riesgos, supuestos y decisiones pendientes

Tabla: Riesgos arquitectónicos identificados en el corte 1 {#tab:riesgos}

| ID | Riesgo | Impacto | Mitigación | Seguimiento |
|:---:|---|---|---|---|
| R-A1 | Parámetros del modelo de confianza calibrados con datos simulados | Falsos positivos o negativos en EC-03 | Conjunto sintético etiquetado; parámetros configurables; recalibración con datos reales | Corte 3 (MC-E5) |
| R-A2 | Teselas públicas de OSM sin garantía de servicio | Mapa no disponible | Lista independiente del mapa; plan de PMTiles autoalojado | EC-08 |
| R-A3 | Límites del monolito se erosionan con el tiempo | Pérdida de modificabilidad (EC-05) | dependency-cruiser en CI | Cada cambio |
| R-A4 | Rendimiento en un único servidor bajo 500 usuarios | Incumplir EC-04 | Proyección y caché; prueba de carga temprana en el corte 2 | PC-01 |
| R-A5 | Coordenadas en la URL de la consulta de cercanos | Exposición en bitácoras de terceros | Redondeo, filtro de bitácoras, auditoría PA-PRV-01 | EC-09 |
| R-A6 | Comunidad insuficiente en el arranque | Pocos datos vigentes | Plan de arranque en frío (ADR-0015) | Corte 3 |
| R-A7 | El cobro de planes a comercios puede considerarse fuera del alcance (guía §4.3) | Retirar la función de pagos | Módulo opcional que se desactiva por configuración sin afectar el núcleo; consulta al docente | ADR-0028 |

**Decisiones pendientes para el corte 2:** la regla de conflicto oficial/reportado (ADR-0012, propuesto), la integración de descuentos directos en el precio de góndola, y la decisión sobre alertas de bajada de precio, que se tomarán con el análisis de impacto del módulo comercial (AS2-E4).

# Referencias {-}

1. S. Brown, «The C4 model for visualising software architecture». [En línea]. Disponible: https://c4model.com [Consultado: 21-oct-2026].
2. M. Nygard, «Documenting architecture decisions», Cognitect, 2011. [En línea]. Disponible: https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions [Consultado: 21-oct-2026].
3. L. Bass, P. Clements y R. Kazman, *Software Architecture in Practice*, 4.ª ed. Boston, MA, EE. UU.: Addison-Wesley Professional, 2021.
4. H. Cervantes y R. Kazman, *Designing Software Architectures: A Practical Approach*. Boston, MA, EE. UU.: Addison-Wesley Professional, 2016.
5. M. Richards y N. Ford, *Fundamentals of Software Architecture: An Engineering Approach*. Sebastopol, CA, EE. UU.: O'Reilly Media, 2020.
6. S. Newman, *Building Microservices: Designing Fine-Grained Systems*, 2.ª ed. Sebastopol, CA, EE. UU.: O'Reilly Media, 2021.
7. M. Kleppmann, *Designing Data-Intensive Applications*. Sebastopol, CA, EE. UU.: O'Reilly Media, 2017.
8. OpenAPI Initiative, «OpenAPI Specification v3.1.0», 2021. [En línea]. Disponible: https://spec.openapis.org/oas/v3.1.0 [Consultado: 21-oct-2026].
9. M. Nottingham, E. Wilde y S. Dalal, «Problem Details for HTTP APIs», RFC 9457, IETF, 2023. [En línea]. Disponible: https://www.rfc-editor.org/rfc/rfc9457 [Consultado: 21-oct-2026].
