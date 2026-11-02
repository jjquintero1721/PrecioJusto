---
titulo: Especificación de requisitos y calidad de datos
subtitulo: Requisitos funcionales y no funcionales del núcleo, escenarios de calidad refinados, calidad de datos (ISO/IEC 25012) y trazabilidad
codigo: MC-E2
asignatura: Modelos de Calidad
corte: "1"
version: "1.3"
fecha: 2026-11-02
salida: entregables/corte1/calidad/MC_E2_Especificacion_Requisitos_Calidad_Datos.docx
simulado: true
historial:
  - version: "1.0"
    fecha: 2026-10-21
    descripcion: Versión inicial para el corte 1.
  - version: "1.1"
    fecha: 2026-10-22
    descripcion: Modelo de ingresos freemium para comercios (ADR-0028 a ADR-0030) — requisitos RF-C08 a RF-C11, reglas RN-C05 a RN-C09, RNF-17 a RNF-20, escenarios EC-14 a EC-16 y nota de alcance.
  - version: "1.2"
    fecha: 2026-10-23
    descripcion: Checkout propio con tarjeta, Nequi y PSE (ADR-0031) — RF-C12 y RF-C13, reglas RN-C10 y RN-C11, RNF-20 ajustado y trazabilidad.
  - version: "1.3"
    fecha: 2026-11-02
    descripcion: Módulo comercial implementado — reglas de precios oficiales y promociones (RN-C01 a RN-C04, RN-C12, RN-O01 a RN-O03), pasarela de demostración (ADR-0032) y trazabilidad de RF-C01 a RF-C05.
---

# Introducción

## Propósito

Este documento especifica los requisitos funcionales y no funcionales del **núcleo** de la plataforma PrecioJusto (catálogo, registro colaborativo de precios, directorio de establecimientos y comparación), refina y prioriza los escenarios de calidad de referencia EC-01 a EC-06 de la guía, agrega los escenarios que el análisis identificó (EC-07 a EC-16), define las características de calidad de datos críticas según ISO/IEC 25012 y establece la matriz de trazabilidad entre requisitos, escenarios, decisiones de arquitectura y pruebas. Corresponde al entregable 2 de Modelos de Calidad (corte 1).

## Alcance del producto

PrecioJusto es una plataforma **informativa** que permite registrar, consultar y comparar precios de productos de consumo masivo entre tiendas de barrio, minimercados y supermercados de Armenia y el Quindío. Los requisitos del **módulo comercial** (perfiles de comercio, precios oficiales y promociones) se enunciaron de forma preliminar en el corte 1 porque condicionan decisiones del núcleo; el análisis de impacto se hizo en el corte 2 (AS2-E4) y la @sec:comercial recoge los requisitos y las reglas con los que el módulo se implementó.

**Fuera del alcance** (guía, §4.3): venta en línea, carrito, pagos entre consumidores y comercios, pedidos, domicilios, recomendaciones basadas en perfilamiento y cualquier función de intermediación comercial. Tampoco se pretende constituir un sistema oficial de precios.

**Modelo de ingresos** (ADR-0028). La plataforma se sostiene con un modelo *freemium* para comercios: consultar, comparar, registrar precios, reclamar y verificar un establecimiento y publicar precios oficiales y promociones es gratuito; los planes de pago (Comercio y Multisede) solo amplían la escala —más establecimientos por cuenta y más promociones activas— y nunca la posición en la comparación ni la verificación. El equipo interpreta que la exclusión de «pagos» de la guía se refiere a los pagos entre consumidores y comercios y no al pago de un servicio de la plataforma; esta ampliación queda **sujeta a la aprobación del docente**. Mientras tanto, la función es opcional (se desactiva sin afectar el resto) y opera solo con el entorno de pruebas de la pasarela, sin dinero real.

## Definiciones

Tabla: Glosario del dominio {#tab:glosario}

| Término | Definición |
|---|---|
| Producto | Bien de consumo identificado de forma canónica (p. ej., «Arroz blanco Diana»), independiente de su tamaño. |
| Presentación | Variante concreta de un producto con contenido neto y unidad (p. ej., «Arroz Diana 500 g»); puede tener código GTIN/EAN. |
| Establecimiento | Entrada del directorio con nombre, tipo y ubicación; puede crearla un reportante y está sujeta a moderación. |
| Perfil de comercio | Reclamo voluntario de un establecimiento por su dueño (módulo comercial). |
| Plan | Conjunto de límites de una cuenta de comercio: Esencial (gratuito), Comercio o Multisede (ADR-0028). |
| Suscripción | Contratación prepagada de un plan por un periodo mensual o anual; al vencer, la cuenta vuelve a Esencial (ADR-0029). |
| Pasarela de pagos | Servicio externo que procesa el pago de una suscripción (Wompi, solo en entorno de pruebas). |
| Método de pago guardado | Tarjeta o cuenta Nequi registrada como fuente de pago en la pasarela; la plataforma solo conserva datos para mostrarla. |
| Reporte de precio | Observación de un precio de una presentación en un establecimiento, en una fecha, por un reportante. |
| Confirmación / refutación | Voto de otro usuario que declara haber visto (o no) el mismo precio. |
| Precio vigente | Precio que la plataforma presenta como actual para una presentación en un establecimiento, con su nivel de confianza. |
| Confianza | Puntuación de 0 a 1 que combina corroboración, reputación acotada, antigüedad y coherencia estadística. |
| Precio por unidad | Precio normalizado a una unidad base (kg, L o unidad) para comparar presentaciones distintas. |
| SIPSA | Sistema de Información de Precios y Abastecimiento del Sector Agropecuario del DANE (precios mayoristas). |

# Contexto y actores

El análisis de actores (informe CAMPO-04) y el benchmarking (CAMPO-05) fundamentan esta especificación. Los hallazgos con mayor peso en los requisitos son:

- El 60 % de los encuestados no dedicaría más de 20 segundos a registrar un precio, y el 58 % tiene señal regular o mala dentro de los establecimientos.
- La señal de confianza más valorada es que **varias personas confirmen** el precio; la menos valorada, la reputación de quien publica.
- La vida útil percibida de un precio es de 3 a 7 días para productos frescos y de 7 a 15 días para empacados.
- El 63 % quiere ver **ambos** precios (oficial y reportado) cuando no coinciden.
- Las tiendas de barrio no tienen sistema de punto de venta y temen precios falsos publicados por competidores.

> [!SIMULADO] Las cifras de este apartado provienen del informe de campo CAMPO-04, cuyos datos son simulados.

Tabla: Actores, roles en el sistema y necesidades {#tab:actores}

| Actor | Rol en el sistema | Necesidad principal | Requisitos asociados |
|---|---|---|---|
| Consumidor | Anónimo (sin cuenta) | Encontrar rápidamente dónde es más económico un producto, con información confiable | RF-01, RF-02, RF-03, RF-07, RF-10 |
| Reportante | `reportante` (cuenta con seudónimo) | Registrar en segundos y con conectividad limitada; saber que su aporte es útil | RF-04, RF-05, RF-06, RF-09, RF-15 |
| Comercio | `comercio` (módulo comercial); sin cuenta puede solicitar correcciones | Publicar precios y promociones; corregir información errónea | RF-16, RF-C01 a RF-C07 |
| Moderador | `moderador` | Atender reportes dudosos y preservar la integridad | RF-13, RF-14 |

# Requisitos funcionales del núcleo {#sec:rf}

La prioridad se expresa con MoSCoW (**M**: debe, **S**: debería, **C**: podría). Los requisitos **M** conforman el esqueleto de extremo a extremo del corte 2.

Tabla: Requisitos funcionales del núcleo {#tab:rf}

| ID | Requisito | Actor | Prioridad |
|:---:|---|---|:---:|
| RF-01 | Buscar productos por nombre, sinónimo, marca o código de barras (GTIN), tolerando errores tipográficos y variaciones de escritura. | Consumidor | M |
| RF-02 | Comparar el precio vigente de una presentación o de un producto entre establecimientos, mostrando precio, precio por unidad, establecimiento, antigüedad, origen y nivel de confianza. | Consumidor | M |
| RF-03 | Normalizar precios a una unidad base (kg, L, unidad) para comparar presentaciones distintas del mismo producto. | Consumidor | M |
| RF-04 | Registrar un precio indicando presentación, establecimiento y valor; la fecha y hora de observación se toman automáticamente; la foto de la etiqueta es opcional. | Reportante | M |
| RF-05 | Encolar registros sin conexión en el dispositivo y sincronizarlos al recuperar la conectividad, sin duplicados (idempotencia). | Reportante | S |
| RF-06 | Confirmar o refutar un precio vigente de otro usuario. | Reportante | M |
| RF-07 | Presentar el estado de cada precio (vigente, con advertencia, no vigente) con una explicación comprensible (p. ej., «3 confirmaciones · hace 2 días»). | Consumidor | M |
| RF-08 | Consultar el directorio de establecimientos en un mapa y en una lista accesible equivalente. | Consumidor | M |
| RF-09 | Proponer un nuevo establecimiento con nombre, tipo y ubicación; el sistema advierte posibles duplicados antes de crearlo. | Reportante | M |
| RF-10 | Buscar establecimientos cercanos con mejor precio para un producto dentro de un radio, con un criterio de orden declarado y elegido por el usuario. | Consumidor | M |
| RF-11 | Proponer un producto o presentación nuevos, que quedan pendientes de moderación pero pueden usarse de inmediato por quien los propone. | Reportante | S |
| RF-12 | Crear una cuenta de reportante con seudónimo y correo verificado; consultar sin cuenta. | Reportante | M |
| RF-13 | Denunciar un precio, establecimiento o producto como dudoso, indicando el motivo. | Todos | M |
| RF-14 | Gestionar una cola de moderación priorizada: ocultar o restaurar precios, fusionar establecimientos o productos duplicados, suspender cuentas; todas las acciones quedan auditadas y son reversibles. | Moderador | M |
| RF-15 | Mostrar al reportante el impacto de sus aportes (consultas que los incluyeron, confirmaciones recibidas) y su nivel de reputación, sin exponerlos públicamente. | Reportante | S |
| RF-16 | Permitir que un comercio, con o sin perfil, solicite la corrección de información sobre su negocio y reciba respuesta. | Comercio | M |
| RF-17 | Cargar datos de referencia (SIPSA o sintéticos), identificados por su origen, para el arranque en frío. | Sistema | S |
| RF-18 | Consultar el historial de precios de una presentación en un establecimiento. | Consumidor | C |
| RF-19 | Gestionar la autorización de tratamiento de datos y los derechos del titular (consulta, rectificación, supresión, revocatoria). | Reportante | M |

## Reglas de negocio {#sec:reglas}

Las reglas de negocio se desarrollan con TDD en el paquete de dominio (corte 2). Su formulación detallada y su justificación están en los ADR indicados.

Tabla: Reglas de negocio del núcleo {#tab:reglas}

| ID | Regla | ADR |
|:---:|---|:---:|
| RN-01 | **Normalización por unidad:** el precio por unidad es `valor / (cantidad × factor)`, con factores g→kg = 0,001, ml→L = 0,001, cc→L = 0,001, lb→kg = 0,45359237 (libra internacional; la «libra» de mercado colombiana de 500 g se modela como unidad `lb_co` con factor 0,5), docena→unidad = 12. Solo se comparan presentaciones con la misma dimensión (masa, volumen o conteo). | ADR-0011 |
| RN-02 | **Coincidencia de productos:** dos registros corresponden a la misma presentación si comparten GTIN; si no hay GTIN, si coinciden el producto canónico (nombre normalizado + marca) y el contenido neto en unidad base. Los candidatos con similitud de nombre ≥ 0,85 se proponen como posible duplicado para moderación. | ADR-0011 |
| RN-03 | **Vigencia:** un precio se considera vigente hasta su vida máxima según la categoría: 7 días para frescos (frutas, verduras, carnes, huevos, lácteos frescos) y 30 días para empacados; a partir de la vida media (3 y 10 días) se muestra con advertencia de antigüedad. | ADR-0010 |
| RN-04 | **Corroboración:** dos reportes coinciden si su diferencia relativa es ≤ 2 % o ≤ 50 COP (lo mayor). Los reportes coincidentes de cuentas **independientes** se agrupan y refuerzan la confianza. | ADR-0009 |
| RN-05 | **Confianza:** la confianza de un grupo de reportes es `1 − Π(1 − wᵢ) × Π(1 − uⱼ)`, donde wᵢ es el peso de cada evidencia a favor (reporte o confirmación) y uⱼ el de cada refutación; cada peso combina tipo de evidencia, reputación acotada, decaimiento temporal y verificación de cercanía. | ADR-0009 |
| RN-06 | **Política de visualización:** confianza ≥ 0,60 y dentro de la vida media → *vigente*; confianza entre 0,30 y 0,60, o entre la vida media y la vida máxima → *con advertencia*; confianza < 0,30, anomalía sin corroborar, ocultado por moderación o fuera de la vida máxima → *no vigente* (no participa en el orden de la comparación; solo aparece en el historial). | ADR-0009, ADR-0010 |
| RN-07 | **Anomalías:** un reporte es anómalo si su desviación robusta respecto de la mediana de la presentación en la ciudad (últimos 30 días) supera 3,5 (`|x − mediana| / (1,4826 × MAD)`), o si cae fuera de la banda de referencia SIPSA ampliada cuando hay menos de 5 observaciones. Un reporte anómalo queda *pendiente de corroboración* y solo se publica como vigente si lo corroboran al menos dos cuentas independientes. | ADR-0009 |
| RN-08 | **Independencia:** reportes de cuentas creadas en lote, que comparten huella de dispositivo o que provienen del mismo segmento de red en una ventana de 24 h cuentan como una sola fuente. | ADR-0009 |
| RN-09 | **Límite de aportes:** máximo 20 reportes por cuenta en 10 minutos y un reporte por presentación y establecimiento por cuenta cada 24 h; los excesos se rechazan (HTTP 429). | ADR-0019 |
| RN-10 | **Deduplicación de establecimientos:** al proponer un establecimiento se buscan existentes a menos de 75 m con similitud de nombre ≥ 0,7; si existen, se ofrece seleccionarlos antes de crear uno nuevo. | ADR-0008 |
| RN-11 | **Cercanía del reportante:** el cliente calcula si el dispositivo está a ≤ 150 m del establecimiento al registrar y envía solo el resultado booleano y la precisión del GPS en categorías; el servidor nunca recibe coordenadas del reportante. | ADR-0018 |
| RN-12 | **Neutralidad del orden:** el orden de la comparación depende exclusivamente del criterio elegido por el usuario (precio por unidad, distancia o precio + desplazamiento con tarifa declarada); ningún atributo comercial interviene en el orden. | ADR-0013 |

# Requisitos funcionales del módulo comercial {#sec:comercial}

Tabla: Requisitos del módulo comercial {#tab:rf-comercial}

| ID | Requisito | Prioridad |
|:---:|---|:---:|
| RF-C01 | Reclamar voluntariamente el perfil de un establecimiento existente, con verificación de titularidad. | M |
| RF-C02 | Publicar y actualizar precios oficiales de forma individual, mediante lista rápida («sigue igual») o carga de archivo CSV. | M |
| RF-C03 | Publicar promociones con reglas: descuento porcentual, precio especial, pague X lleve Y, con vigencia de inicio y fin. | M |
| RF-C04 | Integrar la información oficial con la reportada por la comunidad según la política de conflicto (pregunta de diseño 1). | M |
| RF-C05 | Presentar las promociones separadas y etiquetadas, sin alterar el orden de la comparación. | M |
| RF-C06 | Alertas de bajada de precio para productos seguidos por el consumidor (opcional, se decide por ADR). | C |
| RF-C07 | Responder o disputar precios reportados sobre su negocio. | S |
| RF-C08 | Consultar los planes disponibles, sus precios y sus límites. | M |
| RF-C09 | Contratar o renovar un plan pagando un periodo mensual o anual a través de la pasarela de pagos (entorno de pruebas). | M |
| RF-C10 | Consultar el plan vigente, su fecha de vencimiento y el historial de pagos, y cancelar la renovación. | S |
| RF-C11 | Aplicar los límites del plan vigente al reclamo de establecimientos y a las promociones activas. | M |
| RF-C12 | Guardar, listar, elegir como predeterminado y eliminar métodos de pago (tarjeta o Nequi) y consultar el historial de pagos por páginas. | S |
| RF-C13 | Activar o desactivar la renovación automática del plan con un método de pago guardado. | C |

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
| RN-C12 | **Separación:** las promociones se presentan en un bloque aparte con la etiqueta «Promoción publicada por el comercio» y nunca se intercalan como resultado; solo si el usuario activa los descuentos directos, el descuento porcentual y el precio especial ajustan el precio por unidad, con marca visible. | ADR-0025 |

Tabla: Reglas de negocio de la suscripción {#tab:reglas-suscripcion}

| ID | Regla | ADR |
|:---:|---|:---:|
| RN-C05 | **Planes y límites:** Esencial ($0): 1 establecimiento verificado y 3 promociones activas por establecimiento; Comercio ($29.900 al mes o $299.000 al año, antes de IVA): 3 y 20; Multisede ($79.900 al mes o $799.000 al año): 15 y 20. Una cuenta sin suscripción vigente tiene el plan Esencial. Los precios son hipótesis por validar con comercios. | ADR-0028 |
| RN-C06 | **Neutralidad del plan:** ningún dato de planes, suscripciones o pagos interviene en el orden de la comparación, en la verificación de un establecimiento ni en la insignia «Comercio verificado» (refuerza RN-12). | ADR-0028, ADR-0013 |
| RN-C07 | **Vigencia:** un pago aprobado extiende la vigencia un mes o doce meses contados desde la fecha de fin vigente (o desde el pago, si ya venció). Cancelar impide nuevos pagos del periodo pero conserva los beneficios hasta la fecha de fin. | ADR-0029 |
| RN-C08 | **Vencimiento:** al llegar la fecha de fin, la cuenta vuelve a Esencial sin perder datos; los establecimientos que excedan el límite conservan su verificación y sus precios publicados pero quedan en solo lectura, y las promociones que excedan el límite se pausan, empezando por las más recientes. | ADR-0029 |
| RN-C10 | **Métodos guardados:** máximo cinco por cuenta; el primero queda como predeterminado y, al eliminar el predeterminado, lo reemplaza el más reciente. Solo se guardan la fuente de pago de la pasarela, la marca y los últimos cuatro dígitos (o el celular enmascarado); los datos de una tarjeta no se editan. | ADR-0031 |
| RN-C11 | **Renovación automática:** solo con tarjeta o Nequi guardados (PSE es un pago único); se cobra dentro de las 24 horas previas al fin del periodo, sin cobros simultáneos, con un reintento a las 8 horas tras un rechazo y como máximo dos intentos. | ADR-0031 |
| RN-C09 | **Integridad de los pagos:** el monto se calcula en el servidor a partir del plan y el periodo; cada pago tiene una referencia única y se aplica una sola vez; un evento de la pasarela solo se acepta con firma válida y con monto y moneda iguales a los del pago preparado. | ADR-0030 |

# Requisitos no funcionales {#sec:rnf}

Tabla: Requisitos no funcionales {#tab:rnf}

| ID | Característica (ISO/IEC 25010:2023) | Requisito | Escenario |
|:---:|---|---|:---:|
| RNF-01 | Capacidad de interacción — operabilidad | Registrar un precio en 15 s o menos en al menos el 80 % de los intentos, con red móvil limitada. | EC-01 |
| RNF-02 | Calidad de datos — actualidad (ISO/IEC 25012) | Un cambio de precio oficial deja de mostrar el anterior como vigente en ≤ 60 s. | EC-02 |
| RNF-03 | Seguridad — integridad; datos — credibilidad | Ningún dato no confiable se muestra como vigente sin advertencia; tasa de detección de reportes anómalos ≥ 90 % con falsos positivos ≤ 5 %. | EC-03 |
| RNF-04 | Eficiencia de desempeño — comportamiento temporal y capacidad | p95 de la consulta de comparación ≤ 2 s con 500 usuarios concurrentes y tasa de error < 1 %. | EC-04 |
| RNF-05 | Mantenibilidad — modificabilidad y modularidad | Incorporar el módulo comercial sin rediseño estructural del núcleo; desviación del esfuerzo ≤ 30 %. | EC-05 |
| RNF-06 | Adecuación funcional — corrección | El orden responde solo a criterios declarados y el contenido promocional se distingue en el 100 % de los casos. | EC-06 |
| RNF-07 | Eficiencia de desempeño — comportamiento temporal | p95 de «cercanos con mejor precio» ≤ 2 s con 200 usuarios concurrentes. | EC-07 |
| RNF-08 | Fiabilidad — tolerancia a fallos | Si el proveedor de mapas falla, la comparación y la lista de cercanos siguen operando. | EC-08 |
| RNF-09 | Seguridad — confidencialidad | Cero coordenadas del consumidor o del reportante persistidas o registradas en bitácoras. | EC-09 |
| RNF-10 | Fiabilidad — disponibilidad y recuperabilidad | El 100 % de los registros encolados sin conexión se sincroniza sin duplicados. | EC-10 |
| RNF-11 | Adecuación funcional — equidad entre comercios | Las solicitudes de corrección se marcan en disputa en ≤ 1 min y reciben primera respuesta en ≤ 48 h. | EC-11 |
| RNF-12 | Seguridad — resistencia | Ráfagas por encima del límite de aportes se rechazan en el 100 % de los casos sin degradar la consulta. | EC-12 |
| RNF-13 | Capacidad de interacción — inclusividad | Cero violaciones críticas o graves de WCAG 2.2 AA en los flujos principales (auditoría automatizada + revisión manual). | EC-13 |
| RNF-14 | Flexibilidad — instalabilidad | El sistema completo se levanta con un solo comando (`docker compose up`) con datos semilla. | — |
| RNF-15 | Mantenibilidad — capacidad de prueba | Cobertura de líneas ≥ 90 % en el paquete de dominio y ≥ 70 % global; reglas de negocio desarrolladas con TDD. | — |
| RNF-16 | Seguridad — autenticidad y responsabilidad | Autenticación con tokens de corta duración, roles, y bitácora de auditoría de toda acción de moderación. | — |
| RNF-17 | Seguridad — autenticidad | El 100 % de los eventos de pago con firma inválida se rechaza sin cambiar ningún estado. | EC-14 |
| RNF-18 | Fiabilidad — madurez (integridad de los cobros) | Ningún pago se aplica más de una vez, aunque el evento se repita o coincida con la conciliación. | EC-15 |
| RNF-19 | Fiabilidad — tolerancia a fallos | Si la pasarela no responde, la comparación, el registro de precios y el módulo comercial siguen operando. | EC-16 |
| RNF-20 | Seguridad — confidencialidad | La plataforma no recibe ni almacena datos de tarjetas: el navegador las tokeniza directamente en la pasarela; las llaves de la pasarela solo existen en variables de entorno y el despliegue académico usa exclusivamente llaves de prueba. | — |

## Restricciones

Tabla: Restricciones del proyecto {#tab:restricciones}

| ID | Restricción | Origen |
|:---:|---|---|
| R-01 | La plataforma es informativa; nada de ventas de productos, pagos entre consumidores y comercios, pedidos ni domicilios. El cobro de planes a comercios (ADR-0028) es una ampliación sujeta a la aprobación del docente. | Guía §4.3 |
| R-02 | Tratamiento de datos personales conforme a la Ley 1581 de 2012 y el Decreto 1074 de 2015 (autorización, finalidad, política, consultas y reclamos). | Guía §12 |
| R-03 | Información de precios y promociones con consideración de la Ley 1480 de 2011 (Estatuto del Consumidor). | Guía §12 |
| R-04 | Términos y condiciones con aceptación electrónica conforme a la Ley 527 de 1999. | Guía §12 |
| R-05 | No facilitar acuerdos ni coordinación de precios entre competidores (Ley 155 de 1959, Ley 1340 de 2009): no se ofrecen a los comercios vistas de precios de competidores distintas de las que ve cualquier consumidor, ni alertas dirigidas a competidores. | Guía §12 |
| R-06 | Respeto de licencias de componentes y términos de uso de fuentes de datos y mapas (OSM/ODbL, términos del DANE). | Guía §12 |
| R-07 | Despliegue de bajo costo, ejecutable localmente con un solo comando. | Decisión del equipo |
| R-08 | Equipo de 2 integrantes y un periodo académico; stack TypeScript. | Contexto |
| R-09 | Accesibilidad con referencia a WCAG 2.2 AA. | Guía §12 |
| R-10 | Pagos solo en un entorno de pruebas, sin dinero real ni afiliación comercial: la demostración usa la pasarela de pruebas compatible con Wompi (ADR-0032), porque Wompi exige registrar un comercio real para entregar llaves. | Decisión del equipo (proyecto académico) |

# Escenarios de calidad refinados {#sec:escenarios}

Los escenarios siguen el formato de seis partes de Bass, Clements y Kazman (fuente, estímulo, artefacto, entorno, respuesta, medida). Se conservan las medidas de la guía salvo cuando el análisis justificó precisarlas; cada ajuste se explica.

Tabla: Escenarios de referencia refinados (EC-01 a EC-06) {#tab:ec-ref}

| ID | Fuente / estímulo | Entorno | Respuesta | Medida (refinada) | Justificación del refinamiento |
|:---:|---|---|---|---|---|
| EC-01 | Reportante frente a la góndola registra un precio | Teléfono gama media, red 3G limitada (≈ 400 kbit/s, 400 ms RTT) o sin conexión | El registro se acepta (en línea o en cola local) | ≤ 15 s en ≥ 80 % de los intentos, en prueba con ≥ 8 usuarios; se mide desde que abre «Registrar» hasta la confirmación | Se fija el perfil de red y el punto de inicio y fin de la medición para que sea repetible |
| EC-02 | Comercio con perfil modifica un precio | Operación normal | La comparación deja de mostrar el precio anterior como vigente | ≤ 60 s (actualización síncrona de la proyección de lectura + caché de 30 s) | La guía deja el plazo al equipo; 60 s es imperceptible para el consumidor y permite caché |
| EC-03 | Usuario o grupo coordinado registra precios falsos | Operación normal, con datos de referencia | Los datos no confiables no se muestran como vigentes sin advertencia | 100 % de no confiables con advertencia o no vigentes; detección ≥ 90 % y falsos positivos ≤ 5 % sobre un conjunto sintético etiquetado de reportes anómalos | La guía pide definir la tasa; 90/5 equilibra seguridad y fricción para reportantes honestos |
| EC-04 | 500 usuarios concurrentes consultan comparaciones | Fin de semana de quincena, despliegue de referencia | Respuesta a la consulta | p95 ≤ 2 s y error < 1 % durante 10 min de carga sostenida | Se agrega tasa de error y duración para que la medida sea completa |
| EC-05 | Se incorpora el módulo comercial | Tras el corte 2 | Cambio implementado | Componentes modificados registrados; sin rediseño estructural; ≤ 20 % de los archivos del núcleo modificados; desviación del esfuerzo ≤ 30 % | Se cuantifica «sin rediseño estructural» para poder verificarlo con Git |
| EC-06 | Comercio publica una promoción | Operación normal | La comparación conserva su orden | Orden solo por criterios declarados; contenido promocional distinguible en el 100 % de los casos (prueba automatizada de invariancia) | Se especifica cómo se verifica |

Tabla: Escenarios nuevos identificados por el equipo (EC-07 a EC-16) {#tab:ec-nuevos}

| ID | Atributo | Fuente / estímulo | Entorno | Respuesta | Medida |
|:---:|---|---|---|---|---|
| EC-07 | Eficiencia de desempeño | 200 consumidores consultan «cercanos con mejor precio» con radio de 2 km | Carga pico | Lista ordenada con distancias | p95 ≤ 2 s, error < 1 % |
| EC-08 | Fiabilidad — tolerancia a fallos | El proveedor de teselas o de geocodificación no responde | Operación normal | La interfaz muestra la lista de resultados sin mapa y un aviso | Comparación disponible el 100 % del tiempo de la falla; aviso en ≤ 5 s |
| EC-09 | Seguridad — confidencialidad (privacidad de ubicación) | Consumidor o reportante usa su ubicación | Operación normal | La ubicación se usa de forma efímera | 0 coordenadas de usuarios en base de datos y bitácoras (auditoría automatizada) |
| EC-10 | Fiabilidad — recuperabilidad | Reportante registra sin conexión y luego recupera señal | Red intermitente | Sincronización automática idempotente | 100 % sincronizados, 0 duplicados |
| EC-11 | Adecuación funcional — equidad | Comercio solicita corregir un precio de su negocio | Operación normal | El precio queda marcado «en revisión» y entra a la cola de moderación | Marca en ≤ 1 min; primera respuesta ≤ 48 h |
| EC-12 | Seguridad — resistencia | Una cuenta o script envía una ráfaga de reportes | Operación normal | Rechazo con HTTP 429 | 100 % de los excesos rechazados; p95 de consulta sin degradación > 10 % |
| EC-13 | Capacidad de interacción — inclusividad | Persona con baja visión o que navega con teclado usa los flujos principales | Navegador móvil y de escritorio | Interfaz operable y perceptible | 0 violaciones críticas/graves (axe-core) en registro, comparación y mapa; contraste ≥ 4,5:1 |
| EC-14 | Seguridad — autenticidad | Un tercero envía un evento de pago falsificado para activar un plan | Operación normal | El evento se rechaza (HTTP 401) | 100 % de los eventos con firma inválida rechazados; 0 cambios de estado |
| EC-15 | Fiabilidad — integridad de los cobros | El mismo evento de pago llega varias veces y la conciliación consulta el mismo pago | Reintentos de la pasarela | Cada pago se aplica una sola vez | 0 periodos acreditados de más |
| EC-16 | Fiabilidad — tolerancia a fallos | La pasarela de pagos no responde | Operación normal | Solo el pago falla, con un aviso al comercio | Comparación y registro disponibles el 100 % del tiempo de la falla |

## Priorización mediante árbol de utilidad

Cada escenario se califica por su **importancia para el negocio** (A: alta, M: media, B: baja) y por la **dificultad arquitectónica** de satisfacerlo (A, M, B), como en ATAM. Los escenarios (A, A) y (A, M) son los que determinan la arquitectura.

Tabla: Priorización de escenarios {#tab:prioridad}

| ID | Importancia | Dificultad | Prioridad | Comentario |
|:---:|:---:|:---:|:---:|---|
| EC-03 | A | A | 1 | Sin credibilidad el comparador pierde su razón de ser |
| EC-04 | A | M | 2 | Lecturas mucho más frecuentes que escrituras |
| EC-05 | A | M | 3 | Evaluado explícitamente en el corte 3 |
| EC-02 | A | M | 4 | Condiciona la estrategia de caché y proyecciones |
| EC-06 | A | B | 5 | Crítico para la confianza; técnicamente acotado |
| EC-01 | A | M | 6 | Mayormente de interfaz y red |
| EC-09 | A | M | 7 | Obligación legal y ética |
| EC-07 | M | M | 8 | Consulta geoespacial |
| EC-10 | M | M | 9 | Cola local e idempotencia |
| EC-11 | M | B | 10 | Flujo de moderación |
| EC-12 | M | B | 11 | Limitación de tasa |
| EC-08 | M | B | 12 | Degradación elegante |
| EC-13 | M | B | 13 | Diseño de interfaz |
| EC-14 | A | M | 14 | Se agrega con el modelo de ingresos (corte 3) |
| EC-15 | A | M | 15 | Idempotencia de los cobros |
| EC-16 | M | B | 16 | La pasarela queda detrás de un puerto |

# Calidad de datos (ISO/IEC 25012) {#sec:datos}

## Características críticas

ISO/IEC 25012 define quince características de calidad de datos agrupadas en inherentes, dependientes del sistema y ambas. Para un comparador colaborativo, los datos críticos son los **precios reportados y oficiales**, el **catálogo** y el **directorio de establecimientos**. La @tab:c25012 prioriza las características y justifica su prioridad.

Tabla: Características de ISO/IEC 25012 priorizadas {#tab:c25012}

| Característica | Punto de vista | Prioridad | Razón |
|---|---|:---:|---|
| Credibilidad | Inherente | Crítica | Los precios provienen de fuentes con distinta confiabilidad (guía §2); es el problema central (EC-03). |
| Actualidad | Inherente | Crítica | Un precio desactualizado induce a error (EC-02, RN-03). |
| Exactitud | Inherente | Crítica | El valor y la presentación deben corresponder a la realidad observada. |
| Consistencia | Inherente | Alta | Mismo producto, mismas unidades y mismo establecimiento sin duplicados (RN-02, RN-10). |
| Completitud | Inherente | Alta | Cada reporte requiere presentación, establecimiento, valor y fecha; la cobertura por establecimiento determina la utilidad. |
| Trazabilidad | Ambas | Alta | Debe conocerse el origen (comunidad, comercio, referencia, sintético) y la historia de cada precio y de cada decisión de moderación. |
| Precisión | Ambas | Media | Precios en pesos enteros; contenido neto con la precisión de la etiqueta. |
| Comprensibilidad | Ambas | Alta | El consumidor debe entender estado, antigüedad y origen (RF-07). |
| Confidencialidad | Ambas | Alta | Ubicación y actividad de reportantes son datos personales (guía §12). |
| Conformidad | Ambas | Media | Ley 1581, Ley 1480 y licencias de datos (ODbL, DANE). |
| Disponibilidad | Del sistema | Media | Cubierta por EC-04 y EC-08. |
| Accesibilidad (de datos) | Ambas | Media | Datos utilizables por personas con discapacidad (EC-13). |
| Eficiencia | Ambas | Baja | Volúmenes moderados. |
| Portabilidad | Del sistema | Baja | Exportación de datos del titular (RF-19). |
| Recuperabilidad | Del sistema | Media | Copias de respaldo diarias y cola local sin pérdida (EC-10). |

## Requisitos de calidad de datos y métricas

Tabla: Requisitos de calidad de datos con métricas y umbrales {#tab:rcd}

| ID | Característica | Métrica | Fórmula | Umbral |
|:---:|---|---|---|:---:|
| RCD-01 | Credibilidad | Tasa de detección de reportes anómalos | anómalos detectados / anómalos en el conjunto de prueba | ≥ 0,90 |
| RCD-02 | Credibilidad | Tasa de falsos positivos | legítimos marcados como anómalos / legítimos | ≤ 0,05 |
| RCD-03 | Credibilidad | Precios no confiables mostrados como vigentes sin advertencia | casos / total de precios no confiables | 0 |
| RCD-04 | Actualidad | Proporción de precios vigentes dentro de su vida media | vigentes dentro de vida media / vigentes mostrados | ≥ 0,80 |
| RCD-05 | Actualidad | Latencia de propagación de un cambio oficial | t(visible en comparación) − t(cambio) | ≤ 60 s |
| RCD-06 | Exactitud | Exactitud de normalización por unidad | conversiones correctas / casos de prueba | 1,00 |
| RCD-07 | Consistencia | Duplicados de establecimiento no detectados | duplicados reales no advertidos / duplicados en conjunto de prueba | ≤ 0,10 |
| RCD-08 | Consistencia | Duplicados de presentación | presentaciones duplicadas activas / presentaciones activas | ≤ 0,02 |
| RCD-09 | Completitud | Reportes con atributos obligatorios | reportes completos / reportes | 1,00 (validación) |
| RCD-10 | Completitud | Cobertura de la canasta de referencia | presentaciones de la canasta con ≥ 3 establecimientos vigentes / presentaciones de la canasta | ≥ 0,60 en datos semilla |
| RCD-11 | Trazabilidad | Precios con origen y autor seudónimo registrados | precios con origen / precios | 1,00 |
| RCD-12 | Trazabilidad | Acciones de moderación auditadas | acciones con registro de auditoría / acciones | 1,00 |
| RCD-13 | Confidencialidad | Coordenadas de usuarios persistidas | ocurrencias en BD y bitácoras | 0 |
| RCD-14 | Comprensibilidad | Usuarios que interpretan correctamente el estado de un precio | aciertos / participantes (prueba de usabilidad) | ≥ 0,80 |

## Ciclo de vida del dato de precio

Un reporte pasa por los estados *recibido* → *evaluado* (cálculo de anomalía y confianza) → *publicado* (vigente o con advertencia) o *pendiente de corroboración* → *no vigente* (por antigüedad) u *oculto* (por moderación). Las transiciones y su efecto en la proyección de lectura se documentan en el documento de arquitectura (AS2-E1) y en ADR-0009 y ADR-0010.

# Matriz de trazabilidad {#sec:trazabilidad}

La matriz relaciona cada requisito con su escenario de calidad, la decisión de arquitectura que lo atiende y la prueba que lo verifica. Los identificadores de prueba siguen la convención: **PU** unitaria, **PI** integración, **PS** sistema (extremo a extremo), **PC** carga, **PUX** usabilidad y **PA** auditoría automatizada. La matriz es un artefacto vivo: se actualiza en cada corte.

Tabla: Matriz de trazabilidad requisito → escenario → decisión → prueba {#tab:trazabilidad}

| Requisito | Escenario | Decisión (ADR) | Prueba(s) |
|---|:---:|---|---|
| RF-01 | EC-04 | ADR-0002, ADR-0011 | PU-CAT-01, PI-CAT-01, PC-01 |
| RF-02, RF-07 | EC-04, EC-03 | ADR-0002, ADR-0009 | PU-CNF-01..06, PI-CMP-01, PS-01, PC-01 |
| RF-03, RN-01 | — | ADR-0011 | PU-NOR-01..08 |
| RF-04, RNF-01 | EC-01 | ADR-0006, ADR-0014 | PS-02, PUX-01 |
| RF-05, RNF-10 | EC-10 | ADR-0014 | PU-SYN-01, PI-REP-02, PS-03 |
| RF-06, RN-04, RN-05 | EC-03 | ADR-0009 | PU-CNF-01..06, PI-VOT-01 |
| RN-03, RNF-02 | EC-02 | ADR-0010, ADR-0014 | PU-VIG-01..04, PI-CMP-02 |
| RN-07, RN-08, RNF-03 | EC-03 | ADR-0009 | PU-ANO-01..05, PA-ANO-01 (conjunto sintético) |
| RF-08, RNF-08 | EC-08 | ADR-0007 | PS-04 (proveedor caído) |
| RF-09, RN-10 | — | ADR-0008 | PU-DUP-01..03, PI-EST-01 |
| RF-10, RN-12, RNF-07 | EC-07, EC-06 | ADR-0013, ADR-0007 | PU-ORD-01..04, PI-CER-01, PC-02 |
| RN-11, RNF-09 | EC-09 | ADR-0018 | PU-CER-01, PA-PRV-01 (auditoría de BD y bitácoras) |
| RF-12, RF-19, RNF-16 | EC-09 | ADR-0019, ADR-0018 | PI-AUT-01..03 |
| RF-13, RF-14 | EC-03, EC-11 | ADR-0009 | PI-MOD-01..03 |
| RF-15 | — | ADR-0014 | PI-REP-03 |
| RF-16, RNF-11 | EC-11 | ADR-0016 | PI-COR-01, PS-05 |
| RF-17 | — | ADR-0015 | PI-SEM-01 |
| RN-09, RNF-12 | EC-12 | ADR-0019 | PI-LIM-01, PC-03 |
| RNF-04 | EC-04 | ADR-0001, ADR-0002, ADR-0017 | PC-01 |
| RNF-05 | EC-05 | ADR-0001, ADR-0006 | PA-ARQ-01 (reglas de dependencias), métricas Git |
| RNF-06 | EC-06 | ADR-0013 | PU-ORD-01..04, PS-06 |
| RNF-13 | EC-13 | ADR-0006 | PA-ACC-01 (axe-core), revisión manual |
| RNF-14 | — | ADR-0017 | PS-00 (arranque desde cero) |
| RNF-15 | — | ADR-0006 | Informe de cobertura |
| RF-C01, RN-O03 | — | ADR-0027, ADR-0024 | PI-COM-01, PI-COM-02, PS-08 |
| RF-C02, RF-C04, RN-O01, RN-O02 | EC-02 | ADR-0012, ADR-0024 | PU-OFI-01..06, PI-COM-04, PI-COM-05, PS-08 |
| RF-C03, RN-C01..C04 | — | ADR-0025 | PU-PRO-01..08, PI-COM-06 |
| RF-C05, RN-C12 | EC-06 | ADR-0025, ADR-0013 | PU-PRO (participación en el orden), PI-COM-07, PS-08 |
| RF-C11, RN-C08 | — | ADR-0028, ADR-0029 | PI-COM-03, PI-COM-06, PI-COM-08 |
| RF-C08, RF-C09, RF-C10, RN-C05, RN-C07, RN-C08 | — | ADR-0028, ADR-0029 | PU-SUS-01..08, PI-SUS-01..02, PS-07 |
| RF-C11, RN-C06 | EC-06 | ADR-0028, ADR-0013 | PU-SUS (límites), PS-06 |
| RN-C09, RNF-17, RNF-18 | EC-14, EC-15 | ADR-0030 | PI-PAG-01, PI-PAG-02 |
| RNF-19 | EC-16 | ADR-0029 | PI-PAG-03 |
| RNF-20 | — | ADR-0029, ADR-0031 | PA-SEC-01 (revisión de secretos y configuración), PI-SUS-01 (ningún número de tarjeta en la base) |
| RF-C12, RN-C10 | — | ADR-0031 | PU-MDP-01..05, PI-MDP-01, PI-MDP-02, PI-SUS-06 |
| RF-C13, RN-C11 | EC-15 | ADR-0031 | PU-REN-01..04, PI-MDP-03, PI-MDP-04 |

# Referencias {-}

1. L. Bass, P. Clements y R. Kazman, *Software Architecture in Practice*, 4.ª ed. Boston, MA, EE. UU.: Addison-Wesley Professional, 2021.
2. ISO/IEC 25010:2023, *Systems and software engineering — Systems and software Quality Requirements and Evaluation (SQuaRE) — Product quality model*. Ginebra, Suiza: ISO, 2023.
3. ISO/IEC 25012:2008, *Software engineering — Software product Quality Requirements and Evaluation (SQuaRE) — Data quality model*. Ginebra, Suiza: ISO, 2008.
4. W3C, *Web Content Accessibility Guidelines (WCAG) 2.2*, W3C Recommendation, 2023. [En línea]. Disponible: https://www.w3.org/TR/WCAG22/
5. Congreso de Colombia, Ley 1581 de 2012, «Por la cual se dictan disposiciones generales para la protección de datos personales», 2012.
6. Congreso de Colombia, Ley 1480 de 2011, «Por medio de la cual se expide el Estatuto del Consumidor», 2011.
7. P. J. Rousseeuw y C. Croux, «Alternatives to the median absolute deviation», *Journal of the American Statistical Association*, vol. 88, n.º 424, pp. 1273–1283, 1993.
8. B. Iglewicz y D. C. Hoaglin, *How to Detect and Handle Outliers*. Milwaukee, WI, EE. UU.: ASQC Quality Press, 1993.
