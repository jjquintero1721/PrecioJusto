# ADR-0017: Despliegue con Docker Compose en IaaS e integración continua

- **Estado:** Aceptado
- **Fecha:** 2026-10-21
- **Escenarios relacionados:** EC-04, EC-08, RNF-14
- **ADR relacionados:** ADR-0001, ADR-0006, ADR-0020

### Contexto y problema

La guía pide un despliegue reproducible y que el equipo decida el proveedor, el modelo de servicio en la nube y el uso o no de orquestación de contenedores, documentando la decisión. Restricciones: un solo comando para ejecutar localmente, bajo costo, equipo pequeño.

### Factores de decisión

- Reproducibilidad local idéntica al despliegue (RNF-14).
- Capacidad suficiente para EC-04 (500 usuarios concurrentes).
- Costo y esfuerzo de operación.

### Alternativas consideradas

| Alternativa | Modelo | Ventajas | Desventajas |
|---|---|---|---|
| **Docker Compose en una máquina virtual** | IaaS | Mismo artefacto local y remoto; costo bajo y predecible; control total | Escalado vertical; disponibilidad de una sola máquina |
| PaaS de contenedores (p. ej., servicios gestionados de contenedores) + PostgreSQL gestionado | PaaS | Menos operación; escalado automático | Costo variable; PostGIS no siempre disponible en planes básicos; diferencia entre entorno local y remoto |
| Kubernetes gestionado | CaaS | Escalado horizontal, autorecuperación | Costo y complejidad desproporcionados: ningún escenario priorizado exige escalado elástico o múltiples nodos |
| BaaS/serverless | FaaS | Costo cero con poco uso | Descartado en ADR-0001 |

### Decisión

- **Despliegue de referencia:** Docker Compose sobre una máquina virtual Linux de 2 vCPU y 4 GB de RAM (modelo **IaaS**) en cualquier proveedor con presencia regional; el archivo `infra/docker-compose.yml` es el mismo que se usa en local con `docker compose up`. Servicios: `proxy` (Caddy, TLS automático), `api` (dos réplicas), `worker`, `db` (PostGIS) y una tarea de respaldo diario.
- **Kubernetes se descarta** porque no lo exige ningún escenario: la carga esperada cabe en una máquina con réplicas de la API, y la disponibilidad requerida no justifica un clúster. Se reconsiderará si la evaluación de carga muestra saturación que no se resuelva verticalmente.
- **Integración continua con GitHub Actions:** en cada cambio, instalación con pnpm, `tsc`, ESLint, dependency-cruiser, pruebas unitarias e integración (servicio PostGIS), cobertura, auditoría de dependencias, construcción de imágenes y, en la rama principal, análisis con SonarScanner. Los secretos viven en el gestor de secretos del proveedor de CI y en variables de entorno del servidor, nunca en el repositorio.
- **Imágenes** multietapa sobre `node:24-alpine`, ejecutadas con usuario sin privilegios.

### Consecuencias

- **Positivas:** reproducibilidad, costo bajo, despliegue comprensible por todo el equipo.
- **Negativas:** punto único de falla en la máquina; se mitiga con respaldos diarios y un procedimiento de restauración documentado (objetivo de recuperación: < 1 h).

### Verificación

- PS-00: desde un clon limpio, `docker compose up` levanta el sistema con datos semilla.
- PC-01: la prueba de carga EC-04 se ejecuta contra este despliegue, reportando el hardware.
