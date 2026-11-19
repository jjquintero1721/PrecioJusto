# ADR-0033: Canasta comparada calculada en cada consulta sobre la proyección y guardada en el dispositivo

- **Estado:** Aceptado
- **Fecha:** 2026-11-19
- **Escenarios relacionados:** EC-17 (EC-07 del anexo 1), EC-02, EC-04, EC-09
- **ADR relacionados:** ADR-0002, ADR-0013, ADR-0018, ADR-0022, ADR-0024

### Contexto y problema

El anexo 1 de la guía pide una canasta comparada (opción A1): el consumidor arma una lista de hasta 20 productos, con o sin cuenta, y la plataforma le indica en qué establecimiento resulta más económica la compra completa y qué productos no tienen precio vigente en cada uno. Hay que decidir dos cosas: si el total por establecimiento se calcula en cada consulta o se precalcula, y dónde vive la canasta.

Fuerzas: EC-17 exige p95 ≤ 3 s con 200 usuarios consultando canastas de 20 productos; EC-02 exige que un cambio de precio se refleje en ≤ 60 s; el alcance prohíbe el perfilamiento de consumidores; la canasta no puede derivar en pedidos ni intermediación.

### Alternativas consideradas

| Alternativa | Ventajas | Desventajas |
|---|---|---|
| 1. Precalcular los totales por canasta y establecimiento | Lectura inmediata | Las canastas son combinaciones libres de productos: no hay un conjunto finito que precalcular; cada cambio de precio invalidaría todas las canastas que contienen el producto, lo que pone en riesgo EC-02 |
| 2. **Calcular en cada consulta sobre la proyección `precio_vigente`** con una sola lectura para todos los productos | Reutiliza la proyección que ya cumple EC-02 y EC-04; sin estado nuevo en el servidor; el cálculo es una función pura del dominio | El costo crece con el número de productos y establecimientos; requiere medirlo (EC-17) |
| 3. Guardar las canastas en el servidor, asociadas a la cuenta | Permite usar la canasta en varios dispositivos | Crea un registro de los hábitos de compra de cada persona (perfilamiento, Ley 1581); obliga a tener cuenta o a gestionar canastas anónimas |
| 4. **Guardar la canasta solo en el dispositivo** (almacenamiento local de la PWA) | Funciona con o sin cuenta y sin conexión; el servidor nunca conoce la lista de una persona | La canasta no se sincroniza entre dispositivos |

### Decisión

- Se adoptan las **alternativas 2 y 4**. La canasta vive en el almacenamiento local del navegador. Para compararla, la PWA envía la lista (productos y cantidades) a `POST /api/v1/canastas/comparacion`, que no guarda nada.
- La API lee en **una sola consulta** las filas vigentes de `precio_vigente` de todos los productos de la canasta, con el mismo filtro espacial opcional de la comparación, y delega el cálculo a la función pura `compararCanasta` del dominio (ADR-0034).
- El resultado se guarda en la caché en memoria de 30 s de la API (ADR-0022), con la lista ordenada como clave; los eventos `precios.cambiaron` la vacían, igual que en la comparación.
- La canasta es una lista informativa: no genera pedidos, no se envía a ningún comercio y no existe ningún dato de la canasta en la base de datos.
- El módulo `canasta` es un módulo nuevo que solo depende de la lectura del módulo `precios`; el núcleo no depende de él.

### Consecuencias

- **Positivas:** la actualidad de la canasta es la misma de la comparación (EC-02) sin trabajo adicional; no hay datos personales nuevos que proteger; el cálculo es verificable con TDD.
- **Negativas:** cada consulta lee hasta 20 productos × N establecimientos; si EC-17 no se cumple, la alternativa es una vista materializada por producto y establecimiento, no por canasta. La canasta se pierde si la persona borra los datos del navegador.

### Verificación

- PU-CAN-*: reglas de la canasta (TDD).
- PI-CAN-*: la API compara una canasta contra PostgreSQL y no escribe ninguna fila.
- PC-05: prueba de carga de EC-17 (200 usuarios, canastas de 20 productos, p95 ≤ 3 s).
