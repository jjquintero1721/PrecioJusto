# ADR-0013: Neutralidad del orden de la comparación

- **Estado:** Aceptado
- **Fecha:** 2026-10-21
- **Escenarios relacionados:** EC-06, EC-07, EC-04
- **Pregunta de diseño:** 7 — ¿Cómo se garantiza que las promociones no alteren la neutralidad de la comparación?
- **ADR relacionados:** ADR-0009, ADR-0011, ADR-0012

### Contexto y problema

La guía exige que el orden de la comparación responda únicamente a criterios declarados y que el contenido promocional se distinga en el 100 % de los casos (EC-06), y que ninguna relación comercial altere el resultado (§12). La búsqueda de «cercanos con mejor precio» combina precio y distancia, lo que podría ocultar criterios si se usa una puntuación opaca.

### Alternativas consideradas

1. Puntuación compuesta interna (precio, distancia, confianza, popularidad): opaca y difícil de auditar.
2. **Criterios de orden explícitos, elegidos por el usuario, implementados como funciones puras del dominio**, con la promoción fuera del orden.

### Decisión

Se adopta la **alternativa 2**:

- **Criterios disponibles (RN-12):**
  1. *Precio por unidad* (predeterminado): ascendente; empates por fecha de observación más reciente y luego por identificador (orden total y estable).
  2. *Distancia*: ascendente desde la ubicación indicada para la consulta.
  3. *Precio + desplazamiento*: `precio_total + 2 × distancia_km × tarifa_km`, con la tarifa elegida por el usuario (predeterminada 0, editable; se muestra la fórmula en pantalla).
- **Filtros** (no criterios de orden): radio, tipo de establecimiento y estado (incluir o no precios «con advertencia»).
- La respuesta de la API incluye el campo `criterio` con el criterio aplicado y su descripción, y la interfaz lo muestra encima de la lista («Ordenado por: precio por kg, de menor a mayor»).
- **Nada comercial entra al orden:** ni perfil de comercio, ni promociones, ni pagos (no existen), ni reputación de reportantes, ni popularidad. La confianza solo determina si un precio participa (vigente o con advertencia) y se muestra, no su posición.
- **Promociones (corte 3):** se muestran en un bloque separado, con la etiqueta visible «Promoción publicada por el comercio» y estilo diferenciado, nunca intercaladas como resultados. La decisión sobre si un descuento directo vigente modifica el precio de góndola se tomará en el análisis de impacto (AS2-E4), manteniendo el invariante de que el orden solo depende del criterio declarado.
- **Libre competencia:** los comercios ven exactamente la misma comparación que cualquier consumidor; no se ofrecen alertas de precios de competidores ni vistas agregadas por comercio.

### Consecuencias

- **Positivas:** neutralidad verificable automáticamente; transparencia para el usuario.
- **Negativas:** no se ofrece un orden «inteligente»; es una renuncia deliberada a favor de la transparencia.

### Verificación

- PU-ORD-01..04: propiedades de invariancia — agregar o quitar atributos comerciales (perfil, promociones) a los elementos no cambia el orden; el orden es total y estable.
- PS-06: prueba de sistema que verifica que el contenido promocional está marcado en el 100 % de las respuestas.
