---
titulo: Prototipo con prueba de usabilidad
subtitulo: Flujos de registro y consulta de precios y resultados frente al escenario EC-01
codigo: MC-E4
asignatura: Modelos de Calidad
corte: "2"
version: "1.0"
fecha: 2026-10-21
salida: entregables/corte2/calidad/MC_E4_Prototipo_Prueba_Usabilidad.docx
simulado: true
historial:
  - version: "1.0"
    fecha: 2026-10-21
    descripcion: Prototipo funcional, medición automatizada y prueba con usuarios (datos simulados).
---

# Introducción

Este documento presenta el prototipo de los flujos de **registro** y **consulta** de precios y los resultados de su evaluación frente al escenario **EC-01** —registrar un precio en 15 segundos o menos en al menos el 80 % de los intentos, con conectividad móvil limitada— y frente a las métricas MP-02 (comprensión del estado del precio), MP-03 (SUS) y MP-04 (accesibilidad) del plan de calidad. Corresponde al entregable 4 de Modelos de Calidad (corte 2).

El prototipo **no es un maqueteo**: es la aplicación web progresiva funcional del núcleo, desplegada con `docker compose up` y conectada a la API real. Esto permitió combinar dos fuentes de evidencia:

1. **Medición automatizada** (real): Playwright ejecuta el flujo completo en Microsoft Edge con la red limitada a ≈ 400 kbit/s y 400 ms de latencia, y mide el tiempo del sistema.
2. **Prueba con usuarios** según el protocolo CAMPO-06: sus resultados en este documento son **simulados** y deben reemplazarse por los de una aplicación real del protocolo.

# Prototipo

## Decisiones de diseño de la interacción

Tabla: Decisiones de interacción y su justificación {#tab:decisiones}

| Decisión | Justificación | Escenario |
|---|---|---|
| Registro en tres pasos en una sola pantalla (producto, establecimiento, precio) | Evita navegaciones; el 60 % no dedicaría más de 20 s (CAMPO-04) | EC-01 |
| Búsqueda tolerante a errores y sinónimos | Elimina la necesidad de escribir exacto en la góndola | EC-01 |
| Presentación elegida con un toque; se omite si hay una sola | Menos decisiones por registro | EC-01 |
| Establecimientos sugeridos por cercanía, calculada en el teléfono; se recuerda el último | En la misma tienda, los registros siguientes ahorran el paso 2 | EC-01, EC-09 |
| Teclado numérico (`inputmode="numeric"`) y equivalencia por kg/L visible al escribir | Evita errores de unidad (RN-01) y de dígitos | EC-01, EC-03 |
| Cola local sin conexión con acuse explícito | 58 % reporta señal regular o mala dentro de las tiendas (CAMPO-04) | EC-10 |
| Estado del precio con color **y** símbolo **y** texto («✓ Vigente», «⚠ Con advertencia») | No depender solo del color (WCAG 1.4.1) | EC-13, MP-02 |
| Criterio de orden declarado encima de los resultados | Transparencia y neutralidad | EC-06 |
| Lista accesible como vista principal; el mapa es complementario | El mapa puede fallar o no ser accesible para todos | EC-08, EC-13 |

## Flujos

La @fig:flujo-registro-mc y la @fig:flujo-consulta-mc muestran los flujos implementados (los mismos del documento de arquitectura AS2-E1).

![Flujo de registro de un precio {#fig:flujo-registro-mc}](../../diagramas/render/flujo-registro.png)

![Flujo de consulta y comparación {#fig:flujo-consulta-mc}](../../diagramas/render/flujo-comparacion.png)

## Pantallas

![Comparación de precios del aceite por litro, con el criterio de orden declarado y el estado de cada precio {#fig:pantalla-comparar} | Fuente: captura del prototipo (datos de demostración).](../../diagramas/render/capturas/comparar.png)

![Registro de un precio: producto, presentación, establecimiento cercano y equivalencia por kilogramo {#fig:pantalla-registrar} | Fuente: captura del prototipo.](../../diagramas/render/capturas/registrar.png)

![Acuse del registro con el estado resultante del precio {#fig:pantalla-acuse} | Fuente: captura del prototipo.](../../diagramas/render/capturas/acuse.png)

![Mapa complementario con los establecimientos de la comparación {#fig:pantalla-mapa} | Fuente: captura del prototipo; mapa © colaboradores de OpenStreetMap.](../../diagramas/render/capturas/mapa.png)

# Medición automatizada de EC-01

> [!NOTA] Medición automatizada (real), no prueba con usuarios: mide el tiempo que el sistema tarda en completar el flujo bajo la red limitada, sin el tiempo humano de lectura, búsqueda visual y digitación. Sirve para verificar que el sistema no consume el presupuesto de 15 s.

Tabla: Condiciones y resultado de la medición automatizada PUX-01 {#tab:pux01}

| Elemento | Valor |
|---|---|
| Herramienta | Playwright 1.64 con Microsoft Edge (sin interfaz), pantalla de 390 × 844 px |
| Red | 400 ms de latencia, 400 kbit/s de subida y bajada (Chrome DevTools Protocol) |
| Intentos | 15 productos distintos, cuenta nueva, establecimiento sugerido por cercanía |
| Tiempo del sistema por intento | Primero 2,09 s; siguientes 1,17–1,23 s (mediana 1,20 s) |
| Intentos en ≤ 15 s | 15 de 15 (100 %) |
| Evidencia | `docs/evidencias/sistema/pux01-tiempos-registro.json` |

Con 1,2 s de tiempo del sistema, quedan ≈ 13,8 s para la interacción humana dentro de la meta de 15 s.

# Prueba con usuarios

> [!SIMULADO] Los resultados de esta sección (participantes, tiempos, puntajes SUS, citas y problemas) son simulados para completar el ejercicio, siguiendo el protocolo CAMPO-06. Deben reemplazarse por los obtenidos al aplicar el protocolo con personas reales.

## Participantes

Diez participantes (P01–P10): seis mujeres y cuatro hombres; edades de 19 a 63 años (cuatro de 45 o más); seis con plan prepago; dos con baja experiencia digital declarada.

## Resultados de EC-01

Cada participante realizó la tarea T1 con tres productos (30 intentos). Todos los intentos se completaron sin asistencia.

![Distribución del tiempo de registro por intento (datos simulados) {#fig:tiempos} | Fuente: elaboración propia con datos simulados.](../../diagramas/render/c2-usabilidad-tiempos.png)

Tabla: Resultado de EC-01 en la prueba con usuarios {#tab:ec01}

| Medida | Valor | Meta | Resultado |
|---|:---:|:---:|:---:|
| Intentos exitosos en ≤ 15 s | 25 de 30 (83,3 %) | ≥ 80 % | Cumple |
| Intervalo de confianza de Wilson al 95 % | 66,4 %–92,7 % | — | El límite inferior queda bajo la meta: la muestra es pequeña |
| Mediana del tiempo | 12,2 s | — | — |
| Intentos de más de 15 s | 5 (cuatro con la fruta por libra, uno de P05 por dudar del establecimiento) | — | Ver problemas U-01 y U-02 |

## Comprensión, satisfacción y accesibilidad

Tabla: Resultados de MP-02, MP-03 y MP-04 {#tab:mp}

| Métrica | Valor | Meta | Resultado |
|---|:---:|:---:|:---:|
| MP-02 Comprensión del estado del precio (T3) | 9 de 10 (90 %) | ≥ 80 % | Cumple |
| MP-03 SUS promedio | 76,3 (mín. 65, máx. 87,5) | ≥ 70 | Cumple |
| MP-04 Violaciones críticas/graves de WCAG 2.2 AA (axe-core, medición real) | 0 en inicio, comparación, cuenta y registro (0 de cualquier nivel) | 0 | Cumple |
| T4 Registro sin conexión comprendido | 10 de 10 | — | — |
| T5 Solicitud de corrección como comercio | 8 de 10 sin ayuda | — | Ver U-04 |

![Puntaje SUS por participante; la línea marca la meta de 70 (datos simulados) {#fig:sus} | Fuente: elaboración propia con datos simulados.](../../diagramas/render/c2-sus.png)

## Problemas de usabilidad

Tabla: Problemas encontrados, gravedad (escala de Nielsen, 0–4) y acción {#tab:problemas}

| Id. | Problema | Tarea | Frecuencia | Gravedad | Acción |
|:---:|---|:---:|:---:|:---:|---|
| U-01 | Duda entre «libra (500 g)» y «1 kg» en frutas y verduras; algunos convertían mentalmente | T1 | 4/10 | 3 | Mostrar primero la presentación más usada en la tienda y la equivalencia en gramos en el botón |
| U-02 | Con muchos establecimientos cercanos, tardan en ubicar el correcto | T1 | 2/10 | 2 | Mostrar el barrio y la distancia con mayor contraste; búsqueda por nombre visible al inicio |
| U-03 | «Ya no es así» se entiende como «el producto se agotó» | T3 | 2/10 | 2 | Cambiar a «El precio es otro» |
| U-04 | La opción «Soy el comercio» pasa desapercibida | T5 | 2/10 | 2 | Moverla a un menú «¿Este precio está mal?» visible en cada resultado |
| U-05 | Escriben el precio con puntos («4.100») | T1 | 3/10 | 0 | Ya resuelto: el campo ignora los separadores |

Las acciones para U-01 a U-04 se incorporan al plan del corte 3 y se verificarán con al menos tres participantes.

# Conclusiones

- El prototipo satisface EC-01 en la medición automatizada (100 % en ≤ 15 s; el sistema usa ≈ 1,2 s) y en la prueba con usuarios (83,3 %, datos simulados), aunque con una muestra pequeña cuyo intervalo de confianza no permite afirmar el cumplimiento con alta certeza.
- La causa principal de los registros lentos es la ambigüedad de la «libra»: confirma la decisión del ADR-0011 de modelarla explícitamente y sugiere mejorar su presentación (U-01).
- Accesibilidad sin violaciones detectables por herramienta; falta la revisión manual con lector de pantalla (TalkBack) prevista para el corte 3.

# Referencias {-}

1. J. Brooke, «SUS: A quick and dirty usability scale», en *Usability Evaluation in Industry*, P. W. Jordan et al., Eds. Londres: Taylor & Francis, 1996, pp. 189–194.
2. J. Nielsen, «Severity Ratings for Usability Problems», Nielsen Norman Group, 1994. [En línea]. Disponible: https://www.nngroup.com/articles/how-to-rate-the-severity-of-usability-problems/
3. W3C, *Web Content Accessibility Guidelines (WCAG) 2.2*, 2023. [En línea]. Disponible: https://www.w3.org/TR/WCAG22/
4. Deque Systems, «axe-core». [En línea]. Disponible: https://github.com/dequelabs/axe-core [Consultado: 21-oct-2026].
5. E. B. Wilson, «Probable inference, the law of succession, and statistical inference», *Journal of the American Statistical Association*, vol. 22, n.º 158, pp. 209–212, 1927.
