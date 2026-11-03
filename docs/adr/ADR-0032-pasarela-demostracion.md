# ADR-0032: Pasarela de demostración compatible con Wompi

- **Estado:** Aceptado
- **Fecha:** 2026-11-02
- **Modifica parcialmente a:** ADR-0031 (selección de la pasarela)
- **Escenarios relacionados:** EC-14, EC-15, EC-16
- **ADR relacionados:** ADR-0028, ADR-0029, ADR-0030, ADR-0031

### Contexto y problema

ADR-0031 previó usar el entorno de pruebas de Wompi cuando el equipo tuviera sus llaves. Al intentar obtenerlas, Wompi exige registrar un comercio con datos reales de un negocio (identificación tributaria y cuenta para recibir pagos); no ofrece llaves de pruebas a quien no tiene un negocio. El proyecto es académico y el equipo no tiene ni debe declarar un negocio ficticio, lo que además incumpliría los términos del proveedor.

### Alternativas consideradas

1. **Registrar un comercio con datos inventados:** descartada por razones éticas y legales.
2. **Cambiar a otra pasarela con credenciales de prueba públicas (por ejemplo, PayU Latam):** existe, pero exige un adaptador nuevo con otra API, rehacer pruebas, ADR, diagramas y entregables, y depende de un entorno de pruebas compartido cuya disponibilidad no controla el equipo, lo que es un riesgo para la sustentación.
3. **Usar como pasarela de la demostración el simulador compatible ya construido (ADR-0031)** y conservar el adaptador de Wompi listo para cuando un comercio real tenga llaves.

### Decisión

Se elige la **alternativa 3**:

- La demostración y las pruebas automáticas usan la **pasarela de pruebas de PrecioJusto**: implementa el mismo puerto `PasarelaPagos` y el mismo contrato de la API de Wompi (términos y tokens de aceptación, tokenización de tarjetas desde el navegador, fuentes de pago, transacciones con tarjeta, Nequi y PSE con página del banco, eventos firmados) y responde con los datos de prueba que publica Wompi.
- El adaptador de Wompi permanece en el código y se activa sin cambios con llaves de pruebas en la configuración (R-10 sigue rechazando llaves de producción).
- La interfaz identifica la pasarela como «Pasarela de pruebas de PrecioJusto, compatible con Wompi» y aclara que no se cobra dinero real.

### Consecuencias

- **Positivas:** el ciclo completo de pago se demuestra sin dependencias externas ni datos falsos; la arquitectura (puerto y adaptadores) queda probada y lista para una integración real.
- **Negativas:** el adaptador de Wompi no se ha ejecutado contra el entorno de pruebas real; su verificación queda pendiente para cuando exista un comercio con llaves. Riesgo acotado: el adaptador sigue la documentación oficial consultada el 2026-10-23 y el simulador reproduce ese contrato.

### Verificación

- PI-SUS-*, PI-MDP-* y PI-PAG-* (integración) y PS-07 (sistema) se ejecutan con la pasarela de pruebas.
