# PrecioJusto

Plataforma colaborativa de comparación de precios de productos de consumo masivo entre tiendas de barrio, minimercados y supermercados de Armenia y el Quindío.

Proyecto del **Seminario Nuclear 4** — Ingeniería de Software, Corporación Universitaria Empresarial Alexander von Humboldt, periodo II-2026. Asignaturas: *Arquitectura de Software II* y *Modelos de Calidad*. Equipo: Juan Jose Quintero Velasquez y Nicolas Santiago Carmona.

> La plataforma es **informativa**: permite registrar, consultar y comparar precios, y que los comercios publiquen precios y promociones. No vende productos, no toma pedidos ni hace domicilios; el único cobro es el plan de los comercios que quieren más escala.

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

### Portal del comercio

Los comercios reclaman su establecimiento y, cuando un moderador lo verifica, publican precios oficiales y promociones (ADR-0012, ADR-0024, ADR-0025, ADR-0027).

- Con la cuenta `comercio@preciojusto.test`: «Mi comercio» muestra una tienda ya verificada con precios oficiales y una promoción. Desde ahí se publica o cambia un precio, se confirma que «siguen igual», se cargan precios desde un archivo (`GTIN;precio` por línea) y se crean o retiran promociones.
- Una cuenta nueva elige «Publicar los precios de mi comercio» al registrarse y reclama su establecimiento; el reclamo llega a la cola de la cuenta `moderador@preciojusto.test` («Verificar comercio» o «Rechazar reclamo»).
- En «Comparar», el precio publicado por el comercio lleva la marca «Precio del comercio» y las promociones aparecen en un bloque aparte; la casilla «Considerar descuentos directos de los comercios» las aplica al precio por unidad solo cuando el usuario la activa.

### Planes de comercio y pagos (entorno de pruebas)

La plataforma se sostiene con planes de comercio *freemium* (ADR-0028): participar es gratis y los planes Comercio y Multisede solo amplían la escala; ningún plan cambia el orden de la comparación. **Nunca se procesa dinero real.**

- Con la cuenta `comercio@preciojusto.test`: «Cuenta» → «Plan de comercio» → «Ampliar mi plan». El checkout acepta tarjeta, Nequi y PSE, permite guardar métodos de pago y activar la renovación automática (ADR-0031).
- La demostración usa la **pasarela de pruebas de PrecioJusto**, compatible con la API de Wompi y sus datos de prueba (ADR-0032): Wompi exige registrar un comercio real para entregar llaves. El adaptador de Wompi queda listo: con llaves de pruebas en `.env` se activa sin cambios.
- Datos de prueba: tarjeta 4242 4242 4242 4242 (aprobada) o 4111 1111 1111 1111 (rechazada), cualquier fecha futura y CVC de 3 dígitos; Nequi 3991111111 (aprobado) o 3992222222 (rechazado); PSE banco 1 (aprueba) o 2 (rechaza).
- `PAGOS_HABILITADOS=false` desactiva los planes sin afectar el resto del sistema.

Para un servidor, copia `.env.example` como `.env` y define secretos propios (los valores por defecto de `compose.yaml` son solo para desarrollo).

### Despliegue en la nube

Siguiendo el ADR-0017 (IaaS con Docker Compose, sin Kubernetes), la plataforma corre en una máquina virtual Ubuntu 24.04 de Azure (2 vCPU, 4 GB, región North Central US) con el mismo `compose.yaml`: **https://preciojusto-armenia.northcentralus.cloudapp.azure.com**.

- En el servidor, `.env` define `PUERTO_WEB=80`, `PUERTO_HTTPS=443` y `SITIO` con el nombre DNS; Caddy obtiene y renueva el certificado TLS de Let's Encrypt.
- Para actualizar: copiar el código al servidor y ejecutar `docker compose up -d --build`.
- La máquina se puede detener (desasignar) cuando no se usa; al encenderla, los contenedores arrancan solos y la dirección se conserva.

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
