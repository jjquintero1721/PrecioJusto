---
titulo: Documento de arquitectura v1 del núcleo
subtitulo: Contexto, impulsores arquitectónicos, alternativas, arquitectura seleccionada (C4) y contrato preliminar de la API
codigo: AS2-E1
asignatura: Arquitectura de Software II
corte: "1"
version: "1.0"
fecha: 2026-10-23
salida: entregables/corte1/arquitectura/AS2_E1_Documento_Arquitectura_v1.docx
historial:
  - version: "1.0"
    fecha: 2026-10-23
    descripcion: Entrega del corte 1.
---

# Introducción

Este documento presenta la arquitectura del **núcleo** de PrecioJusto y la justifica frente a los escenarios de calidad priorizados. Corresponde al entregable 1 de Arquitectura de Software II y sigue el orden que pide la guía: contexto del problema (@sec:contexto), requisitos y escenarios que determinan la arquitectura (@sec:impulsores), comparación de alternativas (@sec:alternativas), arquitectura seleccionada en el modelo C4 (@sec:arquitectura) y contrato preliminar de la API (@sec:api). Las decisiones se registran en ADR (AS2-E2) y los requisitos completos están en MC-E2.

El núcleo comprende el catálogo de productos, el registro colaborativo de precios, el directorio de establecimientos y la comparación. Desde el diseño se prevén dos módulos que se construyen después sobre el mismo núcleo: el **módulo comercial** (perfiles, precios oficiales y promociones) y los **planes para comercios**, que sostienen la plataforma con un modelo *freemium* (ADR-0028).

# Contexto del problema {#sec:contexto}

La información de precios de la canasta familiar está dispersa: las cadenas la publican en sus canales, las tiendas de barrio no la publican en ningún medio y las promociones cambian con frecuencia. PrecioJusto propone que los usuarios registren los precios que observan y que cualquiera pueda compararlos; los comercios pueden publicar precios oficiales y promociones. El problema técnico de fondo es que la información viene de **fuentes con distinta confiabilidad** y aun así debe mostrarse de forma confiable, actualizada y neutral.

Tabla: Actores y su implicación arquitectónica {#tab:actores}

| Actor | Necesidad principal | Implicación arquitectónica |
|---|---|---|
| Consumidor | Saber rápido dónde es más económico un producto | Ruta de lectura optimizada (EC-04); estado y origen de cada precio visibles |
| Reportante | Registrar un precio en segundos, con señal limitada | PWA liviana con cola sin conexión e idempotencia (EC-01, EC-10) |
| Comercio | Corregir información errónea; publicar precios y promociones | Corrección desde el núcleo (EC-11); punto de extensión para el módulo comercial (EC-05) |
| Moderador | Atender reportes dudosos | Detección automática y cola priorizada (EC-03) |

El trabajo de campo (CAMPO-04) indica que la mayoría no dedicaría más de 20 s a registrar un precio, que la señal dentro de los establecimientos suele ser mala y que la confirmación por varias personas es la señal de confianza más valorada. El *benchmarking* de 14 soluciones (CAMPO-05) muestra que ninguna cubre las tiendas de barrio en Colombia y que los sistemas colaborativos que funcionan combinan cercanía, confirmación por terceros, reputación y detección de atípicos.

# Impulsores arquitectónicos {#sec:impulsores}

## Requisitos que determinan la estructura

- **RF-02 y RF-10, comparación y cercanos:** lecturas muy frecuentes, con filtro geográfico y orden declarado.
- **RF-04 a RF-06, registro, cola sin conexión y votos:** escrituras poco frecuentes que cambian lo que se muestra como vigente.
- **RN-04 a RN-08, confianza y anomalías:** un cálculo que debe ser correcto en el momento de publicar.
- **RF-C01 a RF-C13, módulo comercial y planes:** el cambio que la arquitectura debe absorber sin rediseño.

## Escenarios de calidad priorizados

Tabla: Escenarios de calidad priorizados (detalle en MC-E2) {#tab:escenarios}

| Prioridad | ID | Atributo | Medida |
|:---:|:---:|---|---|
| 1 | EC-03 | Credibilidad | No confiables nunca vigentes sin advertencia; detección ≥ 90 %, falsos positivos ≤ 5 % |
| 2 | EC-04 | Desempeño | p95 ≤ 2 s con 500 usuarios concurrentes; error < 1 % |
| 3 | EC-05 | Modificabilidad | Módulo comercial sin rediseño; ≤ 20 % de archivos del núcleo modificados |
| 4 | EC-02 | Actualidad | El precio anterior deja de mostrarse como vigente en ≤ 60 s |
| 5 | EC-06 | Neutralidad | Orden solo por criterio declarado; promociones distinguibles en el 100 % |
| 6 | EC-01 | Interacción | Registro en ≤ 15 s en el 80 % de los intentos con red limitada |
| 7 | EC-09 | Privacidad | 0 coordenadas de usuarios guardadas |
| 8 | EC-07 | Desempeño de cercanos | p95 ≤ 2 s con 200 usuarios |

## Restricciones

Plataforma informativa: no vende productos ni intermedia compras; el único cobro es el plan de los comercios, procesado por una pasarela de pagos (R-01). Cumplimiento de las leyes 1581 de 2012, 1480 de 2011 y 527 de 1999 (R-02 a R-05); licencias de datos y mapas (R-06); despliegue de bajo costo con un solo comando (R-07); equipo de dos personas y *stack* TypeScript (R-08); accesibilidad WCAG 2.2 AA (R-09).

# Alternativas candidatas {#sec:alternativas}

- **A. Monolito modular con proyección de lectura.** Un servicio desplegable con módulos por contexto del dominio, PostgreSQL + PostGIS y una proyección `precio_vigente` actualizada en la misma transacción de cada aporte (@fig:alt-a).
- **B. Microservicios orientados a eventos.** Un servicio y una base por contexto, un *broker* de mensajes y un almacén de lectura alimentado por eventos (@fig:alt-b).
- **C. *Backend* como servicio.** Base gestionada con API generada y la lógica de confianza en funciones en la nube.

![Alternativa A: monolito modular con proyección de lectura {#fig:alt-a}](../../diagramas/render/alternativa-a.png)

![Alternativa B: microservicios orientados a eventos {#fig:alt-b}](../../diagramas/render/alternativa-b.png)

Cada alternativa se calificó de 1 a 5 frente a criterios derivados de los escenarios. EC-05 tiene el mayor peso porque la guía lo evalúa en el corte 3.

Tabla: Matriz de decisión ponderada {#tab:matriz}

| Criterio | Peso | A | B | C | Razón principal |
|---|:---:|:---:|:---:|:---:|---|
| Modificabilidad (EC-05) | 0,20 | 4 | 4 | 2 | En C la lógica se dispersa entre la base y funciones |
| Credibilidad (EC-03) | 0,15 | 5 | 3 | 3 | A publica el estado correcto en una transacción; B y C tienen consistencia eventual |
| Desempeño de lectura (EC-04, EC-07) | 0,15 | 4 | 4 | 4 | Las tres pueden leer de una proyección con caché |
| Actualidad (EC-02) | 0,10 | 5 | 3 | 4 | A actualiza la proyección de forma síncrona |
| Costo de operación | 0,15 | 5 | 2 | 4 | B exige *broker*, varias bases y orquestación |
| Esfuerzo para el equipo | 0,15 | 4 | 2 | 3 | B exige trazabilidad distribuida y contratos de eventos |
| Privacidad y tolerancia a fallos | 0,05 | 4 | 4 | 2 | En C los datos quedan en un proveedor externo |
| Escalabilidad futura | 0,05 | 3 | 5 | 4 | B escala por servicio |
| **Total** | **1,00** | **4,35** | **3,20** | **3,20** | |

La decisión es robusta: aunque se triplique el peso de la escalabilidad, A obtiene 4,15 y B 3,50. Se selecciona la **alternativa A** (ADR-0001); los patrones descartados (CQRS completo, *Event Sourcing*, Saga) se justifican en ADR-0003.

# Arquitectura seleccionada {#sec:arquitectura}

## Contexto (C4 nivel 1)

La plataforma interactúa con los cuatro actores y con cinco sistemas externos: teselas del mapa (OpenStreetMap), geocodificación, correo, SIPSA del DANE como referencia mayorista y la pasarela de pagos Wompi para los planes de los comercios. El navegador entrega los datos de la tarjeta directamente a la pasarela, de modo que la plataforma nunca recibe sus números (ADR-0029 y ADR-0031).

![Diagrama de contexto (C4, nivel 1) {#fig:c4-contexto}](../../diagramas/render/c4-contexto.png)

## Contenedores (C4 nivel 2)

![Diagrama de contenedores (C4, nivel 2) {#fig:c4-contenedores}](../../diagramas/render/c4-contenedores.png)

Tabla: Contenedores {#tab:contenedores}

| Contenedor | Responsabilidad | Tecnología | ADR |
|---|---|---|---|
| PWA | Interfaz móvil, cola de registros sin conexión, mapa | React, Vite, Service Worker, IndexedDB, Leaflet | 0006, 0007 |
| Proxy inverso | TLS, estáticos, reparto entre réplicas, límite por IP | Caddy | 0017, 0019 |
| API | Casos de uso, validación, autenticación, límites de aportes | NestJS sobre Fastify, Drizzle, Zod | 0001, 0005 |
| *Worker* | Tareas diferidas: estadísticas, decaimiento, reputación; vencimientos de planes y conciliación de pagos | Misma imagen que la API, pg-boss | 0004, 0014, 0029 |
| Base de datos | Modelo transaccional, proyección `precio_vigente`, cola de tareas | PostgreSQL 16 + PostGIS | 0020 |

La API es un **monolito modular**: `identidad`, `catalogo`, `establecimientos`, `precios`, `confianza`, `comparacion` y `moderacion` forman el núcleo; `comercial` y `suscripciones` son módulos que se conectan al núcleo sin que este dependa de ellos. Las reglas de negocio puras (normalización, vigencia, confianza, anomalías, orden) viven en un paquete de dominio sin dependencias de infraestructura, y las reglas de dependencia entre módulos se verifican en la integración continua.

## Componentes de las partes críticas (C4 nivel 3)

**Registro y confianza.** El caso de uso `RegistrarReporte` valida, aplica idempotencia y límites, evalúa la anomalía y la confianza con funciones del dominio y actualiza la proyección en la misma transacción; el resto del trabajo se encola (@fig:c4-precios).

![Componentes del registro y del cálculo de confianza {#fig:c4-precios}](../../diagramas/render/c4-componentes-precios.png)

**Comparación.** La lectura usa caché, la proyección indexada con filtro espacial `ST_DWithin` y una función pura del dominio que ordena según el criterio que elige el usuario (@fig:c4-comparacion).

![Componentes de la comparación y del catálogo {#fig:c4-comparacion}](../../diagramas/render/c4-componentes-comparacion.png)

<!-- horizontal -->

## Modelo de datos

![Modelo de datos del núcleo {#fig:modelo}](../../diagramas/render/modelo-datos.png)

<!-- vertical -->

Los reportes de precio son inmutables; lo que se muestra se lee de la proyección `precio_vigente`, que guarda el precio publicado de cada par producto–establecimiento con su confianza, estado y origen. La reputación es privada y el correo se guarda cifrado.

## Despliegue

Docker Compose sobre una máquina virtual Linux, con dos réplicas de la API detrás del proxy, el *worker* y PostGIS con respaldo diario (ADR-0017). El mismo archivo levanta el sistema en local.

![Vista de despliegue {#fig:despliegue}](../../diagramas/render/despliegue.png)

## Cómo responde la arquitectura a los escenarios

Tabla: Tácticas por escenario prioritario {#tab:tacticas}

| Escenario | Tácticas | ADR |
|---|---|---|
| EC-03 Credibilidad | Confianza y anomalías calculadas antes de publicar; independencia de fuentes; reputación acotada; moderación auditada | 0004, 0009, 0019 |
| EC-04 y EC-07 Desempeño | Proyección de lectura indexada (GiST); caché de 30 s; réplicas de la API | 0002, 0017, 0020 |
| EC-05 Modificabilidad | Módulos con fachadas; dominio puro; reglas de dependencia en CI; evidencias genéricas como punto de extensión | 0001, 0006, 0012 |
| EC-02 Actualidad | Actualización síncrona de la proyección; caché corta | 0002, 0014 |
| EC-06 Neutralidad | Orden por función pura con criterio declarado; promociones separadas | 0013 |
| EC-01 Interacción | PWA liviana; cercanía calculada en el dispositivo; pocos campos | 0006, 0014 |
| EC-09 Privacidad | Ubicación efímera y redondeada; bitácoras sin coordenadas | 0018 |

# Contrato preliminar de la API {#sec:api}

API REST con JSON, versionada en la ruta y documentada con OpenAPI 3.1; los errores siguen RFC 9457 (ADR-0005).

Tabla: Recursos del contrato preliminar (/api/v1) {#tab:api}

| Método y ruta | Propósito | Acceso | Requisito |
|---|---|---|---|
| `GET /productos?q=` | Buscar productos y presentaciones | Público | RF-01 |
| `GET /establecimientos` · `POST /establecimientos` | Listar por cercanía; proponer (409 si hay duplicados probables) | Público / Reportante | RF-08, RF-09 |
| `GET /comparaciones` | Comparar con criterio de orden declarado | Público | RF-02, RF-03 |
| `GET /comparaciones/cercanos` | Cercanos con mejor precio | Público | RF-10 |
| `POST /reportes` | Registrar precio (`Idempotency-Key`) | Reportante | RF-04, RF-05 |
| `POST /reportes/{id}/votos` | Confirmar o refutar | Reportante | RF-06 |
| `POST /denuncias` · `POST /correcciones` | Denunciar; corrección de un comercio | Público | RF-13, RF-16 |
| `GET /moderacion/casos` · `POST /moderacion/casos/{id}/decision` | Cola y decisiones auditadas | Moderador | RF-14 |
| `POST /auth/registro` · `POST /auth/sesion` | Cuenta y sesión | Público | RF-12 |
| `GET /me/datos` · `DELETE /me/datos` | Consulta y supresión de datos | Titular | RF-19 |
| `GET /planes` · `POST /suscripciones` | Planes y contratación de un plan | Público / Comercio | RF-C08, RF-C09 |

La respuesta de la comparación incluye siempre el criterio aplicado, para que el orden sea verificable:

```json
{
  "criterio": { "codigo": "precio_unidad", "descripcion": "Precio por kg, de menor a mayor" },
  "items": [
    { "establecimiento": { "nombre": "Tienda Don Hernando" }, "valorCop": 4100, "precioUnidad": 8200,
      "unidadBase": "kg", "estado": "vigente", "confianza": 0.71, "fuentes": 3, "origen": "comunidad" }
  ]
}
```

# Referencias {-}

1. S. Brown, «The C4 model for visualising software architecture». [En línea]. Disponible: https://c4model.com
2. M. Nygard, «Documenting architecture decisions», Cognitect, 2011. [En línea]. Disponible: https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions
3. L. Bass, P. Clements y R. Kazman, *Software Architecture in Practice*, 4.ª ed. Boston, MA, EE. UU.: Addison-Wesley, 2021.
4. M. Richards y N. Ford, *Fundamentals of Software Architecture*. Sebastopol, CA, EE. UU.: O'Reilly Media, 2020.
5. OpenAPI Initiative, «OpenAPI Specification v3.1.0», 2021. [En línea]. Disponible: https://spec.openapis.org/oas/v3.1.0
6. M. Nottingham, E. Wilde y S. Dalal, «Problem Details for HTTP APIs», RFC 9457, IETF, 2023.
