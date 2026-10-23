---
titulo: Guion de entrevistas semiestructuradas
subtitulo: Instrumento de investigación de campo — análisis de actores y contexto
codigo: CAMPO-01
asignatura: Arquitectura de Software II · Modelos de Calidad
corte: "1"
version: "1.1"
fecha: 2026-10-22
salida: entregables/corte1/campo/CAMPO-01_Guion_Entrevistas_Actores.docx
historial:
  - version: "1.0"
    fecha: 2026-10-21
    descripcion: Versión inicial del guion para los cuatro actores.
  - version: "1.1"
    fecha: 2026-10-22
    descripcion: Bloque de disposición a pagar para comercios, para validar los planes del modelo de ingresos (ADR-0028).
---

# Propósito del instrumento

Este guion orienta entrevistas breves (15 a 25 minutos) con los cuatro actores identificados en la guía del proyecto —consumidor, reportante, comercio y moderador— con el fin de **validar necesidades y restricciones** que determinan los requisitos y la arquitectura de la plataforma (fase 1, actividad 1). Las respuestas alimentan la especificación de requisitos (MC-E2), el refinamiento de los escenarios de calidad y las proto-personas.

Objetivos específicos:

1. Confirmar cómo deciden hoy los hogares dónde comprar y qué tanto comparan precios.
2. Identificar las condiciones reales en que un reportante registraría un precio (tiempo disponible, conectividad, dispositivo) para refinar EC-01.
3. Conocer qué información de precios publica o podría publicar una tienda de barrio, con qué frecuencia y con qué medios (preguntas de diseño 5 y 6).
4. Explorar la percepción de confianza: qué hace creíble un precio reportado por otra persona (preguntas 1, 2 y 3; escenario EC-03).
5. Identificar riesgos de abuso, de privacidad y de neutralidad percibidos por cada actor.

# Protocolo de aplicación

- **Muestra mínima propuesta:** 6 consumidores (3 de ellos potenciales reportantes), 3 comercios (al menos 2 tiendas de barrio y 1 minimercado o supermercado) y 1 persona con experiencia en moderación de comunidades o atención al cliente.
- **Lugar:** Armenia (Quindío), en el hogar, en el establecimiento o por videollamada.
- **Registro:** notas escritas; grabación de audio solo con autorización expresa en el consentimiento informado (CAMPO-03).
- **Antes de iniciar:** leer el consentimiento informado, resolver dudas y obtener la autorización. Recordar que la persona puede detener la entrevista en cualquier momento.
- **Datos personales:** no se registra nombre completo en las notas; cada entrevista se identifica con un código (p. ej., `C-03`, `T-02`). No se registra la dirección del hogar del entrevistado.
- **Duración por bloque:** apertura (2 min), bloques temáticos (15–20 min), cierre (3 min).

Tabla: Codificación de las entrevistas {#tab:codigos}

| Prefijo | Actor | Cantidad objetivo |
|:---:|---|:---:|
| C | Consumidor (con o sin intención de reportar) | 6 |
| T | Comercio (tienda de barrio, minimercado o supermercado) | 3 |
| M | Moderador (experiencia en moderación o atención) | 1 |

# Apertura común

1. Presentación del entrevistador y del proyecto: «Estamos diseñando, como proyecto universitario, una plataforma informativa en la que las personas comparten los precios que encuentran en tiendas y supermercados para que otros puedan comparar. No vende nada ni cobra».
2. Lectura del consentimiento informado y autorización.
3. Datos de caracterización (sin identificar a la persona): rango de edad, barrio o comuna (no dirección), tipo de teléfono y plan de datos (prepago/pospago/solo wifi).

# Guion para consumidores {#sec:consumidor}

## Hábitos de compra

1. ¿Dónde compra normalmente los productos de la canasta familiar? ¿Por qué ahí?
2. ¿Con qué frecuencia hace mercado grande y con qué frecuencia compra «al menudeo» en la tienda del barrio?
3. ¿Compra en días específicos (quincena, fin de semana, días de promoción)?
4. Cuénteme la última vez que notó que un producto estaba más barato en otro lugar. ¿Cómo se enteró?

## Comparación de precios

5. Antes de comprar, ¿compara precios? ¿Cómo lo hace hoy (catálogos, aplicaciones, preguntando, recorriendo)?
6. ¿Para qué productos le importa más comparar? ¿Por qué?
7. Cuando compara presentaciones distintas (por ejemplo, arroz de 500 g contra 5 kg), ¿cómo decide cuál le sale mejor?
8. ¿Qué distancia estaría dispuesto(a) a recorrer para ahorrar en una compra? ¿Cuánto ahorro justificaría ese desplazamiento?

## Confianza en la información

9. Si una aplicación le dice que un producto cuesta menos en una tienda, ¿qué necesitaría ver para creerle? (fecha, cuántas personas lo confirman, foto, que lo diga el comercio…)
10. ¿Después de cuánto tiempo dejaría de confiar en un precio que alguien reportó?
11. Si el comercio dice un precio y varias personas reportan otro, ¿a quién le creería? ¿Cómo le gustaría que se lo mostraran?
12. ¿Le molestaría ver promociones pagadas o destacadas dentro de la comparación? ¿Cómo debería distinguirse la publicidad?

## Ubicación y privacidad

13. ¿Le gustaría que la aplicación le muestre las tiendas cercanas en un mapa? ¿Compartiría su ubicación para eso?
14. ¿Qué le preocuparía de compartir su ubicación o los precios que reporta?

## Intención de aportar (potencial reportante)

15. ¿Estaría dispuesto(a) a registrar precios que ve en las tiendas? ¿En qué momento lo haría (en la góndola, en la fila, al llegar a casa)?
16. ¿Cuánto tiempo máximo dedicaría a registrar un precio?
17. ¿Cómo es su señal de datos dentro de los supermercados o tiendas que visita?
18. ¿Qué lo motivaría a seguir aportando (saber que su aporte sirvió, reconocimiento, nada en particular)?
19. ¿Usaría un seudónimo o su nombre real?

# Guion para comercios {#sec:comercio}

## Caracterización del negocio

1. ¿Qué tipo de negocio es (tienda de barrio, minimercado, supermercado, cadena)? ¿Cuántos años lleva funcionando?
2. ¿Cuántos productos diferentes maneja aproximadamente? ¿Cuáles son los que más vende?
3. ¿Tiene sistema de punto de venta, inventario digital o lista de precios en algún formato (papel, Excel, WhatsApp)?

## Precios y promociones

4. ¿Con qué frecuencia cambian sus precios? ¿De qué depende (proveedor, temporada, competencia)?
5. ¿Hace promociones? ¿De qué tipo (descuento, «pague 2 lleve 3», precio especial)? ¿Cómo las comunica hoy?
6. ¿Cuánto tiempo a la semana podría dedicar a actualizar sus precios en una plataforma? ¿Desde qué dispositivo?
7. Si tuviera que publicar precios, ¿qué sería lo más fácil para usted (una lista para marcar «sigue igual», tomar una foto a la lista, enviar un Excel, que lo hagan los clientes)?

## Visibilidad, equidad y control

8. ¿Le interesaría que sus clientes vieran sus precios comparados con los de supermercados? ¿Qué beneficios y riesgos ve?
9. ¿Cómo reaccionaría si alguien publica un precio equivocado de su tienda? ¿Cómo le gustaría poder corregirlo?
10. ¿Le preocupa que un competidor publique precios falsos de su negocio para perjudicarlo?
11. ¿Considera justo que los supermercados grandes y las tiendas pequeñas aparezcan en la misma comparación? ¿Qué condición la haría justa?
12. ¿Pagaría por aparecer destacado? (Se aclara que la plataforma **no** venderá posiciones en la comparación; la pregunta busca entender expectativas).

## Disposición a pagar por herramientas de gestión

Antes de este bloque se explica: «Publicar sus precios y promociones y corregir la información de su negocio siempre será gratis. Estudiamos planes de pago que solo agregan más establecimientos por cuenta y más promociones al mismo tiempo; ningún plan cambia el lugar en que aparece su negocio».

13. ¿Administra más de un local o sede? ¿Cuántos?
14. ¿Cuántas promociones suele tener al mismo tiempo?
15. ¿Pagaría una mensualidad por administrar varios locales o más promociones desde una sola cuenta? ¿Cuánto le parecería razonable al mes? ¿Y al año?
16. ¿Qué medio de pago usaría (tarjeta, Nequi, PSE, efectivo)? ¿Prefiere pagar mes a mes o un año por adelantado?
17. ¿Qué otra herramienta valoraría lo suficiente como para pagar por ella (por ejemplo, saber cómo están sus precios frente a los de su zona)?

# Guion para moderador {#sec:moderador}

1. En su experiencia, ¿qué tipos de contenido falso o abusivo aparecen en comunidades de reportes (bromas, errores, competidores, spam)?
2. ¿Qué señales le ayudan a detectar una cuenta falsa o un grupo coordinado?
3. ¿Cuántos casos podría revisar una persona por día de forma razonable? ¿Qué información necesita ver para decidir rápido?
4. ¿Qué decisiones deberían ser automáticas y cuáles deberían quedar en manos de una persona?
5. ¿Cómo debería atenderse la queja de un comercio que dice que la información sobre su negocio es falsa? ¿En cuánto tiempo?
6. ¿Qué sanciones considera proporcionales (advertencia, reducción de visibilidad, suspensión)?
7. ¿Qué información de los usuarios **no** debería ver un moderador?

# Cierre común

1. ¿Hay algo que no le hayamos preguntado y que considere importante para una plataforma así?
2. ¿Le gustaría participar en una prueba del prototipo más adelante? (Si acepta, se registra un medio de contacto por separado de las notas, conforme al consentimiento).
3. Agradecimiento.

# Matriz de relación entre preguntas y objetivos del proyecto

Tabla: Relación de los bloques del guion con preguntas de diseño y escenarios de calidad {#tab:relacion}

| Bloque | Preguntas de diseño (guía §4.4) | Escenarios de calidad |
|---|---|---|
| Hábitos y comparación (consumidor) | P4 (presentaciones) | EC-04, EC-06 |
| Confianza en la información | P1, P2, P3 | EC-02, EC-03 |
| Ubicación y privacidad | — | EC-07, EC-09 |
| Intención de aportar | — | EC-01, EC-10 |
| Precios y promociones (comercio) | P5, P6, P7 | EC-02, EC-06 |
| Visibilidad, equidad y control | P1, P3, P7 | EC-06, EC-11 |
| Disposición a pagar (comercio) | — | Modelo de ingresos (ADR-0028), EC-06 |
| Moderador | P3 | EC-03, EC-11, EC-12 |

# Registro de la entrevista

Tabla: Formato de registro por entrevista {#tab:registro}

| Campo | Contenido |
|---|---|
| Código | p. ej. C-01 |
| Fecha y modalidad | presencial / videollamada |
| Entrevistador(a) | iniciales |
| Caracterización | rango de edad, comuna, tipo de plan de datos / tipo de negocio |
| Hallazgos clave | 3 a 5 viñetas |
| Citas textuales relevantes | sin datos que identifiquen a la persona |
| Necesidades y dolores | lista |
| Implicaciones para requisitos | RF/RNF/EC relacionados |
