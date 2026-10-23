---
titulo: Protocolo de prueba de usabilidad
subtitulo: Instrumento para verificar el escenario EC-01 y la comprensión del estado de los precios
codigo: CAMPO-06
asignatura: Modelos de Calidad
corte: "2"
version: "1.0"
fecha: 2026-10-21
salida: entregables/corte2/campo/CAMPO-06_Protocolo_Prueba_Usabilidad.docx
---

# Objetivo

Verificar con usuarios representativos el escenario **EC-01** —un reportante que está frente a la góndola, con conectividad móvil limitada, registra un precio en **15 segundos o menos en al menos el 80 % de los intentos**— y las métricas MP-02 (comprensión del estado de un precio, ≥ 80 %) y MP-03 (satisfacción SUS, ≥ 70) del plan de calidad (MC-E1).

# Participantes

- **Número:** 8 a 10 personas (Nielsen recomienda cinco por ronda para hallar la mayoría de los problemas; se usan más para estimar la proporción de EC-01 con un margen razonable).
- **Perfil:** mayores de 18 años que compran en Armenia o el Quindío; al menos tres de 45 años o más y al menos tres con plan prepago. Se excluyen integrantes del equipo.
- **Reclutamiento:** personas que dejaron su contacto en la encuesta (CAMPO-02) y comunidad universitaria.
- **Consentimiento:** CAMPO-03, incluida la autorización opcional para grabar la pantalla (nunca el rostro).

# Entorno y materiales

Tabla: Condiciones de la prueba {#tab:condiciones}

| Elemento | Condición |
|---|---|
| Dispositivo | Teléfono Android de gama media (pantalla de 6,5″) con Chrome; también se admite el teléfono del participante |
| Red | Limitada a ≈ 400 kbit/s y 400 ms de latencia (perfil «3G lento» de las herramientas del navegador o del enrutador de la prueba) |
| Lugar | Preferiblemente frente a una góndola real (tienda aliada); en su defecto, aula con productos físicos y etiquetas de precio |
| Aplicación | Despliegue de prueba con datos de demostración; cuenta de reportante creada previamente para cada participante |
| Medición | Cronómetro del facilitador y grabación de pantalla; inicio: toque en «Registrar»; fin: aparece el acuse («Gracias…» o «Sin conexión: guardamos…») |
| Roles | Facilitador (lee el guion, no ayuda) y observador (cronometra y anota) |

# Tareas

Tabla: Tareas de la prueba {#tab:tareas}

| Id. | Tarea (se lee al participante) | Métrica |
|:---:|---|---|
| T1 | «Estás frente a esta góndola. Registra el precio de este producto en esta tienda.» (tres productos distintos: un empacado con código, una fruta por libra y un producto con varias presentaciones) | Tiempo y éxito por intento (EC-01) |
| T2 | «Busca dónde está más barato el aceite cerca de ti y dime cuál elegirías y por qué.» | Éxito; comprensión del criterio de orden |
| T3 | «Mira este precio. ¿Qué significa la etiqueta de color y el texto debajo?» (un precio vigente y uno con advertencia) | Comprensión del estado (MP-02) |
| T4 | «Sin señal: registra este otro precio.» (se activa el modo avión antes de enviar) | Éxito; comprensión del acuse sin conexión (EC-10) |
| T5 | «Eres el dueño de esta tienda y ves un precio equivocado de tu negocio. Pide que lo corrijan.» | Éxito (EC-11) |

# Procedimiento

1. Bienvenida, consentimiento y explicación: «Evaluamos la aplicación, no a usted. Piense en voz alta.» (3 min).
2. Práctica libre de un minuto con la pantalla de comparación.
3. Tareas T1 a T5 en orden; el facilitador no ayuda salvo bloqueo de más de 60 s (se registra como fallo asistido).
4. Cuestionario SUS (10 ítems, escala 1–5) y dos preguntas abiertas: lo más difícil y lo que cambiaría.
5. Agradecimiento. Duración total: 20–30 minutos.

# Registro y análisis

- Por intento de T1: participante, producto, segundos, éxito (sí/no/asistido), errores observados.
- **EC-01:** proporción de intentos exitosos en ≤ 15 s sobre el total; se informa con intervalo de confianza de Wilson al 95 %.
- **MP-02:** proporción de participantes que interpretan correctamente ambos estados en T3.
- **MP-03:** puntaje SUS por participante (Brooke, 1996) y promedio.
- Problemas de usabilidad clasificados por gravedad (0–4, escala de Nielsen) con la tarea y la frecuencia en que aparecen.

# Criterios de aceptación

EC-01 se cumple si la proporción de intentos en ≤ 15 s es ≥ 80 %. Los problemas de gravedad 3 o 4 se corrigen antes del corte 3 y se verifican de nuevo con al menos tres participantes.

# Referencias {-}

1. J. Nielsen, «Why You Only Need to Test with 5 Users», Nielsen Norman Group, 2000. [En línea]. Disponible: https://www.nngroup.com/articles/why-you-only-need-to-test-with-5-users/
2. J. Brooke, «SUS: A quick and dirty usability scale», en *Usability Evaluation in Industry*, P. W. Jordan et al., Eds. Londres: Taylor & Francis, 1996, pp. 189–194.
3. ISO 9241-11:2018, *Ergonomics of human-system interaction — Part 11: Usability: Definitions and concepts*. Ginebra: ISO, 2018.
