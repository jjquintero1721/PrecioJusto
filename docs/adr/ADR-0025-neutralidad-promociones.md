# ADR-0025: Neutralidad de la comparación frente a las promociones

- **Estado:** Propuesto (se acepta al implementarse en el corte 3)
- **Fecha:** 2026-10-21
- **Escenarios relacionados:** EC-06, EC-02
- **Pregunta de diseño:** 7
- **ADR relacionados:** ADR-0013, ADR-0024

### Contexto y problema

Con el módulo comercial, los comercios publican promociones de tres tipos: descuento porcentual, precio especial y «pague X lleve Y», con vigencia. EC-06 exige que el orden responda únicamente a criterios declarados y que todo contenido promocional se distinga en el 100 % de los casos. Hay que decidir si una promoción puede influir en el orden de la comparación y cómo se presenta. La Ley 1480 de 2011 exige además que las promociones informen sus condiciones y su vigencia.

### Alternativas consideradas

1. **Las promociones nunca influyen en el orden** y se muestran solo en un bloque aparte.
2. **El precio promocional reemplaza siempre al regular** en el orden: confunde promociones condicionadas («pague 2 lleve 3») con precios de góndola y premia a quien publica más promociones.
3. **Criterio declarado opcional:** por defecto las promociones no influyen; el usuario puede activar «considerar descuentos directos vigentes del comercio», y entonces solo el descuento porcentual y el precio especial (aplicables a una unidad, sin condiciones) entran en el precio por unidad del orden, con la marca visible «precio con promoción del comercio». «Pague X lleve Y» nunca entra en el orden.

### Decisión propuesta

Se propone la **alternativa 3**, por ser útil para el consumidor sin perder neutralidad: el criterio es explícito, elegido por el usuario y descrito en la respuesta (`criterio.descripcion`), y las promociones condicionadas quedan fuera del orden. Reglas de dominio (TDD):

| Regla | Definición |
|---|---|
| RN-C01 Descuento porcentual | `precio = redondeo(precio_regular × (1 − p/100))`, con 0 < p ≤ 90 |
| RN-C02 Precio especial | Valor fijo menor que el precio regular vigente |
| RN-C03 Pague X lleve Y | 1 ≤ X < Y ≤ 10; precio efectivo por unidad = precio × X / Y, válido solo al comprar Y unidades; nunca participa en el orden |
| RN-C04 Vigencia | inicio ≤ fin, duración máxima de 60 días; activa solo si el instante está en [inicio, fin]; expira automáticamente |
| RN-C05 Separación | Toda promoción viaja en `promociones[]` con `origen = 'comercio'` y la etiqueta «Promoción publicada por el comercio»; nunca se intercala como resultado |

### Consecuencias

- **Positivas:** neutralidad verificable (la prueba de invariancia se extiende a promociones condicionadas) y utilidad para quien quiere el precio más bajo con descuento directo.
- **Negativas:** un criterio más que explicar en la interfaz.

### Verificación (corte 3)

- Pruebas de dominio de RN-C01 a RN-C04; invariancia del orden con y sin promociones condicionadas; prueba de sistema con el 100 % del contenido promocional marcado (PS-06 ampliada).
