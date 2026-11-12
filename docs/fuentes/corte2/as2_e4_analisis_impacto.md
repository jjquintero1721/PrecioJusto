---
titulo: Análisis de impacto y arquitectura v2
subtitulo: Efecto del módulo comercial sobre el núcleo, estimación del esfuerzo antes de modificarlo y arquitectura propuesta
codigo: AS2-E4
asignatura: Arquitectura de Software II
corte: "2"
version: "1.0"
fecha: 2026-10-23
salida: entregables/corte2/arquitectura/AS2_E4_Analisis_Impacto_Arquitectura_v2.docx
historial:
  - version: "1.0"
    fecha: 2026-10-23
    descripcion: Entrega del corte 2.
---

# Introducción

Este documento analiza, **antes de modificar el código**, el efecto del módulo comercial sobre el núcleo construido en el corte 2. Corresponde al entregable 4 de Arquitectura de Software II y sigue lo que pide la guía: el efecto sobre la arquitectura existente (@sec:impacto), la estimación del esfuerzo (@sec:esfuerzo), la arquitectura actualizada (@sec:v2) y los ADR nuevos o reemplazados (@sec:adr). El escenario que se pone a prueba es **EC-05**: incorporar el módulo sin rediseño estructural del núcleo, con ≤ 20 % de sus archivos modificados y una desviación del esfuerzo ≤ 30 %.

**Línea base.** El estado del núcleo antes del cambio se etiquetó en Git como `fin-rediseno-web` (después de rediseñar la interfaz de la PWA, para no atribuir ese rediseño al módulo). El contraste entre lo estimado aquí y lo real se hará en el corte 3 con `git diff --stat fin-rediseno-web..HEAD`.

**Planes para comercios.** El módulo comercial incluye los planes definidos desde el diseño (ADR-0028 a ADR-0031): límites de escala y suscripción prepagada con una pasarela de pagos. Su construcción se estima como un bloque aparte para poder medir cada parte.

# El cambio solicitado

Tabla: Requisitos del módulo comercial {#tab:requisitos}

| Id. | Requisito | Prioridad |
|:---:|---|:---:|
| RF-C01 | Reclamar voluntariamente el perfil de un establecimiento, con verificación (ADR-0027) | Debe |
| RF-C02 | Publicar y actualizar precios oficiales: individual, lista rápida «sigue igual» y carga CSV | Debe |
| RF-C03 | Publicar promociones: descuento porcentual, precio especial, pague X lleve Y, con vigencia | Debe |
| RF-C04 | Integrar la información oficial con la reportada (ADR-0012) | Debe |
| RF-C05 | Presentar las promociones separadas y etiquetadas, sin alterar el orden (ADR-0025) | Debe |
| RF-C06 | Alertas de bajada de precio | Aplazado (ADR-0026) |
| RF-C07 | Responder o disputar precios reportados sobre su negocio | Debería |
| RF-C08 | Consultar los planes, sus precios y sus límites (ADR-0028) | Debe |
| RF-C09 | Contratar o renovar un plan pagando un periodo en la pasarela, entorno de pruebas (ADR-0029) | Debe |
| RF-C10 | Consultar el plan vigente y los pagos; cancelar la renovación | Debería |
| RF-C11 | Aplicar los límites del plan al reclamo de establecimientos y a las promociones | Debe |
| RF-C12 | Métodos de pago guardados e historial de pagos por páginas (ADR-0031) | Debería |
| RF-C13 | Renovación automática con un método guardado (ADR-0031) | Podría |

# Línea base del núcleo

Tabla: Tamaño del núcleo en la línea base {#tab:base}

| Paquete | Archivos fuente (sin pruebas) | Observación |
|---|:---:|---|
| `src/domain` | 11 | Reglas puras |
| `src/contracts` | 1 | Esquemas Zod |
| `src/api` | 39 | Siete módulos, infraestructura, *worker*, semillas, OpenAPI |
| `src/web` | 18 | PWA (incluye `componentes.tsx`, `rutas.ts` e `Inicio.tsx` del rediseño) |
| **Total** | **69** (≈ 7 730 líneas) | Umbral de EC-05: ≤ 13 archivos modificados (20 %) |

# Componentes afectados {#sec:impacto}

La @tab:impacto clasifica cada componente según el efecto previsto. La estrategia (ADR-0024) es que el núcleo **defina puertos** que el módulo comercial implementa, de modo que la dependencia vaya siempre del módulo opcional hacia el núcleo.

Tabla: Análisis de impacto por componente {#tab:impacto}

| Componente | Efecto | Cambio previsto | Archivos del núcleo |
|---|:---:|---|:---:|
| Dominio — confianza | Modificado | Tipo de evidencia `oficial` (peso 0,70, vigencia declarada) y superación de reportes anteriores a un cambio oficial | 1 |
| Dominio — promociones | **Nuevo** | RN-C01 a RN-C04 con TDD | 0 (nuevo) |
| Dominio — índice | Modificado | Exportar promociones | 1 |
| Dominio — orden | Sin cambio | El precio efectivo con descuento directo se calcula antes de ordenar | 0 |
| Contratos | Modificado (aditivo) | Esquemas de perfil, precio oficial y promoción; `promociones[]` y origen `oficial` en la comparación | 1 |
| Esquema de base de datos | Modificado (aditivo) | Tablas `perfil_comercio`, `precio_oficial`, `promocion` y una migración | 1 |
| precios — proyector | Modificado | Consultar el puerto `FuenteEvidencias` | 1 |
| precios — fachada | Modificado | Exportar el puerto | 1 |
| comparación — servicio | Modificado | Puerto `ProveedorPromociones`, bloque de promociones y opción de descuentos directos | 1 |
| comparación — fachada | Modificado | Exportar el puerto | 1 |
| Módulo raíz | Modificado | Registrar el módulo comercial | 1 |
| OpenAPI | Modificado | Nuevas rutas | 1 |
| moderación | Modificado | Casos de reclamo de perfil y de conflicto persistente | 1 |
| PWA — estructura y comparación | Modificado | Pestaña «Mi comercio»; precio oficial y bloque de promociones | 2 |
| Módulo comercial (API) | **Nuevo** | Controlador, casos de uso, adaptadores de los puertos | 0 (nuevo) |
| PWA — «Mi comercio» | **Nuevo** | Reclamo, precios oficiales, «sigue igual», CSV, promociones | 0 (nuevo) |
| identidad, catálogo, establecimientos, confianza | Sin cambio | El rol `comercio` ya existe; la vigencia oficial la cubre el decaimiento | 0 |
| Dominio — suscripciones | **Nuevo** (planes) | Planes, límites, vigencia, transiciones, referencia de pago (RN-C05 a RN-C09) con TDD | 0 (nuevo) |
| Módulo de suscripciones (API) | **Nuevo** (planes) | Controlador, casos de uso, endpoint de eventos, puerto `PasarelaPagos` y adaptadores simulado y Wompi | 0 (nuevo) |
| Esquema, contratos, OpenAPI, módulo raíz | Modificado (planes) | Tablas `suscripcion`, `pago`, `evento_pago`; esquemas y rutas de planes y pagos (mismos archivos ya contados) | 0 adicionales |
| *Worker* | Modificado (planes) | Tarea periódica (cada 15 minutos) de vencimientos y conciliación | 1 |
| PWA — inicio | Modificado (planes) | Sección de planes en la página de inicio (los estilos van en un archivo nuevo del componente) | 1 |
| PWA — planes y pago | **Nuevo** (planes) | Checkout con tarjeta, Nequi y PSE; métodos guardados; renovación; historial (ADR-0031) | 0 (nuevo) |
| PWA — rutas y cuenta | Modificado (planes) | Ruta del checkout y botón «Plan de comercio» en la cuenta | 2 |

**Predicción:** el módulo comercial modifica 13 archivos del núcleo (18,8 % de 69) y agrega unos 14; los planes modifican 2 más y agregan unos 10. En total, **15 archivos del núcleo (21,7 %)**, por encima del umbral del 20 % de EC-05. Los planes tocan dos puntos de entrada del sistema que no tienen un punto de extensión (el *worker* y la página de inicio); por eso EC-05 se evaluará en dos mediciones: módulo comercial (umbral 20 %) y módulo comercial con planes.

**Rediseño estructural.** Ninguno: no se agregan contenedores ni se cambian los estilos de comunicación, el modelo de persistencia ni la proyección de lectura; las tablas existentes no cambian de forma.

# Riesgos

Tabla: Riesgos del cambio y mitigaciones {#tab:riesgos}

| Id. | Riesgo | Prob. | Impacto | Mitigación |
|:---:|---|:---:|:---:|---|
| RC-01 | Las promociones alteran el orden (EC-06) | Media | Alto | ADR-0025: criterio declarado opcional; pruebas de invariancia ampliadas |
| RC-02 | Suplantación de un comercio para publicar precios falsos | Media | Alto | ADR-0027: verificación por moderador; sin precios oficiales hasta verificar |
| RC-03 | Precio oficial desactualizado o engañoso | Alta | Medio | ADR-0012: contraste con la comunidad; marca de conflicto; vigencia y «sigue igual» |
| RC-04 | Superar el 20 % de archivos del núcleo modificados (EC-05) | Media | Medio | Puertos de extensión; revisión de diferencias antes de integrar |
| RC-05 | Degradación de la comparación por consultas adicionales (EC-04) | Baja | Medio | Una consulta indexada por producto para promociones; prueba de carga en el corte 3 |
| RC-06 | Coordinación de precios entre competidores (libre competencia) | Baja | Alto | El portal solo muestra los datos propios; sin alertas de precios de competidores (R-05) |
| RC-07 | Promociones sin condiciones claras (Ley 1480) | Media | Medio | Vigencia obligatoria y campo de condiciones; validación en el dominio |
| RC-09 | Un evento de pago falso o repetido activa o extiende un plan | Media | Alto | Verificación de la firma, coincidencia de monto, referencia única y registro de eventos (ADR-0030); EC-14 y EC-15 |
| RC-10 | Que pagar se perciba como comprar visibilidad o credibilidad | Baja | Alto | Planes limitados a la escala; RN-C06 y prueba de invariancia del orden con y sin suscripciones (EC-06) |
| RC-11 | La pasarela no responde o el equipo no tiene llaves de prueba | Media | Bajo | Adaptador simulado por defecto; la pasarela no participa en la comparación (EC-16) |

# Estimación del esfuerzo {#sec:esfuerzo}

## Método

Se combinan dos técnicas:

1. **Descomposición en tareas con estimación de tres puntos (PERT):** para cada tarea, horas-persona optimistas (O), más probables (M) y pesimistas (P). Esfuerzo esperado `E = (O + 4M + P) / 6` y desviación `σ = (P − O) / 6`.
2. **Analogía con el núcleo:** las estimaciones M se calibraron con la complejidad de componentes ya construidos (p. ej., el módulo de moderación como referencia para el módulo comercial de API).

Tabla: Estimación PERT por tarea (horas-persona) {#tab:pert}

| Id. | Tarea | O | M | P | E | σ |
|:---:|---|:---:|:---:|:---:|:---:|:---:|
| T1 | Reglas de promociones con TDD (RN-C01 a RN-C04) | 4 | 6 | 10 | 6,33 | 1,00 |
| T2 | Evidencia oficial y conflicto oficial/reportado en el dominio (TDD) | 3 | 5 | 9 | 5,33 | 1,00 |
| T3 | Esquema y migración | 1 | 2 | 4 | 2,17 | 0,50 |
| T4 | API: reclamo de perfil y precios oficiales (individual, «sigue igual», CSV) | 6 | 10 | 16 | 10,33 | 1,67 |
| T5 | API: promociones con vigencia | 3 | 5 | 8 | 5,17 | 0,83 |
| T6 | Puertos de extensión e integración con el proyector | 3 | 5 | 10 | 5,50 | 1,17 |
| T7 | Comparación: bloque de promociones, descuentos directos, etiquetas | 3 | 5 | 8 | 5,17 | 0,83 |
| T8 | PWA: portal «Mi comercio» y cambios en la comparación | 6 | 10 | 16 | 10,33 | 1,67 |
| T9 | Pruebas de integración y de sistema (EC-02, EC-06) | 4 | 6 | 10 | 6,33 | 1,00 |
| T10 | Documentación: ADR, arquitectura v2 final, OpenAPI | 3 | 4 | 6 | 4,17 | 0,50 |
| | **Subtotal módulo comercial** | **36** | **58** | **97** | **60,83** | **3,43** |
| T11 | Dominio de suscripciones con TDD (RN-C05 a RN-C09) | 3 | 4 | 7 | 4,33 | 0,67 |
| T12 | Esquema y migración de suscripciones y pagos | 1 | 1,5 | 3 | 1,67 | 0,33 |
| T13 | Puerto `PasarelaPagos`, adaptador simulado y adaptador Wompi (sandbox) | 3 | 5 | 9 | 5,33 | 1,00 |
| T14 | API de planes y suscripciones; endpoint de eventos con firma e idempotencia | 4 | 6 | 10 | 6,33 | 1,00 |
| T15 | Tarea del *worker*: vencimientos y conciliación | 1 | 1,5 | 3 | 1,67 | 0,33 |
| T16 | Aplicar los límites del plan en el módulo comercial | 1 | 1,5 | 3 | 1,67 | 0,33 |
| T17 | PWA: planes en el inicio, elegir plan y pagar, estado del plan | 4 | 6 | 10 | 6,33 | 1,00 |
| T18 | Pruebas de EC-14, EC-15 y EC-16 | 2 | 3,5 | 6 | 3,67 | 0,67 |
| T19 | Documentación: ADR, diagramas y actualización de entregables | 5 | 8 | 12 | 8,17 | 1,17 |
| T20 | Checkout propio con la API de Wompi: tarjeta, Nequi y PSE (ADR-0031) | 4 | 7 | 12 | 7,33 | 1,33 |
| T21 | Métodos guardados y renovación automática: dominio con TDD, API, *worker* y PWA | 5 | 8 | 13 | 8,33 | 1,33 |
| | **Subtotal planes** | **33** | **52** | **88** | **54,83** | **3,03** |
| | **Total** | **69** | **110** | **185** | **115,67** | **4,57** |

**Resultado:** el módulo comercial tiene un esfuerzo esperado de **60,8 horas-persona** (intervalo aproximado al 90 %: 56,4 a 65,2 h) y los planes, con el checkout, los métodos guardados y la renovación automática, de **54,8 horas-persona**. El total es de **115,7 horas-persona**, con un intervalo aproximado al 90 % de **109,8 a 121,5 horas** (E ± 1,28 σ, suponiendo independencia entre tareas; σ total = √(3,43² + 3,03²) ≈ 4,57). Equivale a **66 puntos de historia** en escala de Fibonacci: 36 del módulo comercial (T4 y T8 de 8; T1, T2, T6, T7 y T9 de 3; T5 y T10 de 2; T3 de 1) y 30 de los planes (T20 y T21 de 5; T11, T13, T14, T17 y T19 de 3; T18 de 2; T12, T15 y T16 de 1). Estas horas son la estimación formal que se contrastará con el esfuerzo real (EC-05), no un calendario de trabajo.

**Registro del esfuerzo real.** En el corte 3 se contrastan las horas reales por tarea y las métricas del repositorio (archivos del núcleo modificados, archivos nuevos y líneas) desde `fin-rediseno-web`, separando las tareas T1 a T10 de las T11 a T21.

# Arquitectura v2 propuesta {#sec:v2}

## Contenedores

No cambian: la PWA, el proxy, la API, el *worker* y la base de datos siguen siendo los de la @fig:contenedores-v2. El módulo comercial y el de suscripciones son módulos más de la API; la única novedad es un sistema externo, la pasarela de pagos en su entorno de pruebas, detrás de un puerto (ADR-0029).

![Vista de contenedores (sin cambios en la v2) {#fig:contenedores-v2}](../../diagramas/render/c4-contenedores.png)

## Componentes

La @fig:componentes-v2 muestra el módulo comercial, los dos puertos de extensión que el núcleo define y el módulo implementa, y el módulo de suscripciones con su puerto `PasarelaPagos`. Las flechas de dependencia van de los módulos opcionales hacia el núcleo; el núcleo nunca importa el módulo comercial ni el de suscripciones (regla verificada por dependency-cruiser). El módulo comercial consulta los límites del plan a través del servicio `LimitesPlan`; si el módulo de suscripciones se desactiva, todas las cuentas quedan en el plan Esencial.

<!-- horizontal -->

![Componentes de la arquitectura v2: módulo comercial, módulo de suscripciones y puertos de extensión {#fig:componentes-v2}](../../diagramas/render/v2-componentes-comercial.png)

## Modelo de datos

![Entidades nuevas del módulo comercial y de las suscripciones {#fig:datos-v2}](../../diagramas/render/v2-modelo-datos-comercial.png)


## Escenario crítico: cambio de precio oficial (EC-02)

La @fig:secuencia-v2 muestra cómo un cambio de precio oficial deja de mostrar el anterior como vigente: la proyección se recalcula en la misma transacción y la caché se invalida; las demás réplicas convergen en ≤ 30 s, dentro del plazo de 60 s de EC-02.

![Secuencia de publicación de un precio oficial {#fig:secuencia-v2}](../../diagramas/render/v2-secuencia-precio-oficial.png)

## Escenario crítico: pago de una suscripción (EC-14, EC-15)

La @fig:secuencia-pago muestra el pago de un plan en el checkout propio (ADR-0031): el navegador tokeniza la tarjeta directamente en Wompi, el monto se calcula en el servidor y el resultado se aplica una sola vez, venga de la respuesta de la transacción, de un evento firmado cuyo monto coincide, de la consulta del navegador o de la conciliación de la tarea periódica, que además cobra las renovaciones automáticas. La @fig:estados-suscripcion muestra los estados de la suscripción.

![Secuencia del pago de una suscripción {#fig:secuencia-pago}](../../diagramas/render/v2-secuencia-pago-suscripcion.png)

<!-- vertical -->

![Estados de una suscripción prepagada {#fig:estados-suscripcion}](../../diagramas/render/v2-estados-suscripcion.png)

# Decisiones nuevas o reemplazadas {#sec:adr}

Tabla: ADR del cambio {#tab:adr}

| ADR | Decisión | Estado |
|---|---|---|
| ADR-0012 | Conflicto entre precio oficial y reportado (registrado en el corte 1) | Propuesto; se acepta al implementarse |
| ADR-0024 | Módulo comercial en el monolito con puertos de extensión | Propuesto |
| ADR-0025 | Neutralidad frente a las promociones (descuentos directos solo a pedido del usuario) | Propuesto |
| ADR-0026 | Alertas de bajada de precio | Rechazado para este periodo |
| ADR-0027 | Verificación del reclamo de perfil de comercio | Propuesto |

Los planes para comercios usan las decisiones de base ADR-0028 a ADR-0031 (AS2-E2). Durante la construcción del núcleo se registraron además ADR-0021, ADR-0022 y ADR-0023 (AS2-E3).

# Referencias {-}

1. L. Bass, P. Clements y R. Kazman, *Software Architecture in Practice*, 4.ª ed. Addison-Wesley Professional, 2021 (capítulo de modificabilidad).
2. B. W. Boehm, *Software Engineering Economics*. Englewood Cliffs, NJ, EE. UU.: Prentice Hall, 1981.
3. S. McConnell, *Software Estimation: Demystifying the Black Art*. Redmond, WA, EE. UU.: Microsoft Press, 2006.
4. Congreso de Colombia, Ley 1480 de 2011, Estatuto del Consumidor, 2011.
5. Wompi, «Fuentes de pago», documentación para desarrolladores, Colombia. [En línea]. Disponible en: https://docs.wompi.co/docs/colombia/fuentes-de-pago/ (consultado el 22 de octubre de 2026).
6. Wompi, «Eventos», documentación para desarrolladores, Colombia. [En línea]. Disponible en: https://docs.wompi.co/docs/colombia/eventos/ (consultado el 22 de octubre de 2026).
7. Wompi, «Widget & Checkout Web», documentación para desarrolladores, Colombia. [En línea]. Disponible en: https://docs.wompi.co/docs/colombia/widget-checkout-web/ (consultado el 22 de octubre de 2026).
8. Wompi, «Datos de prueba en Sandbox», documentación para desarrolladores, Colombia. [En línea]. Disponible en: https://docs.wompi.co/docs/colombia/datos-de-prueba-en-sandbox/ (consultado el 22 de octubre de 2026).
