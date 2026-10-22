# ADR-0004: Cálculo de confianza síncrono y tareas diferidas en PostgreSQL

- **Estado:** Aceptado; modificado parcialmente por ADR-0021 (estadísticas en línea)
- **Fecha:** 2026-10-21
- **Escenarios relacionados:** EC-03, EC-02, EC-01, EC-04
- **ADR relacionados:** ADR-0002, ADR-0009, ADR-0014

### Contexto y problema

Al registrar un precio hay que decidir si el cálculo de confianza y la detección de anomalías se hacen dentro de la petición (síncrono) o de forma asíncrona por eventos. También existen tareas que no necesitan respuesta inmediata: recálculo de estadísticas por producto, reputación, decaimiento temporal e importación de datos de referencia.

### Factores de decisión

- EC-03: un precio no confiable nunca debe aparecer como vigente, ni siquiera durante unos segundos.
- EC-01: el reportante necesita un acuse rápido y saber el estado de su aporte.
- Simplicidad operativa: evitar un broker de mensajes adicional.

### Alternativas consideradas

1. **Todo asíncrono por eventos con broker (RabbitMQ):** el reporte se acepta y la confianza se calcula después. Ventana en que el estado es desconocido; requiere decidir cómo mostrar reportes no evaluados; añade un componente de infraestructura.
2. **Cálculo síncrono del par afectado + tareas diferidas en una cola sobre PostgreSQL (pg-boss).**
3. **Todo síncrono, incluidas estadísticas y reputación:** aumenta la latencia de escritura y bloquea filas compartidas por muchos reportes.

### Decisión

Se adopta la **alternativa 2**. El caso de uso `RegistrarReporte` calcula, en la misma transacción, la desviación robusta del reporte contra las estadísticas vigentes del producto, la confianza del grupo de reportes coincidentes y la fila de proyección (ADR-0002). Las tareas costosas o globales se encolan en **pg-boss**, una cola que usa la misma base PostgreSQL (`SKIP LOCKED`), y las ejecuta el contenedor *worker*:

| Tarea | Frecuencia |
|---|---|
| Recalcular estadísticas (mediana, MAD) de la presentación | Al recibir un reporte (con desduplicación) y cada 30 min |
| Recalcular estados por decaimiento temporal | Cada 15 min |
| Recalcular reputación de reportantes | Cada hora |
| Detectar grupos de cuentas no independientes | Diario |
| Importar referencia SIPSA | Semanal |

La comunicación entre módulos dentro del proceso usa un bus de eventos en memoria (`PrecioReportado`, `PrecioVotado`, `EstablecimientoFusionado`), cuyos suscriptores encolan tareas.

### Consecuencias

- **Positivas:** el estado de un precio es correcto desde su publicación (EC-03); acuse con estado real al reportante (EC-01); sin broker externo.
- **Negativas:** la escritura es algo más costosa (< 50 ms adicionales estimados); las estadísticas usadas al evaluar pueden tener hasta 30 min de antigüedad (aceptable: la mediana se mueve lentamente).
- **Riesgo:** contención en la cola si el volumen crece mucho. pg-boss soporta miles de tareas por segundo en una base modesta; si se superara, la interfaz de cola permite cambiar a un broker.

### Verificación

- PU-CNF-*: cálculo de confianza (dominio puro).
- PI-REP-01: un reporte anómalo nunca queda en estado vigente tras la transacción.
- PI-TAR-01: las tareas programadas se ejecutan y actualizan la proyección.
