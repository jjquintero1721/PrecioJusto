# ADR-0034: Reglas de la canasta: faltantes, criterios de orden y promociones

- **Estado:** Aceptado
- **Fecha:** 2026-11-19
- **Escenarios relacionados:** EC-17 (EC-07 del anexo 1), EC-06
- **ADR relacionados:** ADR-0011, ADR-0013, ADR-0025, ADR-0033

### Contexto y problema

El anexo 1 deja abiertas tres preguntas sobre la canasta: cómo se compara cuando un establecimiento no tiene precio vigente para uno de los productos, cómo se ordenan los establecimientos sin perder la neutralidad (sección 12 de la guía) y cómo se aplican las promociones «pague X lleve Y» a las cantidades de la canasta.

### Alternativas consideradas

**Productos sin precio en un establecimiento**

1. Sumarlos como cero: hace parecer más barato al establecimiento con menos información. Descartada (el anexo lo prohíbe).
2. Completar el faltante con la mediana de la ciudad o con la referencia SIPSA: produce un total que no corresponde a ningún precio de ese establecimiento.
3. **Excluir el establecimiento si le falta algún producto:** con datos colaborativos casi ningún establecimiento tendría la canasta completa.
4. **Listar los faltantes de cada establecimiento y sumar solo los productos con precio**, mostrando siempre cuántos productos cubre el total.

**Orden de los establecimientos**

1. Un puntaje combinado (total ajustado por cobertura): mezcla dos medidas con un peso arbitrario que el usuario no ve.
2. **Dos criterios declarados que el usuario elige**, cada uno con desempate total y estable.

**Promociones «pague X lleve Y»**

1. Aplicarlas al total cuando la cantidad alcanza Y unidades.
2. **No aplicarlas al total y mostrarlas aparte** por establecimiento.

### Decisión

- **RN-K01.** Una canasta tiene entre 1 y 20 productos distintos; la cantidad de cada uno se expresa en la unidad base del producto (kg, L o unidad) y es mayor que 0 y como máximo 100.
- **RN-K02.** En cada establecimiento, la línea de un producto vale la cantidad por el **menor precio por unidad** entre sus presentaciones con precio participante (vigente o con advertencia, como en la comparación). Cada línea se redondea a pesos enteros y el total es la suma de las líneas.
- **RN-K03.** Un producto sin precio participante en un establecimiento se lista como **faltante** de ese establecimiento y **no suma** al total; cada resultado indica cuántos productos de la canasta cubre su total.
- **RN-K04.** Los establecimientos se ordenan por uno de dos criterios declarados encima de los resultados: **«más productos disponibles»** (predeterminado; desempate por menor total) o **«menor total»** (desempate por más productos disponibles). El último desempate es el identificador del establecimiento, para un orden total y estable. Nada comercial ni la confianza intervienen en el orden (ADR-0013).
- **RN-K05.** Un establecimiento sin ningún producto de la canasta no aparece en el resultado.
- **Promociones:** ninguna promoción modifica el total de la canasta. Las promociones vigentes de los productos de la canasta se muestran en un bloque aparte por establecimiento, con la etiqueta «Promoción publicada por el comercio». Aplicar «pague X lleve Y» exigiría comprar presentaciones enteras en múltiplos de Y, lo que cambia la cantidad que el usuario pidió, y haría que una promoción pudiera mover un establecimiento en el orden (ADR-0025).
- **Extensión opcional (RN-K06):** sugerir la combinación de dos establecimientos con menor costo total, que solo se calcula entre pares que juntos cubren al menos tantos productos como el mejor establecimiento individual.

### Consecuencias

- **Positivas:** el total nunca oculta información faltante; el orden es explicable con una frase; las promociones no alteran la neutralidad.
- **Negativas:** el criterio «menor total» puede poner primero un establecimiento con pocos productos; por eso no es el predeterminado y cada resultado muestra su cobertura. Las promociones «pague X lleve Y» no se reflejan en el ahorro de la canasta.

### Verificación

- PU-CAN-01 a PU-CAN-10 (TDD, en `src/domain/src/canasta.spec.ts`), incluida una prueba de propiedad: el total de cada establecimiento es exactamente la suma de sus líneas y ningún faltante aporta valor.
- PC-05 verifica en cada respuesta de la carga que disponibles + faltantes = productos de la canasta.
