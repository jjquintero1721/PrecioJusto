# ADR-0009: Modelo de confianza de precios

- **Estado:** Reemplazado por ADR-0023 (2026-10-21)
- **Fecha:** 2026-10-21
- **Escenarios relacionados:** EC-03, EC-02, EC-06, EC-09
- **Preguntas de diseño:** 2 y 3 (la 1 se completa en ADR-0012)
- **ADR relacionados:** ADR-0004, ADR-0010, ADR-0012, ADR-0018, ADR-0019

### Contexto y problema

Los precios provienen de fuentes con distinta confiabilidad: usuarios ocasionales, usuarios frecuentes, comercios con interés propio y datos de referencia. La plataforma debe presentar solo como vigentes los precios confiables (EC-03) y resistir errores honestos, bromas, cuentas falsas o múltiples (Sybil), grupos coordinados y competidores malintencionados. El equipo propuso dos ideas de partida: **reputación de reportantes** valorada por otros usuarios y **corroboración por coincidencia** de reportes independientes.

### Factores de decisión

- El benchmarking (CAMPO-05) muestra que los sistemas que funcionan combinan evidencia o cercanía, confirmación por terceros, reputación acotada y detección estadística de atípicos.
- En la encuesta (datos simulados), la señal de confianza más valorada fue «varias personas lo confirman» y la menos valorada, la reputación de quien publica.
- Privacidad: la reputación no puede exponer identidad, ubicación ni actividad.
- Neutralidad y libre competencia: el modelo no debe premiar a quien tiene más recursos ni facilitar coordinación.

### Evaluación de las ideas del equipo

| Idea | Valoración | Ajuste adoptado |
|---|---|---|
| Usuarios califican a otros usuarios | **Rechazada como mecanismo principal.** Es fácil de abusar (competidores que califican negativamente, colusión, venganzas), expone relaciones entre personas y produce el efecto «los ricos se hacen más ricos» | La reputación se **deriva automáticamente** del historial: reportes luego corroborados (suman) frente a reportes refutados u ocultados por moderación (restan). Nadie califica a nadie |
| Corroboración por coincidencia | **Adoptada**, con condiciones: tolerancia definida e independencia de las fuentes | Coincidencia si la diferencia es ≤ 2 % o ≤ 50 COP; las cuentas no independientes cuentan como una |
| Confirmar o refutar el **precio** | **Adoptada** (más difícil de abusar que calificar personas: el voto es sobre un hecho verificable en la góndola) | Votos ponderados como evidencia débil |

### Decisión: modelo de confianza

**1. Evidencias.** Para cada par presentación–establecimiento, los reportes de los últimos 30 días se agrupan por coincidencia de valor (RN-04). La confianza de un grupo es:

`C = [1 − Π(1 − wᵢ)] × Π(1 − uⱼ)`

donde cada evidencia a favor tiene peso `wᵢ = b × r × d(t) × p` y cada refutación `uⱼ = 0,35 × r × d(t) × p`.

| Factor | Valores |
|---|---|
| `b` tipo de evidencia | reporte sin foto 0,50; reporte con foto de etiqueta 0,60; confirmación 0,35; dato de referencia 0,30 (solo como banda, nunca como precio de tienda) |
| `r` reputación acotada del autor | cuenta con menos de 72 h: 0,40; en general `0,6 + 0,4 × min(1, aceptados/20) × (1 − tasa de rechazo)`, acotado a [0,40; 1,00] |
| `d(t)` decaimiento temporal | `0,5^(edad / vida media)`, con vida media de 3 días (frescos) o 10 días (empacados) (ADR-0010) |
| `p` cercanía declarada | 1,0 si el dispositivo reportó estar a ≤ 150 m; 0,8 en otro caso |

El grupo publicado es el de mayor confianza; su valor representativo es la mediana del grupo. Ejemplos con datos frescos: un reporte sin foto de una cuenta nueva da C = 0,16 (no vigente); de una cuenta establecida, C = 0,30 (con advertencia); dos reportes independientes de cuentas establecidas y una confirmación dan C ≈ 0,60 (vigente).

**2. Política de visualización (RN-06):**

| Estado | Condición | Presentación |
|---|---|---|
| Vigente | C ≥ 0,60 y edad ≤ vida media | Participa en el orden; muestra «n fuentes · hace x días» |
| Con advertencia | 0,30 ≤ C < 0,60, o edad entre la vida media y la vida máxima | Participa en el orden con ícono y texto de advertencia («pocas confirmaciones» o «puede estar desactualizado») |
| No vigente | C < 0,30, anomalía sin corroborar, oculto por moderación o edad > vida máxima | No participa en el orden; solo aparece en el historial como «último precio conocido» |

**3. Detección de anomalías (RN-07).** Desviación robusta `z = |x − mediana| / (1,4826 × MAD)` sobre los reportes de la presentación en la ciudad en 30 días [1], [2]; un reporte con z > 3,5 queda *pendiente de corroboración*. Si hay menos de 5 observaciones, se usa la banda de referencia (SIPSA × [0,8; 3,0] para frescos, ADR-0015) o, en su defecto, la mediana de la categoría por unidad. Un reporte pendiente solo se publica si lo corroboran dos cuentas independientes (un cambio real de precio, como una promoción, se confirma rápido).

**4. Independencia (RN-08).** Se consideran una sola fuente las cuentas que comparten huella de dispositivo (hash no reversible), las creadas en lote (mismo /24 de red en 1 h) o las que reportan siempre juntas el mismo par en la misma ventana de 10 min. El análisis de grupos corre diariamente (ADR-0004).

**5. Comercio frente a comunidad.** Las cuentas con rol `comercio` no pueden reportar, confirmar ni refutar precios de ningún establecimiento; su canal es el precio oficial (corte 3, ADR-0012) y la solicitud de corrección (ADR-0016). Así un comercio no puede atacar a un competidor por la vía de la comunidad.

### Debilidades analizadas y mitigaciones

| Amenaza | Mitigación |
|---|---|
| Arranque en frío (pocos datos) | Banda de referencia SIPSA y mediana de categoría para anomalías; estado «con advertencia» visible en lugar de ocultar; precios oficiales en el corte 3; campañas de siembra (ADR-0015) |
| Cuentas falsas o múltiples (Sybil) | Correo verificado, peso 0,40 para cuentas nuevas, límite de aportes (RN-09), independencia (RN-08): N cuentas de una misma fuente valen como una |
| Colusión de grupos coordinados | Detección de anomalías contra la mediana de la ciudad; corroboración exige independencia; casos de moderación por grupos detectados |
| Competidores que califican negativamente | No hay calificación de personas ni de comercios; las refutaciones son evidencia débil que no oculta un precio por sí sola (solo baja su estado); rol `comercio` sin voto; el comercio afectado puede solicitar corrección |
| «Los ricos se hacen más ricos» | Reputación con tope (1,0) y piso; el orden de la comparación no usa reputación ni popularidad (ADR-0013); establecimientos con pocos datos aparecen con advertencia, no se ocultan |
| Sesgo hacia productos populares | Para presentaciones con pocas observaciones se usa la mediana por unidad de la categoría; el decaimiento evita que los productos poco reportados queden con precios viejos como vigentes |
| Corroborar sin haber visitado la tienda | Peso de confirmación menor (0,35); la cercanía declarada aumenta el peso; límite de un voto por precio y cuenta; la confirmación de un precio pendiente exige independencia |
| Errores honestos (dedo equivocado, presentación equivocada) | La desviación robusta los captura; el formulario muestra el precio por unidad calculado y la mediana antes de enviar |

### Consecuencias

- **Positivas:** el modelo es explicable al usuario («3 fuentes · hace 2 días»), resistente a los ataques enumerados y basado en evidencia, no en popularidad.
- **Negativas:** los parámetros (pesos, umbrales) son hipótesis iniciales que deben calibrarse con datos reales; un precio legítimo muy distinto de la mediana tarda en publicarse hasta que se corrobora.
- **Privacidad:** la reputación es privada (el usuario ve la suya); públicamente solo se muestra el seudónimo opcional del autor de un reporte y nunca su historial.

### Verificación

- PU-CNF-01..06 y PU-ANO-01..05 (TDD en el dominio).
- PA-ANO-01: conjunto sintético etiquetado de reportes anómalos (errores de dígito, unidad equivocada, ataques Sybil, colusión) para medir la tasa de detección (≥ 90 %) y de falsos positivos (≤ 5 %) de EC-03.

### Referencias

1. B. Iglewicz y D. C. Hoaglin, *How to Detect and Handle Outliers*. Milwaukee, WI: ASQC Quality Press, 1993.
2. P. J. Rousseeuw y C. Croux, «Alternatives to the median absolute deviation», *J. Amer. Statist. Assoc.*, vol. 88, n.º 424, pp. 1273–1283, 1993.
