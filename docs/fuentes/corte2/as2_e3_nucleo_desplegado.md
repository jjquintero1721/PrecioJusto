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
    descripcion: Núcleo construido, desplegado y verificado (corte 2).
---

# Introducción

Este documento presenta el núcleo de PrecioJusto **construido y desplegado**: catálogo, directorio de establecimientos con ubicación, registro colaborativo de precios con su modelo de confianza, comparación neutral (incluida la de cercanía) y moderación. Corresponde al entregable 3 de Arquitectura de Software II (corte 2). Contiene la evidencia del despliegue reproducible, la integración continua, la documentación de la API y la verificación de los escenarios de calidad alcanzables en este corte, así como las decisiones que cambiaron durante la construcción.

# Esqueleto arquitectónico y construcción incremental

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

# Despliegue reproducible

## Un comando

Desde un clon limpio del repositorio, con Docker instalado:

```bash
docker compose up --build
```

El archivo `compose.yaml` construye la imagen multietapa (`infra/Dockerfile`), levanta PostgreSQL 16 + PostGIS, ejecuta una sola vez el contenedor `semillas` (migraciones y datos de demostración), arranca **dos réplicas de la API**, el *worker* y el proxy Caddy con la PWA en `http://localhost:8080`. Las variables tienen valores por defecto **solo para desarrollo**; en un servidor se definen en `.env` (plantilla `.env.example`). Ningún secreto está en el repositorio.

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

![Vista de despliegue de referencia {#fig:despliegue-e3}](../../diagramas/render/despliegue.png)

## Proveedor y modelo de servicio

Se mantiene la decisión del ADR-0017: **IaaS** (una máquina virtual Linux con Docker Compose), sin Kubernetes. El mismo `compose.yaml` es el artefacto de despliegue local y en la nube. La evaluación de carga de este corte (@sec:carga) respalda que una sola máquina con dos réplicas basta para EC-04.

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

# API documentada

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

# Verificación de escenarios en el corte 2 {#sec:verificacion}

Tabla: Escenarios verificados con el núcleo desplegado {#tab:escenarios-c2}

| Escenario | Evidencia | Resultado |
|---|---|---|
| EC-01 Registro ≤ 15 s (80 %) | PUX-01 automatizado: 15/15, ≈ 1,2 s de sistema; prueba con usuarios (simulada): 83,3 % (MC-E4) | Cumple (pendiente confirmar con usuarios reales) |
| EC-03 Credibilidad | PA-ANO-01: modelo v1 no cumplía; modelo v2 91,3 % de detección, 2,6 % de falsos positivos, 0/160 ataques impuestos | Cumple tras ADR-0023 |
| EC-04 500 usuarios, p95 ≤ 2 s | PC-01 de línea base (@sec:carga) | Ver resultados |
| EC-06 Neutralidad | PU-ORD-04/05 (invariancia) y PS-06 (orden y criterio en la interfaz) | Cumple para el núcleo; promociones en el corte 3 |
| EC-07 Cercanos | PI-CER-01 (filtro por radio, orden declarado, índice GiST usado) | Funcional; carga en el corte 3 |
| EC-08 Mapa caído | PS-04: aviso inmediato y lista disponible | Cumple |
| EC-09 Privacidad | PA-PRV-01: 0 coordenadas en BD y bitácora; Caddy sin bitácora de accesos | Cumple |
| EC-10 Sin conexión | PS-03 (cola y sincronización sin duplicados) y PI-REP-02 (idempotencia) | Cumple |
| EC-11 Corrección | PI-COR-01 («en revisión» inmediato y caso de prioridad 1) | Cumple (falta medir la respuesta en 48 h) |
| EC-12 Ráfagas | PI-LIM-01 (429 en el reporte 21 y en el par repetido) | Cumple; carga en el corte 3 |
| EC-13 Accesibilidad | PA-ACC-01 (axe-core): 0 violaciones en 4 vistas | Cumple (falta revisión manual) |
| EC-02 y EC-05 | Dependen del módulo comercial | Corte 3 |

# Prueba de carga de línea base (EC-04) {#sec:carga}

Se ejecutó de verdad una prueba de carga con k6 contra el despliegue local para obtener una línea base de EC-04 antes del módulo comercial. El script `tests/carga/ec04-comparacion.js` simula usuarios que consultan comparaciones de productos variados, el 70 % cerca de un barrio (ubicación redondeada) y con los tres criterios de orden, con una pausa de lectura de 1 a 3 s entre consultas.

Tabla: Condiciones y resultados de la prueba de carga PC-01 (línea base) {#tab:carga}

| Elemento | Valor |
|---|---|
| Entorno | Portátil con Windows 11, 16 CPU lógicas, Docker Desktop con 8 GB; k6 2.3.0 en contenedor **en la misma máquina** |
| Despliegue | `docker compose` con 2 réplicas de la API, PostGIS 16, Caddy; datos semilla (982 pares) |
| Perfil | Rampa de 1 min hasta **500 usuarios virtuales**, 5 min sostenidos, 30 s de bajada |
| Condición especial | Límite general por IP desactivado para la prueba (todas las peticiones salen de una sola IP) |
| Peticiones | 86 262 (220 por segundo) |
| p95 de la comparación | **9,5 ms** (mediana 4,0 ms; p99 14,8 ms; máximo 110 ms) |
| Tasa de error | **0,00 %**; verificaciones (estado 200 y criterio declarado) 100 % |
| Umbrales de k6 | `p(95) < 2000 ms` ✓ y `rate < 1 %` ✓ |
| Evidencia | `docs/evidencias/carga/pc01-ec04-linea-base.txt` y `.json` |

**Interpretación.** EC-04 se cumple con un margen amplio. El resultado se explica por la proyección de lectura indexada (ADR-0002) y, en buena parte, por la caché de 30 s (ADR-0022): con 220 consultas por segundo sobre unas pocas decenas de productos, muchas respuestas salen de memoria. **Limitaciones:** el generador de carga comparte la máquina con el sistema, los datos son los de la semilla (no el volumen de un año de operación) y la prueba duró 5 minutos en lugar de los 10 del escenario. En el corte 3 se repetirá con 10 minutos, con el módulo comercial y con una variante sin caché como peor caso.

# Decisiones que cambiaron durante la construcción

La construcción reveló tres decisiones que debían corregirse o precisarse. Ninguna implicó un rediseño estructural; todas se registraron sin reescribir los ADR originales:

Tabla: Decisiones de construcción registradas {#tab:cambios}

| ADR | Decisión anterior | Qué se observó | Nueva decisión |
|---|---|---|---|
| ADR-0023 reemplaza ADR-0009 | Modelo de confianza v1 | La evaluación con datos etiquetados mostró que no cumplía EC-03 | Referencia del par, corroboración calificada y regla de conflicto |
| ADR-0021 modifica ADR-0004 | Estadísticas por producto recalculadas por el *worker* | La tabla introducía desactualización y coordinación innecesarias | Estadísticas en línea en el registro |
| ADR-0022 precisa ADR-0002 | Caché HTTP en el proxy | Caddy no trae caché HTTP y cachear en el proxy guardaría coordenadas | Caché en la API (con invalidación por evento) y en el navegador |

Otras precisiones de implementación sin cambio arquitectónico: NestJS 11 (CommonJS) y TypeScript 5.9 en lugar de las versiones más nuevas, porque typescript-eslint aún no soporta TypeScript 7 y NestJS 12 cambió a módulos ES; contraseñas con Argon2id de `node:crypto` (Node.js ≥ 24.7) en lugar de un módulo nativo; límites de aportes calculados en la base de datos (válidos con varias réplicas) y límite general por IP en memoria.

# Limitaciones conocidas

- La geocodificación con Nominatim (ADR-0007) no se implementó: la ubicación de un establecimiento nuevo se toma del punto del usuario o del mapa.
- La foto de la etiqueta (peso 0,60) está modelada pero la carga de imágenes no está implementada.
- El límite general por IP (120 lecturas/min) puede afectar a usuarios detrás de una misma IP (CGNAT de operadores móviles); se revisará con la evaluación de carga del corte 3.
- La PWA no tiene pruebas de componentes; se cubre con pruebas de sistema.

# Referencias {-}

1. Docker Inc., «Docker Compose». [En línea]. Disponible: https://docs.docker.com/compose/ [Consultado: 21-oct-2026].
2. OpenAPI Initiative, «OpenAPI Specification v3.1.0», 2021. [En línea]. Disponible: https://spec.openapis.org/oas/v3.1.0
3. Redocly, «Redocly CLI». [En línea]. Disponible: https://redocly.com/docs/cli/ [Consultado: 21-oct-2026].
4. Grafana Labs, «k6 documentation». [En línea]. Disponible: https://grafana.com/docs/k6/latest/ [Consultado: 21-oct-2026].
5. L. Bass, P. Clements y R. Kazman, *Software Architecture in Practice*, 4.ª ed. Addison-Wesley Professional, 2021.
