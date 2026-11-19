# Registro de decisiones arquitectónicas (ADR)

Cada decisión estructural se registra en un archivo `ADR-NNNN-titulo.md` con la plantilla MADR adaptada al español (contexto, factores, alternativas, decisión, consecuencias y verificación). Los ADR **no se reescriben**: cuando una decisión cambia, el ADR original pasa a estado `Reemplazado por ADR-XXXX` y se crea uno nuevo.

Estados posibles: `Propuesto`, `Aceptado`, `Rechazado`, `Obsoleto`, `Reemplazado por ADR-XXXX`.

| ADR | Título | Estado |
|---|---|---|
| [0001](ADR-0001-monolito-modular.md) | Estilo arquitectónico: monolito modular | Aceptado |
| [0002](ADR-0002-proyeccion-lectura.md) | Proyección de lectura `precio_vigente` y caché corta | Aceptado (precisado por ADR-0022) |
| [0003](ADR-0003-patrones-descartados.md) | Patrones descartados: CQRS completo, Event Sourcing, Saga, BFF, Strangler Fig | Aceptado |
| [0004](ADR-0004-confianza-sincrona-tareas-diferidas.md) | Cálculo de confianza síncrono y tareas diferidas en PostgreSQL | Aceptado (modificado por ADR-0021) |
| [0005](ADR-0005-api-rest-openapi.md) | API REST con OpenAPI 3.1 | Aceptado |
| [0006](ADR-0006-stack-typescript.md) | Stack TypeScript y límites de módulos | Aceptado |
| [0007](ADR-0007-mapas-geocodificacion.md) | Mapas y geocodificación detrás de puertos | Aceptado |
| [0008](ADR-0008-establecimiento-perfil-comercio.md) | Establecimiento y perfil de comercio como conceptos separados | Aceptado |
| [0009](ADR-0009-modelo-confianza.md) | Modelo de confianza de precios | Reemplazado por ADR-0023 |
| [0010](ADR-0010-vigencia-precios.md) | Vigencia de precios por categoría | Aceptado |
| [0011](ADR-0011-catalogo-normalizacion.md) | Catálogo, coincidencia de productos y normalización por unidad | Aceptado |
| [0012](ADR-0012-oficial-vs-reportado.md) | Conflicto entre precio oficial y reportado | Aceptado |
| [0013](ADR-0013-neutralidad-orden.md) | Neutralidad del orden de la comparación | Aceptado |
| [0014](ADR-0014-inmediato-vs-diferido.md) | Qué responde de inmediato y qué se actualiza con retraso | Aceptado |
| [0015](ADR-0015-datos-iniciales.md) | Datos iniciales y arranque en frío | Aceptado |
| [0016](ADR-0016-participacion-comercio-pequeno.md) | Participación del comercio pequeño y corrección de información | Aceptado; modificado parcialmente por ADR-0028 |
| [0017](ADR-0017-despliegue-ci.md) | Despliegue con Docker Compose en IaaS e integración continua | Aceptado |
| [0018](ADR-0018-privacidad-ubicacion.md) | Privacidad de la ubicación | Aceptado |
| [0019](ADR-0019-seguridad-roles-limites.md) | Autenticación, roles, límites de aportes y moderación auditada | Aceptado |
| [0020](ADR-0020-persistencia-postgresql.md) | Persistencia en PostgreSQL con PostGIS | Aceptado |
| [0021](ADR-0021-estadisticas-en-linea.md) | Estadísticas de anomalías calculadas en línea | Aceptado |
| [0022](ADR-0022-cache-api-navegador.md) | Caché en la API y en el navegador, no en el proxy | Aceptado |
| [0023](ADR-0023-modelo-confianza-v2.md) | Modelo de confianza v2 tras la evaluación de EC-03 | Aceptado |
| [0024](ADR-0024-modulo-comercial-puertos.md) | Módulo comercial dentro del monolito con puertos de extensión | Aceptado |
| [0025](ADR-0025-neutralidad-promociones.md) | Neutralidad de la comparación frente a las promociones | Aceptado |
| [0026](ADR-0026-alertas-bajada-precio.md) | Alertas de bajada de precio — aplazadas | Rechazado para este periodo |
| [0027](ADR-0027-reclamo-perfil-comercio.md) | Verificación del reclamo de perfil de comercio | Aceptado |
| [0028](ADR-0028-modelo-ingresos-freemium.md) | Modelo de ingresos freemium para comercios | Aceptado |
| [0029](ADR-0029-suscripcion-prepagada-pasarela.md) | Suscripción prepagada con pasarela detrás de un puerto (Wompi en sandbox) | Aceptado; reemplazado parcialmente por ADR-0031 |
| [0030](ADR-0030-confirmacion-pagos-eventos.md) | Confirmación de pagos: verificación de eventos e idempotencia | Aceptado |
| [0031](ADR-0031-checkout-propio-wompi.md) | Checkout propio con la API de Wompi, métodos guardados y renovación automática | Aceptado; modificado parcialmente por ADR-0032 |
| [0032](ADR-0032-pasarela-demostracion.md) | Pasarela de demostración compatible con Wompi | Aceptado |
| [0033](ADR-0033-canasta-calculada-en-consulta.md) | Canasta comparada calculada en cada consulta y guardada en el dispositivo | Aceptado |
| [0034](ADR-0034-reglas-canasta.md) | Reglas de la canasta: faltantes, criterios de orden y promociones | Aceptado |
| [0035](ADR-0035-entrega-continua-staging.md) | Entrega continua a staging en la misma máquina, promoción manual y reversión por versión | Aceptado |
| [0036](ADR-0036-controles-calidad-pipeline.md) | Controles de calidad del pipeline: SonarQube y Trivy | Aceptado |
