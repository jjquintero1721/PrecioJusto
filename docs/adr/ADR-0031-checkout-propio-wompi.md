# ADR-0031: Checkout propio con la API de Wompi, métodos de pago guardados y renovación automática

- **Estado:** Aceptado; modificado parcialmente por ADR-0032 (la demostración usa la pasarela de pruebas compatible)
- **Fecha:** 2026-10-23
- **Reemplaza parcialmente a:** ADR-0029 (la suscripción prepagada con Web Checkout y la pasarela simulada por defecto)
- **Escenarios relacionados:** EC-14, EC-15, EC-16, EC-09
- **ADR relacionados:** ADR-0028, ADR-0029, ADR-0030

### Contexto y problema

ADR-0029 resolvió el cobro con el Web Checkout de Wompi (una página externa) y dejó por defecto una pasarela simulada propia. Al revisar la primera versión, el equipo pidió una experiencia de pago completa dentro de la plataforma: elegir el medio de pago (tarjeta, Nequi o PSE) en una página con el estilo de PrecioJusto, guardar métodos de pago, administrarlos (predeterminado, eliminar) y ver el historial de pagos por páginas, usando el entorno de pruebas de Wompi y sus datos de prueba. Wompi ofrece para esto su API directa (verificada el 2026-10-23):

- Tokens de aceptación en `GET /merchants/info` (encabezado `x-merchant-public-key`): términos de uso y autorización de datos personales, que el titular debe aceptar y que se envían en cada transacción y fuente de pago.
- Tokenización de tarjetas en `POST /tokens/cards` con la llave pública, pensada para hacerse desde el navegador.
- Fuentes de pago (`POST /payment_sources`) para tarjetas y Nequi, y transacciones (`POST /transactions`) con token, fuente de pago, Nequi o PSE (lista de bancos en `GET /pse/financial_institutions`; el banco se autoriza en `async_payment_url`).
- Datos de prueba: tarjeta 4242 4242 4242 4242 aprobada y 4111 1111 1111 1111 rechazada; Nequi 3991111111 aprobado y 3992222222 rechazado; PSE banco 1 aprueba y 2 rechaza.

### Alternativas consideradas

1. **Mantener el Web Checkout de Wompi:** menos código, pero la experiencia sale de la plataforma y no permite administrar métodos guardados.
2. **Recibir los datos de la tarjeta en la API y tokenizarlos desde el servidor:** la plataforma tocaría números de tarjeta y entraría de lleno en el alcance de PCI DSS.
3. **Checkout propio con la API de Wompi; la tarjeta se tokeniza desde el navegador directamente en Wompi.**

### Decisión

- Se elige la **alternativa 3**. El puerto `PasarelaPagos` crece: términos (tokens de aceptación), bancos PSE, fuentes de pago, tokens de Nequi, transacciones y consulta de transacciones.
- **Tarjetas:** el navegador las tokeniza con la llave pública de Wompi; la API solo recibe el token, la marca y los últimos cuatro dígitos. La política de seguridad de contenidos del proxy permite conectar solo con `https://sandbox.wompi.co`.
- **Métodos guardados (RN-C10):** se guarda el identificador de la fuente de pago, la marca y los últimos cuatro dígitos, o el celular de Nequi enmascarado; máximo cinco por cuenta; uno predeterminado. Los datos de una tarjeta no se editan: se agrega la nueva y se elimina la anterior.
- **Renovación automática (RN-C11):** opcional, solo con tarjeta o Nequi guardados (PSE es un pago único). El *worker* cobra con la fuente de pago dentro de las 24 horas previas al fin del periodo, con un reintento a las 8 horas y como máximo dos intentos; si no se paga, la suscripción vence como en ADR-0029.
- **Confirmación:** si la transacción ya es definitiva al crearla, se aplica de inmediato; si queda pendiente (PSE o Nequi), la confirman el evento firmado (ADR-0030), la consulta del navegador a `GET /pagos/{referencia}` o la conciliación del *worker*. Todas pasan por la misma operación idempotente.
- **Selección de la pasarela:** con llaves de Wompi en la configuración se usa Wompi en su entorno de pruebas; sin llaves se usa un **simulador compatible** con la misma API y los mismos datos de prueba, para la demostración y las pruebas automáticas. La configuración sigue rechazando llaves que no sean de pruebas (R-10).

### Consecuencias

- **Positivas:** experiencia de pago completa dentro de la plataforma; la API nunca ve números de tarjeta; los mismos casos de prueba sirven con el simulador y con Wompi.
- **Negativas:** más superficie de integración (seis operaciones de la pasarela) y más pantallas; la renovación automática añade una tarea al *worker*; el enlace de los términos depende de Wompi.
- **Pendiente de verificar con llaves reales del equipo:** el comportamiento de la inscripción de Nequi en el entorno de pruebas (la documentación no publica datos de prueba para ella).

### Verificación

- PU-MDP-01..05 y PU-REN-01..04 (TDD) para métodos guardados y renovación.
- PI-SUS-01..06, PI-MDP-01..04 y PI-PAG-01..03 con el simulador: tarjeta, Nequi y PSE aprobados y rechazados, historial paginado, métodos, renovación automática, eventos falsos y repetidos, pasarela caída.
- PS-07: pago con tarjeta en el checkout de extremo a extremo, con auditoría de accesibilidad.
