# ADR-0019: Autenticación, roles, límites de aportes y moderación auditada

- **Estado:** Aceptado
- **Fecha:** 2026-10-21
- **Escenarios relacionados:** EC-03, EC-12, EC-11, RNF-16
- **ADR relacionados:** ADR-0009, ADR-0018

### Contexto y problema

La plataforma recibe contribuciones de personas con intereses distintos. Se requieren autenticación, roles (consumidor, reportante, comercio, moderador), validación de entradas, protección contra ráfagas de reportes y trazabilidad de la moderación, sin almacenar más datos personales de los necesarios.

### Decisión

- **Autenticación:** registro con correo verificado (enlace de un solo uso) y contraseña con hash Argon2id. Sesión con token de acceso JWT de 15 min y token de renovación rotativo de 7 días en cookie `HttpOnly`, `Secure`, `SameSite=Strict`. El consumidor no necesita cuenta.
- **Roles y permisos** (guardas de NestJS): `reportante` (registrar, votar, proponer, denunciar), `comercio` (solicitar corrección; en el corte 3, gestionar su perfil; **no puede reportar ni votar**, ADR-0009), `moderador` (cola, decisiones, fusiones, suspensiones). El rol `consumidor` corresponde al acceso anónimo.
- **Validación:** todos los cuerpos y parámetros se validan con esquemas Zod (tipos, rangos: valor entre 50 y 5 000 000 COP; longitudes); las consultas SQL usan parámetros (Drizzle), nunca concatenación.
- **Límites de tasa (RN-09):** `@nestjs/throttler` con almacenamiento en PostgreSQL: 20 reportes por cuenta en 10 min, 1 reporte por presentación–establecimiento–cuenta cada 24 h, 60 votos por hora, 5 solicitudes de corrección por contacto al día; límite general por IP en lecturas (120/min) en el proxy. Respuesta HTTP 429 con `Retry-After`.
- **Moderación auditada:** toda acción de moderación registra actor, acción, estado anterior y posterior; las acciones son reversibles (ocultar/restaurar, fusionar/separar).
- **Secretos:** variables de entorno; `.env.example` sin valores reales; ninguna clave en el repositorio.
- **Encabezados de seguridad** en el proxy: HSTS, CSP restrictiva (teselas solo del proveedor configurado), `X-Content-Type-Options`, `Referrer-Policy: strict-origin-when-cross-origin` (compatible con la política de teselas de OSM, que exige Referer).

### Consecuencias

- **Positivas:** superficie de abuso acotada; trazabilidad completa de decisiones (RCD-12).
- **Negativas:** el correo verificado no impide por sí solo cuentas múltiples; por eso se combina con el peso bajo de cuentas nuevas y la detección de independencia (ADR-0009).

### Verificación

- PI-AUT-01..03 (autenticación y roles), PI-LIM-01 y PC-03 (ráfagas, EC-12), PI-MOD-01..03 (auditoría).
