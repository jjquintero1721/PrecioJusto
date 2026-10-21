# ADR-0008: Establecimiento y perfil de comercio como conceptos separados

- **Estado:** Aceptado
- **Fecha:** 2026-10-21
- **Escenarios relacionados:** EC-05, EC-06, EC-11, EC-09
- **ADR relacionados:** ADR-0007, ADR-0012, ADR-0016, ADR-0018

### Contexto y problema

¿Todo precio debe asociarse a un establecimiento existente en el directorio? ¿Quién crea los establecimientos? ¿Qué relación tienen con el comercio que, en el corte 3, publicará precios oficiales y promociones? También hay que resolver la deduplicación (el mismo local registrado dos veces) y la verificación de que el reportante está razonablemente cerca, sin vulnerar su privacidad.

### Factores de decisión

- Comparar requiere un lugar inequívoco con ubicación.
- Los comercios participan de forma **voluntaria**: la mayoría de las tiendas no tendrá perfil.
- El módulo comercial debe agregarse sin rediseñar el núcleo (EC-05).
- Equidad: un comercio sin perfil también debe poder corregir información (EC-11).

### Alternativas consideradas

1. **Un único concepto «Comercio»** creado por su dueño: deja fuera a las tiendas que no se registran (la mayoría) y hace que el núcleo dependa del módulo comercial.
2. **Precios sin establecimiento** (texto libre de lugar): imposibilita comparar y deduplicar.
3. **Separar Establecimiento (directorio) y Perfil de comercio (reclamo voluntario).**

### Decisión

Se adopta la **alternativa 3**:

- **Establecimiento** pertenece al núcleo: nombre, tipo, dirección aproximada, barrio y ubicación (punto). Todo reporte de precio exige un establecimiento. Cualquier reportante puede **proponerlo**; queda visible de inmediato con la marca «nuevo» y entra a una cola de moderación de baja prioridad.
- **Perfil de comercio** pertenece al módulo comercial (corte 3): vincula una cuenta con rol `comercio` a un establecimiento existente mediante un reclamo verificado (ADR-0016). El núcleo no conoce el perfil; el módulo comercial depende del núcleo, nunca al revés.
- **Deduplicación (RN-10):** al proponer, se buscan establecimientos a menos de 75 m (consulta `ST_DWithin`) con similitud de nombre ≥ 0,7 (trigramas sobre el nombre normalizado). Si hay candidatos, la interfaz los ofrece antes de crear uno nuevo. Los duplicados que pasen se **fusionan** por moderación: el establecimiento absorbido queda con estado `fusionado` y referencia al que permanece; sus reportes se reasignan y la proyección se recalcula.
- **Cercanía del reportante (RN-11):** el cálculo de distancia se hace **en el dispositivo**; al servidor solo llega un booleano (≤ 150 m) y una categoría de precisión. El servidor nunca recibe ni guarda las coordenadas del reportante (ADR-0018). Como el cliente puede falsearlo, la cercanía es una señal débil en el modelo de confianza (peso 1,0 frente a 0,8), no una condición.

### Consecuencias

- **Positivas:** el núcleo funciona sin comercios registrados; el módulo comercial se acopla mediante una relación nueva sin modificar la entidad Establecimiento; las tiendas sin perfil aparecen en la comparación.
- **Negativas:** el directorio depende de la comunidad y requiere moderación de duplicados; un comercio puede aparecer con datos imprecisos hasta que reclama su perfil o solicita corrección.

### Verificación

- PU-DUP-01..03: reglas de similitud y distancia.
- PI-EST-01: proponer un establecimiento a 40 m de otro con nombre similar devuelve candidatos (HTTP 409 con lista).
- PA-PRV-01: no existen columnas ni registros con coordenadas de usuarios.
