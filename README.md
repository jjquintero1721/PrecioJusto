# PrecioJusto Quindío

Plataforma colaborativa de comparación de precios de productos de consumo masivo entre tiendas de barrio, minimercados y supermercados de Armenia y el Quindío.

Proyecto del **Seminario Nuclear 4** — Ingeniería de Software, Corporación Universitaria Empresarial Alexander von Humboldt, periodo II-2026.
Asignaturas: *Arquitectura de Software II* y *Modelos de Calidad*.

> La plataforma es **informativa**: permite registrar, consultar y comparar precios, y que los comercios publiquen precios y promociones. No vende, no cobra, no toma pedidos ni hace domicilios.

## Estado

En construcción. Ver la sección *Estructura* y los entregables en `entregables/`.

## Estructura del repositorio

| Ruta | Contenido |
|---|---|
| `entregables/` | Documentos formales (.docx, .pdf, .pptx) por corte y asignatura |
| `docs/adr/` | Registro de decisiones arquitectónicas (un ADR por archivo) |
| `docs/diagramas/` | Diagramas como código (Mermaid) y su render en `render/` |
| `docs/fuentes/` | Fuentes Markdown de los documentos formales |
| `docs/api/` | Contrato OpenAPI |
| `docs/evidencias/` | Evidencias de pruebas, cobertura, análisis estático y carga |
| `src/` | Código (monorepo pnpm, TypeScript) |
| `tests/` | Pruebas de integración, sistema, carga y usabilidad |
| `infra/` | Despliegue reproducible (Docker Compose) e integración continua |
| `tools/` | Generadores de documentos y diagramas |

## Requisitos de desarrollo

- Node.js ≥ 24 y pnpm ≥ 10
- Docker y Docker Compose (para el sistema completo)
- Para regenerar documentos: un navegador Chromium (Edge o Chrome) para renderizar Mermaid y LibreOffice para exportar a PDF

## Regenerar la documentación

```bash
pnpm install
pnpm docs:diagramas   # renderiza docs/diagramas/*.mmd a PNG
pnpm docs:build       # genera los .docx en entregables/
pnpm docs:pdf         # exporta los .docx a PDF con LibreOffice
```

## Licencia

MIT (ver `LICENSE`). Los borradores legales del proyecto no constituyen asesoría jurídica.
