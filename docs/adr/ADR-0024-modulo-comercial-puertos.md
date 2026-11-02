# ADR-0024: Módulo comercial dentro del monolito, integrado por puertos de extensión

- **Estado:** Aceptado (implementado el 2026-11-02 con el módulo comercial)
- **Fecha:** 2026-10-21
- **Escenarios relacionados:** EC-05, EC-02, EC-06
- **ADR relacionados:** ADR-0001, ADR-0006, ADR-0008, ADR-0012, ADR-0025

### Contexto y problema

El corte 2 introduce el requerimiento del módulo comercial: perfil voluntario de comercio, precios oficiales, promociones con reglas y su integración con la información reportada (guía §4.2). EC-05 exige incorporarlo **sin rediseño estructural del núcleo**, registrando los componentes modificados y el esfuerzo real frente al estimado. El núcleo necesita usar datos del módulo comercial en dos puntos: (1) el precio oficial es una evidencia más para la proyección `precio_vigente` (ADR-0012) y (2) la comparación debe mostrar las promociones vigentes en un bloque separado (ADR-0025).

### Alternativas consideradas

1. **Servicio independiente «comercial»** con su propia base y eventos hacia el núcleo: introduce consistencia eventual en EC-02 y la infraestructura que el ADR-0001 descartó; ningún escenario lo exige.
2. **Módulo comercial que el núcleo importa directamente:** el núcleo quedaría acoplado al módulo opcional, violando la regla `nucleo-no-depende-de-modulos-opcionales` de dependency-cruiser.
3. **Módulo comercial en el monolito, conectado mediante puertos definidos por el núcleo (inversión de dependencias).**

### Decisión

Se adopta la **alternativa 3**:

- El módulo `precios` define el puerto `FuenteEvidencias` (evidencias adicionales de un par) y el módulo `comparacion` define el puerto `ProveedorPromociones`. Ambos tienen una implementación vacía por defecto en el núcleo.
- El nuevo módulo `comercial` implementa los dos puertos y los registra al cargarse. Si el módulo no se carga, el núcleo funciona igual que en el corte 2.
- El dominio agrega el tipo de evidencia `oficial` y el archivo nuevo `promociones.ts`; las reglas existentes no cambian de firma.
- Nuevas tablas: `perfil_comercio`, `precio_oficial` y `promocion`; la proyección conserva su forma (el origen `oficial` ya cabe en la columna `origen`).

### Implementación

- Cada puerto es un registro del núcleo con implementación vacía por defecto: `RegistroEvidencias` (módulo `precios`) y `RegistroPromociones` (módulo `comparacion`). El módulo `comercial` registra sus adaptadores en `onModuleInit`.
- Se agregó un tercer puerto, `RegistroDecisiones` (módulo `moderacion`), para que la verificación de reclamos (ADR-0027) se decida en la cola de moderación sin que el núcleo conozca al módulo comercial.
- La regla de dependency-cruiser `nucleo-no-depende-de-modulos-opcionales` impide que el núcleo importe `comercial` o `suscripciones`.
- Los archivos del núcleo modificados para habilitar los puertos se cuantifican en el análisis de EC-05 (AS2-E6).

### Consecuencias

- **Positivas:** el núcleo no depende del módulo comercial (verificable en CI); el cambio de precio oficial actualiza la proyección en la misma transacción (EC-02).
- **Negativas:** la proyección consulta un puerto adicional en cada recálculo (costo acotado: una consulta indexada por par).
- **Medición:** el análisis de impacto (AS2-E4, versión 1.1) predice 13 archivos del núcleo modificados por el módulo comercial (18,8 % de 69, línea base `fin-rediseno-web`) y 2 más por la ampliación del modelo de ingresos (ADR-0028); el contraste con lo real se hace con `git diff fin-rediseno-web..HEAD` en el corte 3.
