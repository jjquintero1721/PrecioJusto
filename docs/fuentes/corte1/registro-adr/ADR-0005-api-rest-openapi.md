# ADR-0005: API REST con OpenAPI 3.1

- **Estado:** Aceptado
- **Fecha:** 2026-10-21
- **Escenarios relacionados:** EC-04, EC-10, EC-02
- **ADR relacionados:** ADR-0002, ADR-0006, ADR-0014

### Contexto y problema

La plataforma expone servicios a la PWA (consumidor, reportante, moderador) y, en el corte 3, al portal de comercios. La guía exige una API documentada con el estándar correspondiente al estilo elegido. Se evaluaron REST, GraphQL, gRPC y WebSockets.

### Factores de decisión

- Aprovechar la caché HTTP en las lecturas públicas (EC-04, EC-02).
- Idempotencia en la sincronización de registros sin conexión (EC-10).
- Facilidad de prueba y de documentación; conocimiento del equipo.

### Alternativas consideradas

| Alternativa | Ventajas | Desventajas para este proyecto |
|---|---|---|
| **REST + JSON + OpenAPI 3.1** | Caché HTTP estándar, semántica de métodos (idempotencia), herramientas maduras de documentación y prueba | Puede requerir varias llamadas para vistas compuestas |
| GraphQL | Consultas flexibles en una sola llamada | Caché HTTP más difícil (POST), control de costo de consultas, sobredimensionado para pocas vistas conocidas |
| gRPC | Eficiente entre servicios | No hay comunicación entre servicios (ADR-0001); el navegador requiere gRPC-Web y proxy |
| WebSockets | Actualizaciones en tiempo real | EC-02 tolera 60 s; mantener conexiones abiertas encarece la operación y la red móvil limitada |

### Decisión

Se adopta **REST con JSON**, versionado en la ruta (`/api/v1`), documentado con **OpenAPI 3.1** generado desde los esquemas Zod compartidos entre API y cliente. Convenciones:

- Lecturas públicas con `GET` cacheable (`Cache-Control: public, max-age=30`), paginación por cursor.
- Escrituras de registro con encabezado `Idempotency-Key` (UUID generado en el cliente) para que los reintentos de la cola sin conexión no dupliquen reportes.
- Errores con el formato *Problem Details* (RFC 9457) y códigos 400, 401, 403, 404, 409 (duplicado probable), 422 y 429.
- El contrato preliminar está en `docs/api/openapi-v1-preliminar.yaml`; desde el corte 2, el contrato se exporta desde el código y se valida en pruebas.

### Consecuencias

- **Positivas:** caché estándar en el proxy, reintentos seguros, documentación y cliente tipado generados.
- **Negativas:** la vista de comparación requiere una consulta que devuelve datos compuestos (se resuelve con un recurso de lectura específico `/comparaciones`).

### Verificación

- Pruebas de contrato: cada respuesta de las pruebas de integración se valida contra el esquema OpenAPI.
- PI-REP-02: un reporte reenviado con la misma `Idempotency-Key` devuelve el mismo resultado y no crea duplicados.
