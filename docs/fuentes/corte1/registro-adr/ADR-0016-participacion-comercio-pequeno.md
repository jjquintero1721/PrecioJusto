# ADR-0016: Participación del comercio pequeño y corrección de información

- **Estado:** Aceptado (la corrección es parte del núcleo; los mecanismos de publicación se implementan en el corte 3); modificado parcialmente por ADR-0028 (planes de pago para comercios)
- **Fecha:** 2026-10-21
- **Escenarios relacionados:** EC-11, EC-02, EC-06
- **Pregunta de diseño:** 6 — ¿Cómo participa un comercio pequeño que no cuenta con sistema de punto de venta ni con tiempo para mantener sus precios actualizados?
- **ADR relacionados:** ADR-0008, ADR-0012

### Contexto y problema

Las entrevistas (datos simulados) muestran tiendas sin punto de venta, con precios en cuaderno o WhatsApp, poco tiempo y temor a que se publiquen precios falsos de su negocio. La guía exige que todo comercio pueda solicitar la corrección de información errónea (equidad, §12).

### Decisión

**En el núcleo (corte 2):**

- **Solicitud de corrección sin cuenta (RF-16):** formulario público desde la ficha del establecimiento con descripción y un medio de contacto (cifrado en reposo). El precio cuestionado se marca «en revisión» en ≤ 1 min y se crea un caso de moderación de alta prioridad con meta de primera respuesta ≤ 48 h (EC-11).
- **Neutralidad para quien no participa:** las tiendas sin perfil aparecen en la comparación en igualdad de condiciones con los datos comunitarios.

**En el módulo comercial (corte 3), diseño previsto:**

- **Lista rápida «sigue igual»:** el comercio ve sus productos con el último precio y confirma todos con un toque o edita solo los que cambiaron; cada confirmación renueva la vigencia.
- **Carga por archivo CSV** con plantilla, para minimercados con lista en Excel.
- **Reclamo del perfil** verificado por un código enviado a un medio de contacto asociado al establecimiento o por verificación presencial durante la campaña de siembra.
- **Sin costo y sin posiciones pagadas:** la participación no compra visibilidad (ADR-0013).

### Alternativas descartadas

- Integración con sistemas de punto de venta: no aplica a la mayoría de las tiendas objetivo; se deja como evolución futura.
- Carga por foto de la lista con reconocimiento óptico: atractiva, pero de alto esfuerzo y precisión incierta; se registra como mejora posible.

### Consecuencias

- **Positivas:** barrera de entrada mínima; canal de corrección desde el primer incremento.
- **Negativas:** las solicitudes sin cuenta pueden usarse para acoso entre competidores; se mitiga con límite de solicitudes por contacto y revisión humana.

### Verificación

- PI-COR-01 y PS-05: una solicitud de corrección marca el precio en revisión y crea el caso con prioridad alta.
