---
titulo: Calidad del proceso y plan de mejora
subtitulo: Reflexión sobre el proceso seguido con referencia conceptual a CMMI V3.0 e ISO/IEC 33020, y plan de mejora del producto y del proceso
codigo: MC-E6
asignatura: Modelos de Calidad
corte: "3"
version: "1.0"
fecha: 2026-11-03
salida: entregables/corte3/calidad/MC_E6_Calidad_Proceso_Plan_Mejora.docx
historial:
  - version: "1.0"
    fecha: 2026-11-03
    descripcion: Versión inicial para el corte 3.
---

# Introducción

Este documento reflexiona sobre **cómo** trabajó el equipo durante el proyecto PrecioJusto y propone un plan de mejora del producto y del proceso. Corresponde al entregable 6 de Modelos de Calidad. La guía pide hacerlo «a nivel conceptual» con referencia a ISO/IEC 330xx o CMMI; por eso no se trata de una evaluación formal (que exigiría un evaluador certificado y un método como SCAMPI o ISO/IEC 33002), sino de una **autoevaluación argumentada con evidencia del repositorio**.

Se usan dos referencias complementarias:

- **CMMI V3.0**, por sus áreas de práctica, que dan un vocabulario común para describir qué hizo el equipo (planear, estimar, desarrollar requisitos, verificar, gestionar la configuración, etc.).
- **ISO/IEC 33020**, por su marco de medición de la capacidad de procesos en seis niveles (0 incompleto, 1 realizado, 2 gestionado, 3 establecido, 4 predecible, 5 en innovación), con los atributos de proceso que cada nivel exige.

# Proceso seguido {#sec:proceso}

El equipo siguió un proceso iterativo por fases ligado a los cortes académicos: problema y requisitos, arquitectura del núcleo, construcción, evolución con el módulo comercial y evaluación. Sus rasgos principales fueron:

1. **Requisitos con trabajo de campo y escenarios medibles.** Entrevistas, encuesta y *benchmarking* (CAMPO-01 a CAMPO-05) alimentaron la especificación (MC-E2), con 16 escenarios de calidad, cada uno con medida de respuesta y umbral.
2. **Decisiones registradas.** 36 ADR en formato MADR, con alternativas descartadas, estado y relaciones de reemplazo (ADR-0029 parcialmente reemplazada por ADR-0031; ADR-0031 modificada por ADR-0032).
3. **TDD visible en las reglas de negocio.** 15 ciclos con commits `test:` (rojo), `feat:` (verde) y `refactor:`, y la salida de las pruebas guardada como evidencia en `docs/evidencias/tdd/`. La política exige que el commit de prueba se haga solo si las pruebas fallan.
4. **Integración continua.** Cada publicación en GitHub ejecuta tipos estrictos, ESLint, reglas de dependencia (dependency-cruiser), pruebas con PostGIS real (Testcontainers), auditoría de dependencias, exportación del contrato OpenAPI y construcción de imágenes. Las publicaciones del 3 de noviembre pasaron todas las puertas; la de octubre falló en la auditoría de dependencias (INC-02, resuelta actualizando Fastify).
5. **Análisis de impacto antes del cambio.** Para el módulo comercial se estimó el esfuerzo con PERT y se etiquetó la línea base en Git antes de escribir código (AS2-E4), lo que permitió contrastar lo previsto con lo real (AS2-E6).
6. **Publicación controlada.** El historial se publicó en lotes revisados, con fechas reales y sin reescrituras después de la reorganización única que aprobó el equipo.
7. **Uso declarado de IA generativa.** El equipo usó un asistente de programación con IA, declarado en `docs/AI_USAGE.md` conforme a la guía (§12, integridad académica).

# Autoevaluación por área de práctica {#sec:areas}

La @tab:areas resume la autoevaluación. El nivel indica la capacidad alcanzada en la escala de ISO/IEC 33020 y se justifica con evidencia verificable.

Tabla: Autoevaluación conceptual por área de práctica de CMMI V3.0 {#tab:areas}

| Área de práctica (CMMI V3.0) | Evidencia | Nivel (ISO/IEC 33020) | Brecha principal |
|---|---|:---:|---|
| Desarrollo y gestión de requisitos (RDM) | MC-E2 con RF, RN, RNF, escenarios y matriz de trazabilidad; reglas del módulo comercial en MC-E5 | 2 | La validación con una muestra amplia de usuarios reales está pendiente |
| Solución técnica (TS) | 36 ADR con alternativas; C4; puertos de extensión | 3 | — |
| Integración del producto (PI) | Despliegue reproducible con un comando; entrega automática a staging con prueba de humo; promoción manual y reversión en 17 s (ampliación) | 3 | Sin respaldos automáticos ni medición de disponibilidad en Azure |
| Verificación y validación (VV) | Pruebas unitarias, de integración, de sistema, de carga y de accesibilidad; trazabilidad a escenarios | 3 | Validación con usuarios reales pendiente |
| Revisión por pares (PR) | Desde la publicación del corte 3, todo cambio entra por *pull request* con controles automáticos obligatorios | 1 | Las revisiones son solo automáticas: ningún PR tuvo la aprobación del otro integrante |
| Gestión de la configuración (CM) | Git con Conventional Commits, etiquetas de línea base, ramas de entregables, CI | 2 | Una sola identidad de autor en el historial |
| Aseguramiento de la calidad del proceso (PQA) | Reglas del proceso escritas; puertas de CI; quality gate de SonarQube y escaneo con Trivy que bloquean cada PR (ampliación) | 2 | No hubo auditoría independiente del proceso |
| Estimación (EST) | PERT de tres puntos y puntos de historia antes del cambio | 1 | No se registraron horas reales: la desviación no es medible |
| Planeación (PLAN) y Monitoreo y control (MC) | Plan maestro por fases y estado actualizado al cierre de cada fase | 1 | Sin seguimiento de esfuerzo ni de cronograma con datos |
| Gestión de riesgos y oportunidades (RSK) | Riesgos del cambio (RC-01 a RC-09) y del producto con mitigación | 2 | Seguimiento informal de los riesgos |
| Análisis y resolución de decisiones (DAR) | ADR con criterios y alternativas; ATAM en AS2-E6 | 3 | — |
| Análisis causal y resolución (CAR) | Registro de incidencias con causa raíz (MC-E5) | 1 | Se aplicó a incidencias del producto, no del proceso |

# Efecto de la entrega continua sobre la calidad del proceso {#sec:b2}

La opción B2 de la ampliación (ADR-0035 y ADR-0036) cambió la forma en que un cambio llega a los usuarios. La @tab:efecto-b2 compara el proceso antes y después.

Tabla: Efecto de la entrega continua sobre la calidad del proceso {#tab:efecto-b2}

| Aspecto | Antes de la ampliación | Después | Evidencia |
|---|---|---|---|
| Controles automáticos de calidad | Tipos, ESLint, reglas de dependencia, pruebas, auditoría y contrato OpenAPI; SonarQube solo local y ocasional | Además, quality gate de SonarQube y escaneo de imágenes con Trivy en cada PR; un control en rojo impide integrar | 3 de 3 defectos inyectados bloqueados (EC-18) |
| Seguridad de lo que se despliega | Imágenes sin escanear, con herramientas de desarrollo y gestores de paquetes | Imágenes de producción mínimas (764 MB → 338 MB) y escaneadas antes de desplegar | INC-16 (MC-E5) |
| Integración y despliegue | Manual: copiar el código a la máquina y construir allí | Automático hasta staging en 7 min 7 s; producción con promoción manual de una versión ya probada | `entrega.yml`, `promover.yml` |
| Recuperación | Reconstruir la versión anterior a mano | Reversión con un flujo, en 17 s, con las imágenes ya cargadas | `revertir.yml` |
| Capacidad de diagnóstico | Errores de despliegue visibles solo en la máquina | Cada paso queda en el registro de GitHub Actions; el error del primer despliegue (INC-17) se localizó por el registro del paso | INC-17 (MC-E5) |
| Trazabilidad de versiones | Sin relación entre lo desplegado y un commit | Cada imagen se etiqueta con su commit y la máquina guarda el historial de despliegues por entorno | `~/despliegue/historial.log` |

El efecto principal es que la calidad deja de depender de que alguien recuerde ejecutar las verificaciones: el proceso las impone. Lo que no cambia es la revisión humana: los controles automáticos no reemplazan la revisión cruzada que propone MEJ-PR-02.

# Fortalezas {#sec:fortalezas}

- **Medición antes que opinión.** Los escenarios tienen umbrales numéricos y casi todos se verifican con pruebas automatizadas que dejan evidencia en el repositorio (carga, EC-02, EC-03, axe, invariancia del orden).
- **Arquitectura evolutiva demostrada.** El módulo comercial y el de suscripciones se conectaron por puertos, sin invertir dependencias y con una regla de arquitectura que lo verifica en cada integración.
- **Trazabilidad completa.** Requisito → escenario → ADR → prueba, mantenida en cada corte.
- **Transparencia.** Uso de IA declarado y decisiones que no se cumplieron documentadas (por ejemplo, la superación del umbral de EC-05).

# Debilidades y su causa {#sec:debilidades}

1. **Historial con un solo autor.** Los más de 100 commits de `main` tienen la identidad `jjquintero`. La guía exige que el historial evidencie el trabajo de todos los integrantes. Causa: el trabajo se integró desde un solo equipo de cómputo y sin ramas por persona. Es la brecha más importante del proceso y se ataca primero en el plan de mejora.
2. **Pruebas de integración centradas en la API.** Las pruebas armaban el contexto de la API, no el del *worker*; por eso el defecto INC-15 (el *worker* descartaba los precios oficiales) solo apareció al investigar una latencia anómala en la prueba de carga. Ahora hay una prueba que compone el *worker* como se despliega.
3. **Revisión por pares solo automática.** Hasta el corte 3 no hubo *pull requests*; desde entonces todo cambio entra por PR con controles automáticos, pero ninguno tuvo la revisión del otro integrante. Causa: se trabajó directo sobre `main` para avanzar rápido. Consecuencia: defectos que una revisión habría detectado se encontraron después (por ejemplo, un mensaje de error que mostraba el detalle sin el título, hallado por la prueba de sistema PS-08).
4. **Esfuerzo real sin registrar.** La estimación PERT existe, pero nadie anotó horas. Las fechas de los commits no sirven como sustituto, porque reflejan cuándo se integró el trabajo y no cuánto duró. Con asistencia de IA, además, las horas no serían comparables con una estimación hecha para trabajo sin asistencia.
5. **Validación con usuarios pendiente.** Falta aplicar las entrevistas, la encuesta y la prueba de usabilidad con una muestra amplia de personas reales; los instrumentos están listos.
6. **Reorganización del historial.** Fue necesaria una reorganización única del historial remoto (aprobada por el equipo) para retirar del remoto entregables de un corte futuro. Se hizo con respaldo verificado y sin alterar fechas, pero muestra que la regla de ramas de entregables debió existir desde el inicio.

# Plan de mejora {#sec:plan}

La @tab:plan-proceso y la @tab:plan-producto proponen acciones con responsable, indicador y prioridad. Las prioridades siguen el impacto en la evaluación y en la calidad del producto.

Tabla: Plan de mejora del proceso {#tab:plan-proceso}

| ID | Acción | Área | Indicador y meta | Prioridad |
|:---:|---|:---:|---|:---:|
| MEJ-PR-01 | Cada integrante trabaja en ramas propias y abre *pull requests* con su identidad de Git (los PR ya son obligatorios desde la ampliación) | CM, PR | Los dos integrantes con commits y PR propios | Alta |
| MEJ-PR-02 | Revisión cruzada obligatoria de cada PR con una lista de verificación (pruebas, ADR, accesibilidad) | PR, PQA | 100 % de los PR con una aprobación del otro integrante | Alta |
| MEJ-PR-03 | Registro de horas por tarea al cerrar cada sesión de trabajo, en una hoja enlazada a las tareas | EST, MC | Desviación del esfuerzo calculable en el próximo cambio | Alta |
| MEJ-PR-04 | Calibrar las estimaciones con la relación real/estimado de este proyecto y separar trabajo con y sin asistencia de IA | EST | Error de estimación ≤ 30 % | Media |
| MEJ-PR-05 | Aplicar los instrumentos de campo y la prueba de usabilidad con personas reales | RDM, VV | ≥ 10 participantes con consentimiento | Media |
| MEJ-PR-06 | Revisión mensual de riesgos con estado y responsable | RSK | 100 % de riesgos con estado actualizado | Media |
| MEJ-PR-07 | Análisis causal de las incidencias del proceso, no solo del producto | CAR | Una retrospectiva por iteración con acciones | Baja |

Tabla: Plan de mejora del producto {#tab:plan-producto}

| ID | Acción | Motivo (evidencia) | Indicador y meta | Prioridad |
|:---:|---|---|---|:---:|
| MEJ-PD-01 | Reducir la vida de la caché de comparación o invalidarla en todas las réplicas con un canal compartido (LISTEN/NOTIFY de PostgreSQL) | EC-02: la segunda réplica sirve el valor anterior hasta 29,8 s (PS-09); sin caché el p95 de EC-04 solo sube de 36,5 a 48,4 ms | Propagación ≤ 2 s | Alta |
| MEJ-PD-02 | Puntos de extensión en la PWA (registro de vistas y secciones por módulo) | EC-05: 7 de los 22 archivos del núcleo modificados son de la PWA | ≤ 20 % de archivos del núcleo en el próximo módulo | Alta |
| MEJ-PD-03 | Registro único de módulos opcionales y de sus tareas, usado por la API y por el *worker* | EC-05: el *worker* se modificó por las suscripciones; INC-15: el *worker* no cargaba el módulo comercial | 0 cambios en `worker.ts` por un módulo nuevo; prueba de composición de cada proceso | Alta |
| MEJ-PD-04 | Tarjeta con los dos precios cuando el oficial y el comunitario difieren, y caso de moderación por conflicto persistente | ADR-0012, pendiente declarado | Prueba de sistema del conflicto | Media |
| MEJ-PD-05 | Verificación de reclamos con código de un solo uso entregado en el local | ADR-0027, pendiente declarado | Segunda vía de verificación disponible | Baja |
| MEJ-PD-06 | Revisar la licencia Hippocratic 2.1 de `react-leaflet` antes de un uso comercial | Inventario de licencias | Decisión registrada en un ADR | Baja |
| MEJ-PD-07 | Respaldos automáticos y monitoreo de disponibilidad del despliegue en Azure | La máquina virtual ya sirve la plataforma con HTTPS (AS2-E3), pero sin respaldos programados ni medición de disponibilidad | Respaldo diario restaurable y disponibilidad medida ≥ 99 % en un mes | Media |
| MEJ-PD-08 | Precalcular el costo por producto y establecimiento si el catálogo o la ciudad crecen | EC-17: p95 de 2,16 s con 20 productos y 30 establecimientos, a 0,84 s del umbral | p95 de la canasta ≤ 1,5 s con el doble de establecimientos | Media |
| MEJ-PD-09 | Staging en una máquina separada y revisión de las excepciones de Trivy en cada versión nueva de Caddy | ADR-0035 (staging comparte la máquina); `.trivyignore.yaml` vence el 2026-12-31 | 0 excepciones vencidas; staging sin afectar a producción | Baja |

# Conclusión {#sec:conclusion}

El proceso alcanzó un nivel **establecido** (3) en las áreas técnicas —solución técnica, verificación y análisis de decisiones— gracias a ADR, pruebas automatizadas y escenarios medibles, y un nivel **realizado o gestionado** (1 o 2) en las áreas de gestión. La mejora más urgente no es técnica: es que el historial y las revisiones reflejen el trabajo de los dos integrantes (MEJ-PR-01 y MEJ-PR-02) y que el esfuerzo se registre (MEJ-PR-03), porque sin esos datos no se puede demostrar la contribución individual ni evaluar la estimación.

# Referencias {-}

1. CMMI Institute. (2023). *CMMI V3.0: Model at a glance*. CMMI Institute.
2. ISO/IEC. (2019). *ISO/IEC 33020:2019 Information technology — Process assessment — Process measurement framework for assessment of process capability*. ISO.
3. ISO/IEC. (2015). *ISO/IEC 33001:2015 Information technology — Process assessment — Concepts and terminology*. ISO.
4. Beck, K. (2002). *Test-driven development: By example*. Addison-Wesley.
5. Humphrey, W. S. (1989). *Managing the software process*. Addison-Wesley.
