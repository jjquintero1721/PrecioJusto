# ADR-0026: Alertas de bajada de precio — aplazadas

- **Estado:** Rechazado para este periodo (reconsiderar después del corte 3)
- **Fecha:** 2026-10-21
- **Escenarios relacionados:** EC-09, EC-05
- **ADR relacionados:** ADR-0018, ADR-0024

### Contexto y problema

La guía deja como opcional ofrecer alertas de bajada de precio para los productos que sigue un consumidor (§4.2). Hay que decidir si se incluyen en el módulo comercial.

### Factores

- **Privacidad (EC-09, Ley 1581):** seguir productos crea un registro de intereses de compra asociado a una cuenta; exige finalidad específica, autorización y canal de notificación (correo o notificaciones push con su propio identificador).
- **Alcance:** la guía excluye las recomendaciones basadas en perfilamiento; las alertas no lo son si las configura el usuario, pero su frontera debe cuidarse.
- **Esfuerzo:** notificaciones push (VAPID, Service Worker, almacenamiento de suscripciones) o correo transaccional, más la tarea que detecta bajadas: unas 14 horas-persona adicionales estimadas, que compiten con EC-05, EC-06 y la evaluación final.
- **Valor:** la comparación ya responde a la necesidad principal del consumidor (encontrar dónde es más barato).

### Decisión

**No se incluyen en este periodo.** Se documenta el diseño mínimo para una iteración futura: lista de seguimiento opcional, con autorización específica y revocable; detección en el *worker* al cambiar la proyección; notificación por push sin datos de ubicación; sin cruce con otros datos del usuario.

### Consecuencias

- **Positivas:** menor superficie de datos personales y foco del corte 3 en los escenarios obligatorios.
- **Negativas:** se pierde un incentivo de retorno de usuarios; queda como mejora del plan (MC-E6).
