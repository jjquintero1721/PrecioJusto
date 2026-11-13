# ADR-0011: Catálogo, coincidencia de productos y normalización por unidad

- **Estado:** Aceptado
- **Fecha:** 2026-10-21
- **Escenarios relacionados:** EC-04, EC-06
- **Pregunta de diseño:** 4 — ¿Cómo se reconoce que dos registros corresponden al mismo producto y cómo se comparan presentaciones distintas?
- **ADR relacionados:** ADR-0009, ADR-0015

### Contexto y problema

Un mismo producto aparece con nombres distintos («Arroz Diana», «arroz diana x 500»), en presentaciones distintas (500 g, 1 kg, 5 kg, «libra») y a veces sin código de barras (frutas y verduras a granel). Comparar exige reconocer el mismo producto y expresar el precio en una unidad común.

### Alternativas consideradas

1. **Texto libre** del reportante con coincidencia difusa al consultar: catálogo inconsistente y duplicados crecientes.
2. **Catálogo controlado de dos niveles (producto canónico → presentación)** con GTIN cuando exista, sinónimos y búsqueda tolerante a errores; propuestas de nuevos productos sujetas a moderación.
3. **Depender de un catálogo externo** (p. ej., Open Food Facts por GTIN): cobertura incompleta para productos locales y a granel; se deja como fuente opcional de enriquecimiento.

### Decisión

Se adopta la **alternativa 2**:

- **Producto** (canónico): nombre normalizado, marca (o «genérico»), categoría. **Presentación**: contenido neto, unidad, dimensión (masa, volumen, conteo) y GTIN opcional.
- **Coincidencia (RN-02):** mismo GTIN ⇒ misma presentación. Sin GTIN: mismo producto canónico y mismo contenido neto en unidad base. Al proponer un producto se buscan candidatos con similitud de trigramas ≥ 0,85 sobre el nombre normalizado (minúsculas, sin tildes, sin palabras vacías como «x», «de», «marca») y se ofrecen antes de crear uno nuevo. Los duplicados se fusionan por moderación.
- **Búsqueda (RF-01):** PostgreSQL con las extensiones `pg_trgm` y `unaccent`, más tabla de sinónimos («panela» / «papelón», «gaseosa» / «refresco»).
- **Normalización (RN-01):** el precio por unidad se calcula en el dominio, con factores exactos y aritmética en enteros cuando es posible:

| Unidad | Dimensión | Factor a unidad base |
|---|---|---|
| g | masa | 0,001 kg |
| kg | masa | 1 kg |
| lb_co (libra de mercado colombiana) | masa | 0,5 kg |
| lb (libra internacional) | masa | 0,45359237 kg |
| ml, cc | volumen | 0,001 L |
| L | volumen | 1 L |
| und | conteo | 1 unidad |
| docena | conteo | 12 unidades |

- Solo se comparan presentaciones de la misma dimensión; el resultado se muestra por kg, L o unidad (y por 100 g o 100 ml cuando el valor es pequeño, para legibilidad).
- **Multiempaques** («pague 6 lleve 6», «pack x 6 de 330 ml») se modelan como presentación con `unidades_por_empaque`; las promociones del tipo «pague X lleve Y» pertenecen al módulo comercial.

### Consecuencias

- **Positivas:** comparación por unidad exacta y probada; catálogo consistente; la búsqueda tolera errores sin servicios externos.
- **Negativas:** el catálogo requiere moderación; la «libra» es ambigua y la interfaz debe preguntar explícitamente (500 g en el uso colombiano).

### Verificación

- PU-NOR-01..08: conversiones, redondeo, dimensiones incompatibles (error de dominio).
- PU-CAT-01: normalización de nombres y similitud.
- RCD-06 (exactitud de normalización = 1,00) y RCD-08 (duplicados ≤ 2 %).
