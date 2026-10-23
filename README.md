# PrecioJusto

Plataforma colaborativa de comparación de precios de productos de consumo masivo entre tiendas de barrio, minimercados y supermercados de Armenia y el Quindío.

Proyecto del **Seminario Nuclear 4** — Ingeniería de Software, Corporación Universitaria Empresarial Alexander von Humboldt, periodo II-2026. Asignaturas: *Arquitectura de Software II* y *Modelos de Calidad*. Equipo: Juan Jose Quintero Velasquez y Nicolas Santiago Carmona.

> La plataforma es **informativa**: permite registrar, consultar y comparar precios, y que los comercios publiquen precios y promociones. No vende, no cobra, no toma pedidos ni hace domicilios.

## Ejecutar el sistema (un comando)

Requisitos: Docker con Docker Compose v2.

```bash
docker compose up --build
```

Abre http://localhost:8080. El primer arranque construye las imágenes, aplica las migraciones y carga los datos de demostración (unos 60 s).

- **Cuentas de demostración** (contraseña en `SEMILLA_CONTRASENA_DEMO` de `.env.example`): `reportante@preciojusto.test`, `moderador@preciojusto.test`, `comercio@preciojusto.test`.
- **API y contrato:** http://localhost:8080/api/v1/openapi.json (OpenAPI 3.1).
- **Datos:** los reportes de demostración son **sintéticos** (rotulados «dato de demostración»); la referencia mayorista es real (SIPSA, DANE).
- Para reiniciar los datos: `docker compose down -v` y volver a levantar.

### Planes de comercio y pagos (entorno de demostración)

La plataforma se sostiene con planes de comercio *freemium* (ADR-0028): participar es gratis y los planes Comercio y Multisede solo amplían la escala; ningún plan cambia el orden de la comparación. **Nunca se procesa dinero real.**

- Por defecto se usa una **pasarela simulada** (`PASARELA=simulada`): con la cuenta `comercio@preciojusto.test`, en «Cuenta» → «Plan de tu comercio», elige un plan y aprueba o rechaza el pago en la página simulada.
- Para probar con **Wompi en su entorno de pruebas**, crea una cuenta de pruebas en Wompi y define en `.env` `PASARELA=wompi`, `WOMPI_LLAVE_PUBLICA` (`pub_test_…`), `WOMPI_LLAVE_PRIVADA` (`prv_test_…`), `WOMPI_SECRETO_INTEGRIDAD` y `PAGOS_SECRETO_EVENTOS`. La configuración rechaza llaves que no sean de pruebas. Tarjeta de prueba aprobada: 4242 4242 4242 4242.
- `PAGOS_HABILITADOS=false` desactiva los planes sin afectar el resto del sistema.

Para un servidor, copia `.env.example` como `.env` y define secretos propios (los valores por defecto de `compose.yaml` son solo para desarrollo).

## Desarrollo

Requisitos: Node.js ≥ 24 y pnpm ≥ 10 (`npm install -g pnpm`).

```bash
pnpm install
pnpm build          # dominio, contratos, API y PWA
pnpm typecheck      # tsc --strict en los cuatro paquetes
pnpm lint           # ESLint con reglas de tipos y de seguridad
pnpm arquitectura   # reglas de dependencia del monolito (dependency-cruiser)
pnpm test           # pruebas unitarias e integración con cobertura (requiere Docker: Testcontainers + PostGIS)
```

Pruebas de sistema (con el sistema levantado por `docker compose up`):

```bash
pnpm exec playwright test -c tests/sistema/playwright.config.ts
```

Prueba de carga EC-04 con k6 (en contenedor):

```bash
docker run --rm -i -v "$PWD/tests/carga:/carga" grafana/k6 run /carga/ec04-comparacion.js
```

Evaluación del detector de anomalías (EC-03, conjunto sintético):

```bash
pnpm exec tsx tests/ec03/evaluar.ts
```

## Estructura del repositorio

| Ruta | Contenido |
|---|---|
| `src/domain` | Reglas de negocio puras desarrolladas con TDD |
| `src/contracts` | Esquemas Zod compartidos (fuente del contrato OpenAPI) |
| `src/api` | API NestJS (monolito modular), migraciones Drizzle, *worker* y semillas |
| `src/web` | PWA React (mobile-first, sin conexión, mapa Leaflet) |
| `tests/` | Pruebas de sistema (Playwright), carga (k6) y evaluación de EC-03 |
| `infra/` | Dockerfile multietapa y Caddyfile |
| `entregables/` | Documentos formales (.docx, .pdf) por corte y asignatura |
| `docs/adr/` | Registro de decisiones arquitectónicas |
| `docs/diagramas/` | Diagramas como código (Mermaid) y su render |
| `docs/fuentes/` | Fuentes Markdown de los documentos formales |
| `docs/api/` | Contrato OpenAPI |
| `docs/evidencias/` | Evidencias de TDD, cobertura, análisis estático, carga y pruebas |
| `tools/` | Generadores de documentos y diagramas |

## Regenerar la documentación

Requisitos adicionales: Edge o Chrome (o `pnpm exec playwright install chromium`) para renderizar los diagramas Mermaid y LibreOffice para exportar a PDF.

```bash
pnpm docs:diagramas   # docs/diagramas/*.mmd → PNG
pnpm docs:build       # docs/fuentes/**/*.md → entregables/**/*.docx
pnpm docs:pdf         # .docx → .pdf con el índice actualizado
```

## Licencia

MIT (ver `LICENSE`). Los borradores legales del proyecto no constituyen asesoría jurídica.
