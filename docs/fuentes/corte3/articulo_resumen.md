---
titulo: "PrecioJusto: diseño, evolución y evaluación de una plataforma colaborativa de comparación de precios"
subtitulo: Documento resumen tipo artículo del Seminario Nuclear 4
codigo: ART-01
asignatura: Arquitectura de Software II y Modelos de Calidad
corte: "3"
version: "1.0"
fecha: 2026-11-03
salida: entregables/corte3/ambas/Articulo_Resumen.docx
historial:
  - version: "1.0"
    fecha: 2026-11-03
    descripcion: Versión inicial para la sustentación del corte 3.
---

# Resumen {-}

PrecioJusto es una plataforma informativa para comparar precios de productos de consumo masivo entre tiendas de barrio, minimercados y supermercados de Armenia (Quindío), alimentada por reportes de la comunidad, precios oficiales de comercios verificados y referencias mayoristas públicas. Este artículo presenta las decisiones de arquitectura más relevantes —un monolito modular con proyección de lectura, un modelo de confianza para datos colaborativos, reglas de neutralidad de la comparación y puertos de extensión para módulos opcionales— y su evaluación frente a 16 escenarios de calidad medibles. La evaluación siguió el proceso de ISO/IEC 25040 para el producto, ISO/IEC 25012 para los datos y una evaluación de arquitectura inspirada en ATAM. Con 500 usuarios concurrentes, la comparación respondió con un p95 de 36,5 ms; el detector de reportes falsos alcanzó 91,3 % de detección con 2,6 % de falsos positivos; y un cambio de precio oficial dejó de mostrar el valor anterior en 29,8 s como máximo. El módulo comercial se incorporó sin rediseño estructural, aunque modificó el 31,9 % de los archivos del núcleo, por encima del 20 % previsto, sobre todo por la falta de puntos de extensión en la interfaz. El trabajo muestra que la medición sistemática de escenarios permite detectar y explicar tanto los aciertos como los límites de una arquitectura.

**Palabras clave:** arquitectura de software, calidad de datos, ATAM, ISO/IEC 25040, datos colaborativos, monolito modular.

# Introducción {#sec:introduccion}

En Colombia el precio de un mismo producto puede variar de forma notable entre establecimientos cercanos, y el consumidor no tiene una forma sencilla de saberlo antes de desplazarse. Las tiendas de barrio, que concentran buena parte de las compras de los hogares, rara vez publican sus precios en línea. Una plataforma colaborativa puede llenar ese vacío si resuelve tres problemas: que los precios reportados por la comunidad sean **creíbles**, que estén **actualizados** y que la comparación sea **neutral** frente a los comercios.

El proyecto del Seminario Nuclear 4 (Ingeniería de Software, II-2026) pidió diseñar, construir, hacer evolucionar y evaluar una plataforma así, integrando las asignaturas de Arquitectura de Software II y Modelos de Calidad. Este documento resume el trabajo: la @sec:requisitos presenta los requisitos y escenarios; la @sec:arquitectura, las decisiones de arquitectura; la @sec:evolucion, la incorporación del módulo comercial; la @sec:evaluacion, la evaluación; y la @sec:conclusiones, las conclusiones y lecciones aprendidas.

# Requisitos y escenarios de calidad {#sec:requisitos}

El trabajo de campo (entrevistas, encuesta y comparación con soluciones existentes) orientó la especificación. Se definieron 16 escenarios de calidad con estímulo, entorno, respuesta y una medida con umbral numérico (@tab:escenarios-art). La priorización por importancia para el negocio y dificultad técnica ubicó primero la credibilidad de los datos (EC-03), el desempeño de la comparación (EC-04), la evolución con el módulo comercial (EC-05) y la actualidad del precio oficial (EC-02).

Tabla: Escenarios de calidad prioritarios {#tab:escenarios-art}

| Escenario | Atributo | Medida y umbral |
|---|---|---|
| EC-03 | Credibilidad de los datos | Detección de reportes anómalos ≥ 90 % con falsos positivos ≤ 5 % |
| EC-04 | Eficiencia de desempeño | p95 ≤ 2 s y errores < 1 % con 500 usuarios durante 10 min |
| EC-05 | Mantenibilidad | Módulo comercial sin rediseño; ≤ 20 % de archivos del núcleo modificados |
| EC-02 | Actualidad | Un cambio de precio oficial visible en ≤ 60 s |
| EC-06 | Adecuación funcional | Orden solo por criterios declarados; promociones distinguibles en el 100 % |
| EC-09 | Confidencialidad | 0 coordenadas de usuarios persistidas |

# Decisiones de arquitectura {#sec:arquitectura}

## Monolito modular con proyección de lectura

Se compararon tres alternativas con criterios ponderados: monolito modular, microservicios orientados a eventos y *backend* como servicio. Se eligió el **monolito modular** (ADR-0001): un equipo de dos personas, un dominio pequeño y la necesidad de consistencia transaccional entre un reporte y el precio publicado no justificaban el costo operativo de los microservicios. La separación se garantiza con módulos que se comunican por fachadas y con reglas de dependencia verificadas en cada integración continua.

Las lecturas son mucho más frecuentes que las escrituras. Por eso el precio publicado de cada par producto–establecimiento se guarda en una **proyección de lectura** indexada con PostGIS, que se recalcula en la misma transacción de cada aporte (ADR-0002), con una caché en memoria de 30 s.

## Confianza en datos colaborativos

Cada precio se calcula a partir de sus evidencias: reportes, confirmaciones y refutaciones de la comunidad, y precios oficiales de comercios verificados. El modelo (ADR-0009, reemplazado por ADR-0023) combina el peso de la reputación de cada fuente, la independencia entre fuentes (cuentas de la misma red cuentan como una), el decaimiento temporal según la vida media de cada tipo de producto y una detección robusta de anomalías basada en la mediana y la desviación absoluta mediana, con una banda de referencia del SIPSA del DANE cuando hay pocos datos. La primera versión no cumplió EC-03 (85,9 % de detección); la segunda, construida con TDD, sí.

## Neutralidad y privacidad por diseño

El orden de la comparación depende solo del criterio que elige el usuario —precio por unidad de medida, distancia o precio más desplazamiento— y siempre se declara (ADR-0013). Las promociones de los comercios viajan en un bloque aparte, etiquetadas, y solo afectan el precio por unidad si el usuario lo pide (ADR-0025). La ubicación del usuario se redondea a unos 110 m y se descarta al responder; las bitácoras no guardan la cadena de consulta (ADR-0018).

## Puertos de extensión

Para que el módulo comercial no obligara a rediseñar el núcleo, se definieron **puertos de extensión** (ADR-0024): registros del núcleo con una implementación vacía por defecto que los módulos opcionales completan al cargarse. El módulo comercial aporta los precios oficiales como evidencias y las promociones vigentes; durante la construcción se agregó un tercer puerto para que la moderación decidiera los reclamos de establecimientos sin conocer el módulo comercial (@fig:componentes-art).

![Componentes de la API en la arquitectura final {#fig:componentes-art}](../../diagramas/render/final-componentes.png)

# Evolución: el módulo comercial {#sec:evolucion}

Antes de escribir código se hizo un análisis de impacto con estimación PERT: 60,8 horas-persona para el módulo comercial y 13 archivos del núcleo modificados. El módulo permite a un comercio reclamar su establecimiento (verificado por un moderador), publicar precios oficiales de forma individual o por archivo y crear promociones de descuento porcentual, precio especial o «pague X lleve Y». El modelo de ingresos (planes *freemium* para comercios, sin influencia en el orden) se agregó como un segundo módulo opcional con su propio puerto de pagos.

La evaluación del corte 3 encontró además un defecto de integración: el proceso de tareas periódicas no cargaba el módulo comercial, por lo que su recálculo por decaimiento descartaba los precios oficiales. Se corrigió con una prueba que arma el contexto del proceso de tareas tal como se despliega.

## Ampliación del corte 3: canasta comparada y entrega continua

El anexo 1 de la guía agregó un segundo cambio de alcance con un plazo de dos semanas. El equipo eligió la **canasta comparada**, en la que el consumidor arma una lista de hasta 20 productos y ve en qué establecimiento le sale más económica la compra completa, y la **entrega continua con controles de calidad**. El análisis de impacto y los ADR-0033 a ADR-0036 se registraron antes del primer commit de implementación.

La decisión más relevante fue **calcular la canasta en cada consulta sobre la proyección de lectura y guardarla solo en el dispositivo** (ADR-0033), en lugar de precalcular totales o guardar las canastas en el servidor. Así la canasta tiene la misma actualidad que la comparación (EC-02), no crea un registro de los hábitos de compra de cada persona y su cálculo es una función pura desarrollada con TDD. Los productos sin precio se listan como faltantes y nunca suman como cero (ADR-0034). La evaluación la confirmó con un margen estrecho: p95 de 2,16 s con 200 usuarios y canastas de 20 productos, frente a un umbral de 3 s, y el 100 % de las respuestas correctas. La canasta modificó 7 archivos del núcleo (10,1 %), frente a los 22 del módulo comercial, porque solo lee la proyección; los dos archivos de la interfaz confirman la falta de puntos de extensión en la PWA.

La entrega continua agregó un quality gate de SonarQube y el escaneo de imágenes con Trivy en cada *pull request*, el despliegue automático a un entorno de staging con prueba de humo, y la promoción manual y la reversión en producción (ADR-0035 y ADR-0036). Bloqueó los tres cambios defectuosos inyectados, llevó un cambio válido a staging en 7 min 7 s y revirtió producción en 17 s. Su primer efecto fue encontrar vulnerabilidades reales en las imágenes, que se corrigieron dejando en ellas solo las dependencias de producción.

# Evaluación {#sec:evaluacion}

## Calidad del producto y de los datos

La evaluación siguió las cinco actividades de ISO/IEC 25040 con 27 métricas de producto y 14 de datos definidas antes de construir. La @tab:resultados-art resume los escenarios prioritarios.

Tabla: Resultados de los escenarios prioritarios (mediciones automatizadas) {#tab:resultados-art}

| Escenario | Resultado medido | Veredicto |
|---|---|:---:|
| EC-03 | 91,3 % de detección, 2,6 % de falsos positivos, 0 de 160 ataques coordinados vigentes | Cumple |
| EC-04 | p95 36,5 ms, errores 0 %, 500 usuarios, 10 min | Cumple |
| EC-07 | p95 196 ms con 200 usuarios en cercanos | Cumple |
| EC-02 | Mediana 27,2 s, máximo 29,8 s | Cumple |
| EC-06 | Invariancia del orden con y sin promociones | Cumple |
| EC-09 | 0 coordenadas en base de datos y bitácoras | Cumple |
| EC-05 | 31,9 % de archivos del núcleo, sin rediseño estructural | Parcial |
| EC-17 | Canasta de 20 productos: p95 2,16 s con 200 usuarios; 100 % de respuestas correctas | Cumple |
| EC-18 | 3 de 3 cambios defectuosos bloqueados; staging en 7 min 7 s; reversión en 17 s | Cumple |

## Evaluación de la arquitectura

La evaluación inspirada en ATAM construyó un árbol de utilidad a partir de los escenarios y analizó los prioritarios con mediciones del sistema desplegado. Identificó cinco puntos de sensibilidad; el más claro es la vida de la caché de comparación: como cada réplica la invalida solo localmente, la propagación de un cambio entre réplicas es casi igual a esa vida (29,8 s frente a 30 s), un *trade-off* aceptable con el umbral de 60 s, pero que crecería con más réplicas. También mostró que la PWA, sin puntos de extensión, concentró 7 de los 22 archivos del núcleo modificados por el módulo comercial.

# Conclusiones {#sec:conclusiones}

1. **Medir antes de opinar.** Definir escenarios con umbrales numéricos desde el inicio permitió evaluar la arquitectura con datos y no con impresiones. Dos resultados que el equipo no esperaba —la superación del umbral de archivos de EC-05 y la propagación casi igual a la vida de la caché— solo aparecieron porque se midieron.
2. **Los puertos de extensión funcionaron donde existían.** En la API el núcleo no tuvo que reorganizarse; en la interfaz, donde no había puertos, el cambio se dispersó. La lección es diseñar los puntos de extensión en todas las capas, no solo en el servidor.
3. **La credibilidad de los datos colaborativos es un problema de diseño, no solo de moderación.** La independencia de fuentes, el decaimiento temporal y la detección robusta de anomalías hicieron posible cumplir EC-03 sin depender de revisión humana para cada precio.
4. **La neutralidad se puede verificar.** Las pruebas de invariancia del orden convierten un principio ético de la guía en una propiedad comprobable en cada integración.
5. **El proceso también se mide.** No registrar horas impidió evaluar la desviación del esfuerzo, y un historial con un solo autor no refleja el trabajo de los dos integrantes; ambas son las primeras acciones del plan de mejora.

# Reconocimientos {-}

Al docente Rubén Darío Díaz Bautista por la orientación del seminario, y a la comunidad de OpenStreetMap y al DANE por los datos abiertos que usa la plataforma.

# Referencias {-}

1. R. Kazman, M. Klein y P. Clements, «ATAM: Method for Architecture Evaluation», Software Engineering Institute, Carnegie Mellon University, Informe técnico CMU/SEI-2000-TR-004, 2000.
2. L. Bass, P. Clements y R. Kazman, *Software Architecture in Practice*, 4.ª ed. Boston: Addison-Wesley, 2021.
3. ISO/IEC, *ISO/IEC 25040:2024 Systems and software engineering — SQuaRE — Quality evaluation framework*. Ginebra: ISO, 2024.
4. ISO/IEC, *ISO/IEC 25010:2023 Systems and software engineering — SQuaRE — Product quality model*. Ginebra: ISO, 2023.
5. ISO/IEC, *ISO/IEC 25012:2008 Software engineering — SQuaRE — Data quality model*. Ginebra: ISO, 2008.
6. S. Brown, «The C4 model for visualising software architecture», 2018. [En línea]. Disponible: https://c4model.com
7. P. J. Rousseeuw y C. Croux, «Alternatives to the median absolute deviation», *Journal of the American Statistical Association*, vol. 88, n.º 424, pp. 1273–1283, 1993.
8. Departamento Administrativo Nacional de Estadística (DANE), «Sistema de Información de Precios y Abastecimiento del Sector Agropecuario (SIPSA)». [En línea]. Disponible: https://www.dane.gov.co
9. Congreso de la República de Colombia, *Ley Estatutaria 1581 de 2012*, Diario Oficial 48.587, 2012.
10. Congreso de la República de Colombia, *Ley 1480 de 2011 (Estatuto del Consumidor)*, Diario Oficial 48.220, 2011.
