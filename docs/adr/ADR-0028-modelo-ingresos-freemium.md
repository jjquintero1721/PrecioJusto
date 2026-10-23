# ADR-0028: Modelo de ingresos freemium para comercios

- **Estado:** Aceptado por el equipo; la ampliación de alcance (guía §4.3) queda sujeta a la aprobación del docente
- **Fecha:** 2026-10-22
- **Escenarios relacionados:** EC-06, EC-11, EC-14, EC-15, EC-16
- **ADR relacionados:** ADR-0013, ADR-0016 (lo modifica parcialmente), ADR-0024, ADR-0025, ADR-0027, ADR-0029, ADR-0030

### Contexto y problema

La plataforma no tenía una forma de generar ingresos que la hiciera sostenible. Cualquier modelo debe respetar cuatro restricciones de la guía:

- §2 y §4.1: «cualquier persona puede consultar y comparar el precio de un producto entre establecimientos», con o sin cuenta.
- Ética 1: «ninguna relación comercial puede alterar ese resultado»; el contenido promocional se distingue de la comparación.
- Ética 3: el diseño no debe favorecer estructuralmente a los establecimientos con más recursos, y todo comercio puede solicitar la corrección de su información.
- §4.3: excluye «pagos». El equipo interpreta que se refiere a pagos entre consumidores y comercios (la plataforma no vende productos ni intermedia compras), no al pago de un servicio de la plataforma por parte de un comercio. Esta interpretación debe confirmarla el docente.

### Alternativas consideradas

| Alternativa | Encaje con la guía | Evaluación |
|---|---|---|
| A. Tres planes pagos para poder reclamar un comercio | Choca con ética 3 y §4.2 (el perfil y los precios oficiales son del alcance obligatorio) | Rechazada: excluye a la tienda de barrio |
| B. Freemium para comercios: reclamar, verificar y publicar gratis; planes pagos que amplían la escala | Compatible | **Elegida** |
| C. Publicidad o posiciones patrocinadas | Prohibida por ética 1 | Rechazada |
| D. Prémium para consumidores que limita los precios visibles | Choca con §2, §4.1, §5 y ética 2 y 3; rompe la caché compartida (ADR-0022) | Rechazada |
| E. Informes agregados para instituciones | Compatible | Aplazada: línea futura complementaria |
| F. Comisión por promoción redimida | Intermediación (§4.3) | Rechazada |

### Decisión

Se adopta el **modelo B en su versión mínima**:

| | Esencial | Comercio | Multisede |
|---|---|---|---|
| Precio mensual / anual (antes de IVA) | $0 | $29.900 / $299.000 | $79.900 / $799.000 |
| Establecimientos verificados por cuenta | 1 | 3 | 15 |
| Promociones activas por establecimiento | 3 | 20 | 20 |

- **Igual para todos los planes:** aparecer en la comparación, la posición en ella, el reclamo y la verificación (ADR-0027), la insignia «Comercio verificado», los precios oficiales (individual, «sigue igual» y CSV), las promociones con vigencia (incluidas las de inicio futuro), la respuesta a disputas y las solicitudes de corrección.
- **Lo que se paga es escala:** más establecimientos por cuenta y más promociones activas a la vez.
- Los precios son hipótesis que deben validarse con entrevistas a comercios (CAMPO-01, sección de disposición a pagar).
- La función de pagos es opcional: se activa con configuración y, si el docente no aprueba la ampliación de alcance, se desactiva sin afectar el núcleo ni el resto del módulo comercial.

### Consecuencias

- **Positivas:** ingreso recurrente sin cobrar por la información ni por la visibilidad; la tienda de barrio participa sin pagar; lo que se cobra son topes sobre funciones que el módulo comercial construye de todas formas, de modo que el esfuerzo adicional es acotado.
- **Negativas:** el valor del plan pago es modesto (escala), lo que limita el ingreso esperado; aparecen nuevas responsabilidades (seguridad de pagos, ADR-0029 y ADR-0030) y un riesgo de alcance frente a §4.3.
- **Evolución registrada, no construida:** cobro automático con fuentes de pago, comparativo de mercado por producto, exportación de historial, varios usuarios por comercio, informes institucionales.

### Verificación

- PU-SUS-*: límites por plan y transiciones de la suscripción (TDD).
- PS-06 ampliada: el orden de la comparación es idéntico con y sin suscripciones activas (EC-06).
