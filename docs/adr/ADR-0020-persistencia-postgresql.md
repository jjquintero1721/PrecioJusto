# ADR-0020: Persistencia en PostgreSQL con PostGIS

- **Estado:** Aceptado
- **Fecha:** 2026-10-21
- **Escenarios relacionados:** EC-04, EC-07, EC-03, EC-02
- **ADR relacionados:** ADR-0002, ADR-0004, ADR-0011

### Contexto y problema

Se requiere almacenar catálogo, establecimientos con ubicación, reportes y votos inmutables, proyecciones de lectura y una cola de tareas, con consultas geoespaciales (cercanía), búsqueda de texto tolerante a errores y transacciones que mantengan consistentes el reporte y la proyección.

### Alternativas consideradas

| Alternativa | Geoespacial | Texto difuso | Transacciones | Observación |
|---|---|---|---|---|
| **PostgreSQL 16 + PostGIS** | `geography`, `ST_DWithin`, índices GiST | `pg_trgm`, `unaccent` | ACID | Además soporta la cola de tareas (pg-boss) |
| MySQL 8 | Funciones espaciales más limitadas | Full-text sin trigramas | ACID | Menor soporte geoespacial |
| MongoDB | Índices `2dsphere` | Búsqueda de texto | Transacciones multidocumento con más costo | El modelo es relacional (producto–presentación–establecimiento–reporte) |
| PostgreSQL + Redis + Elasticsearch | — | — | — | Tres sistemas para un volumen que uno resuelve (ADR-0003) |

### Decisión

**PostgreSQL 16 con PostGIS** como única base de datos. Estrategia de persistencia:

- Migraciones versionadas con drizzle-kit, aplicadas al iniciar el contenedor de la API.
- Reportes y votos **inmutables** (solo inserción; los cambios de estado de moderación se registran aparte), lo que da trazabilidad sin Event Sourcing.
- Índices: GiST sobre `establecimiento.ubicacion` y `precio_vigente.ubicacion`; trigramas sobre nombres normalizados de producto y establecimiento; compuesto `(presentacion_id, establecimiento_id, observado_en)` en reportes.
- Valores monetarios en enteros (pesos), cantidades en `numeric`.
- Datos personales mínimos: correo y contacto cifrados en reposo con clave de aplicación; sin coordenadas de usuarios (ADR-0018).
- Respaldo diario con `pg_dump` y prueba de restauración.

### Consecuencias

- **Positivas:** un solo motor que cubre todas las necesidades; consultas geoespaciales eficientes; operación simple.
- **Negativas:** el escalado de escritura es vertical; suficiente para el volumen esperado.

### Verificación

- PI-CER-01: consulta de cercanos con `ST_DWithin` usa el índice (plan de ejecución) y responde según EC-07.
