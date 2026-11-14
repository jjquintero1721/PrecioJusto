# ADR-0018: Privacidad de la ubicación

- **Estado:** Aceptado
- **Fecha:** 2026-10-21
- **Escenarios relacionados:** EC-09, EC-07
- **ADR relacionados:** ADR-0007, ADR-0008, ADR-0009, ADR-0019

### Contexto y problema

La búsqueda de cercanos y la verificación de cercanía del reportante usan la ubicación, que es un dato personal. La guía exige privacidad por diseño: recolectar solo lo necesario y no exponer ni asociar la ubicación y la actividad de los reportantes a su identidad sin autorización (§12); la Ley 1581 de 2012 exige autorización previa e informada y finalidad específica. En la encuesta (datos simulados), solo el 15 % compartiría su ubicación siempre.

### Decisión

1. **Consumidor:** la ubicación se pide con el permiso del navegador **solo en el momento de la consulta**, se redondea en el cliente a 3 decimales (≈ 110 m) y viaja como parámetro de la consulta de cercanos. El servidor la usa en memoria para la consulta y **no la persiste**. Alternativa sin ubicación: elegir un barrio (se usa su centroide).
2. **Reportante:** la distancia al establecimiento se calcula **en el dispositivo**; al servidor solo llega `cercania_verificada: boolean` y una categoría de precisión. No se almacenan coordenadas del reportante, ni historial de ubicaciones.
3. **Bitácoras:** el proxy y la API registran la ruta sin cadena de consulta para los recursos con ubicación (`/comparaciones/cercanos`), y un filtro de registro elimina los campos `lat`/`lon`. La caché del proxy usa la URL completa, pero en memoria y con TTL de 30 s.
4. **Actividad del reportante:** los reportes se muestran con seudónimo opcional (el usuario puede elegir «anónimo»); no existe un perfil público con historial; el moderador ve un identificador interno, no el correo.
5. **Consentimiento:** la autorización de tratamiento de datos se solicita al crear la cuenta, con finalidades separadas (cuenta, reportes, comunicaciones opcionales), versionada y revocable (RF-19).

### Alternativa considerada y descartada

- **Enviar la ubicación en el cuerpo de un POST** para que no aparezca en URL ni bitácoras: impide la caché HTTP de las consultas (EC-04). Se prefirió GET con coordenadas redondeadas y bitácoras filtradas; se registra como **punto de sensibilidad** entre rendimiento y privacidad para la evaluación de arquitectura.

### Consecuencias

- **Positivas:** cumplimiento de privacidad por diseño; superficie mínima de datos personales.
- **Negativas:** la verificación de cercanía es falsificable por un cliente modificado; por eso es una señal débil en el modelo de confianza (ADR-0009).

### Verificación

- PA-PRV-01: auditoría automatizada que revisa el esquema de la base, recorre las tablas buscando patrones de coordenadas fuera de `establecimiento.ubicacion` y `precio_vigente.ubicacion`, y analiza las bitácoras de una prueba de sistema: 0 ocurrencias (RCD-13).
