# ADR-0021: Estadísticas de anomalías calculadas en línea

- **Estado:** Aceptado
- **Fecha:** 2026-10-21
- **Modifica parcialmente a:** ADR-0004 (la tarea diferida «recalcular estadísticas por producto»)
- **Escenarios relacionados:** EC-03, EC-01

### Contexto y problema

El ADR-0004 previó una tabla de estadísticas por presentación (mediana, MAD) recalculada en diferido por el *worker* cada 30 minutos. Al construir el núcleo se observó que esa tabla introducía una ventana en la que las estadísticas no reflejaban los reportes recientes, exigía coordinar la tarea con cada registro y añadía una tabla más que mantener coherente.

### Decisión

Las referencias para detectar anomalías se calculan **en línea** dentro del caso de uso de registro: una consulta indexada (`reporte_presentacion_fecha`) obtiene los precios por unidad de la presentación de los últimos 30 días, excluyendo reportes anómalos u ocultos, y el dominio calcula mediana y MAD. Se mantienen en diferido la reputación, el decaimiento y la detección de grupos no independientes.

### Alternativas consideradas

- **Mantener la tabla con recálculo diferido (ADR-0004):** descartada por la ventana de desactualización y la complejidad añadida.
- **Vista materializada:** su refresco es global y costoso.

### Consecuencias

- **Positivas:** estadísticas siempre actuales; una tabla y una tarea menos. La consulta tarda pocos milisegundos con el volumen esperado (cientos de reportes por presentación en 30 días).
- **Negativas:** el costo de escritura crece con el número de reportes de la presentación; si superara el presupuesto de EC-01, se puede volver a una tabla precalculada (punto de evolución registrado). La tabla `estadistica_producto` del modelo de datos v1 no se implementó.

### Verificación

- PI-REP-01 y PI-REP-03 (anomalías detectadas con estadísticas actuales); p95 de registro en la prueba de carga (MP-08).
