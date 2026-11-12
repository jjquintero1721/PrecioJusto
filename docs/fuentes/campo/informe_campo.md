---
titulo: Informe de resultados de campo y proto-personas
subtitulo: Análisis de actores y contexto (fase 1, actividad 1)
codigo: CAMPO-04
asignatura: Arquitectura de Software II y Modelos de Calidad
corte: "1"
version: "1.0"
fecha: 2026-10-21
salida: entregables/corte1/campo/CAMPO-04_Informe_Resultados_Campo.docx
simulado: true
---

# Introducción

Este informe consolida los resultados de la investigación de campo realizada con los instrumentos CAMPO-01 (guion de entrevistas), CAMPO-02 (encuesta) y CAMPO-03 (consentimiento informado). Su propósito es **validar las necesidades y restricciones de los actores** descritos en la guía (consumidor, reportante, comercio y moderador) y traducirlas en implicaciones concretas para los requisitos, los escenarios de calidad y las decisiones de arquitectura.

> [!SIMULADO] Todos los datos de este informe (respuestas de encuesta, entrevistas, citas y proto-personas) son **simulados** para completar el ejercicio académico. Las cifras se construyeron de forma verosímil con base en el contexto descrito en la guía, pero **no provienen de personas reales**. El equipo debe aplicar los instrumentos y reemplazar este contenido.

# Metodología

Tabla: Resumen de la aplicación de los instrumentos {#tab:aplicacion}

| Instrumento | Participantes | Periodo | Modalidad |
|---|:---:|---|---|
| Entrevistas a consumidores (C-01 a C-06) | 6 | Semana 4 del periodo | 4 presenciales, 2 por videollamada |
| Entrevistas a comercios (T-01 a T-03) | 3 (2 tiendas de barrio, 1 minimercado) | Semana 4 | Presencial en el establecimiento |
| Entrevista a moderador (M-01) | 1 (administradora de un grupo comunitario de 12 000 miembros) | Semana 4 | Videollamada |
| Encuesta en línea y asistida | 60 respuestas válidas (62 recibidas, 2 sin autorización) | Semanas 3 y 4 | Formulario + aplicación asistida |

La muestra es por conveniencia; los resultados orientan el diseño y **no** permiten inferencias estadísticas sobre la población de Armenia.

# Resultados de la encuesta

## Caracterización

Tabla: Caracterización de la muestra (n = 60) {#tab:caracterizacion}

| Variable | Distribución |
|---|---|
| Edad | 18–24: 22 % · 25–34: 28 % · 35–44: 20 % · 45–54: 17 % · 55 o más: 13 % |
| Municipio | Armenia: 72 % · Calarcá: 12 % · Montenegro y La Tebaida: 10 % · otros: 6 % |
| Conexión | Prepago con paquetes: 55 % · Pospago: 30 % · Solo wifi: 12 % · Sin teléfono inteligente: 3 % |
| Lugar principal de compra | Tienda de descuento: 63 % · Supermercado de cadena: 48 % · Tienda de barrio: 57 % · Plaza de mercado: 25 % (selección múltiple) |

## Comparación de precios

- El **68 %** compara precios «a veces» o con mayor frecuencia (C1 ≥ 3), pero el medio dominante sigue siendo **visitar varios lugares** (52 %) y los grupos de WhatsApp o Facebook (35 %).
- Comparar presentaciones distintas resulta difícil: la mediana de C3 es **2 de 5**, lo que confirma la necesidad de mostrar **precio por unidad de medida** (pregunta de diseño 4).
- El **73 %** solo se desplazaría hasta 1 km para ahorrar; el 20 % hasta 3 km. Esto orienta el radio predeterminado de la búsqueda de cercanos (2 km) y el máximo configurable (10 km).

## Confianza en la información

En la pregunta D1 (ordenamiento), la señal de confianza más valorada fue **«varias personas lo confirman»** (primer lugar para el 41 %), seguida de **fecha reciente** (30 %), **foto de la etiqueta** (14 %), **lo publica el comercio** (10 %) y, en último lugar, **la reputación de quien publica** (5 %). Este resultado favorece un modelo basado en la **corroboración del precio** por encima de la calificación del usuario.

![Preferencia de presentación cuando el precio del comercio y el reportado no coinciden (D4) {#fig:d4} | Fuente: Elaboración propia con datos simulados.](../../diagramas/render/campo-oficial-vs-reportado.png)

Como muestra la @fig:d4, el 63 % prefiere ver **ambos precios indicando quién dice qué**, frente a un 12 % que solo vería el del comercio. Esto respalda la política de visualización de la pregunta de diseño 1.

![Porcentaje acumulado de personas que dejarían de confiar en un precio según su antigüedad; azul: productos frescos (D2); naranja: productos empacados (D3) {#fig:vigencia} | Fuente: Elaboración propia con datos simulados.](../../diagramas/render/campo-vigencia.png)

La @fig:vigencia muestra que, para productos frescos, la mitad de las personas deja de confiar a los **3 días** y el 83 % a los **7 días**; para empacados, la mitad deja de confiar entre los **7 y 15 días** y el 92 % a los **30 días**. Estas cifras sustentan una **vigencia diferenciada por categoría** (pregunta de diseño 2).

## Promociones y neutralidad

La aceptabilidad de mezclar promociones pagadas con los resultados de la comparación (D5) obtuvo una mediana de **1,5 sobre 5**. Los participantes rechazan que la publicidad altere el orden de la comparación, lo que confirma EC-06.

## Ubicación, privacidad y participación

- **E1:** el 52 % compartiría su ubicación **solo mientras usa la aplicación**, el 23 % prefiere escribir su barrio y el 10 % no la compartiría. Solo el 15 % la compartiría siempre. La ubicación debe ser opcional, efímera y con alternativa manual.
- **E2:** el 20 % reportaría con frecuencia y el 45 % ocasionalmente; el 20 % solo «si recibe algo a cambio».
- **E5:** la motivación principal es **saber cuántas personas usaron su aporte** (58 %) y ayudar a la comunidad (53 %); las insignias interesan al 22 %.

![Tiempo máximo que los encuestados dedicarían a registrar un precio (E3) {#fig:tiempo} | Fuente: Elaboración propia con datos simulados.](../../diagramas/render/campo-tiempo-registro.png)

Según la @fig:tiempo, el **60 %** no dedicaría más de 20 segundos a registrar un precio y el 18 % menos de 10 s. La meta de **15 segundos** de EC-01 es coherente con la tolerancia de la mayoría.

![Calidad de la señal de datos dentro de los establecimientos (E4) {#fig:senal} | Fuente: Elaboración propia con datos simulados.](../../diagramas/render/campo-senal.png)

La @fig:senal indica que el **58 %** reporta señal regular o mala dentro de los establecimientos, lo que justifica el registro con **cola local sin conexión** (nuevo escenario EC-10) y una interfaz liviana.

# Resultados de las entrevistas

## Consumidores y reportantes

Tabla: Hallazgos principales de las entrevistas a consumidores {#tab:hallazgos-c}

| Código | Hallazgo | Implicación |
|:---:|---|---|
| C-01 | Compara en grupos de WhatsApp del barrio; desconfía de mensajes sin fecha | Mostrar siempre la antigüedad del precio |
| C-02 | Compra a diario en la tienda y quincenalmente en el supermercado | Comparar tienda de barrio contra cadena en la misma vista |
| C-03 | Registraría precios «en la fila, mientras espera»; señal deficiente en el sótano del supermercado | Registro en pocos toques y sin conexión |
| C-04 | No quiere que se sepa en qué tiendas compra | Reputación seudónima; no publicar historial de actividad |
| C-05 | Le cuesta comparar el aceite de 900 ml con el de 3 000 ml | Precio por unidad visible y ordenable |
| C-06 | Confiaría más si «otros también lo vieron» que si lo dice la tienda | Confirmación/refutación de precios |

> [!SIMULADO] Citas ilustrativas: «Uno ve en el grupo que el huevo está barato en tal parte, pero llega y ya subió; ¿eso de cuándo era?» (C-01). «Yo lo anotaría ahí mismo si es rapidito; si me toca escribir mucho, no» (C-03).

## Comercios

Tabla: Hallazgos principales de las entrevistas a comercios {#tab:hallazgos-t}

| Código | Hallazgo | Implicación |
|:---:|---|---|
| T-01 | Tienda de barrio sin sistema de punto de venta; precios en un cuaderno; cambian cuando sube el proveedor (cada 1–2 semanas) | Actualización por lista con «sigue igual» en un toque (pregunta 6) |
| T-02 | Tienda con WhatsApp Business; publica ofertas de fin de semana con imagen | Promociones con vigencia de inicio y fin |
| T-03 | Minimercado con lista en Excel de unos 800 productos | Carga por archivo CSV |
| T-01, T-02 | Temor a que un competidor publique precios falsos | Detección de anomalías, solicitud de corrección y moderación |
| T-02 | Exige poder corregir información errónea «sin tener que registrarse en todo» | Canal de corrección para comercios sin perfil (equidad) |
| T-03 | Pagaría por aparecer primero | Se rechaza: la plataforma no vende posiciones (EC-06) |

## Moderación

La entrevistada M-01 identificó como abusos más frecuentes los **errores honestos** (los más comunes), las **bromas**, el **spam comercial** y, ocasionalmente, **cuentas creadas en lote** para favorecer o perjudicar a un negocio. Recomendó automatizar la detección de valores atípicos y ráfagas, y reservar a las personas las decisiones de **suspensión** y las **disputas de comercios**. Estimó que una persona puede revisar con calidad entre **60 y 80 casos por hora** si ve en una sola pantalla: precio reportado, mediana del producto, antigüedad de la cuenta y confirmaciones. Señaló que el moderador **no** necesita ver correos ni ubicaciones de los usuarios.

# Proto-personas

Las proto-personas sintetizan los hallazgos en arquetipos que orientan las decisiones de diseño. Son hipótesis que deben contrastarse con datos reales.

Tabla: Proto-persona 1 — Consumidora {#tab:persona-1}

| Atributo | Descripción |
|---|---|
| Nombre y perfil | **Luz Marina**, 47 años, cabeza de hogar, Armenia (comuna 3). Plan prepago. |
| Objetivo | Rendir el presupuesto de la quincena sin recorrer media ciudad. |
| Comportamiento | Mercado grande quincenal en tienda de descuento; compras diarias en la tienda de la esquina. Consulta grupos de WhatsApp. |
| Dolores | No sabe si el precio que le pasan es actual; le cuesta comparar presentaciones. |
| Necesita de la plataforma | Buscar un producto y ver dónde está más barato **por unidad**, cerca, con fecha y nivel de confianza claros. |
| Escenarios relacionados | EC-04, EC-06, EC-07 |

Tabla: Proto-persona 2 — Reportante {#tab:persona-2}

| Atributo | Descripción |
|---|---|
| Nombre y perfil | **Andrés**, 23 años, estudiante universitario, Calarcá. Plan prepago con datos limitados. |
| Objetivo | Ayudar a su comunidad y ahorrar; le gusta saber que su aporte sirvió. |
| Comportamiento | Compra en supermercados y tiendas de descuento; registra en la fila o en la góndola. |
| Dolores | Señal deficiente dentro de los almacenes; formularios largos. |
| Necesita de la plataforma | Registrar un precio en menos de 15 s, incluso sin conexión; ver cuántas personas consultaron su aporte; usar seudónimo. |
| Escenarios relacionados | EC-01, EC-10, EC-09 |

Tabla: Proto-persona 3 — Comercio (tienda de barrio) {#tab:persona-3}

| Atributo | Descripción |
|---|---|
| Nombre y perfil | **Don Hernando**, 58 años, dueño de una tienda de barrio hace 20 años. Sin punto de venta; usa WhatsApp. |
| Objetivo | Que los vecinos sepan que sus precios son competitivos frente a las cadenas. |
| Comportamiento | Cambia precios cuando el proveedor sube; tiene poco tiempo y poca familiaridad con formularios. |
| Dolores | Teme que publiquen precios falsos de su tienda; no tiene recursos para publicidad. |
| Necesita de la plataforma | Confirmar su lista de precios con un toque («sigue igual»), corregir información errónea y publicar ofertas sencillas. |
| Escenarios relacionados | EC-02, EC-06, EC-11 |

Tabla: Proto-persona 4 — Moderadora {#tab:persona-4}

| Atributo | Descripción |
|---|---|
| Nombre y perfil | **Carolina**, 31 años, integrante del equipo de la plataforma con experiencia en comunidades en línea. |
| Objetivo | Mantener la integridad de la comparación con un esfuerzo manual acotado. |
| Comportamiento | Revisa una cola priorizada de casos; atiende disputas de comercios. |
| Dolores | Volumen de casos triviales; falta de contexto para decidir. |
| Necesita de la plataforma | Detección automática de anomalías, cola priorizada con contexto (mediana, antigüedad de la cuenta, confirmaciones) y acciones reversibles. |
| Escenarios relacionados | EC-03, EC-11, EC-12 |

# Implicaciones para el diseño

Tabla: Síntesis de implicaciones para requisitos y escenarios {#tab:implicaciones}

| Hallazgo | Implicación | Requisito o escenario |
|---|---|---|
| 60 % tolera ≤ 20 s para registrar | Mantener la meta de 15 s de EC-01 | EC-01, RF-04 |
| 58 % con señal regular o mala | Registro sin conexión con sincronización posterior | EC-10, RF-05 |
| Corroboración > reputación como señal de confianza | Modelo de confianza centrado en confirmaciones del precio | EC-03, RF-06, ADR-0009 |
| Vida útil percibida: 3–7 días (frescos), 7–15 días (empacados) | Vigencia diferenciada por categoría | EC-02, ADR-0010 |
| 63 % quiere ver ambos precios (oficial y reportado) | Mostrar ambos con su origen | Pregunta 1, ADR-0012 |
| Rechazo a mezclar publicidad | Orden solo por criterio declarado; promociones separadas | EC-06, ADR-0013 |
| 85 % comparte ubicación solo con condiciones o no la comparte | Ubicación efímera y alternativa por barrio | EC-09, ADR-0018 |
| Tiendas sin punto de venta | Lista rápida «sigue igual», CSV, corrección sin perfil | Pregunta 6, RF-16, ADR-0016 |
| Temor a competidores | Detección de anomalías, disputas, moderación | EC-03, EC-11 |
| Moderación: 60–80 casos/hora | Cola priorizada y automatización de lo trivial | RF-14, EC-11 |
