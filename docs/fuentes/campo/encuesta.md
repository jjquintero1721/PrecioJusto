---
titulo: Encuesta a consumidores y potenciales reportantes
subtitulo: Instrumento de investigación de campo — hábitos de compra, comparación y confianza
codigo: CAMPO-02
asignatura: Arquitectura de Software II y Modelos de Calidad
corte: "1"
version: "1.0"
fecha: 2026-10-21
salida: entregables/corte1/campo/CAMPO-02_Encuesta_Consumidores.docx
---

# Ficha técnica

Tabla: Ficha técnica de la encuesta {#tab:ficha}

| Elemento | Definición |
|---|---|
| Población objetivo | Personas mayores de 18 años que compran productos de la canasta familiar en Armenia y municipios del Quindío |
| Tipo de muestreo | No probabilístico por conveniencia y bola de nieve (adecuado para validación exploratoria, no para inferencia estadística) |
| Tamaño objetivo | 60 respuestas |
| Medio de aplicación | Formulario en línea (Google Forms o Microsoft Forms institucional) y aplicación presencial asistida en tiendas |
| Duración estimada | 6 a 8 minutos |
| Datos personales | No se recogen nombres, correos ni ubicaciones exactas. La pregunta de contacto para la prueba de usabilidad es opcional y se almacena por separado |
| Autorización | Pregunta obligatoria inicial de autorización para el tratamiento de datos (Ley 1581 de 2012) |

# Texto introductorio

> [!NOTA] «Somos estudiantes de Ingeniería de Software de la Corporación Universitaria Empresarial Alexander von Humboldt. Estamos diseñando una plataforma informativa y gratuita para comparar precios de productos de la canasta familiar entre tiendas y supermercados de Armenia y el Quindío. Sus respuestas son anónimas y se usarán solo con fines académicos. La encuesta toma unos 7 minutos.»

**P0.** ¿Autoriza el tratamiento de sus respuestas, de forma anónima, con fines académicos según la política informada? *(Sí / No — si responde No, la encuesta termina).*

# Sección A — Caracterización

**A1.** Rango de edad: 18–24 · 25–34 · 35–44 · 45–54 · 55–64 · 65 o más.

**A2.** Municipio donde hace la mayoría de sus compras: Armenia · Calarcá · Montenegro · La Tebaida · Quimbaya · Circasia · Otro.

**A3.** ¿Quién hace las compras de mercado en su hogar? Yo principalmente · Las compartimos · Otra persona.

**A4.** Tipo de conexión de su teléfono: Plan pospago con datos · Prepago con paquetes de datos · Solo wifi · No uso teléfono inteligente.

# Sección B — Hábitos de compra

**B1.** ¿Dónde compra la mayor parte de su mercado? *(selección múltiple)* Supermercado de cadena · Tienda de descuento (D1, Ara u otras) · Tienda de barrio · Plaza de mercado · Minimercado · En línea.

**B2.** ¿Con qué frecuencia hace compras de mercado? Diario · Varias veces por semana · Semanal · Quincenal · Mensual.

**B3.** ¿Sus compras grandes coinciden con el pago de la quincena? Siempre · Casi siempre · A veces · Nunca.

# Sección C — Comparación de precios

**C1.** ¿Con qué frecuencia compara precios antes de comprar? *(escala 1 = nunca a 5 = siempre)*

**C2.** ¿Cómo compara precios hoy? *(selección múltiple)* Visito varios lugares · Reviso catálogos o volantes · Uso páginas o aplicaciones de las cadenas · Pregunto a familiares o vecinos · Grupos de WhatsApp o Facebook · No comparo.

**C3.** ¿Qué tan fácil le resulta comparar presentaciones distintas (por ejemplo, 500 g contra 1 kg)? *(1 = muy difícil a 5 = muy fácil)*

**C4.** ¿Cuánto estaría dispuesto(a) a desplazarse para ahorrar en una compra? Nada · Hasta 500 m · Hasta 1 km · Hasta 3 km · Más de 3 km.

# Sección D — Confianza en la información

**D1.** Ordene de mayor a menor lo que le haría confiar en un precio publicado por otra persona: Fecha reciente · Varias personas lo confirman · Foto de la etiqueta · Lo publica el propio comercio · Quien lo publica tiene buena reputación.

**D2.** ¿Después de cuántos días dejaría de confiar en un precio reportado de un producto fresco (frutas, verduras, carnes)? 1 día · 3 días · 7 días · 15 días · 30 días.

**D3.** ¿Y para un producto empacado (arroz, aceite, jabón)? 3 días · 7 días · 15 días · 30 días · 60 días.

**D4.** Si el comercio publica un precio y varios usuarios reportan uno distinto, ¿qué preferiría ver? Solo el del comercio · Solo el de los usuarios · Ambos, indicando quién dice qué · El más reciente.

**D5.** ¿Qué tan aceptable le parece que las promociones pagadas aparezcan mezcladas con los resultados de la comparación? *(1 = nada aceptable a 5 = totalmente aceptable)*

# Sección E — Ubicación, privacidad y participación

**E1.** ¿Compartiría su ubicación para ver tiendas cercanas con mejores precios? Sí, siempre · Solo mientras uso la aplicación · Prefiero escribir mi barrio · No.

**E2.** ¿Estaría dispuesto(a) a registrar precios que observe en las tiendas? Sí, con frecuencia · Ocasionalmente · Solo si recibo algo a cambio · No.

**E3.** ¿Cuánto tiempo máximo dedicaría a registrar un precio? Menos de 10 s · 10–20 s · 20–40 s · 40–60 s · Más de 1 min.

**E4.** ¿Cómo es la señal de datos dentro de los establecimientos donde compra? Buena · Regular (lenta) · Mala o sin señal · No sé.

**E5.** ¿Qué lo motivaría a seguir aportando? *(selección múltiple)* Saber cuántas personas usaron mi aporte · Insignias o reconocimiento · Ayudar a mi comunidad · Nada en particular.

**E6.** *(Opcional)* Si desea participar en la prueba del prototipo, deje un correo o número de contacto. *(Este dato se almacena por separado y se elimina al terminar el proyecto).*

# Plan de análisis

- Frecuencias absolutas y relativas por pregunta; para escalas 1–5, mediana y rango intercuartílico.
- Cruces previstos: C1 × A4 (comparación según conectividad), E3 × E4 (tiempo tolerado según señal), D2/D3 para calibrar la vida media de los precios (pregunta de diseño 2).
- Los resultados se reportan en el informe de resultados de campo (CAMPO-04) y alimentan los escenarios EC-01, EC-02, EC-03, EC-07 y EC-09.
