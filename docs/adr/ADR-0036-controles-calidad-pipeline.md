# ADR-0036: Controles de calidad del pipeline: quality gate de SonarQube y escaneo de imágenes con Trivy

- **Estado:** Aceptado
- **Fecha:** 2026-11-19
- **Escenarios relacionados:** EC-18 (EC-12 del anexo 1)
- **ADR relacionados:** ADR-0017, ADR-0035

### Contexto y problema

El plan de calidad (MC-E1) define puertas de calidad que hoy se aplican en la integración continua (tipos, ESLint, reglas de dependencia, pruebas con cobertura, auditoría de dependencias y contrato OpenAPI). El análisis con SonarQube solo se ha ejecutado de forma local (MC-E3) y no hay escaneo de las imágenes de contenedor. El anexo 1 (opción B2) pide un *quality gate* de análisis estático y el escaneo de vulnerabilidades de la imagen, y que ningún cambio que no cumpla los umbrales se promueva.

### Alternativas consideradas

**Quality gate**

1. SonarQube Cloud: sin infraestructura, pero exige una cuenta en un servicio externo con acceso al código privado.
2. **SonarQube Community efímero dentro del pipeline** (contenedor de servicio de GitHub Actions): el código no sale de la infraestructura del proyecto y el análisis es reproducible; añade unos minutos al pipeline.
3. Solo los umbrales de cobertura de Vitest: no detecta *code smells*, duplicación ni *security hotspots*.

**Escaneo de imágenes**

1. **Trivy:** libre (Apache 2.0), sin cuenta, analiza los paquetes del sistema y las dependencias de Node.js de la imagen.
2. Docker Scout: exige una cuenta de Docker.

### Decisión

- **Quality gate:** SonarQube Community efímero en el pipeline, con la cobertura de Vitest. El cambio no avanza si el *quality gate* falla. Umbrales, alineados con el plan de calidad (MC-E1):

| Condición | Umbral | Métrica del plan |
|---|---|---|
| Vulnerabilidades | 0 | MP-15 |
| *Security hotspots* revisados | 100 % | MP-15 |
| Bugs | 0 | Puerta de calidad de MC-E3 (0 bugs) |
| Duplicación | < 3 % | MP-18 |
| Calificaciones de fiabilidad, seguridad y mantenibilidad | A | MP-18 |
| Cobertura de líneas global | ≥ 70 % | MP-16 |

- **Trivy** escanea las dos imágenes construidas; el pipeline falla ante cualquier vulnerabilidad **CRÍTICA o ALTA con corrección disponible**. Las que no tienen corrección se reportan sin bloquear y se revisan en el registro de incidencias.
- Las puertas existentes (tipos, ESLint, dependency-cruiser, pruebas, cobertura del dominio ≥ 90 %, auditoría y contrato OpenAPI) se mantienen y siguen siendo obligatorias.

### Consecuencias

- **Positivas:** ninguna imagen con una vulnerabilidad crítica corregible ni un cambio que empeore la calidad llega a staging; el código no sale a un servicio externo.
- **Negativas:** el pipeline tarda varios minutos más; el *quality gate* de SonarQube Community evalúa la rama completa, no solo el código nuevo del *pull request* (la edición Community no analiza ramas).

### Verificación

- EC-18: tres cambios defectuosos inyectados (una prueba rota, una dependencia con vulnerabilidad crítica en la imagen y una condición del *quality gate* incumplida) deben quedar bloqueados.
- Las licencias de SonarQube Community (LGPL 3.0), Trivy (Apache 2.0) y k6 (AGPL 3.0, usado como herramienta sin modificar ni distribuir) se registran en el inventario de licencias (Ley 23 de 1982, Decisión Andina 351).
