---
titulo: Benchmarking de soluciones de comparación de precios
subtitulo: Cómo resuelven (o no) la confiabilidad del dato — fase 1, actividad 2
codigo: CAMPO-05
asignatura: Arquitectura de Software II · Modelos de Calidad
corte: "1"
version: "1.0"
fecha: 2026-10-21
salida: entregables/corte1/campo/CAMPO-05_Benchmarking.docx
---

# Objetivo y método

El benchmarking revisa soluciones existentes de comparación de precios de productos de consumo masivo, nacionales e internacionales, con un foco explícito: **cómo resuelven, o no, la confiabilidad de la información** (origen del dato, verificación, vigencia, moderación y detección de fraude). Sus conclusiones alimentan el modelo de confianza (ADR-0009), la política de vigencia (ADR-0010) y la política de conflicto entre precio oficial y reportado (ADR-0012).

**Método.** Revisión documental de fuentes primarias (sitios oficiales, documentación técnica, normativa) y secundarias (prensa especializada), consultadas el 21 de octubre de 2026. Cada afirmación se clasificó como **[V]** verificada en fuente oficial o primaria, **[S]** de fuente secundaria o **[NV]** no verificada. Se seleccionaron 14 soluciones que cubren cuatro modelos de obtención del dato: gubernamental, transaccional, agregador y colaborativo.

# Tabla comparativa

Tabla: Comparación de soluciones según origen del dato y mecanismos de confiabilidad {#tab:benchmark}

| # | Solución | País | Tipo | Fuente del dato | Mecanismos de confiabilidad | Tiendas pequeñas |
|:---:|---|---|---|---|---|:---:|
| 1 | Price It | Colombia | Curaduría propia | Levantamiento de ~200 productos en cadenas [S] | Normalización por gramo/ml; sin verificación pública [S] | No |
| 2 | Tiendeo | Colombia y región | Agregador de catálogos | Folletos de las cadenas | Vigencia de inicio y fin del folleto [S] | No |
| 3 | SIPSA (DANE) | Colombia | Gubernamental estadístico | Encuestadores en centrales mayoristas | Metodología estadística oficial [V] | No aplica |
| 4 | Precios Claros (SEPA) | Argentina | Gubernamental, reporte obligatorio | Cadenas obligadas a reportar; pymes voluntarias [V] | Obligación legal, actualización diaria, fecha visible, denuncia de discrepancias; el Estado no responde por la exactitud [V] | Si se adhieren |
| 5 | Quién es Quién en los Precios (Profeco) | México | Gubernamental, levantamiento en campo | Encuestadores en más de 1 800 establecimientos [S] | Levantamiento oficial; precio «referencial» al momento del levantamiento [S] | Sí |
| 6 | Menor Preço (Nota Paraná) | Brasil | Gubernamental transaccional | Facturas electrónicas al consumidor (NFC-e) en tiempo real [V/S] | El dato es la venta facturada | Sí |
| 7 | Precios Justos (MICM) | Rep. Dominicana | Gubernamental, inspectores | Inspectores en colmados y supermercados dos veces por semana [S] | Levantamiento oficial frecuente | Sí |
| 8 | Open Prices (Open Food Facts) | Global | Colaborativo con evidencia | Fotos de recibo o etiqueta; importaciones [V] | Prueba obligatoria, marcas con motivo, moderadores, detección diaria de atípicos por mediana [V] | Baja densidad |
| 9 | GasBuddy | EE. UU. y Canadá | Colaborativo + datos de estaciones | Voluntarios filtrados por algoritmo [V/S] | Cercanía física, puntos, corrección entre usuarios [S] | Sí |
| 10 | Waze | Global | Colaborativo (referencia de reputación) | Reportes de conductores | Confirmación «sigue ahí / ya no está», puntos y rangos [S] | No aplica |
| 11 | Basket | EE. UU. | Colaborativo + moderadores pagados | Usuarios y 1 000–3 000 moderadores pagados [S] | IA para priorizar productos volátiles [S] | Parcial |
| 12 | Flipp | Norteamérica | Agregador de folletos | Folletos de más de 2 000 comercios [V] | Dato oficial con vigencia semanal | No |
| 13 | Trolley.co.uk | Reino Unido | Agregador | 14 cadenas [V]; origen no documentado [NV] | Actualización diaria declarada, historial [S] | No |
| 14 | Google Shopping / idealo | Global / Alemania | Agregador por feeds | Feeds de comercios | Google contrasta el feed con la página del comercio y suspende cuentas por discrepancias [V] | No |

# Fichas por solución

## Soluciones colombianas

**Price It.** Plataforma gratuita que sigue unos 200 productos en cadenas (Éxito, Carulla, Jumbo, Olímpica, Makro) y calcula precio por gramo o mililitro; su modelo de negocio es la venta de analítica a empresas [1]. No se pudo verificar su método continuo de recolección ni su estado en 2026 [NV]. *Lección:* los referentes nacionales no muestran la procedencia de cada precio; hacerla visible es un diferenciador.

**Tiendeo.** Distribuye catálogos geolocalizados de cadenas con fecha de inicio y fin [3], [4]. *Lección:* el folleto oficial resuelve la vigencia de las promociones, pero no cubre precios de góndola ni tiendas de barrio. Las promociones de nuestro módulo comercial deben exigir siempre vigencia.

**SIPSA (DANE).** Publica precios **mayoristas** de alimentos (diarios, semanales y mensuales), abastecimiento e insumos; la central de Armenia (Mercar) aparece en los boletines diarios en sus días de mercado [5], [6]. No existe un comparador al consumidor del DANE ni de la SIC. *Lección:* SIPSA sirve como **referencia externa** para detectar valores atípicos en productos frescos, no como precio de una tienda (ADR-0015).

## Soluciones gubernamentales latinoamericanas

**Precios Claros (Argentina).** Las cadenas grandes están obligadas a reportar precios y hasta dos promociones; el sistema publica millones de precios diarios con su fecha de vigencia y permite reportar discrepancias, pero aclara que el Estado no responde por la exactitud de lo informado por los comercios [7], [8]. *Lección:* que el comercio declare su precio no garantiza su exactitud; se necesita el contraste ciudadano, lo que respalda el modelo híbrido (precio oficial + reportes).

**Quién es Quién en los Precios (México).** Profeco levanta precios al menudeo con encuestadores en más de 1 800 establecimientos, incluidos mercados públicos y tortillerías; los precios son referenciales al momento del levantamiento [10], [11]. *Lección:* los comercios pequeños solo se cubren con trabajo de campo; la comunidad puede reemplazar a los encuestadores si existe un control equivalente (evidencia y redundancia).

**Menor Preço (Brasil).** Usa las facturas electrónicas emitidas en el estado de Paraná para mostrar el precio realmente cobrado en comercios cercanos [13], [14]. *Lección:* es el estándar más alto de confiabilidad (dato transaccional); en nuestro contexto, la foto del recibo es la evidencia equivalente de mayor peso.

**Precios Justos (República Dominicana).** Inspectores visitan colmados, mercados y supermercados dos veces por semana [15], [16]. *Lección:* el colmado es el equivalente de la tienda de barrio; cubrirlo exige frecuencia, que la comunidad puede aportar.

## Soluciones colaborativas e internacionales

**Open Prices (Open Food Facts).** Cada precio exige una **prueba** (recibo o foto de etiqueta); cualquier usuario puede marcar un precio con un motivo; los moderadores revisan con el historial a la vista; un proceso diario marca como atípicos los precios que superan tres veces la mediana del grupo o están por debajo de un tercio [17]–[19]. Datos bajo ODbL. *Lección:* es el referente más cercano; se adopta el esquema evidencia → precio → lugar, la marca con motivo y la detección por mediana (con un criterio robusto más fino, basado en MAD).

**GasBuddy.** Reportes de voluntarios con cercanía física a la estación, puntos canjeables y corrección entre usuarios; se le critican precios desactualizados [23]–[25]. *Lección:* la cercanía y los incentivos funcionan, pero el precio envejece rápido: hay que mostrar la antigüedad y degradar la confianza con el tiempo.

**Waze.** Los usuarios confirman o niegan reportes de otros («sigue ahí / ya no está») y ganan rangos que dan más peso a sus reportes [26]. *Lección:* la confirmación por terceros es barata y combate los reportes obsoletos; los permisos progresivos limitan el daño de cuentas nuevas.

**Basket.** El crowdsourcing puro no alcanzó cobertura y frescura; la empresa recurrió a moderadores pagados y a IA para priorizar productos volátiles [27]–[29]. *Lección:* pedir validación focalizada en los productos más volátiles es más eficiente que pedir todo.

**Flipp, Trolley.co.uk, Google Shopping e idealo.** Agregadores basados en folletos o feeds de los comercios [30]–[35]. Google contrasta el precio del feed con el de la página del comercio y suspende cuentas con discrepancias sistemáticas [33], [34]. *Lección:* incluso el dato oficial se audita contra otra fuente; el precio oficial de un comercio debe contrastarse con los reportes de la comunidad.

# Síntesis

## Patrones de confiabilidad observados

Tabla: Patrones de confiabilidad y su adopción en PrecioJusto Quindío {#tab:patrones}

| Patrón | Ejemplos | Adopción en el proyecto |
|---|---|---|
| Autoridad u obligación legal | Precios Claros, Profeco, Precios Justos | No aplica (plataforma no oficial); se adopta la transparencia sobre la exactitud |
| Dato transaccional | Menor Preço | Foto de recibo como evidencia de mayor peso (corte 3, opcional) |
| Evidencia por precio | Open Prices | Foto de etiqueta opcional que aumenta el peso del reporte |
| Validación cruzada con otra fuente | Google Shopping, Precios Claros | Contraste entre precio oficial y reportado (ADR-0012) |
| Reputación con influencia acotada | Waze, GasBuddy | Reputación derivada de resultados, seudónima y con tope (ADR-0009) |
| Confirmación por terceros | Waze, GasBuddy | Confirmar / refutar el precio (RF-06) |
| Detección estadística de atípicos | Open Prices | Desviación robusta (MAD) y banda SIPSA (RN-07) |
| Vigencia explícita | Tiendeo, Flipp, Profeco | Vida media y máxima por categoría (RN-03); vigencia obligatoria en promociones |
| Restricción física | GasBuddy | Verificación de cercanía en el cliente, sin enviar coordenadas (RN-11) |
| Capa humana profesional | Basket, Profeco | Moderación con cola priorizada (RF-14) |

## Vacíos que la plataforma puede cubrir

1. **Tiendas de barrio en Colombia:** ninguna de las soluciones identificadas las cubre; las nacionales se limitan a cadenas y SIPSA es mayorista.
2. **Conciliación entre precio oficial y reportado** para el mismo producto y establecimiento, mostrando ambos con su procedencia y una advertencia cuando divergen.
3. **Puntuación de confianza visible por precio**, que combine evidencia, cercanía, reputación acotada, confirmaciones, antigüedad y distancia a la mediana local.
4. **Antifraude específico del dominio:** separación entre cuentas de comercio y de comunidad, cuentas nuevas con poco peso, límites de aportes por tiempo y lugar, y moderación con historial.
5. **Interoperabilidad abierta:** posibilidad futura de usar la base de productos por código de barras de Open Food Facts y de aportar datos abiertos bajo ODbL.

# Referencias {-}

1. Enter.co, «Price It: la plataforma que investiga y te dice dónde comprar barato alimentos y hasta tiquetes», 14-nov-2023. [En línea]. Disponible: https://www.enter.co/otros/price-it-la-plataforma-que-investiga-y-te-dice-donde-comprar-barato-alimentos-y-hasta-tiquetes/ [Consultado: 21-oct-2026].
2. Price It, «Price It — Compara precios y ahorra en cada mercado». [En línea]. Disponible: https://priceit.com.co/ [Consultado: 21-oct-2026].
3. Shopify, «Comparador de precios en Colombia». [En línea]. Disponible: https://www.shopify.com/es/blog/comparador-de-precios-en-colombia [Consultado: 21-oct-2026].
4. La República, «Éxito y Metro son los retails con más catálogos con ofertas en Tiendeo». [En línea]. Disponible: https://www.larepublica.co/empresas/exito-y-metro-son-los-retails-con-mas-catalogos-con-ofertas-en-tiendeo-2589420 [Consultado: 21-oct-2026].
5. DANE, «Sistema de Información de Precios y Abastecimiento del Sector Agropecuario (SIPSA)». [En línea]. Disponible: https://www.dane.gov.co/index.php/estadisticas-por-tema/agropecuario/sistema-de-informacion-de-precios-sipsa [Consultado: 21-oct-2026].
6. DANE, «Componente precios mayoristas — boletín diario». [En línea]. Disponible: https://www.dane.gov.co/index.php/estadisticas-por-tema/agropecuario/sistema-de-informacion-de-precios-sipsa/componente-precios-mayoristas [Consultado: 21-oct-2026].
7. Dirección Nacional de Defensa del Consumidor, «Precios Claros — SEPA». [En línea]. Disponible: https://www.preciosclaros.gob.ar/ [Consultado: 21-oct-2026].
8. Perfil, «El Gobierno difundirá 12 millones de precios diarios de supermercados: cómo funciona el sistema», 20-ago-2024. [En línea]. Disponible: https://www.perfil.com/noticias/economia/el-gobierno-difundira-12-millones-de-precios-diarios-de-supermercados-como-funciona-el-sistema.phtml [Consultado: 21-oct-2026].
9. Zenodo, «Precios Claros (2016-05 – 2018-03)», 21-may-2022. [En línea]. Disponible: https://zenodo.org/records/6568295 [Consultado: 21-oct-2026].
10. PROFECO, «Quién es Quién en los Precios». [En línea]. Disponible: https://qqp.profeco.gob.mx/ [Consultado: 21-oct-2026].
11. PROFECO, presentación institucional (alojada por ANTAD), dic-2025. [En línea]. Disponible: https://antad.net/admin/wp-content/uploads/2025/12/PROFECO.pdf [Consultado: 21-oct-2026].
12. Por Esto, «Campeche tiene la canasta básica más barata de México según Profeco», 12-oct-2026. [En línea]. Disponible: https://www.poresto.com/campeche/2026/10/12/campeche-canasta-basica-barata-mexico-profeco-cuesta-pesos.amp.html [Consultado: 21-oct-2026].
13. Agência Estadual de Notícias do Paraná, «Dia do Consumidor: aplicativo Menor Preço é o maior aliado do paranaense», 15-mar-2024. [En línea]. Disponible: https://www.parana.pr.gov.br/aen/Noticia/Dia-do-Consumidor-aplicativo-Menor-Preco-e-o-maior-aliado-do-paranaense [Consultado: 21-oct-2026].
14. Governo do Paraná, «Aplicativo Menor Preço ajuda a economizar também durante a pandemia». [En línea]. Disponible: https://www.parana.pr.gov.br/Noticia/Aplicativo-Menor-Preco-ajuda-economizar-tambem-durante-pandemia [Consultado: 21-oct-2026].
15. Revista Mercado, «Precios Justos: una herramienta contra la especulación», 24-mar-2022. [En línea]. Disponible: https://revistamercado.do/empresas/precios-justos-micm/ [Consultado: 21-oct-2026].
16. Presidencia de la República Dominicana, «Gobierno desarrolla aplicación para comparar precios de los productos de la canasta familiar». [En línea]. Disponible: https://presidencia.gob.do/noticias/gobierno-desarrolla-aplicacion-para-comparar-precios-de-los-productos-de-la-canasta [Consultado: 21-oct-2026].
17. Open Food Facts, «Open Prices — Core concepts». [En línea]. Disponible: https://openfoodfacts.github.io/open-prices/topics/core/ [Consultado: 21-oct-2026].
18. Open Food Facts, «Open Prices — Moderation». [En línea]. Disponible: https://openfoodfacts.github.io/open-prices/topics/moderation/ [Consultado: 21-oct-2026].
19. Open Food Facts, «Open Prices — Price outlier detection». [En línea]. Disponible: https://openfoodfacts.github.io/open-prices/topics/outlier-detection/ [Consultado: 21-oct-2026].
20. data.gouv.fr, «Open Prices». [En línea]. Disponible: https://www.data.gouv.fr/datasets/open-prices [Consultado: 21-oct-2026].
21. NLnet, «Open Prices». [En línea]. Disponible: https://nlnet.nl/project/OpenPrices/ [Consultado: 21-oct-2026].
22. Open Food Facts, «Slides Open Prices for FOSDEM 2026». [En línea]. Disponible: https://archive.fosdem.org/2026/events/attachments/CNPVJL-lightning_lightning_talks_1/slides/267016/open_pric_eojra1o.pdf [Consultado: 21-oct-2026].
23. GasBuddy, «Reporting Prices», Help Center. [En línea]. Disponible: https://help.gasbuddy.com/hc/en-us/articles/17437148399511-Reporting-Prices [Consultado: 21-oct-2026].
24. Harvard Business School Digital Initiative, «GasBuddy: A Platform for Crowdsourced Gas Price Data», 25-mar-2018. [En línea]. Disponible: https://aiinstitute.hbs.edu/platform-digit/submission/gasbuddy-a-platform-for-crowdsourced-gas-price-data/ [Consultado: 21-oct-2026].
25. GasBuddy, «Here's to our GasBuddy Points Leaders». [En línea]. Disponible: https://www.gasbuddy.com/go/heres-to-our-gasbuddy-points-leaders [Consultado: 21-oct-2026].
26. Waze Community (Wazeopedia), «Your Rank and Points». [En línea]. Disponible: https://www.waze.com/discuss/t/your-rank-and-points/377943 [Consultado: 21-oct-2026].
27. FoodNavigator, «Waze for groceries? Basket app deploys crowdsourcing for real time pricing info», 04-ene-2019. [En línea]. Disponible: https://www.foodnavigator.com/Article/2019/01/04/Waze-for-groceries-Basket-app-deploys-crowdsourcing-for-real-time-pricing-info [Consultado: 21-oct-2026].
28. TechCrunch, «Basket's new app helps you find the best prices on groceries», 16-dic-2015. [En línea]. Disponible: https://techcrunch.com/2015/12/16/baskets-new-app-helps-you-find-the-best-prices-on-groceries/ [Consultado: 21-oct-2026].
29. CB Insights, «Basket Savings». [En línea]. Disponible: https://www.cbinsights.com/company/basket-savings [Consultado: 21-oct-2026].
30. Flipp, «Flipp». [En línea]. Disponible: https://flipp.com/ [Consultado: 21-oct-2026].
31. General Atlantic, «Flipp and General Atlantic Announce Strategic Partnership». [En línea]. Disponible: https://generalatlantic.com/media-article/flipp-general-atlantic-announce-strategic-partnership/ [Consultado: 21-oct-2026].
32. Trolley.co.uk, «How do I compare prices at stores near me?». [En línea]. Disponible: https://www.trolley.co.uk/help-guide/how-do-i-compare-prices-at-stores-near-me/3665 [Consultado: 21-oct-2026].
33. Google, «About automatic item updates», Merchant Center Help. [En línea]. Disponible: https://support.google.com/merchants/answer/6098260 [Consultado: 21-oct-2026].
34. Google, «How to fix: Mismatched product price», Merchant Center Help. [En línea]. Disponible: https://support.google.com/merchants/answer/12159029 [Consultado: 21-oct-2026].
35. WISEPIM, «idealo product feed optimization». [En línea]. Disponible: https://wisepim.com/de/guides/product-feed-optimization/idealo [Consultado: 21-oct-2026].
