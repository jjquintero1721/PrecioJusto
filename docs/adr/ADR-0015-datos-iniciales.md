# ADR-0015: Datos iniciales y arranque en frío

- **Estado:** Aceptado
- **Fecha:** 2026-10-21
- **Escenarios relacionados:** EC-03, EC-04
- **Pregunta de diseño:** 5 — ¿De dónde provienen los primeros datos, antes de que exista una comunidad de reportantes?
- **ADR relacionados:** ADR-0009, ADR-0011

### Contexto y problema

Un comparador vacío no atrae usuarios y sin usuarios no hay datos. La guía sugiere evaluar SIPSA del DANE como fuente pública. Se verificó su disponibilidad, formato y términos el 2026-10-21.

### Hechos verificados

- SIPSA publica precios **mayoristas** de alimentos (boletines diarios, semanales y mensuales), abastecimiento e insumos [1]. Los anexos diarios en Excel incluyen la central **«Armenia, Mercar»** en sus días de mercado, con precio por kilogramo [2]. Existe un servicio web SOAP y series históricas en el catálogo de microdatos y en datos.gov.co (SIPSA-P 2013–2024, licencia CC BY-SA 4.0) [3], [4].
- Los términos del DANE permiten el uso y la transformación de la información citando «Fuente: Departamento Administrativo Nacional de Estadística» [5].
- No existe una fuente pública oficial de precios **minoristas por establecimiento** en Armenia; el IPC no publica precios promedio por artículo.

### Alternativas consideradas

1. Sembrar precios de tiendas con SIPSA: **incorrecto**, son precios mayoristas de centrales de abasto, no precios de góndola.
2. Extraer precios de los sitios web de las cadenas (*scraping*): conflictos con términos de uso (guía §12, propiedad intelectual) y no cubre tiendas de barrio.
3. **Combinación:** SIPSA como **referencia** (no como precio de tienda) + datos sintéticos etiquetados para la demostración + estrategia de arranque con personas reales.

### Decisión

1. **SIPSA como referencia mayorista.** Un importador (tarea semanal) carga el precio por kg de Armenia-Mercar de los productos frescos mapeados al catálogo. Se usa para: (a) la banda de detección de anomalías cuando hay pocos reportes (ADR-0009) y (b) un dato informativo en la ficha del producto («Precio mayorista de referencia en Mercar: $X/kg — Fuente: DANE, SIPSA»), nunca en el orden de la comparación.
2. **Datos sintéticos para desarrollo, pruebas y demostración**, generados con semilla fija y marcados con `origen = 'sintetico'`; la interfaz los rotula «Dato de demostración». Se excluyen de un despliegue real con una variable de configuración.
3. **Plan de arranque en frío con personas:**
   - Canasta de referencia de 60 presentaciones de alta rotación.
   - Campaña de siembra con estudiantes voluntarios en 3 barrios piloto de Armenia y las principales cadenas.
   - Invitación a 20 tiendas de barrio para reclamar su perfil y confirmar su lista con «sigue igual» (corte 3).
   - Los precios con pocas fuentes se muestran «con advertencia», no se ocultan, para que la plataforma sea útil desde el inicio sin presentar datos dudosos como vigentes.

### Consecuencias

- **Positivas:** uso legítimo y atribuido de datos públicos; datos de demostración claramente identificados; estrategia realista de crecimiento.
- **Negativas:** el mapeo entre nombres de SIPSA y el catálogo es manual; SIPSA no cubre productos empacados.

### Verificación

- PI-SEM-01: los datos sembrados respetan el etiquetado de origen y la canasta tiene cobertura ≥ 60 % (RCD-10).

### Referencias

1. DANE, «Sistema de Información de Precios y Abastecimiento del Sector Agropecuario (SIPSA)». https://www.dane.gov.co/index.php/estadisticas-por-tema/agropecuario/sistema-de-informacion-de-precios-sipsa (consultado 2026-10-21).
2. DANE, «Componente precios mayoristas — boletín diario». https://www.dane.gov.co/index.php/estadisticas-por-tema/agropecuario/sistema-de-informacion-de-precios-sipsa/componente-precios-mayoristas (consultado 2026-10-21).
3. DANE, «Servicio web para consulta de la base de datos de SIPSA». https://www.dane.gov.co/index.php/estadisticas-por-tema/agropecuario/sistema-de-informacion-de-precios-sipsa/servicio-web-para-consulta-de-la-base-de-datos-de-sipsa (consultado 2026-10-21).
4. Datos Abiertos Colombia, «SIPSA — Componente de Precios Mayoristas» (gkqq-k3k5). https://www.datos.gov.co/api/views/gkqq-k3k5.json (consultado 2026-10-21).
5. DANE, «Términos y condiciones». https://www.dane.gov.co/index.php/terminos-y-condiciones (consultado 2026-10-21).
