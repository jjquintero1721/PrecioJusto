# ADR-0002: Proyección de lectura `precio_vigente` y caché corta

- **Estado:** Aceptado; precisado por ADR-0022 (dónde vive la caché)
- **Fecha:** 2026-10-21
- **Escenarios relacionados:** EC-04, EC-07, EC-02
- **ADR relacionados:** ADR-0001, ADR-0003, ADR-0004, ADR-0020

### Contexto y problema

La comparación debe responder con p95 ≤ 2 s para 500 usuarios concurrentes (EC-04) y la consulta de cercanos con p95 ≤ 2 s (EC-07). Calcular en cada consulta la confianza de todos los reportes de cada par presentación–establecimiento (agrupación, decaimiento, refutaciones) es costoso y crece con el volumen de reportes. A la vez, un cambio de precio debe dejar de mostrarse como vigente en ≤ 60 s (EC-02).

### Factores de decisión

- Costo de la ruta de lectura (frecuente) frente a la de escritura (poco frecuente).
- Plazo de actualidad de EC-02.
- Simplicidad: evitar un almacén de lectura separado si la base principal basta.

### Alternativas consideradas

1. **Consultar las tablas transaccionales y calcular la confianza en cada lectura.** Simple, pero el costo de lectura crece con los reportes y viola EC-04 a medida que crece la comunidad.
2. **Proyección de lectura en la misma base (`precio_vigente`)**, actualizada en la misma transacción de cada escritura y refrescada periódicamente para el decaimiento temporal, más caché corta (HTTP y en memoria, 30 s).
3. **Almacén de lectura separado (Redis o réplica) alimentado por eventos** (CQRS completo, ver ADR-0003).
4. **Vista materializada de PostgreSQL** refrescada periódicamente. Su refresco es global (no por fila) y no permite reflejar un cambio en ≤ 60 s sin refrescos frecuentes y costosos.

### Decisión

Se adopta la **alternativa 2**: una tabla de proyección `precio_vigente` (una fila por par presentación–establecimiento) con precio, precio por unidad, confianza, estado, conteo de confirmaciones, fecha de observación, origen y una copia de la ubicación del establecimiento con índice GiST. La fila se recalcula **síncronamente** al registrar un reporte, un voto o una decisión de moderación; un trabajo periódico (cada 15 min) recalcula los estados afectados por el paso del tiempo. Las lecturas públicas usan caché HTTP (`Cache-Control: max-age=30`) en el proxy y caché en memoria con TTL de 30 s en la API.

### Consecuencias

- **Positivas:** la lectura es una consulta indexada sobre una tabla compacta; la latencia de actualidad es como máximo la caché (30 s) más el tiempo de la transacción, dentro de los 60 s de EC-02.
- **Negativas:** duplicación controlada de datos (la proyección es derivable); el decaimiento solo se refleja cada 15 min (aceptable: el estado cambia en escalas de días).
- **Riesgo:** inconsistencia si una escritura no actualiza la proyección. Mitigación: el proyector es el único punto de escritura de la tabla y existe una tarea de reconstrucción completa (`reconstruir-proyeccion`) usada también en pruebas de integración para comparar resultados.

### Verificación

- PI-CMP-01 y PI-CMP-02: la proyección coincide con la reconstrucción completa y refleja un cambio en la misma transacción.
- PC-01 y PC-02: pruebas de carga de comparación y cercanos.
