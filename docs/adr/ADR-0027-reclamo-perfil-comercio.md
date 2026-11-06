# ADR-0027: Verificación del reclamo de perfil de comercio

- **Estado:** Aceptado (implementado el 2026-11-02 con el módulo comercial)
- **Fecha:** 2026-10-21
- **Escenarios relacionados:** EC-03, EC-11
- **ADR relacionados:** ADR-0008, ADR-0016, ADR-0019, ADR-0024

### Contexto y problema

Un perfil de comercio publica precios oficiales con peso alto en el modelo de confianza (0,70). Si cualquiera pudiera reclamar cualquier establecimiento, un competidor podría suplantarlo y publicar precios falsos. Las tiendas de barrio objetivo no tienen sitio web ni correo corporativo, así que la verificación debe ser accesible para ellas (ADR-0016).

### Alternativas consideradas

| Alternativa | Seguridad | Accesibilidad para una tienda de barrio | Costo |
|---|---|---|---|
| Correo en el dominio del comercio | Alta | Baja (no tienen dominio) | Bajo |
| Documento (RUT o cámara de comercio) revisado por un moderador | Media-alta | Media (muchas son informales) | Moderación manual |
| Código impreso entregado en el local durante la campaña de siembra, o visita del equipo | Alta | Alta | Logística |
| Sin verificación | Nula | Alta | Nulo |

### Decisión

Verificación en dos vías, ambas resueltas por un moderador: (a) documento (RUT, cámara de comercio o factura de servicios públicos a nombre del negocio en la dirección del establecimiento), o (b) código de un solo uso entregado en el local. Mientras el reclamo está en estado `solicitado`, el perfil no publica precios oficiales. Un establecimiento admite un solo perfil verificado; las disputas se resuelven por moderación. Los documentos se eliminan al resolver el reclamo (minimización, Ley 1581).

### Implementación

- El reclamo abre un caso `reclamo_comercio` de prioridad 2 en la cola de moderación; el moderador lo resuelve con «Verificar comercio» o «Rechazar reclamo».
- Se implementó la vía (a) como una descripción de la prueba (por ejemplo, el NIT del RUT), sin subir archivos. La descripción se reemplaza por «[eliminada al resolver el reclamo]» al verificar o rechazar.
- Un establecimiento admite un solo reclamo no rechazado; un segundo reclamo recibe 409 y se orienta a la solicitud de corrección. El número de establecimientos reclamados respeta el límite del plan (RF-C11).
- La vía (b), código de un solo uso entregado en el local, queda como trabajo futuro.

### Consecuencias

- **Positivas:** impide la suplantación sencilla y no excluye a los comercios informales.
- **Negativas:** requiere trabajo de moderación y presencia en campo; el arranque de perfiles será gradual.
