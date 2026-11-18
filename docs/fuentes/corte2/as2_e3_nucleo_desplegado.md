---
titulo: Núcleo funcional desplegado
subtitulo: Registro y comparación de precios de extremo a extremo, despliegue reproducible, integración continua y API documentada
codigo: AS2-E3
asignatura: Arquitectura de Software II
corte: "2"
version: "1.0"
fecha: 2026-10-21
salida: entregables/corte2/arquitectura/AS2_E3_Nucleo_Funcional_Desplegado.docx
historial:
  - version: "1.0"
    fecha: 2026-10-21
    descripcion: Entrega del corte 2.
---

# Introducción

Este documento presenta el núcleo de PrecioJusto **construido y desplegado**: catálogo, directorio de establecimientos con ubicación, registro colaborativo de precios con su modelo de confianza, comparación neutral (incluida la de cercanía) y moderación. Corresponde al entregable 3 de Arquitectura de Software II y responde a lo que pide la guía: el registro y la comparación operando de extremo a extremo (@sec:esqueleto), el despliegue reproducible, en el equipo local y en una máquina virtual de Azure, con su integración continua (@sec:despliegue) y la API documentada (@sec:api-e3). Al final se registran las decisiones que cambiaron durante la construcción (@sec:cambios).

# Esqueleto arquitectónico y construcción incremental {#sec:esqueleto}

La construcción siguió el orden previsto en el plan: primero las reglas del dominio con TDD (sin infraestructura), luego el esqueleto de extremo a extremo del registro y la comparación sobre PostgreSQL/PostGIS real, y después el resto de los módulos, la PWA, el despliegue y la integración continua. La @tab:modulos-implementados contrasta lo diseñado en AS2-E1 con lo construido.

Tabla: Módulos diseñados (AS2-E1) frente a lo implementado {#tab:modulos-implementados}

| Módulo | Diseño (AS2-E1) | Implementación | Diferencia |
|---|---|---|---|
| Dominio | Reglas puras | `src/domain`: unidades, vigencia, confianza, anomalías, coincidencia, geografía, orden (52 pruebas) | Modelo de confianza v2 (ADR-0023) |
| Contratos | Esquemas compartidos | `src/contracts`: esquemas Zod usados por API, PWA y OpenAPI | — |
| catalogo | Búsqueda, coincidencia | Búsqueda `pg_trgm` + `unaccent` + sinónimos + GTIN; propuestas con duplicados | — |
| establecimientos | Directorio, deduplicación | `ST_DWithin` + similitud (409 con candidatos) | Geocodificación aplazada: el punto se fija en el mapa o por cercanía (ADR-0007) |
| precios | Reportes, votos, proyección | `RegistrarReporte`, `VotarPrecio`, `ProyectorPrecioVigente`, idempotencia, límites | — |
| confianza | Estadísticas, reputación, independencia | Estadísticas en línea; reputación e independencia en el *worker* | ADR-0021 |
| comparacion | Lectura, orden, caché | Proyección indexada + orden de dominio + caché en memoria 30 s | Caché en la API y el navegador (ADR-0022) |
| moderacion | Cola, decisiones, correcciones | Cola priorizada con contexto, decisiones auditadas, correcciones sin cuenta | — |
| identidad | Cuentas, roles, derechos | Argon2id (`node:crypto`), JWT 15 min, cookie de renovación, consulta y supresión | — |
| Worker | Tareas diferidas | pg-boss: decaimiento (15 min), reputación (1 h), independencia (diaria) | Sin tarea de estadísticas (ADR-0021) |
| PWA | Mobile-first, sin conexión, mapa | React 19 + Vite 8 + Workbox, IndexedDB, Leaflet 1.9.4 | — |

## Registro y comparación de extremo a extremo

Los dos flujos centrales se verifican con pruebas automatizadas sobre la base PostgreSQL/PostGIS real y, en el navegador, sobre el despliegue completo:

Tabla: Evidencia del funcionamiento de extremo a extremo {#tab:e2e}

| Flujo | Qué se comprueba | Pruebas |
|---|---|---|
| Registrar un precio | Validación, idempotencia, límites, cálculo de confianza y proyección en una transacción | PI-REP-01 a PI-REP-03, PUX-01 (registro en el navegador con red limitada) |
| Registrar sin conexión | El registro se encola y se sincroniza sin duplicados al volver la señal | PS-03, PI-REP-02 |
| Confirmar o refutar | Las confirmaciones de fuentes independientes vuelven vigente un precio | PI-VOT-01 |
| Comparar | La proyección coincide con su reconstrucción completa; el criterio de orden se declara y se respeta | PI-CMP-01, PS-06 |
| Cercanos | Filtro por radio con índice espacial y orden declarado | PI-CER-01 |
| Mapa caído | La comparación sigue disponible con un aviso | PS-04 |

# Despliegue reproducible {#sec:despliegue}

## Un comando

Desde un clon limpio del repositorio, con Docker instalado:

```bash
docker compose up --build
```

El archivo `compose.yaml` construye la imagen multietapa (`infra/Dockerfile`), levanta PostgreSQL 16 + PostGIS, ejecuta una sola vez el contenedor `semillas` (migraciones y datos de demostración), arranca **dos réplicas de la API**, el *worker* y el proxy Caddy con la PWA en `http://localhost:8080`. Las variables tienen valores por defecto **solo para desarrollo**; en un servidor se definen en `.env` (plantilla `.env.example`). Ningún secreto está en el repositorio.

La @tab:despliegue resume el despliegue en el equipo local, y la sección siguiente, el despliegue en la nube.

Tabla: Evidencia del despliegue local (21-oct-2026) {#tab:despliegue}

| Verificación | Resultado |
|---|---|
| `docker compose up -d --build` desde cero | 58 s hasta todos los servicios sanos |
| Semillas | 41 productos, 61 presentaciones, 30 establecimientos, 63 cuentas, 2 081 reportes sintéticos, 284 votos, 12 errores inyectados; 982 pares proyectados (302 vigentes, 511 con advertencia, 166 no vigentes, 3 pendientes) |
| Referencia mayorista real | 126 precios de Armenia-Mercar (SIPSA, DANE) de 4 días |
| Estado de los contenedores | `api-1` y `api-2` sanos; `db` sano; `worker` y `web` en ejecución |
| Balanceo | Peticiones repartidas entre las dos réplicas (bitácoras) |
| Encabezados de seguridad | CSP, `Referrer-Policy`, `X-Content-Type-Options`, `Permissions-Policy` presentes |
| Salud | `GET /api/v1/salud` → `{"estado":"en_servicio"}` |

## Proveedor y modelo de servicio

Se mantiene la decisión del ADR-0017: **IaaS** (una máquina virtual Linux con Docker Compose), sin Kubernetes. El mismo `compose.yaml` es el artefacto de despliegue local y en la nube; solo cambian las variables de `.env`.

- **Proveedor:** Microsoft Azure con la suscripción Azure for Students, que no exige tarjeta y ofrece un crédito suficiente para el semestre. La suscripción solo permite cinco regiones; se eligió **North Central US**.
- **Máquina:** Ubuntu 24.04 de tamaño `Standard_B2als_v2` (2 vCPU, 4 GB), el tamaño que fija el ADR-0017. El tamaño `Standard_B2s` no tenía capacidad disponible en la región al momento del despliegue.
- **Red:** solo se abren los puertos 22 (SSH con llave), 80 y 443. El nombre DNS `preciojusto-armenia.northcentralus.cloudapp.azure.com` es fijo aunque la máquina se detenga.
- **HTTPS:** Caddy obtiene y renueva el certificado de Let's Encrypt para el nombre definido en la variable `SITIO`; en local, la misma configuración sirve HTTP en `http://localhost:8080`.
- **Secretos:** se generan al azar en el servidor y viven solo en su `.env`; la pasarela de pagos es la de demostración (ADR-0032).
- **Costo:** la máquina se puede detener (desasignar) cuando no se usa; así solo se cobra el disco y el crédito alcanza para las demostraciones del semestre.

## Despliegue en Azure

La plataforma está disponible en **https://preciojusto-armenia.northcentralus.cloudapp.azure.com** (@fig:despliegue-e3).

Tabla: Evidencia del despliegue en Azure (17-nov-2026) {#tab:despliegue-azure}

| Verificación | Resultado |
|---|---|
| Construcción y arranque en la máquina virtual | `docker compose up -d --build` con el código de `main`; la construcción de las imágenes tardó cerca de 7 minutos |
| Primer arranque | La base PostGIS se reinicia al terminar su inicialización y las semillas fallaron por conexión rechazada; repetir `docker compose up -d` lo resolvió |
| Semillas | 41 productos, 61 presentaciones, 30 establecimientos, 63 cuentas, 2 081 reportes; 984 pares proyectados (306 vigentes, 512 con advertencia, 166 no vigentes) |
| Estado de los contenedores | `api-1` y `api-2` sanos; `db` sano; `worker` y `web` en ejecución |
| HTTPS | Certificado de Let's Encrypt válido; `http://` redirige a `https://` (308) |
| Encabezados de seguridad | CSP y `Referrer-Policy` presentes |
| Salud | `GET /api/v1/salud` → `{"estado":"en_servicio"}` |
| Comparación desde el navegador | Búsqueda «aceite» con 33 precios ordenados por el criterio declarado |

![Vista de despliegue en Azure {#fig:despliegue-e3}](../../diagramas/render/despliegue-azure.png)

El respaldo diario de la base que prevé el ADR-0017 aún no está programado en el servidor.

# Integración continua

El flujo `.github/workflows/ci.yml` aplica en cada cambio las puertas de calidad del plan MC-E1 (@fig:ci). Todas se ejecutaron localmente con éxito antes de integrar.

![Puertas de calidad de la integración continua {#fig:ci}](../../diagramas/render/c2-ci.png)

Tabla: Puertas de calidad y resultado local {#tab:puertas}

| Puerta | Herramienta | Resultado |
|---|---|---|
| Tipos | `tsc --strict` en 4 paquetes | Sin errores |
| Estilo y seguridad | ESLint + typescript-eslint + eslint-plugin-security | 0 hallazgos (43 iniciales tratados, ver MC-E3) |
| Arquitectura | dependency-cruiser (5 reglas) | 0 violaciones |
| Pruebas | Vitest: 52 de dominio, 24 de API (16 de integración con PostGIS) | 76 en verde |
| Cobertura | @vitest/coverage-v8 | Dominio 99,4 %, API 83,0 % (líneas) |
| Dependencias | `pnpm audit --audit-level high` | Sin vulnerabilidades conocidas |
| Contrato | OpenAPI exportado sin cambios no versionados | Coincide |
| Imágenes | Docker Buildx (api, web) | Construyen |
| SonarQube | Puerta de calidad | Aprobada: 0 bugs, 0 vulnerabilidades, A/A/A, 0 % duplicación |

# API documentada {#sec:api-e3}

La API REST se documenta con **OpenAPI 3.1 generado desde los esquemas Zod del código** (`docs/api/openapi.json`, servido en `GET /api/v1/openapi.json`). El documento se validó con Redocly CLI sin errores ni advertencias, y las pruebas de integración validan las respuestas contra los mismos esquemas (pruebas de contrato). Los errores siguen RFC 9457 (Problem Details).

Tabla: Operaciones de la API v1 implementadas {#tab:operaciones}

| Operación | Método y ruta | Acceso | Requisito |
|---|---|---|---|
| getProductos | `GET /productos?q=` | Público | RF-01 |
| getCategorias | `GET /categorias` | Público | — |
| postProductosPropuestas | `POST /productos/propuestas` | Reportante | RF-11 |
| getEstablecimientos | `GET /establecimientos?lat&lon&radio` | Público | RF-08 |
| getEstablecimientosPorId | `GET /establecimientos/{id}` | Público | RF-08 |
| postEstablecimientos | `POST /establecimientos` (409 con candidatos) | Reportante | RF-09 |
| getComparaciones | `GET /comparaciones` | Público | RF-02, RF-03 |
| getComparacionesCercanos | `GET /comparaciones/cercanos` | Público | RF-10 |
| getPresentacionesPorIdHistorial | `GET /presentaciones/{id}/historial` | Público | RF-18 |
| postReportes | `POST /reportes` (`Idempotency-Key`) | Reportante | RF-04, RF-05 |
| postReportesPorIdVotos | `POST /reportes/{id}/votos` | Reportante | RF-06 |
| postDenuncias | `POST /denuncias` | Público | RF-13 |
| postCorrecciones | `POST /correcciones` | Público | RF-16 |
| getModeracionCasos | `GET /moderacion/casos` | Moderador | RF-14 |
| postModeracionCasosPorIdDecision | `POST /moderacion/casos/{id}/decision` | Moderador | RF-14 |
| postAuthRegistro · postAuthSesion · postAuthRenovar | `POST /auth/…` | Público | RF-12, RF-19 |
| getMeAportes · getMeDatos · deleteMeDatos | `/me/…` | Titular | RF-15, RF-19 |
| getSalud | `GET /salud` | Público | Operación |

# Decisiones que cambiaron durante la construcción {#sec:cambios}

La construcción reveló tres decisiones que debían corregirse o precisarse. Ninguna implicó un rediseño estructural; todas se registraron sin reescribir los ADR originales:

Tabla: Decisiones de construcción registradas {#tab:cambios}

| ADR | Decisión anterior | Qué se observó | Nueva decisión |
|---|---|---|---|
| ADR-0023 reemplaza ADR-0009 | Modelo de confianza v1 | La evaluación con datos etiquetados mostró que no cumplía EC-03 | Referencia del par, corroboración calificada y regla de conflicto |
| ADR-0021 modifica ADR-0004 | Estadísticas por producto recalculadas por el *worker* | La tabla introducía desactualización y coordinación innecesarias | Estadísticas en línea en el registro |
| ADR-0022 precisa ADR-0002 | Caché HTTP en el proxy | Caddy no trae caché HTTP y cachear en el proxy guardaría coordenadas | Caché en la API (con invalidación por evento) y en el navegador |

Otras precisiones de implementación sin cambio arquitectónico: NestJS 11 (CommonJS) y TypeScript 5.9 en lugar de las versiones más nuevas, porque typescript-eslint aún no soporta TypeScript 7 y NestJS 12 cambió a módulos ES; contraseñas con Argon2id de `node:crypto` (Node.js ≥ 24.7) en lugar de un módulo nativo; límites de aportes calculados en la base de datos (válidos con varias réplicas) y límite general por IP en memoria.

# Referencias {-}

1. Docker Inc., «Docker Compose». [En línea]. Disponible: https://docs.docker.com/compose/ [Consultado: 21-oct-2026].
2. OpenAPI Initiative, «OpenAPI Specification v3.1.0», 2021. [En línea]. Disponible: https://spec.openapis.org/oas/v3.1.0
3. Redocly, «Redocly CLI». [En línea]. Disponible: https://redocly.com/docs/cli/ [Consultado: 21-oct-2026].
