# ADR-0014: Qué responde de inmediato y qué se actualiza con retraso

- **Estado:** Aceptado
- **Fecha:** 2026-10-21
- **Escenarios relacionados:** EC-01, EC-02, EC-03, EC-04, EC-10
- **Pregunta de diseño:** 8 — ¿Qué partes del sistema deben responder de inmediato y cuáles pueden actualizarse con cierto retraso?
- **ADR relacionados:** ADR-0002, ADR-0004, ADR-0005

### Contexto y problema

No todas las operaciones necesitan la misma inmediatez. Tratar todo como inmediato encarece la escritura; tratar todo como diferido rompe la credibilidad (EC-03) y la actualidad (EC-02). Además, el reportante puede no tener conexión (EC-10).

### Decisión

Se clasifica cada operación por su necesidad de inmediatez y se refleja en la arquitectura:

| Operación | Inmediatez | Mecanismo | Plazo |
|---|---|---|---|
| Acuse del registro de un precio | Inmediata | Transacción síncrona en la API (ADR-0004) | p95 ≤ 1 s en línea; acuse local si no hay conexión |
| Estado (vigente/advertencia/pendiente) del precio registrado | Inmediata | Cálculo de confianza en la misma transacción | Misma petición |
| Confirmación / refutación | Inmediata | Transacción síncrona + recálculo de la proyección | Misma petición |
| Ocultar o restaurar por moderación | Inmediata | Transacción síncrona + invalidación de caché | ≤ 30 s visible |
| Cambio de precio oficial (corte 3) | Casi inmediata | Proyección síncrona + caché de 30 s | ≤ 60 s (EC-02) |
| Consulta de comparación | Inmediata | Proyección indexada + caché (ADR-0002) | p95 ≤ 2 s (EC-04) |
| Sincronización de la cola sin conexión | Diferida por el cliente | Service Worker con reintentos exponenciales e `Idempotency-Key` | Al recuperar conexión |
| Estadísticas por producto (mediana, MAD) | Diferida | Tarea pg-boss | ≤ 30 min |
| Decaimiento temporal de estados | Diferida | Tarea periódica | ≤ 15 min |
| Reputación de reportantes | Diferida | Tarea periódica | ≤ 1 h |
| Impacto del aporte («tu precio ayudó a N personas») | Diferida | Contadores agregados por hora | ≤ 1 h |
| Detección de grupos no independientes | Diferida | Tarea diaria | ≤ 24 h |
| Importación de referencia SIPSA | Diferida | Tarea semanal | Semanal |

**Regla general:** todo lo que cambia **lo que el consumidor ve como vigente** se resuelve en la transacción de la operación que lo causa; lo que solo **ajusta parámetros** del modelo (estadísticas, reputación) o es informativo se calcula en diferido.

### Consecuencias

- **Positivas:** la ruta crítica es consistente; la escritura no paga el costo de los cálculos globales.
- **Negativas:** la reputación y las estadísticas usadas en una evaluación pueden estar levemente desactualizadas (impacto acotado y documentado).

### Verificación

- PI-CMP-02 (actualidad tras un cambio), PI-TAR-01 (tareas diferidas), PS-03 (sincronización sin conexión).
