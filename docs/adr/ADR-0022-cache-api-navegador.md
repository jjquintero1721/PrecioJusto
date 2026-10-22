# ADR-0022: Caché en la API y en el navegador, no en el proxy

- **Estado:** Aceptado
- **Fecha:** 2026-10-21
- **Precisa a:** ADR-0002 (proyección de lectura y caché corta)
- **Escenarios relacionados:** EC-02, EC-04, EC-09

### Contexto y problema

El ADR-0002 previó una caché HTTP de 30 s en el proxy inverso. Caddy, el proxy elegido, no incluye caché HTTP en su distribución estándar (requiere un módulo adicional y una compilación personalizada). Además, cachear en el proxy por URL completa guardaría en un componente compartido las coordenadas redondeadas de las consultas de cercanía (EC-09).

### Decisión

- **Caché en memoria en cada réplica de la API** (TTL de 30 s, máximo 2 000 entradas), que se vacía de inmediato ante cualquier decisión de moderación, corrección o nuevo reporte mediante el evento `precios.cambiaron`.
- **Caché del navegador** mediante `Cache-Control: public, max-age=30` en las lecturas públicas.
- **Sin caché ni bitácora de accesos en el proxy.**

### Consecuencias

- **Positivas:** se respeta el plazo de EC-02 (≤ 60 s) con TTL de 30 s; sin componentes adicionales; ningún componente compartido guarda coordenadas.
- **Negativas:** con dos réplicas, cada una mantiene su propia caché (más consultas a la base que una caché compartida). La invalidación por evento solo afecta a la réplica que procesó la escritura; las demás convergen en ≤ 30 s, dentro del plazo de EC-02.

### Verificación

- PI-MOD-01 (la moderación se refleja de inmediato en la réplica que la procesa); PC-01 (desempeño con dos réplicas).
