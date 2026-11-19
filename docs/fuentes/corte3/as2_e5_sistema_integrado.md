---
titulo: Sistema integrado
subtitulo: Núcleo y módulo comercial integrados y desplegados, con guía de uso y demostración funcional
codigo: AS2-E5
asignatura: Arquitectura de Software II
corte: "3"
version: "1.0"
fecha: 2026-11-03
salida: entregables/corte3/arquitectura/AS2_E5_Sistema_Integrado.docx
historial:
  - version: "1.0"
    fecha: 2026-11-03
    descripcion: Versión inicial para el corte 3.
---

# Introducción

Este documento presenta el sistema PrecioJusto con el núcleo, el módulo comercial y la ampliación del corte 3 (canasta comparada y entrega continua, @sec:ampliacion) **integrados y desplegados**. Corresponde al entregable 5 de Arquitectura de Software II. Describe la arquitectura final en ejecución, cómo se despliega con un solo comando, la API documentada, una guía de uso por actor y la evidencia de la demostración funcional. La evaluación de la arquitectura y el análisis de cómo respondió al cambio están en AS2-E6; la evaluación de la calidad, en MC-E5.

El código está en el repositorio del proyecto. Este documento describe el estado de la etiqueta `lote-7` más la configuración de la caché que se agregó para la evaluación (ver la @sec:configuracion).

# Arquitectura en ejecución {#sec:arquitectura}

El sistema es un **monolito modular** (ADR-0001) con una PWA, una API con dos réplicas detrás de un proxy inverso, un *worker* de tareas periódicas y PostgreSQL con PostGIS. La @fig:contenedores-e5 muestra los contenedores y la @fig:componentes-e5 los componentes de la API en su versión final.

![Vista de contenedores del sistema integrado {#fig:contenedores-e5}](../../diagramas/render/c4-contenedores.png)

![Componentes de la API en la arquitectura final: núcleo, módulo comercial, módulo de suscripciones y puertos de extensión {#fig:componentes-e5}](../../diagramas/render/final-componentes.png)

Tabla: Módulos de la API en el sistema integrado {#tab:modulos}

| Módulo | Tipo | Responsabilidad | Depende de |
|---|---|---|---|
| `identidad` | Núcleo | Registro, sesión, roles, consentimientos y derechos del titular | — |
| `catalogo` | Núcleo | Productos, presentaciones, búsqueda por nombre normalizado, sinónimos y similitud | — |
| `establecimientos` | Núcleo | Establecimientos, duplicados, geocodificación | — |
| `precios` | Núcleo | Reportes, votos, proyección de lectura, modelo de confianza; puerto `FuenteEvidencias` | catálogo, establecimientos |
| `comparacion` | Núcleo | Comparación neutral y cercanos; puerto `ProveedorPromociones` | precios |
| `moderacion` | Núcleo | Cola priorizada, decisiones auditadas, correcciones; puerto `RegistroDecisiones` | precios |
| `confianza` | Núcleo | Reputación y agrupación de fuentes | — |
| `suscripciones` | Opcional | Planes, checkout, métodos de pago, renovación, eventos de la pasarela | — (el núcleo no la conoce) |
| `comercial` | Opcional | Reclamo y verificación, precios oficiales, carga por archivo, promociones | precios, comparación, moderación, suscripciones |
| `canasta` | Opcional (ampliación) | Canasta comparada de hasta 20 productos, sin guardar la lista | precios, catálogo, comparación |

La regla de dependency-cruiser `nucleo-no-depende-de-modulos-opcionales` impide que un módulo del núcleo importe `comercial`, `suscripciones` o `canasta`; se verifica en cada integración continua. Los tres puertos del núcleo son registros con una implementación vacía por defecto: si el módulo comercial no se carga, el núcleo funciona igual que en el corte 2.

![Publicación de un precio oficial en el sistema integrado {#fig:secuencia-e5}](../../diagramas/render/final-secuencia-precio-oficial.png)

# Despliegue reproducible {#sec:despliegue}

## Un comando

Con Docker instalado, desde la raíz del repositorio:

```
docker compose up --build
```

El primer arranque construye las imágenes, aplica las seis migraciones, carga los datos de demostración (41 productos, 61 presentaciones, 30 establecimientos, 2 081 reportes sintéticos, 63 cuentas y un comercio verificado con precios oficiales y una promoción) y deja la plataforma en http://localhost:8080 en cerca de un minuto. La misma configuración corre en una máquina virtual de Azure, con HTTPS, en https://preciojusto-armenia.northcentralus.cloudapp.azure.com (AS2-E3).

Tabla: Servicios del despliegue {#tab:servicios}

| Servicio | Imagen | Réplicas | Función |
|---|---|:---:|---|
| `db` | `postgis/postgis:16-3.4-alpine` | 1 | Base de datos con volumen persistente |
| `semillas` | API (`node dist/semillas/sembrar.js`) | 1 (termina) | Migraciones y datos de demostración |
| `api` | API NestJS + Fastify | 2 | API v1 detrás del proxy |
| `worker` | API (`node dist/worker.js`) | 1 | Vencimientos, renovaciones, conciliación de pagos y recálculo por decaimiento |
| `web` | Caddy 2 con la PWA compilada | 1 | Proxy inverso con reparto *round robin*, cabeceras de seguridad y archivos estáticos |

## Configuración {#sec:configuracion}

Todas las variables tienen un valor por defecto seguro para la demostración. Las principales están en la @tab:variables.

Tabla: Variables de configuración principales {#tab:variables}

| Variable | Por defecto | Efecto |
|---|---|---|
| `LIMITE_LECTURAS_POR_MINUTO` | 120 | Límite general de lecturas por IP (ADR-0019) |
| `CACHE_COMPARACION_MS` | 30000 | Vida de la caché de comparaciones de cada réplica; 0 la desactiva (se agregó para medir su efecto en EC-04 y EC-02) |
| `PAGOS_HABILITADOS` | true | Apaga los planes de pago sin afectar el resto (EC-16) |
| `PASARELA` | (vacío) | `simulada` o `wompi`; sin llaves de Wompi se usa la pasarela de demostración (ADR-0032) |
| `MOSTRAR_SINTETICOS` | true | Muestra los datos de demostración, siempre rotulados |
| `VERIFICACION_AUTOMATICA` | true | Verifica el correo automáticamente (local y demostración en Azure, que no tienen servidor de correo) |
| `SITIO` | `:80` | En el servidor, nombre DNS público para que Caddy obtenga el certificado TLS |

# API documentada {#sec:api}

La API REST v1 está descrita en **OpenAPI 3.1** (`docs/api/openapi.json`, servida en `/api/v1/openapi.json`), generada a partir de los contratos Zod para que el documento y la validación no diverjan. Los errores siguen RFC 9457 (*problem details*).

Tabla: Operaciones de la API v1 por grupo {#tab:operaciones}

| Grupo | Operaciones | Ejemplos |
|---|:---:|---|
| identidad | 6 | registro con tipo de cuenta, sesión, renovación, mis aportes, mis datos, supresión |
| catalogo | 3 | búsqueda de productos, categorías, propuesta de producto |
| establecimientos | 3 | listado, detalle, alta con detección de duplicados |
| reportes | 2 | registrar precio (idempotente), votar |
| comparacion | 3 | comparación, cercanos, historial de una presentación |
| moderacion | 4 | denuncias, correcciones, cola, decisión (incluye verificar y rechazar reclamos) |
| comercial | 9 | perfiles, reclamo, precios oficiales, «sigue igual», carga por archivo, promociones, retiro |
| suscripciones | 14 | planes, checkout, métodos de pago, renovación, historial, eventos de la pasarela |
| canasta | 1 | comparar una canasta (ampliación) |
| operacion | 1 | salud |
| **Total** | **46** | |

# Guía de uso {#sec:guia}

## Consumidor (sin cuenta)

1. En la página de inicio, buscar un producto; la búsqueda tolera tildes, plurales, sinónimos y algunos errores de escritura («panella» encuentra «panela»), pero no todos en palabras cortas («aseite» no encuentra «aceite», MC-E5, INC-13).
2. Elegir el criterio de orden: precio por kilo, litro o unidad; distancia; o precio más el costo del desplazamiento. El criterio se declara encima de los resultados.
3. Cada precio muestra su estado (vigente, con advertencia, pendiente), su antigüedad, el número de fuentes y, si lo publicó el comercio, la marca «Precio del comercio».
4. En «Canasta», armar una lista de hasta 20 productos con sus cantidades; la plataforma muestra el total por establecimiento, los productos sin precio en cada uno y el criterio de orden elegido. La lista se guarda solo en el dispositivo.
5. Las promociones aparecen en un bloque aparte. La casilla «Considerar descuentos directos de los comercios» aplica los descuentos y precios especiales vigentes al precio por unidad, con una marca visible.

![Comparación en el móvil con el bloque de promociones del comercio {#fig:guia-promociones}](../../diagramas/render/capturas/comparar-promociones.png)

![Precio publicado por el comercio con la promoción aplicada al activar los descuentos directos {#fig:guia-oficial}](../../diagramas/render/capturas/comparar-precio-comercio.png)

## Reportante

1. Crear una cuenta eligiendo «Registrar y confirmar precios que veo».
2. En «Registrar», buscar el producto, elegir la presentación y el establecimiento sugerido por cercanía, escribir el precio y enviar. Sin conexión, el registro se guarda y se envía al recuperar la señal.
3. En la comparación, «Lo vi igual» o «Ya no es así» confirman o refutan precios de otras personas.

## Comercio

1. Crear una cuenta eligiendo «Publicar los precios de mi comercio».
2. En «Mi comercio», reclamar el establecimiento y describir la prueba de titularidad. Un moderador la revisa.
3. Con el establecimiento verificado: publicar o cambiar precios, confirmar que «siguen igual», cargar un archivo con líneas `GTIN;precio` y crear promociones de descuento porcentual, precio especial o «pague X lleve Y», con vigencia.
4. En «Mi cuenta» → «Plan de comercio», ampliar el plan, guardar métodos de pago y activar la renovación automática. En la demostración no se cobra dinero real.

![Portal «Mi comercio» con precios oficiales y promociones {#fig:guia-comercio}](../../diagramas/render/capturas/mi-comercio.png)

![Creación de una promoción con vista previa del precio {#fig:guia-nueva-promo}](../../diagramas/render/capturas/nueva-promocion.png)

## Moderador

La cola muestra los casos del más urgente al menos urgente, con el contexto para decidir: precios anómalos, denuncias, solicitudes de corrección de comercios y reclamos de establecimientos («Verificar comercio» o «Rechazar reclamo»). Cada decisión queda auditada.

![Cola de moderación {#fig:guia-moderacion}](../../diagramas/render/capturas/moderacion.png)

# Demostración funcional {#sec:demostracion}

La demostración sigue el guion SUST-02. Su núcleo es el flujo completo del módulo comercial, que la prueba de sistema **PS-08** ejecuta de extremo a extremo en el navegador: una cuenta nueva se registra como comercio, reclama un establecimiento, un moderador lo verifica, el comercio publica un precio y una promoción, y la comparación los muestra en su lugar, con auditoría de accesibilidad en cada pantalla.

Tabla: Pruebas automatizadas del sistema integrado {#tab:pruebas}

| Nivel | Cantidad | Resultado | Herramienta |
|---|:---:|:---:|---|
| Unitarias del dominio (reglas de negocio con TDD) | 101 | Todas pasan | Vitest |
| Unitarias e integración de la API (con PostGIS real) | 51 | Todas pasan | Vitest + Testcontainers |
| Sistema y accesibilidad (navegador) | 8 | Todas pasan | Playwright + axe-core |
| Carga | 4 | Ver MC-E5 | k6 |
| Mediciones automatizadas (EC-02, EC-03) | 2 | Ver MC-E5 | Guiones TypeScript |

# Ampliación del corte 3: canasta comparada y entrega continua {#sec:ampliacion}

El anexo 1 de la guía pidió un segundo cambio de alcance, con una opción de funcionalidad (bloque A) y una de operación (bloque B). El equipo eligió **A1, canasta comparada**, y **B2, entrega continua con controles de calidad**. El análisis de impacto, la estimación y los ADR-0033 a ADR-0036 se registraron en el repositorio antes del primer commit de implementación (`docs/ampliacion/analisis_impacto.md`).

## Canasta comparada (A1)

El consumidor arma una lista de hasta 20 productos, con o sin cuenta, y la plataforma le indica en qué establecimiento resulta más económica la compra completa (@fig:canasta). La canasta se guarda solo en el dispositivo y la API la compara sin guardarla (ADR-0033): `POST /api/v1/canastas/comparacion` lee en una sola consulta los precios vigentes de todos los productos y delega el cálculo a la función pura `compararCanasta` del dominio.

- El total de cada establecimiento usa el menor precio por unidad entre las presentaciones de cada producto (RN-K02).
- Los productos sin precio vigente se listan como faltantes y **no suman como cero** (RN-K03); cada resultado dice cuántos productos cubre.
- El orden responde a un criterio declarado que el usuario elige: más productos disponibles (predeterminado) o menor total (RN-K04). Las promociones no cambian el total ni el orden y se muestran aparte (ADR-0034).
- `canasta` es un módulo opcional de la API, como `comercial` y `suscripciones`: una regla de dependency-cruiser impide que el núcleo dependa de él.

![Canasta comparada: total por establecimiento, cobertura y detalle por producto {#fig:canasta}](../../diagramas/render/capturas/canasta.png)

## Entrega continua con controles de calidad (B2)

El camino desde un cambio en el repositorio hasta producción quedó automatizado y controlado (@fig:entrega; ADR-0035 y ADR-0036):

- **En cada *pull request*:** las puertas existentes (tipos, ESLint, reglas de dependencia, pruebas con cobertura, auditoría y contrato OpenAPI), un *quality gate* de SonarQube Community efímero con los umbrales del plan de calidad y el escaneo de las imágenes con Trivy. Una puerta en rojo impide integrar el cambio.
- **Al integrarse a `main`:** el flujo `entrega.yml` construye las imágenes etiquetadas con el commit, las vuelve a escanear, las transfiere por SSH a la máquina de Azure, despliega el proyecto de staging (solo en `127.0.0.1`, con su propia base de datos) y ejecuta una prueba de humo con k6.
- **Producción:** la promoción es manual (`promover.yml`) y solo acepta versiones que pasaron staging; `revertir.yml` vuelve a la versión anterior con las imágenes que ya están en la máquina.
- **Secretos:** la llave de despliegue vive en los secretos de GitHub Actions y las contraseñas de cada entorno solo en la máquina.

![Entrega continua: controles del *pull request*, entrega automática a staging y promoción manual {#fig:entrega}](../../diagramas/render/c3-entrega-continua.png)

Tabla: Resultados de la ampliación (mediciones del 2026-11-19) {#tab:ampliacion}

| Escenario | Medida | Resultado | Evidencia |
|---|---|---|---|
| EC-17 (EC-07 del anexo) | p95 ≤ 3 s con 200 usuarios y canastas de 20 productos; faltantes nunca sumados como cero | p95 2,16 s; 0 % de errores; 23 611 de 23 611 respuestas correctas | PC-05 |
| EC-18 (EC-12 del anexo) | 100 % de los cambios defectuosos bloqueados; cambio válido en staging ≤ 15 min | 3 de 3 bloqueados; 7 min 7 s hasta staging; reversión en 17 s | `docs/evidencias/entrega/` |

# Limitaciones conocidas {#sec:limitaciones}

1. El sistema está desplegado en una máquina virtual de Azure con el mismo `compose.yaml` (AS2-E3), pero el respaldo diario de la base aún no está programado y la disponibilidad no se ha medido.
2. La caché de comparación vive en memoria de cada réplica: la réplica que atiende un cambio lo refleja de inmediato y la otra al vencer su caché (≤ 30 s, medido en PS-09).
3. Los reportes de precio de demostración son sintéticos y la interfaz los rotula como tales.
4. La pasarela de pagos de la demostración es compatible con Wompi, pero no procesa dinero real (ADR-0032).

# Referencias {-}

1. Brown, S. (2018). *The C4 model for visualising software architecture*. https://c4model.com
2. OpenAPI Initiative. (2021). *OpenAPI Specification v3.1.0*. https://spec.openapis.org/oas/v3.1.0
3. Nottingham, M., Wilde, E. y Dalal, S. (2023). *RFC 9457: Problem Details for HTTP APIs*. IETF.
4. Docker Inc. *Docker Compose documentation*. https://docs.docker.com/compose/
