# ADR-0010: Vigencia de precios por categoría

- **Estado:** Aceptado
- **Fecha:** 2026-10-21
- **Escenarios relacionados:** EC-02, EC-03
- **Pregunta de diseño:** 2 — ¿A partir de qué momento un precio reportado deja de ser confiable?
- **ADR relacionados:** ADR-0009, ADR-0014

### Contexto y problema

Un precio reportado pierde validez con el tiempo, pero no al mismo ritmo para todos los productos: las frutas y verduras cambian semanalmente según el abastecimiento, mientras los productos empacados cambian con menos frecuencia. Un umbral único sería demasiado estricto para unos o demasiado laxo para otros.

### Factores de decisión

- Encuesta (datos simulados): para frescos, el 50 % deja de confiar a los 3 días y el 83 % a los 7; para empacados, el 67 % a los 15 días y el 92 % a los 30.
- SIPSA publica precios mayoristas diarios para frescos, lo que evidencia su volatilidad.
- Benchmarking: GasBuddy muestra la antigüedad y Profeco declara sus precios «referenciales al momento del levantamiento».

### Alternativas consideradas

1. Umbral único de vigencia (p. ej., 15 días).
2. **Vida media y vida máxima por tipo de vigencia de la categoría**, con decaimiento continuo de la confianza.
3. Vigencia aprendida por producto a partir de la frecuencia histórica de cambios (deseable, pero requiere datos que no existen en el arranque).

### Decisión

Se adopta la **alternativa 2**, con la 3 como evolución futura. Cada categoría tiene un `tipo_vigencia`:

| Tipo | Ejemplos | Vida media | Vida máxima |
|---|---|:---:|:---:|
| Fresco | Frutas, verduras, carnes, huevos, lácteos frescos, pan | 3 días | 7 días |
| Empacado | Granos, aceites, enlatados, aseo, bebidas | 10 días | 30 días |

- Hasta la vida media, el precio puede estar *vigente*; entre la vida media y la vida máxima se muestra *con advertencia* («puede estar desactualizado»); después de la vida máxima es *no vigente* y solo aparece en el historial.
- La confianza decae continuamente con `0,5^(edad / vida media)` (ADR-0009).
- Una confirmación reciente «renueva» el precio porque aporta una evidencia con edad cero.
- **Precios oficiales (corte 3):** su vigencia la declara el comercio y se renueva con «sigue igual» (ADR-0012, ADR-0016).

### Consecuencias

- **Positivas:** la vigencia refleja la volatilidad real; la regla es simple de explicar y de probar.
- **Negativas:** los valores son hipótesis iniciales basadas en datos simulados; deben recalibrarse con datos reales (acción en el plan de mejora).

### Verificación

- PU-VIG-01..04: estados en los límites (vida media y máxima) para cada tipo.
- RCD-04: proporción de precios vigentes dentro de su vida media ≥ 0,80.
