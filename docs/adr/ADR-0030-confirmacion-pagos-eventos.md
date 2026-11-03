# ADR-0030: Confirmación de pagos: verificación de eventos e idempotencia

- **Estado:** Aceptado
- **Fecha:** 2026-10-22
- **Escenarios relacionados:** EC-14, EC-15
- **ADR relacionados:** ADR-0014, ADR-0019, ADR-0029

### Contexto y problema

La pasarela informa el resultado de cada pago con un evento HTTP (`transaction.updated` en Wompi). Wompi firma cada evento con un checksum SHA-256 calculado sobre los valores de las propiedades listadas en `signature.properties`, el `timestamp` del evento y un secreto de eventos; exige una respuesta HTTP 200 y reintenta como máximo tres veces en 24 horas (a los 30 minutos, a las 3 horas y a las 24 horas). Tres riesgos:

1. Un tercero podría enviar un evento falso para activar una suscripción sin pagar.
2. El mismo evento puede llegar varias veces (reintentos), o el evento y la conciliación pueden informar el mismo pago.
3. Un evento puede perderse si la API no está disponible durante los reintentos.

### Decisión

- **Autenticidad:** el endpoint de eventos recalcula el checksum con el secreto de eventos (variable de entorno) leyendo las propiedades indicadas en el propio evento, sin una lista fija, y lo compara en tiempo constante. Si no coincide, responde 401 y no cambia ningún estado. La pasarela simulada firma sus eventos con el mismo esquema, de modo que la verificación se prueba siempre.
- **Coherencia del monto:** un evento aprobado solo activa la suscripción si la referencia existe y el monto y la moneda coinciden con los del pago preparado.
- **Idempotencia:** cada pago tiene una referencia única (`PJ-{suscripción}-{número de pago}`) con restricción de unicidad en la base de datos; cada evento se registra por su identificador (transacción y estado) en `evento_pago` con clave única. Un evento repetido responde 200 sin volver a aplicarse. Aplicar un pago aprobado es una transición idempotente del dominio: un pago ya aplicado no extiende dos veces la vigencia.
- **Eventos perdidos:** la tarea de conciliación del *worker* (ADR-0029) consulta el estado de los pagos pendientes con más de 15 minutos.
- Toda transición de una suscripción queda en la bitácora de auditoría existente.

### Alternativas consideradas

- **Confiar en la redirección del navegador después del pago:** manipulable por el usuario; se usa solo para mostrar el estado, nunca para activar.
- **Solo conciliación por consulta, sin eventos:** más simple, pero con una demora de hasta el intervalo de la tarea; los eventos dan confirmación inmediata y la conciliación queda como respaldo.

### Consecuencias

- **Positivas:** ningún evento falso o repetido puede activar ni extender una suscripción (EC-14, EC-15).
- **Negativas:** el secreto de eventos debe gestionarse como cualquier otra credencial; una tabla adicional crece con cada evento (se puede depurar tras 90 días).

### Verificación

- PI-PAG-01: un evento con checksum inválido responde 401 y no cambia nada (EC-14).
- PI-PAG-02: el mismo evento enviado tres veces y la conciliación del mismo pago aplican un solo periodo (EC-15).
- PU-SUS-*: la aplicación de un pago es idempotente en el dominio.
