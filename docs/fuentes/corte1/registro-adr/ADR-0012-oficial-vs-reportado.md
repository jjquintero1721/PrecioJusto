# ADR-0012: Conflicto entre precio oficial y reportado

- **Estado:** Propuesto (se implementa con el módulo comercial en el corte 3; el núcleo deja preparado el punto de extensión)
- **Fecha:** 2026-10-21
- **Escenarios relacionados:** EC-02, EC-03, EC-06, EC-11
- **Pregunta de diseño:** 1 — Cuando un comercio publica un precio oficial y los usuarios reportan uno distinto, ¿cuál se muestra y cómo se comunica al consumidor?
- **ADR relacionados:** ADR-0008, ADR-0009, ADR-0010, ADR-0016

### Contexto y problema

En el corte 3 los comercios con perfil publicarán precios oficiales. Pueden diferir de lo reportado por la comunidad por errores del comercio, por precios no actualizados, por errores de los reportantes o por mala fe de cualquiera de las partes. Precios Claros (Argentina) aclara que el Estado no responde por la exactitud de lo que declaran los comercios, y Google Shopping contrasta el precio declarado con el observado (CAMPO-05). En la encuesta (datos simulados), el 63 % prefiere ver **ambos precios indicando quién dice qué**.

### Alternativas consideradas

1. Mostrar siempre el oficial: vulnerable a precios desactualizados o engañosos del comercio.
2. Mostrar siempre el reportado: ignora a la fuente con mejor conocimiento y desincentiva la participación de los comercios.
3. Mostrar el más reciente: simple, pero un reporte malicioso reciente desplazaría al oficial.
4. **Mostrar ambos con su origen y usar para el orden el de mayor confianza.**

### Decisión propuesta

Se propone la **alternativa 4**:

- El precio oficial entra al modelo de confianza como una evidencia de peso alto (`b = 0,70`, `r = 1,0`) con su propia vigencia declarada por el comercio.
- Si el grupo oficial y el mejor grupo comunitario **coinciden** (RN-04), se muestra un único precio con la etiqueta «Confirmado por el comercio y la comunidad».
- Si **difieren**, la tarjeta muestra el precio con mayor confianza como principal y el otro debajo, con su origen explícito («Publicado por el comercio el 12/03» / «Reportado por 3 personas, hace 1 día»), y la marca **«Precios en conflicto»**. El orden de la comparación usa el precio principal.
- Cuando el comercio **actualiza** su precio oficial, los reportes comunitarios anteriores a la actualización que no coincidan con el nuevo valor quedan como «superados» (no participan); los posteriores que difieran generan conflicto. Esto hace que el cambio oficial se refleje de inmediato (EC-02).
- Un conflicto persistente (más de 3 días con evidencias comunitarias independientes) genera un caso de moderación y una notificación al comercio para que confirme o corrija.

### Punto de extensión en el núcleo

El núcleo ya modela el `origen` del reporte y calcula la confianza con una lista de evidencias genérica; el módulo comercial añadirá el origen `oficial` y una fuente de evidencias sin modificar el algoritmo del dominio. El impacto se analizará con datos en AS2-E4.

### Consecuencias

- **Positivas:** transparencia para el consumidor; el comercio tiene un canal legítimo de corrección y la comunidad sirve de contraste.
- **Negativas:** la interfaz es más compleja cuando hay conflicto.

### Verificación (corte 3)

- Pruebas unitarias de las reglas de conflicto y de superación de reportes.
- Medición de EC-02 con un cambio de precio oficial.
