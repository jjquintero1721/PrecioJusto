---
titulo: Evaluación de la arquitectura y documento final
subtitulo: Evaluación basada en escenarios inspirada en ATAM, respuesta de la arquitectura al cambio (EC-05), decisiones que cambiaríamos y registro completo de ADR
codigo: AS2-E6
asignatura: Arquitectura de Software II
corte: "3"
version: "1.0"
fecha: 2026-11-03
salida: entregables/corte3/arquitectura/AS2_E6_Evaluacion_Arquitectura_Documento_Final.docx
historial:
  - version: "1.0"
    fecha: 2026-11-03
    descripcion: Versión inicial para el corte 3.
---

# Introducción

Este documento evalúa la arquitectura de PrecioJusto después de incorporar el módulo comercial y el modelo de ingresos. Corresponde al entregable 6 de Arquitectura de Software II y tiene cinco partes:

1. Una **evaluación basada en escenarios inspirada en ATAM** (@sec:atam): árbol de utilidad, análisis de los escenarios prioritarios, puntos de sensibilidad, *trade-offs*, riesgos y no riesgos.
2. El análisis de **cómo respondió la arquitectura al cambio** (EC-05), con lo estimado frente a lo real (@sec:ec05).
3. La **ampliación del corte 3** (canasta comparada y entrega continua): segunda medición de EC-05, esfuerzo y nuevos riesgos, puntos de sensibilidad y *trade-offs* (@sec:ampliacion).
4. Las **decisiones que el equipo cambiaría** y por qué (@sec:cambiariamos).
5. El **documento de arquitectura final** (@sec:final) y el **registro completo de ADR** (@sec:registro).

# Método de evaluación {#sec:metodo}

ATAM (Kazman, Klein y Clements, 2000) evalúa una arquitectura frente a escenarios de atributos de calidad para descubrir riesgos, puntos de sensibilidad y *trade-offs*. Se aplicó una versión reducida, adecuada a un equipo de dos personas:

Tabla: Pasos de ATAM y su aplicación en el proyecto {#tab:pasos}

| Paso de ATAM | Aplicación |
|---|---|
| 1–3. Presentar el método, los impulsores de negocio y la arquitectura | Impulsores y arquitectura de AS2-E1, actualizados con el módulo comercial (AS2-E4) |
| 4. Identificar los enfoques arquitectónicos | Catálogo de enfoques con su ADR (@tab:enfoques) |
| 5. Generar el árbol de utilidad | A partir de los 16 escenarios de MC-E2 con su importancia y dificultad (@fig:arbol) |
| 6. Analizar los enfoques | Los ocho escenarios de prioridad alta, con **medición real** del sistema integrado |
| 7–8. Lluvia de ideas y priorización con interesados; nuevo análisis | **No se hizo con interesados externos.** Los dos integrantes asumieron los roles de consumidor, comercio y moderador; es una limitación de la evaluación |
| 9. Presentar resultados | Este documento |

A diferencia de un ATAM clásico, que razona sobre la arquitectura antes de construirla, aquí cada escenario prioritario se **midió** sobre el sistema desplegado (pruebas de sistema, de carga y mediciones automatizadas), lo que permite contrastar el razonamiento con datos.

# Evaluación inspirada en ATAM {#sec:atam}

## Impulsores de negocio

PrecioJusto es una plataforma **informativa**: su valor depende de que los precios sean **creíbles** y **actuales**, de que la comparación sea **neutral** frente a los comercios y de que la plataforma pueda **evolucionar** con un módulo comercial que la sostenga (planes *freemium* para comercios, ADR-0028) sin comprometer esa neutralidad. Las restricciones son un equipo de dos personas, un semestre y una infraestructura modesta.

## Enfoques arquitectónicos

Tabla: Enfoques arquitectónicos y escenarios que atienden {#tab:enfoques}

| Enfoque | ADR | Escenarios |
|---|---|---|
| Monolito modular con fachadas y reglas de dependencia verificadas | ADR-0001, ADR-0004 | EC-05 |
| Proyección de lectura `precio_vigente` actualizada en la misma transacción + caché en memoria de 30 s | ADR-0002, ADR-0022 | EC-02, EC-04, EC-07 |
| Modelo de confianza con fuentes independientes, decaimiento y detección robusta de anomalías | ADR-0009, ADR-0010, ADR-0023 | EC-03 |
| Orden solo por criterios declarados; promociones aparte | ADR-0013, ADR-0025 | EC-06 |
| Ubicación efímera y redondeada; bitácoras sin cadena de consulta | ADR-0018 | EC-09 |
| Limitación de tasa por cuenta y por IP | ADR-0019 | EC-12 |
| Cola local con claves de idempotencia | ADR-0014 | EC-10 |
| Degradación elegante del mapa | ADR-0007 | EC-08 |
| Puertos de extensión del núcleo para módulos opcionales | ADR-0024 | EC-05 |
| Pagos detrás de un puerto, eventos firmados e idempotentes | ADR-0030, ADR-0031, ADR-0032 | EC-14, EC-15, EC-16 |

## Árbol de utilidad

Cada hoja lleva entre paréntesis su importancia para el negocio y su dificultad técnica (A alta, M media, B baja), tomadas de la priorización de MC-E2. Las hojas resaltadas son las de prioridad alta.

![Árbol de utilidad de PrecioJusto {#fig:arbol}](../../diagramas/render/atam-arbol-utilidad.png)

## Análisis de los escenarios prioritarios {#sec:analisis}

Tabla: Análisis de los escenarios prioritarios con su medición {#tab:analisis}

| Escenario | Decisiones | Medición en el sistema integrado | Resultado |
|---|---|---|:---:|
| EC-03 Credibilidad | Confianza con independencia de fuentes, MAD robusta, banda SIPSA, corroboración calificada (ADR-0023) | Detección 91,3 %, falsos positivos 2,6 %, 0 de 160 ataques coordinados vigentes (PA-ANO-01) | Cumple |
| EC-04 Comparación con 500 usuarios | Proyección indexada, caché de 30 s, 2 réplicas | p95 36,5 ms, errores 0 %, 10 min sostenidos (PC-01; tres corridas: 1,55 s, 36,5 ms y 34,9 ms). Sin caché: p95 48,4 ms | Cumple |
| EC-05 Evolución | Puertos de extensión, módulos opcionales | 22 archivos del núcleo modificados (31,9 %) frente a 13 previstos; sin rediseño estructural (@sec:ec05) | Parcial |
| EC-02 Actualidad del precio oficial | Recalcular la proyección en la transacción del cambio; vaciar la caché local | Mediana 27,2 s, máximo 29,8 s en 20 cambios (PS-09) | Cumple |
| EC-06 Neutralidad | Criterio declarado, promociones aparte, descuentos solo a pedido | Invariancia del orden con y sin promociones (PI-COM-07, PS-06, PS-08) | Cumple |
| EC-09 Privacidad de ubicación | Coordenadas efímeras y redondeadas | 0 coordenadas en base y bitácoras (PA-PRV-01); 0 columnas de coordenadas en tablas de personas (PA-DAT-01) | Cumple |
| EC-14 y EC-15 Pagos | Firma, monto, referencia única, registro de eventos | 100 % de eventos falsos rechazados; ningún pago aplicado dos veces (PI-PAG-01, PI-PAG-02) | Cumple |
| EC-01 Registro rápido | PWA ligera, cola local | 15 de 15 registros ≤ 15 s con red limitada (PUX-01, medición automatizada) | Cumple |

## Puntos de sensibilidad {#sec:sensibilidad}

Un punto de sensibilidad es una decisión cuyo valor afecta de forma marcada la respuesta de un atributo.

Tabla: Puntos de sensibilidad {#tab:sensibilidad}

| ID | Decisión | Atributo afectado | Evidencia |
|:---:|---|---|---|
| SEN-01 | Vida de la caché de comparación (30 s) por réplica | Actualidad (EC-02) y desempeño (EC-04) | Con caché, la otra réplica muestra el valor anterior hasta 29,8 s; sin caché la propagación es inmediata (0 s) y el p95 de EC-04 solo sube de 36,5 ms a 48,4 ms |
| SEN-02 | Peso base de la evidencia oficial (0,70) | Credibilidad y equidad entre comercios | Con un peso mayor, un comercio impondría su precio aunque la comunidad lo contradiga; con uno menor, su cambio no sería visible de inmediato (PU-OFI-01 a PU-OFI-06) |
| SEN-03 | Umbral de anomalía (desviación robusta 3,5) y tolerancia del 25 % frente al precio establecido | Credibilidad (detección frente a falsos positivos) | v1 detectó 85,9 % y fue reemplazada; v2 llega a 91,3 % con 2,6 % de falsos positivos |
| SEN-04 | Límite de 20 reportes cada 10 minutos por cuenta | Seguridad (EC-12) y facilidad de aporte | Rechazo del 100 % de los excesos (100 % (200 de 200 excesos)) |
| SEN-05 | Granularidad de los puertos de extensión | Modificabilidad (EC-05) | Los puertos evitaron tocar el algoritmo de confianza y la consulta, pero la PWA, sin puertos, concentró 7 de los 22 archivos modificados |

## *Trade-offs* {#sec:tradeoffs}

Tabla: *Trade-offs* identificados {#tab:tradeoffs}

| ID | Decisión | Favorece | Perjudica | Postura |
|:---:|---|---|---|---|
| TO-01 | Caché en memoria por réplica | Desempeño (EC-04) y simplicidad (sin servidor de caché) | Actualidad entre réplicas (EC-02) | A esta escala la caché ahorra unos 12 ms de p95 y cuesta hasta 30 s de actualidad: conviene reducir su vida o invalidarla en todas las réplicas |
| TO-02 | Proyección de lectura sincrónica | Actualidad inmediata en la réplica que atiende (EC-02) | Latencia de la escritura (recalcular el par en la transacción) | Aceptable: las escrituras son pocas frente a las lecturas |
| TO-03 | Monolito modular frente a microservicios | Costo operativo, consistencia transaccional, velocidad de un equipo pequeño | Escalado independiente de los módulos | Correcto para el contexto (ADR-0001) |
| TO-04 | Promociones fuera del orden por defecto | Neutralidad (EC-06) | Visibilidad del ahorro real para el consumidor | Resuelto con la opción explícita de descuentos directos (ADR-0025) |
| TO-05 | Pasarela de demostración compatible con Wompi | Demostración completa sin registrar un negocio ficticio | Ninguna prueba contra el entorno real del proveedor | Aceptable en el contexto académico (ADR-0032) |

## Riesgos y no riesgos {#sec:riesgos}

Tabla: Riesgos arquitectónicos {#tab:riesgos}

| ID | Riesgo | Escenarios | Tratamiento propuesto |
|:---:|---|---|---|
| RA-01 | La invalidación de la caché es local: con más réplicas, o con una vida de caché mayor, la propagación crece y puede superar el umbral de EC-02 | EC-02 | Canal compartido de invalidación (LISTEN/NOTIFY de PostgreSQL) |
| RA-02 | La PWA no tiene puntos de extensión: cada módulo nuevo modifica el enrutador, la navegación y vistas existentes | EC-05 | Registro de vistas y secciones por módulo |
| RA-03 | El *worker* concentra tareas de módulos distintos | EC-05 | Registro de tareas por módulo |
| RA-04 | El generador de carga y el sistema comparten la máquina; los resultados de EC-04 y EC-07 son optimistas frente a una red real | EC-04, EC-07 | Repetir en un entorno separado antes de producción |
| RA-06 | La API y el *worker* componen los módulos por separado: un módulo opcional que la API carga y el *worker* no deja al *worker* con un comportamiento distinto. Ocurrió con el módulo comercial: el recálculo por decaimiento descartaba los precios oficiales cada 15 minutos | EC-02, EC-03 | Corregido (PI-COM-09); proponer una lista única de módulos opcionales compartida por ambos procesos |
| RA-05 | El límite general por IP (120 por minuto) puede bloquear a usuarios detrás de la misma NAT de un operador móvil | EC-04, EC-12 | Medir con tráfico real; preferir límites por cuenta |

Tabla: No riesgos (decisiones que se comportaron como se esperaba) {#tab:noriesgos}

| ID | Decisión | Evidencia |
|:---:|---|---|
| NR-01 | Proyección de lectura indexada con PostGIS | EC-04 y EC-07 con p95 muy por debajo de 2 s |
| NR-02 | Regla de dependencias del núcleo hacia los módulos opcionales | Se verificó en cada integración; ningún módulo del núcleo importa `comercial` ni `suscripciones` |
| NR-03 | Ubicación efímera | 0 coordenadas persistidas (PA-PRV-01, PA-DAT-01) |
| NR-04 | Pagos con firma e idempotencia | EC-14 y EC-15 cumplen con eventos repetidos y falsificados |
| NR-05 | Neutralidad del orden | Invariancia verificada por pruebas de propiedades, integración y sistema |

# Respuesta de la arquitectura al cambio (EC-05) {#sec:ec05}

## Qué exigía el escenario

EC-05 pide incorporar el módulo comercial **sin rediseño estructural**, con **≤ 20 % de los archivos del núcleo modificados** (≤ 13 de 69) y una **desviación del esfuerzo ≤ 30 %**. AS2-E4 predijo 13 archivos para el módulo comercial y 2 más por los planes para comercios. La línea base es la etiqueta `fin-rediseno-web`.

## Lo que pasó

Tabla: Archivos del núcleo modificados, previstos frente a reales {#tab:ec05}

| Cambio | Rango de Git | Previstos | Reales | % de 69 | Archivos nuevos | Líneas (+/−) en `src` |
|---|---|:---:|:---:|:---:|:---:|---|
| Modelo de ingresos y checkout | `fin-rediseno-web..lote-5` | 2 (+ 5 compartidos) | 11 | 15,9 % | 18 | +7 729 / −5 |
| Módulo comercial | `lote-5..lote-7` | 13 | 22 | 31,9 % | 11 | +5 054 / −58 |
| Total | `fin-rediseno-web..lote-7` | 15 | 24 | 34,8 % | 29 | +12 775 / −55 |

Los 22 archivos del núcleo que modificó el módulo comercial se agrupan así:

Tabla: Archivos del núcleo modificados por el módulo comercial, por causa {#tab:causas}

| Causa | Archivos | ¿Previsto? |
|---|---|:---:|
| Puertos de extensión y su uso (dominio, proyector, comparación, fachadas) | `confianza.ts`, `index.ts` del dominio, `proyector.ts`, `precios/index.ts`, `comparacion.servicio.ts`, `comparacion/index.ts` | Sí |
| Registro del módulo, esquema, contrato y API documentada | `app.modulo.ts`, `esquema.ts`, `contracts/index.ts`, `documento.ts` | Sí |
| Tercer puerto para decidir reclamos desde la moderación | `moderacion/index.ts`, `moderacion.servicio.ts` | Parcial (se previó un cambio en moderación) |
| Tipo de origen `oficial` en la lectura | `lectura-precios.ts` | No |
| Registro con tipo de cuenta comercio | `identidad.servicio.ts` | No |
| Datos de demostración | `sembrar.ts` | No |
| PWA: navegación, rutas, comparación, cuenta, inicio, moderación y estilos | `App.tsx`, `rutas.ts`, `Comparar.tsx`, `Cuenta.tsx`, `Inicio.tsx`, `Moderacion.tsx`, `estilos.css` | Parcial (se previeron 2) |

## Interpretación

- **Sin rediseño estructural: cumple.** No se reorganizó ningún módulo, no se invirtió ninguna dependencia y el algoritmo de confianza no cambió de forma: solo se agregó un tipo de evidencia. Los puertos funcionaron donde existían (API).
- **Umbral de archivos: no cumple.** El 31,9 % supera el 20 %. Dos causas explican la diferencia: la **PWA no tiene puntos de extensión** (7 archivos frente a 2 previstos) y el análisis no contó cambios pequeños pero inevitables (tipo de origen, registro con tipo de cuenta, datos de demostración). Excluyendo la PWA y las semillas, el núcleo de la API y el dominio tuvieron 14 archivos modificados, cerca de los 11 previstos para esas capas.
- **Desviación del esfuerzo: no medible con evidencia objetiva.** La estimación fue de 60,8 horas-persona para el módulo comercial y 54,8 para los planes (AS2-E4). El equipo no registró horas por tarea, y las fechas de los commits no sirven como sustituto: reflejan cuándo se integró el trabajo y no cuánto duró. Además, parte del desarrollo se hizo con un asistente de IA (declarado en `docs/AI_USAGE.md`), lo que impide comparar esas horas con una estimación hecha para trabajo sin asistencia. La @tab:horas queda para que cada integrante registre sus horas; la mejora correspondiente está en MC-E6 (MEJ-PR-03).

Tabla: Esfuerzo estimado y real por bloque (horas-persona) {#tab:horas}

| Bloque | Estimado (PERT) | Intervalo al 90 % | Real (registrado por el equipo) | Desviación |
|---|:---:|:---:|:---:|:---:|
| Módulo comercial (T1–T10) | 60,8 | 56,4–65,2 | [por registrar] | [por calcular] |
| Planes para comercios (T11–T21) | 54,8 | 50,9–58,7 | [por registrar] | [por calcular] |

**Conclusión sobre EC-05: parcialmente cumplido.** La arquitectura absorbió el cambio sin rediseño, que era el objetivo de fondo, pero la métrica de archivos mostró un punto débil real (la PWA) que el análisis de impacto subestimó.

# La ampliación: segunda respuesta al cambio {#sec:ampliacion}

El anexo 1 de la guía introdujo un segundo cambio de alcance, con un plazo de dos semanas, para medir de nuevo la capacidad de evolución (EC-05). El equipo eligió la canasta comparada (A1) y la entrega continua con controles de calidad (B2). El análisis de impacto, la estimación y los ADR-0033 a ADR-0036 quedaron en el repositorio antes del primer commit de implementación (`docs/ampliacion/analisis_impacto.md`).

## Segunda medición de EC-05

Tabla: Archivos del núcleo modificados por la ampliación, previstos frente a reales {#tab:ec05-ampliacion}

| Cambio | Previstos | Reales | % de 69 | Archivos nuevos |
|---|:---:|:---:|:---:|:---:|
| Módulo comercial y planes (corte 3) | 15 | 22 | 31,9 % | — |
| Canasta comparada (ampliación) | 6 | 7 | 10,1 % | 7 |

Los siete archivos modificados son los puntos de registro: la exportación del dominio y de los contratos, la lectura de la proyección (para leer varios productos en una consulta), el registro de módulos de la API, el registro de rutas del contrato OpenAPI (el único no previsto), y la ruta y la navegación de la PWA. La diferencia con el módulo comercial muestra dos cosas. La primera, que la canasta solo **lee** la proyección, mientras que el módulo comercial cambiaba el cálculo de la confianza. La segunda, que la debilidad detectada en el corte 3 sigue presente: la PWA no tiene puntos de extensión y cada vista nueva modifica `rutas.ts` y `App.tsx` (MEJ-PD-02). La opción B2 no modificó código del núcleo: solo `compose.yaml`, el Dockerfile y los flujos de GitHub Actions.

Tabla: Esfuerzo estimado y real de la ampliación (horas-persona) {#tab:horas-ampliacion}

| Bloque | Estimado (PERT) | Real (registrado por el equipo) | Desviación |
|---|:---:|:---:|:---:|
| A1. Canasta comparada | 23,7 | 0,8 | −96,6 % |
| B2. Entrega continua | 18,0 | 1,2 | −93,3 % |
| Análisis y documentación | 8,2 | 0,9 | −89,0 % |
| Revisión, validación y decisiones del equipo | — | 9,0 | — |
| **Total** | **49,9** | **11,9** | **−76,2 %** |

El esfuerzo real fue de 11,9 horas-persona frente a 49,9 estimadas: una desviación de −76 %, fuera del ±30 % de MP-20. La construcción, las pruebas y la documentación se hicieron con un asistente de IA (declarado en `docs/AI_USAGE.md`) y tomaron 2,9 h, medidas con las marcas de tiempo de los commits y de GitHub Actions; el equipo dedicó unas 9 h a revisar, validar y decidir, según su propia estimación al cierre. La causa es la misma que se anticipó para el módulo comercial: la estimación PERT supuso trabajo sin asistencia. La lección es que, con asistencia, la construcción casi desaparece (5,8 % de lo estimado) y la revisión humana pasa a ser el 76 % del esfuerzo, por lo que debe estimarse por separado. Al cierre se calibró una estimación para el próximo cambio: construcción asistida alrededor del 6 % del PERT sin asistencia y revisión del equipo alrededor del 18 %, con un margen de ±50 % (`docs/ampliacion/analisis_impacto.md`, MEJ-PR-04).

## Sensibilidad, *trade-offs* y riesgos introducidos por la ampliación

Tabla: Puntos de sensibilidad, *trade-offs* y riesgos de la ampliación {#tab:ampliacion-riesgos}

| Tipo | Descripción | Escenarios | Tratamiento |
|---|---|---|---|
| Sensibilidad | El tiempo de la canasta crece con el número de productos por el número de establecimientos: con 20 productos y 30 establecimientos el p95 fue 2,16 s, cerca del umbral de 3 s | EC-17, EC-04 | Si el catálogo o la ciudad crecen, precalcular por producto y establecimiento (no por canasta), como prevé ADR-0033 |
| *Trade-off* | Calcular la canasta en cada consulta da la misma actualidad que la comparación (EC-02) a cambio de más trabajo por consulta | EC-02, EC-17 | Caché de 30 s con la canasta ordenada como clave |
| *Trade-off* | Guardar la canasta solo en el dispositivo evita el perfilamiento, pero la lista no se sincroniza entre dispositivos | EC-09 | Aceptado: privacidad por diseño (ADR-0033) |
| *Trade-off* | Staging en la misma máquina que producción: costo adicional nulo a cambio de compartir CPU y memoria | EC-18, EC-04 | Staging con una réplica, sin exposición pública y solo con la prueba de humo |
| *Trade-off* | SonarQube efímero: el código no sale del proyecto, pero el quality gate evalúa todo el código en cada análisis y no recuerda revisiones manuales | EC-18 | Aceptado; si aparecen *security hotspots*, revisarlos en el código |
| Riesgo | Una reversión no deshace migraciones de la base de datos | EC-18 | Migraciones solo aditivas (ADR-0035) |
| Riesgo | Dos vulnerabilidades del binario oficial de Caddy no tienen versión corregida | EC-18 | Excepción con justificación y vencimiento el 2026-12-31 (`.trivyignore.yaml`) |
| No riesgo | El primer despliegue de staging falló por un error del script, no de la arquitectura: el pipeline detuvo la entrega antes de la prueba de humo, como debía | EC-18 | Corregido en el script de despliegue |

# Decisiones que cambiaríamos {#sec:cambiariamos}

Tabla: Decisiones que el equipo cambiaría {#tab:cambiariamos}

| Decisión original | Qué haríamos ahora | Por qué |
|---|---|---|
| Caché en memoria de 30 s invalidada solo en la réplica local (ADR-0022) | Vida de caché de pocos segundos o invalidación compartida con LISTEN/NOTIFY de PostgreSQL | PS-09 y PC-01b mostraron que la caché aporta poco desempeño a esta escala y cuesta hasta 30 s de actualidad (RA-01) |
| PWA con rutas y navegación fijas | Registro de vistas, enlaces de navegación y secciones por módulo, igual que los puertos de la API | Habría evitado la mayor parte del exceso de EC-05 (RA-02) |
| Puertos de extensión previstos solo en precios y comparación (ADR-0024) | Prever también el puerto de decisiones de moderación y el registro de tareas del *worker* desde el análisis de impacto | Ambos aparecieron durante la construcción |
| Métrica de EC-05 en número de archivos | Medir también líneas modificadas en archivos existentes y cambios en interfaces públicas | Un cambio de una línea cuenta igual que una reescritura; la métrica sola no distingue el impacto |
| Composición de módulos separada en la API y en el *worker* | Un registro único de módulos opcionales usado por todos los procesos | Evita defectos como el de RA-06 |
| Sin registro de horas | Registrar horas por tarea desde el primer día | Sin horas, la mitad de EC-05 no se puede evaluar |

Las decisiones que el equipo **mantendría** son el monolito modular (ADR-0001), la proyección de lectura (ADR-0002), el modelo de confianza v2 (ADR-0023), la neutralidad con promociones aparte (ADR-0013 y ADR-0025) y la privacidad de la ubicación (ADR-0018): todas se verificaron con mediciones.

# Documento de arquitectura final {#sec:final}

La arquitectura final conserva las vistas de AS2-E1 y les agrega el módulo comercial, el de suscripciones y los tres puertos de extensión. Esta sección resume el estado final; el detalle de cada vista inicial está en AS2-E1 y el del cambio en AS2-E4.

## Contexto y contenedores

![Contexto del sistema {#fig:contexto-final}](../../diagramas/render/c4-contexto.png)

![Contenedores {#fig:contenedores-final}](../../diagramas/render/c4-contenedores.png)

## Componentes

![Componentes de la API en la arquitectura final {#fig:componentes-final}](../../diagramas/render/final-componentes.png)

## Datos

El modelo del núcleo (AS2-E1) se amplió con las tablas del módulo comercial (`perfil_comercio`, `precio_oficial`, `promocion`) y de suscripciones (`suscripcion`, `pago`, `evento_pago`, `metodo_pago`). El núcleo no lee las tablas de los módulos opcionales; las consulta solo a través de los adaptadores registrados en sus puertos.

![Entidades del módulo comercial y de las suscripciones {#fig:datos-final}](../../diagramas/render/v2-modelo-datos-comercial.png)

## Comportamiento

![Publicación de un precio oficial, con la propagación medida {#fig:secuencia-final}](../../diagramas/render/final-secuencia-precio-oficial.png)

## Despliegue

![Despliegue en Azure {#fig:despliegue-final}](../../diagramas/render/despliegue-azure.png)

## Cobertura de los escenarios

Tabla: Estado final de los escenarios de calidad {#tab:escenarios}

| Escenario | Resultado | Evidencia |
|---|:---:|---|
| EC-01 | Cumple | PUX-01: 15 de 15 registros ≤ 15 s (medición automatizada) |
| EC-02 | Cumple | PS-09: máximo 29,8 s ≤ 60 s |
| EC-03 | Cumple | PA-ANO-01: 91,3 % de detección, 2,6 % de falsos positivos |
| EC-04 | Cumple | PC-01: p95 36,5 ms, errores 0 % (peor corrida: 1,55 s) |
| EC-05 | Parcial | 31,9 % de archivos del núcleo; sin rediseño estructural |
| EC-06 | Cumple | PS-06, PI-COM-07, PS-08 |
| EC-07 | Cumple | PC-02: p95 196 ms, errores 0 % |
| EC-08 | Cumple | PS-04 |
| EC-09 | Cumple | PA-PRV-01, PA-DAT-01 |
| EC-10 | Cumple | PS-03, PI-REP-02 |
| EC-11 | Cumple | PI-COR-01 (marca inmediata); la respuesta en 48 h depende del equipo de moderación |
| EC-12 | Parcial | PC-03: 100 % de los excesos rechazados con 429; el p95 de la consulta pasó de 33,2 a 40,1 ms (+20,6 %, umbral 10 %) |
| EC-13 | Cumple | PA-ACC-01 y PS-07/PS-08: 0 violaciones críticas o graves (automatizado) |
| EC-14 | Cumple | PI-PAG-01 |
| EC-15 | Cumple | PI-PAG-02 |
| EC-16 | Cumple | PI-PAG-03 |
| EC-17 | Cumple | PC-05: p95 2,16 s con 200 usuarios y canastas de 20 productos; 100 % de respuestas correctas |
| EC-18 | Cumple | 3 de 3 cambios defectuosos bloqueados; staging en 7 min 7 s; reversión en 17 s |

# Registro completo de decisiones arquitectónicas {#sec:registro}

El registro contiene las 36 decisiones del proyecto en formato MADR, en orden. Las que fueron reemplazadas conservan su texto y la referencia a la decisión que las reemplaza.

<!-- incluir: ../../adr nivel=1 -->

# Referencias {-}

1. Kazman, R., Klein, M. y Clements, P. (2000). *ATAM: Method for Architecture Evaluation* (CMU/SEI-2000-TR-004). Software Engineering Institute, Carnegie Mellon University.
2. Bass, L., Clements, P. y Kazman, R. (2021). *Software architecture in practice* (4.ª ed.). Addison-Wesley.
3. Brown, S. (2018). *The C4 model for visualising software architecture*. https://c4model.com
4. Nygard, M. (2011). *Documenting architecture decisions*. https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions
5. MADR. *Markdown Architectural Decision Records*. https://adr.github.io/madr/
