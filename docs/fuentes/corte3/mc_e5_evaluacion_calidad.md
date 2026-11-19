---
titulo: Informe de evaluación de calidad
subtitulo: Evaluación del producto conforme al proceso de ISO/IEC 25040 y de los datos conforme a ISO/IEC 25012, con pruebas de integración, de sistema y de carga, e incidencias
codigo: MC-E5
asignatura: Modelos de Calidad
corte: "3"
version: "1.0"
fecha: 2026-11-03
salida: entregables/corte3/calidad/MC_E5_Informe_Evaluacion_Calidad.docx
historial:
  - version: "1.0"
    fecha: 2026-11-03
    descripcion: Versión inicial para el corte 3.
---

# Introducción

Este informe evalúa la calidad de PrecioJusto con el núcleo y el módulo comercial integrados, y la ampliación del corte 3 (canasta comparada y entrega continua, @sec:ampliacion). Corresponde al entregable 5 de Modelos de Calidad. Sigue las cinco actividades del proceso de evaluación de ISO/IEC 25040 —establecer los requisitos, especificar, diseñar, ejecutar y concluir la evaluación— y aplica el modelo de producto de ISO/IEC 25010 (métricas MP-01 a MP-27 del plan de calidad MC-E1) y el modelo de datos de ISO/IEC 25012 (métricas RCD-01 a RCD-14 de MC-E2).

# Establecer los requisitos de la evaluación {#sec:requisitos}

- **Propósito:** decidir si el sistema integrado cumple los umbrales de calidad acordados en el corte 1 y documentar las incidencias para el plan de mejora (MC-E6).
- **Objeto evaluado:** el sistema desplegado con `docker compose up --build` en la etiqueta `lote-7` más la configuración de caché agregada para la evaluación, con los datos de demostración recién cargados.
- **Modelo de calidad:** características de ISO/IEC 25010:2023 priorizadas en MC-E1 (adecuación funcional, eficiencia de desempeño, compatibilidad, capacidad de interacción, fiabilidad, seguridad, mantenibilidad, flexibilidad) y características inherentes y dependientes del sistema de ISO/IEC 25012.
- **Interesados:** consumidores, reportantes, comercios, moderadores y el equipo docente.
- **Rigor:** nivel de evaluación medio. Las métricas críticas (credibilidad, actualidad, neutralidad, privacidad, pagos) se verifican con pruebas automatizadas reproducibles.

# Especificar la evaluación {#sec:especificar}

Las métricas, fórmulas y umbrales se definieron antes de construir (MC-E1 y MC-E2) y no se cambiaron para este informe. El **criterio de decisión** es:

- **Cumple:** el valor medido alcanza el umbral.
- **Parcial:** se cumple la intención del requisito, pero no el umbral numérico, o se midió solo una parte.
- **No cumple:** el valor medido no alcanza el umbral.
- **No medible:** no hay evidencia objetiva suficiente.

El producto se considera **aceptable** si todas las métricas de prioridad alta cumplen y las demás no tienen resultados «no cumple» sin un plan de tratamiento.

# Diseñar la evaluación {#sec:disenar}

Tabla: Entorno e instrumentos de la evaluación {#tab:entorno}

| Elemento | Detalle |
|---|---|
| Equipo | Windows 11, 16 CPU lógicas, Docker Desktop |
| Despliegue | 2 réplicas de la API, *worker*, PostgreSQL 16 + PostGIS 3.4, Caddy con reparto *round robin* |
| Datos | Semillas: 41 productos, 61 presentaciones, 30 establecimientos, 2 081 reportes sintéticos |
| Pruebas unitarias y de integración | Vitest y Testcontainers con PostGIS real |
| Pruebas de sistema y accesibilidad | Playwright (Microsoft Edge) y axe-core |
| Pruebas de carga | k6 2.3.0 en contenedor, en la misma máquina |
| Mediciones automatizadas | `tests/ec02/medir.ts` (EC-02), `tests/ec03/evaluar.ts` (EC-03), `tests/datos/rcd.sql` (calidad de datos) |
| Análisis estático | ESLint con reglas de seguridad, dependency-cruiser, `pnpm audit`; SonarQube (medido en el corte 2) |

Para las pruebas de carga se desactivó el límite general por IP (`LIMITE_LECTURAS_POR_MINUTO=1e8`), porque todos los usuarios virtuales salen de la misma dirección; el límite por cuenta (EC-12) se mantuvo.

# Ejecutar la evaluación {#sec:ejecutar}

## Pruebas de integración y de sistema

Tabla: Resultado de las pruebas automatizadas {#tab:pruebas}

| Nivel | Pruebas | Resultado | Cobertura de líneas |
|---|:---:|:---:|:---:|
| Unitarias del dominio | 91 | Todas pasan | 99,6 % |
| Unitarias e integración de la API | 48 | Todas pasan | 83,4 % |
| Sistema (PS-03, PS-04, PS-06, PS-07, PS-08, PUX-01, PA-ACC-01) | 7 | Todas pasan | — |

## Pruebas de carga {#sec:carga}

Tabla: Resultado de las pruebas de carga (medición automatizada) {#tab:carga}

| Prueba | Escenario | Perfil | Solicitudes | p95 | p99 | Errores | Umbral | Resultado |
|---|:---:|---|:---:|:---:|:---:|:---:|---|:---:|
| PC-01 | EC-04 | 500 usuarios, 10 min sostenidos, caché de 30 s | 160 467 | 36,5 ms | 91,4 ms | 0 % | p95 ≤ 2 s, errores < 1 % | Cumple |
| PC-01b | EC-04 | 500 usuarios, 5 min, **sin caché** | 85 852 | 48,4 ms | 112,1 ms | 0 % | p95 ≤ 2 s, errores < 1 % | Cumple |
| PC-02 | EC-07 | 200 usuarios en cercanos, radio 2 km, 5 min | 31 800 | 196 ms | 420,5 ms | 0 % | p95 ≤ 2 s, errores < 1 % | Cumple |
| PC-03 | EC-12 | 100 usuarios consultando; 5 cuentas con ráfagas de 60 reportes | — | 33,2 ms → 40,1 ms (+20,6 %) | — | — | 100 % de excesos con 429; degradación del p95 ≤ 10 % | Parcial |

Se hicieron tres corridas de 10 minutos de EC-04. La @tab:carga muestra la segunda, que es representativa: la tercera dio un p95 de 34,9 ms. La primera dio un p95 de 1,55 s y un p99 de 2,75 s; cumple el umbral, pero fue unas cuarenta veces más lenta y su causa no se pudo reproducir (INC-14). En EC-12, el rechazo de los excesos cumple, pero la degradación relativa del p95 (+20,6 %) supera el 10 %, aunque en términos absolutos son 6,9 ms; con latencias tan bajas el umbral relativo es muy exigente, y se propone expresarlo también en milisegundos.

## Medición de la actualidad (EC-02)

La prueba PS-09 cambió 20 veces el precio oficial de un producto del comercio de demostración y consultó la comparación cada 200 ms a través del proxy, que reparte las consultas entre las dos réplicas. Se midió el instante de la **última** lectura que todavía mostraba el valor anterior.

Tabla: Propagación de un cambio de precio oficial (medición automatizada, 20 repeticiones) {#tab:ec02}

| Medida | Valor |
|---|:---:|
| Primera lectura con el valor nuevo | 0,30 a 0,36 s |
| Última lectura con el valor anterior: mediana | 27,2 s |
| Última lectura con el valor anterior: p95 | 27,5 s |
| Última lectura con el valor anterior: máximo | 29,8 s |
| Umbral (RNF-02, RCD-05) | ≤ 60 s |
| Resultado | Cumple |

La réplica que atiende el cambio lo refleja de inmediato; la otra, cuando vence su caché. Es un punto de sensibilidad (AS2-E6, SEN-01) y se trata en la incidencia INC-06.

## Métricas del producto (ISO/IEC 25010) {#sec:producto}

Tabla: Resultado de las métricas del producto {#tab:mp}

| ID | Subcaracterística | Valor medido | Umbral | Resultado | Evidencia |
|:---:|---|---|:---:|:---:|---|
| MP-01 | Operabilidad | 15 de 15 registros ≤ 15 s (medición automatizada); 25 de 30 intentos con usuarios | ≥ 80 % | Cumple | PUX-01; MC-E4 |
| MP-02 | Autodescriptividad | 9 de 10 | ≥ 80 % | Cumple | MC-E4 |
| MP-03 | Satisfacción | SUS de 76,3 | ≥ 70 | Cumple | MC-E4 |
| MP-04 | Inclusividad | 0 violaciones críticas o graves (automatizado) | 0 | Cumple | PA-ACC-01, PS-07, PS-08 |
| MP-05 | Comportamiento temporal | p95 36,5 ms | ≤ 2 s | Cumple | PC-01 |
| MP-06 | Capacidad | 0 % de errores | < 1 % | Cumple | PC-01 |
| MP-07 | Comportamiento temporal | p95 196 ms | ≤ 2 s | Cumple | PC-02 |
| MP-08 | Comportamiento temporal | p95 del registro 45,8 ms | ≤ 1 s | Cumple | PC-03 |
| MP-09 | Corrección | 100 % de las pruebas de normalización y orden pasan | 100 % | Cumple | PU-NOR, PU-ORD |
| MP-10 | Corrección (neutralidad) | 0 respuestas con promociones no distinguidas | 0 | Cumple | PI-COM-07, PS-08 |
| MP-11 | Integridad | 91,3 % | ≥ 90 % | Cumple | PA-ANO-01 |
| MP-12 | Integridad | 2,6 % | ≤ 5 % | Cumple | PA-ANO-01 |
| MP-13 | Confidencialidad | 0 coordenadas | 0 | Cumple | PA-PRV-01, PA-DAT-01 |
| MP-14 | Resistencia | 100 % (200 de 200 excesos) | 100 % | Cumple | PI-LIM-01, PC-03 |
| MP-15 | Seguridad (análisis estático) | 0 vulnerabilidades en dependencias de producción; 0 errores de ESLint | 0 | Cumple | `pnpm audit`, ESLint |
| MP-16 | Capacidad de prueba | Dominio 99,6 %; API 83,4 % | ≥ 90 % / ≥ 70 % | Cumple | Cobertura v8 |
| MP-17 | Modularidad | 0 violaciones | 0 | Cumple | dependency-cruiser en CI |
| MP-18 | Analizabilidad | Calificación A en fiabilidad, seguridad y mantenibilidad; duplicación 0,0 % (quality gate del pipeline, 2026-11-19) | A; < 3 % | Cumple | SonarQube (quality gate en CI, @sec:ampliacion) |
| MP-19 | Modificabilidad | 31,9 % de archivos del núcleo | ≤ 20 % | No cumple | AS2-E6 |
| MP-20 | Modificabilidad | Módulo comercial: sin registro de horas. Ampliación: 11,9 h reales frente a 49,9 estimadas (−76 %), por trabajo asistido por IA | ≤ 30 % | No medible (módulo comercial); no cumple (ampliación) | AS2-E6 |
| MP-21 | Tolerancia a fallos | 100 % | 100 % | Cumple | PS-04 |
| MP-22 | Recuperabilidad | 100 %, 0 duplicados | 100 % | Cumple | PS-03, PI-REP-02 |
| MP-23 | Instalabilidad | 1 comando, cerca de 1 min con imágenes base descargadas | ≤ 10 min | Cumple | AS2-E5 |
| MP-24 | Autenticidad | 0 eventos falsos aceptados | 0 | Cumple | PI-PAG-01 |
| MP-25 | Madurez | 0 periodos acreditados de más | 0 | Cumple | PI-PAG-02 |
| MP-26 | Tolerancia a fallos | 100 % | 100 % | Cumple | PI-PAG-03 |
| MP-27 | Confidencialidad | 0 datos de tarjeta o llaves | 0 | Cumple | PA-SEC-01, PI-SUS-01 |

## Métricas de los datos (ISO/IEC 25012) {#sec:datos}

Las métricas medibles sobre la base se calcularon con `tests/datos/rcd.sql` (PA-DAT-01) sobre los datos semilla recién cargados.

Tabla: Resultado de las métricas de calidad de datos {#tab:rcd}

| ID | Característica | Valor medido | Umbral | Resultado | Evidencia |
|:---:|---|---|:---:|:---:|---|
| RCD-01 | Credibilidad | 0,913 | ≥ 0,90 | Cumple | PA-ANO-01 |
| RCD-02 | Credibilidad | 0,026 | ≤ 0,05 | Cumple | PA-ANO-01 |
| RCD-03 | Credibilidad | 0 de 166 precios no confiables | 0 | Cumple | PA-DAT-01 |
| RCD-04 | Actualidad | 1,00 (306 de 306) | ≥ 0,80 | Cumple | PA-DAT-01 |
| RCD-05 | Actualidad | 29,8 s como máximo | ≤ 60 s | Cumple | PS-09 |
| RCD-06 | Exactitud | 1,00 | 1,00 | Cumple | PU-NOR-01 a PU-NOR-08 |
| RCD-07 | Consistencia | 0 duplicados no advertidos en el conjunto de prueba | ≤ 0,10 | Cumple | PU-DUP, PI-EST-01 |
| RCD-08 | Consistencia | 0 de 61 | ≤ 0,02 | Cumple | PA-DAT-01 |
| RCD-09 | Completitud | 1,00 (2 093 de 2 093) | 1,00 | Cumple | PA-DAT-01 |
| RCD-10 | Completitud | 0,92 (56 de 61) | ≥ 0,60 | Cumple | PA-DAT-01 |
| RCD-11 | Trazabilidad | 1,00 (984 de 984) | 1,00 | Cumple | PA-DAT-01 |
| RCD-12 | Trazabilidad | 100 % de las decisiones probadas quedan auditadas; la semilla no tiene casos resueltos | 1,00 | Cumple | PI-MOD-01 |
| RCD-13 | Confidencialidad | 0 columnas de coordenadas en tablas de personas; 0 coordenadas en bitácoras | 0 | Cumple | PA-DAT-01, PA-PRV-01 |
| RCD-14 | Comprensibilidad | 0,90 | ≥ 0,80 | Cumple | MC-E4 |

# Evaluación de la ampliación del corte 3 {#sec:ampliacion}

El anexo 1 de la guía agregó dos opciones al alcance del corte 3: la canasta comparada (A1) y la entrega continua con controles de calidad (B2). Sus escenarios del anexo, EC-07 y EC-12, se registran en el proyecto como **EC-17** y **EC-18**, porque los identificadores EC-07 a EC-16 ya estaban en uso (MC-E2). Ambos se refinaron antes de construir (`docs/ampliacion/analisis_impacto.md`).

## Reglas de la canasta desarrolladas con TDD

Tabla: Reglas de negocio de la canasta comparada (ADR-0034) {#tab:reglas-canasta}

| Regla | Descripción | Pruebas |
|---|---|---|
| RN-K01 | Entre 1 y 20 productos distintos; cantidades mayores que 0 y como máximo 100 | PU-CAN-01, PI-CAN-02 |
| RN-K02 | Cada línea vale la cantidad por el menor precio por unidad entre las presentaciones con precio vigente o con advertencia; el total es la suma de las líneas | PU-CAN-02, PU-CAN-03, PI-CAN-01 |
| RN-K03 | Los productos sin precio se listan como faltantes y no suman al total | PU-CAN-04, PU-CAN-09 (propiedad, 200 canastas aleatorias), PI-CAN-01 |
| RN-K04 | Orden por criterio declarado: más productos disponibles o menor total, con desempate total y estable | PU-CAN-06 a PU-CAN-08, PU-CAN-10, PI-CAN-03 |
| RN-K05 | Un establecimiento sin ningún producto de la canasta no aparece | PU-CAN-05 |

El ciclo quedó en el historial: `070a418` (prueba en rojo), `46ac773` (verde) y `0d2c4dc` (refactorización), con la salida de las pruebas en `docs/evidencias/tdd/15-canasta-*.txt`. Las diez pruebas unitarias se escribieron antes del código y fallaron porque el módulo no existía.

## Resultados frente a los escenarios de la ampliación

Tabla: Resultados de EC-17 y EC-18 (2026-11-19) {#tab:ampliacion-resultados}

| Escenario | Medida de la respuesta | Resultado | Estado | Instrumento |
|---|---|---|:---:|---|
| EC-17 | p95 ≤ 3 s con 200 usuarios y canastas de 20 productos; error < 1 % | p95 2,16 s; 0 % de errores en 23 645 peticiones | Cumple | PC-05 (k6) |
| EC-17 | En el 100 % de las respuestas, los faltantes no suman como cero | 23 611 de 23 611 respuestas correctas | Cumple | PC-05, PU-CAN-09 |
| EC-18 | El pipeline bloquea el 100 % de los cambios defectuosos | 3 de 3: prueba rota (pruebas), imagen vulnerable (Trivy), bug (quality gate) | Cumple | PR #12 a #14 |
| EC-18 | Un cambio válido llega a staging en ≤ 15 min sin pasos manuales | 7 min 7 s desde la integración hasta la prueba de humo aprobada | Cumple | `entrega.yml` |
| EC-18 | La reversión deja producción en la versión anterior (meta del equipo ≤ 5 min) | 17 s de despliegue; 47 s con la prueba de humo | Cumple | `revertir.yml` |

EC-17 cumple con poco margen: el p95 de 2,16 s está a 0,84 s del umbral. La medición se hizo en el equipo local con dos réplicas, igual que las demás pruebas de carga.

## Trazabilidad de la ampliación

Tabla: Trazabilidad de la ampliación (requisito, escenario, decisión y prueba) {#tab:traza-ampliacion}

| Requisito del anexo | Escenario | ADR | Pruebas y evidencia |
|---|---|---|---|
| A1: canasta de hasta 20 productos, con o sin cuenta | EC-17 | ADR-0033 | PU-CAN-01, PI-CAN-02, PS-10 |
| A1: total por establecimiento con precios normalizados por unidad | EC-17 | ADR-0034 | PU-CAN-02, PU-CAN-03, PI-CAN-01 |
| A1: faltantes señalados sin sumarse como cero | EC-17 | ADR-0034 | PU-CAN-04, PU-CAN-09, PC-05 |
| A1: orden por criterios declarados | EC-06, EC-17 | ADR-0013, ADR-0034 | PU-CAN-06 a PU-CAN-08, PS-10 |
| A1: reglas desarrolladas con TDD | — | — | `docs/evidencias/tdd/15-canasta-*` |
| B2: pipeline como código con pruebas, quality gate y escaneo de imágenes | EC-18 | ADR-0036 | `ci.yml`, PR #12 a #14 |
| B2: despliegue automático a staging con prueba de humo | EC-18 | ADR-0035 | `entrega.yml`, `tests/humo/humo.js` |
| B2: promoción manual y reversión documentada | EC-18 | ADR-0035 | `promover.yml`, `revertir.yml`, `docs/evidencias/entrega/` |
| B2: secretos fuera del repositorio | EC-18 | ADR-0035 | Secretos de GitHub Actions y `.env` en la máquina |

# Concluir la evaluación {#sec:concluir}

## Registro de incidencias

Las incidencias INC-01 a INC-05 se registraron en el corte 2 (MC-E3) y están cerradas. La @tab:incidencias registra las del corte 3.

Tabla: Incidencias del corte 3 y su tratamiento {#tab:incidencias}

| ID | Origen | Descripción | Severidad | Tratamiento | Estado |
|:---:|---|---|:---:|---|:---:|
| INC-06 | PS-09 (EC-02) | La caché de comparación se invalida solo en la réplica que atiende el cambio; la otra muestra el precio anterior hasta 29,8 s | Media | Dentro del umbral; mejora propuesta: invalidación compartida (MC-E6, MEJ-PD-01) | Abierta (aceptada) |
| INC-07 | AS2-E6 (EC-05) | El módulo comercial modificó 22 archivos del núcleo (31,9 %), por encima del 20 % | Media | Análisis de causas; puntos de extensión en la PWA (MEJ-PD-02) | Abierta (aceptada) |
| INC-08 | PS-08 | Un error 409 del reclamo mostraba solo el detalle («Si es tuyo…») sin el motivo («ya tiene un reclamo») | Baja | Se muestran el título y el detalle del problema | Cerrada |
| INC-09 | Revisión de ADR-0027 | La prueba de titularidad declarada se conservaba después de resolver el reclamo (minimización, Ley 1581) | Media | Ciclo TDD 13: se elimina al verificar o rechazar | Cerrada |
| INC-10 | Inventario de licencias | `react-leaflet` usa la licencia Hippocratic 2.1, que no es de código abierto aprobada por la OSI | Baja | Aceptable para uso académico; revisar antes de uso comercial (MEJ-PD-06) | Abierta (aceptada) |
| INC-11 | Evaluación de EC-05 | No se registraron horas reales: la desviación del esfuerzo no es medible | Media | Registro de horas por tarea (MEJ-PR-03) | Abierta |
| INC-12 | Pruebas de sistema | Las pruebas dejan cuentas, reclamos y reportes en la base de demostración | Baja | Reiniciar las semillas antes de cada demostración (guion SUST-02) | Cerrada (procedimiento) |
| INC-13 | Revisión del guion de demostración (RF-01) | La búsqueda no encuentra algunos errores de ortografía en palabras cortas («aseite» no devuelve «aceite»); sí tolera tildes, plurales, sinónimos y errores en palabras largas («panella») | Media | Pendiente: ajustar el umbral de similitud por longitud de la palabra o agregar una distancia de edición; se documenta la limitación | Abierta |
| INC-14 | PC-01 (EC-04) | La primera corrida de 10 min dio p95 1,55 s y p99 2,75 s, frente a 36,5 ms en la repetición. No se reprodujo: el recálculo del *worker* ocurrió en ambas corridas y una corrida sin ANALYZE dio 36 ms | Media | Se informan las tres corridas; EC-04 cumple en todas; se recomienda monitorear recursos durante las pruebas y repetirlas en un entorno separado | Abierta |
| INC-15 | Revisión de latencias anómalas (base de datos) | El *worker* no cargaba el módulo comercial: cada 15 minutos su recálculo por decaimiento reemplazaba los precios oficiales por los de la comunidad | Alta | Ciclo TDD 14: el *worker* carga el módulo comercial; PI-COM-09 arma su contexto tal como se despliega | Cerrada |
| INC-16 | Trivy (EC-18) | El primer escaneo de las imágenes encontró vulnerabilidades ALTAS y CRÍTICAS: en la API, por npm, corepack y las herramientas de desarrollo copiadas a la imagen; en la web, por una versión antigua de Caddy y paquetes de Alpine sin parches | Alta | Imagen de la API solo con dependencias de producción (764 MB → 338 MB), Caddy 2.11.9 y `apk upgrade`; dos hallazgos del binario oficial de Caddy sin versión corregida quedan como excepción con vencimiento (`.trivyignore.yaml`) | Cerrada (2 excepciones vigentes) |
| INC-17 | Primera entrega a staging (EC-18) | El script de despliegue falló al registrar las versiones porque aún no existía la versión anterior; staging quedó arriba sin prueba de humo y no se registró como candidata | Media | Corrección del script (PR #15); la entrega siguiente pasó completa | Cerrada |

## Juicio de la evaluación

De las 27 métricas del producto, 25 cumplen (MP-18 se volvió a medir con el quality gate de la ampliación), MP-19 no cumple y MP-20 no es medible para el módulo comercial; en la ampliación sí se midió y no cumple (−76 %), porque la estimación supuso trabajo sin asistencia (AS2-E6). MP-14 cumple, pero el escenario EC-12 queda parcial porque la degradación relativa del p95 supera el 10 %. De las 14 métricas de datos, las 14 cumplen. Todas las métricas de prioridad alta de credibilidad, actualidad, neutralidad, privacidad, pagos y desempeño cumplen, y los resultados que no cumplen tienen tratamiento en el plan de mejora (MC-E6). Por el criterio de la @sec:especificar, **el producto se considera aceptable** para su propósito académico, con dos observaciones: la modificabilidad de la interfaz (INC-07) y la falta de registro del esfuerzo (INC-11).

## Limitaciones

1. El generador de carga corre en la misma máquina que el sistema, lo que hace los tiempos optimistas frente a una red real.
2. La prueba con usuarios del corte 2 tuvo 10 participantes; ampliar la muestra queda en el plan de mejora.
3. SonarQube se ejecuta desde la ampliación como quality gate en cada *pull request* (ADR-0036); antes de eso, el análisis estático del corte 3 se apoyaba en ESLint, dependency-cruiser y `pnpm audit`.

# Anexo: reglas del módulo comercial implementado {#sec:anexo}

Estas reglas se especificaron e implementaron con el módulo comercial y completan la especificación del corte 1 (MC-E2).

Tabla: Reglas de negocio de precios oficiales y promociones {#tab:reglas-comercial}

| ID | Regla | ADR |
|:---:|---|:---:|
| RN-O01 | **Precio oficial como evidencia:** el precio que publica un comercio verificado entra al modelo de confianza con peso base 0,70 y reputación 1,0; se muestra como «Precio del comercio» y no admite votos ni denuncias de reporte. | ADR-0012 |
| RN-O02 | **Reportes superados:** al publicar o cambiar un precio oficial, los reportes comunitarios anteriores que no coinciden con él dejan de participar; los posteriores que difieren generan el conflicto del núcleo (advertencia). | ADR-0012 |
| RN-O03 | **Verificación:** un establecimiento admite un solo reclamo no rechazado; solo un perfil verificado por un moderador publica precios y promociones, y la prueba declarada se elimina al resolver el reclamo. | ADR-0027 |
| RN-C01 | **Descuento porcentual:** precio = redondeo(precio regular × (1 − p/100)), con 0 < p ≤ 90. | ADR-0025 |
| RN-C02 | **Precio especial:** valor fijo menor que el precio regular vigente del establecimiento. | ADR-0025 |
| RN-C03 | **Pague X lleve Y:** 1 ≤ X < Y ≤ 10; nunca participa en el orden de la comparación. | ADR-0025 |
| RN-C04 | **Vigencia de la promoción:** inicio ≤ fin, duración máxima de 60 días; activa solo entre inicio y fin, y vence sola. | ADR-0025 |
| RN-C12 | **Separación:** las promociones se presentan en un bloque aparte con la etiqueta «Promoción publicada por el comercio»; solo si el usuario activa los descuentos directos, el descuento porcentual y el precio especial ajustan el precio por unidad, con marca visible. | ADR-0025 |

Tabla: Trazabilidad del módulo comercial {#tab:traza-comercial}

| Requisito | Escenario | Decisión (ADR) | Pruebas |
|---|:---:|---|---|
| RF-C01, RN-O03 | — | ADR-0027, ADR-0024 | PI-COM-01, PI-COM-02, PS-08 |
| RF-C02, RF-C04, RN-O01, RN-O02 | EC-02 | ADR-0012, ADR-0024 | PU-OFI-01..06, PI-COM-04, PI-COM-05, PI-COM-09, PS-08, PS-09 |
| RF-C03, RN-C01..C04 | — | ADR-0025 | PU-PRO-01..08, PI-COM-06 |
| RF-C05, RN-C12 | EC-06 | ADR-0025, ADR-0013 | PI-COM-07, PS-08 |
| RF-C11, RN-C08 | — | ADR-0028, ADR-0029 | PI-COM-03, PI-COM-06, PI-COM-08 |

# Referencias {-}

1. ISO/IEC. (2024). *ISO/IEC 25040:2024 Systems and software engineering — Systems and software Quality Requirements and Evaluation (SQuaRE) — Quality evaluation framework*. ISO.
2. ISO/IEC. (2023). *ISO/IEC 25010:2023 Systems and software engineering — SQuaRE — Product quality model*. ISO.
3. ISO/IEC. (2008). *ISO/IEC 25012:2008 Software engineering — SQuaRE — Data quality model*. ISO.
4. Grafana Labs. *k6 documentation*. https://grafana.com/docs/k6/latest/
5. Deque Systems. *axe-core*. https://github.com/dequelabs/axe-core
