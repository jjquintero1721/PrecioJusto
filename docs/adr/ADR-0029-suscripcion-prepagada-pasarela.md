# ADR-0029: Suscripción prepagada con una pasarela de pagos detrás de un puerto (Wompi en sandbox)

- **Estado:** Aceptado; reemplazado parcialmente por ADR-0031 (checkout propio con la API de Wompi y simulador solo sin llaves)
- **Fecha:** 2026-10-22
- **Escenarios relacionados:** EC-05, EC-14, EC-15, EC-16
- **ADR relacionados:** ADR-0001, ADR-0004, ADR-0024, ADR-0028, ADR-0030

### Contexto y problema

El modelo de ingresos (ADR-0028) requiere cobrar planes mensuales o anuales. El proyecto es académico: solo se usará el entorno de pruebas (sandbox) de la pasarela y nunca se procesará dinero real, pero la arquitectura debe quedar lista para una integración real.

Se revisó la documentación de Wompi (pasarela colombiana del Grupo Cibest) el 2026-10-22:

- Ofrece Web Checkout y Widget para pagos únicos (tarjeta, Nequi, PSE y otros), con una firma de integridad SHA-256 de `referencia + monto en centavos + moneda + secreto de integridad` calculada en el servidor.
- Permite tokenizar tarjetas y cuentas Nequi, DaviPlata o Bancolombia como «fuentes de pago» y crear cobros sin intervención del cliente, pero **no tiene un motor de suscripciones**: el comercio debe programar cada cobro.
- Notifica los cambios de estado de las transacciones mediante eventos firmados (ADR-0030) y permite consultar una transacción por su id.
- El sandbox usa llaves con prefijo `pub_test_` y datos de prueba publicados (por ejemplo, tarjeta 4242 4242 4242 4242 aprobada y 4111 1111 1111 1111 rechazada).

### Alternativas consideradas

1. **Cobro automático recurrente con fuentes de pago:** tokenización, consentimiento en el celular para Nequi, OTP para DaviPlata, reintentos y conciliación. Esfuerzo alto para un proyecto académico; se registra como evolución.
2. **Suscripción prepagada:** cada periodo (mes o año) se paga una vez con el Web Checkout; al vencer, la cuenta vuelve al plan Esencial sin perder datos.
3. **Integrar la pasarela directamente en el caso de uso:** acopla el dominio de suscripciones a un proveedor concreto y obliga a tener llaves e internet para probar.

### Decisión

- Se elige la **alternativa 2 (suscripción prepagada)**.
- El módulo `suscripciones` define el puerto **`PasarelaPagos`** con dos operaciones: preparar un pago (devuelve la URL del checkout y la referencia) y consultar el estado de una transacción. Hay dos adaptadores:
  - `PasarelaSimulada` (por defecto): sin red ni llaves; un endpoint propio del adaptador simula la página de pago y emite el evento firmado, para la demo, las pruebas automáticas y CI.
  - `PasarelaWompi`: Web Checkout de Wompi en sandbox; se activa con `PASARELA=wompi` y las llaves del equipo en `.env` (nunca en el repositorio). La configuración rechaza llaves que no sean de sandbox.
- El monto siempre se calcula en el servidor a partir del catálogo de planes; el cliente solo elige plan y periodo. La plataforma nunca recibe ni guarda datos de tarjetas.
- Estados de la suscripción: `pendiente_pago` → `activa` → `vencida`; `activa` → `cancelada` (no se renueva; sigue activa hasta el fin del periodo). Pagar un periodo nuevo antes de vencer extiende la vigencia desde la fecha de fin vigente.
- Una tarea periódica del *worker* (cada 15 minutos) (pg-boss, ADR-0004) marca las suscripciones vencidas y concilia los pagos pendientes consultando su estado en la pasarela.
- La comparación y el registro de precios no dependen de este módulo: si la pasarela no responde, solo falla el pago (EC-16).

### Consecuencias

- **Positivas:** se demuestra el ciclo completo sin dinero real ni dependencia de internet; cambiar de pasarela o pasar a cobro automático solo requiere otro adaptador; el núcleo no se entera de que existen pagos (la regla de dependency-cruiser lo verifica).
- **Negativas:** el comercio debe renovar manualmente cada periodo; en un equipo local, Wompi no puede enviar eventos sin una URL pública, por lo que la confirmación se apoya en la conciliación por consulta.
- **Fuera del alcance académico:** afiliación real ante Wompi, facturación electrónica, reembolsos automatizados y la revisión legal del derecho de retracto (Ley 1480 de 2011) para un servicio contratado por un comercio.

### Verificación

- PI-SUS-01: un pago aprobado activa la suscripción y amplía los límites del plan.
- PI-SUS-02: al vencer, la cuenta vuelve a Esencial y conserva sus datos.
- PS-07: flujo de pago extremo a extremo con la pasarela simulada.
