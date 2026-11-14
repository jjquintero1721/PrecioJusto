# ADR-0006: Stack TypeScript y límites de módulos

- **Estado:** Aceptado
- **Fecha:** 2026-10-21
- **Escenarios relacionados:** EC-05, EC-01, EC-10, EC-13, RNF-14, RNF-15
- **ADR relacionados:** ADR-0001, ADR-0005, ADR-0017

### Contexto y problema

Se deben elegir lenguajes, frameworks y herramientas. Criterios del equipo: un solo lenguaje para cliente y servidor (preferencia explícita por TypeScript), ejecución local con un solo comando, mantenibilidad y bajo costo de despliegue. No se elige tecnología por moda.

### Factores de decisión

- Compartir reglas de dominio y contratos entre API y PWA (validación sin conexión, EC-10).
- Soporte de módulos con inyección de dependencias para el monolito modular (EC-05).
- Acceso tipado a PostgreSQL con PostGIS.
- Pruebas rápidas para practicar TDD.

### Alternativas consideradas

| Aspecto | Elegido | Alternativas descartadas y razón |
|---|---|---|
| Lenguaje | TypeScript estricto en todo el sistema | Python/Java: dos lenguajes impedirían compartir dominio y contratos con la PWA |
| Framework de API | **NestJS sobre Fastify** | Express sin framework: obliga a construir a mano módulos, inyección y guardas; Fastify + Zod sin framework: liviano pero sin estructura de módulos que refuerce los límites |
| Acceso a datos | **Drizzle ORM** + migraciones con drizzle-kit | Prisma: soporte limitado de tipos geoespaciales (requiere SQL crudo para PostGIS); TypeORM: tipado más débil y patrones *active record* que difuminan la capa de dominio |
| Contratos y validación | **Zod** compartido → OpenAPI | class-validator: decoradores no reutilizables en el cliente |
| Cliente | **React + Vite**, PWA con Service Worker e IndexedDB | Angular: más pesado para un cliente móvil liviano; aplicación nativa: duplica esfuerzo y distribución |
| Mapa | Leaflet (ADR-0007) | — |
| Pruebas | **Vitest** (unitarias e integración), Testcontainers con PostGIS, Supertest, Playwright, k6 | Jest: más lento con TypeScript nativo |
| Calidad estática | `tsc --strict`, ESLint (typescript-eslint, reglas de seguridad), **dependency-cruiser**, SonarScanner | — |
| Gestor de paquetes | pnpm con *workspaces* | npm: sin aislamiento estricto de dependencias |
| Entorno de ejecución | Node.js 24 (LTS de mantenimiento hasta 2028-04-30); migración planificada a Node.js 26 cuando sea LTS activo (2026-10-28) | Node.js 22: fin de soporte en 2027-04-30 |

### Decisión

Monorepo pnpm con los paquetes `src/domain` (reglas puras), `src/contracts` (esquemas Zod), `src/api` (NestJS) y `src/web` (PWA). Dentro de la API, cada módulo Nest corresponde a un contexto y se organiza en `domain/`, `application/` e `infrastructure/`. NestJS se limita a la capa de entrada e infraestructura: los casos de uso son clases TypeScript sin decoradores de framework.

**Reglas de dependencia verificadas en CI (dependency-cruiser):**

1. `src/domain` no importa nada fuera de sí mismo.
2. Un módulo de la API solo importa de otro módulo su archivo público `index.ts` (fachada).
3. `application` no importa `infrastructure`.
4. `src/web` no importa `src/api`.

### Consecuencias

- **Positivas:** las reglas de normalización y vigencia se ejecutan igual en cliente y servidor; los límites del monolito se hacen cumplir automáticamente (soporte directo de EC-05); un solo conjunto de herramientas.
- **Negativas:** NestJS añade ceremonia (decoradores, módulos); la curva de aprendizaje de Drizzle con PostGIS requiere SQL tipado para consultas espaciales.

### Verificación

- PA-ARQ-01: dependency-cruiser sin violaciones en CI.
- Cobertura ≥ 90 % en `src/domain` y ≥ 70 % global (RNF-15).
