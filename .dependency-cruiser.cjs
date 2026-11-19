/**
 * Reglas de dependencia del monolito modular (ADR-0001, ADR-0006). Se verifican en CI (PA-ARQ-01).
 * @type {import('dependency-cruiser').IConfiguration}
 */
module.exports = {
  forbidden: [
    {
      name: 'dominio-puro',
      comment: 'El paquete de dominio no depende de nada fuera de sí mismo (ni frameworks ni infraestructura).',
      severity: 'error',
      from: { path: '^src/domain/src' },
      to: { pathNot: '^src/domain/src' },
    },
    {
      name: 'modulos-por-fachada',
      comment: 'Un módulo de la API solo usa de otro módulo su fachada pública (index.ts).',
      severity: 'error',
      from: { path: '^src/api/src/modulos/([^/]+)/' },
      to: { path: '^src/api/src/modulos/([^/]+)/(?!index\.ts$)', pathNot: '^src/api/src/modulos/$1/' },
    },
    {
      name: 'web-no-depende-de-api',
      comment: 'La PWA se comunica con la API solo por HTTP.',
      severity: 'error',
      from: { path: '^src/web' },
      to: { path: '^src/api' },
    },
    {
      name: 'sin-ciclos',
      severity: 'error',
      from: { path: '^src' },
      to: { circular: true },
    },
    {
      name: 'nucleo-no-depende-de-modulos-opcionales',
      comment: 'El núcleo no debe depender de los módulos opcionales comercial, de suscripciones y de la canasta (EC-05, ADR-0028, ADR-0033); ellos dependen del núcleo.',
      severity: 'error',
      from: { path: '^src/api/src/modulos/(catalogo|establecimientos|precios|confianza|comparacion|identidad)/' },
      to: { path: '^src/api/src/modulos/(comercial|suscripciones|canasta)/' },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '(\.spec\.ts$|/dist/|/pruebas/)' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.base.json' },
    enhancedResolveOptions: { extensions: ['.ts', '.tsx', '.js'] },
    reporterOptions: { dot: { collapsePattern: '^src/api/src/modulos/[^/]+' } },
  },
};
