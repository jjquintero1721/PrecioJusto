# ADR-0007: Mapas y geocodificación detrás de puertos

- **Estado:** Aceptado
- **Fecha:** 2026-10-21
- **Escenarios relacionados:** EC-07, EC-08, EC-09
- **ADR relacionados:** ADR-0003, ADR-0008, ADR-0018

### Contexto y problema

La plataforma muestra los establecimientos en un mapa y sugiere los cercanos con mejor precio. Hay que elegir el proveedor de mapa base (teselas) y de geocodificación, considerando costo, límites, términos de uso, privacidad, calidad de datos en Armenia y esfuerzo. Los hechos se verificaron en las fuentes oficiales el 2026-10-21.

### Hechos verificados

- **Google Maps Platform:** desde el 1 de marzo de 2025 reemplazó el crédito mensual de USD 200 por umbrales gratuitos por SKU; en el nivel Essentials, *Dynamic Maps* tiene 10 000 cargas gratuitas al mes (luego USD 7 por 1 000) y *Geocoding* 10 000 solicitudes (luego USD 5 por 1 000) [1], [2]. Exige un proyecto con facturación habilitada [3]. Sus términos prohíben almacenar en caché el contenido salvo excepciones (las coordenadas de geocodificación, máximo 30 días) y usar sus servicios junto con mapas que no sean de Google [4], [5].
- **Teselas de OpenStreetMap (tile.openstreetmap.org):** servicio sin garantía de disponibilidad que puede retirarse a usos intensivos; exige User-Agent identificable, Referer válido, respetar la caché y atribución visible; prohíbe descargas masivas y uso sin conexión [6]. Datos bajo licencia ODbL con atribución [7].
- **Nominatim público:** máximo una solicitud por segundo en total, prohibido el autocompletado, obligación de cachear resultados [8].
- **Leaflet 1.9.4** (BSD-2-Clause) es la versión estable; **MapLibre GL JS 6.15.0** (BSD-3-Clause) es la alternativa vectorial. Los planes gratuitos de MapTiler, Stadia Maps y la API alojada de Protomaps excluyen el uso comercial; **PMTiles autoalojado** (extracto regional de OSM) permite uso sin costo con atribución [9].
- **Calidad de datos OSM en Armenia:** de 175 puntos de interés de tipo supermercado, tienda o fruver, solo 9 tienen dirección completa (consulta Overpass del 2026-10-21). El mapa base es adecuado, pero los puntos de interés de comercios no: el directorio debe ser propio.

### Alternativas consideradas

| Criterio | Google Maps Platform | OSM + Leaflet (teselas públicas) | OSM + PMTiles autoalojado + MapLibre |
|---|---|---|---|
| Costo | Gratis hasta umbral; luego por uso; requiere facturación | Gratis | Gratis (almacenamiento estático) |
| Términos | No cachear; no mezclar con otros mapas | Uso moderado, sin SLA | ODbL con atribución |
| Privacidad | Google recibe las solicitudes del navegador | La OSMF recibe las solicitudes de teselas | Sin terceros |
| Disponibilidad | Alta, con SLA comercial | *Best effort* | Depende de la infraestructura propia |
| Esfuerzo | Bajo | Bajo | Medio (generar y servir el extracto) |

### Decisión

1. **Cliente de mapa: Leaflet 1.9.4** con teselas ráster configurables por variable de entorno (`VITE_TILE_URL`, `VITE_TILE_ATTRIBUTION`). En desarrollo, demostración y piloto académico se usan las teselas públicas de OSM respetando su política; para producción el plan es servir un extracto **PMTiles del Quindío** autoalojado (vía de evolución sin cambios en el dominio).
2. **Geocodificación detrás del puerto `ServicioGeocodificacion`** con un adaptador para Nominatim en el servidor (no en el navegador), limitado a 1 solicitud/s, con caché persistente de resultados y User-Agent identificable. No hay autocompletado de direcciones: la ubicación de un establecimiento se fija **arrastrando un pin** en el mapa, y la geocodificación solo sugiere la posición inicial.
3. **Directorio propio de establecimientos** (ADR-0008); no se depende de los POI de OSM.
4. **Degradación elegante (EC-08):** la lista de resultados nunca depende del mapa; si las teselas no cargan en 5 s se muestra un aviso y la lista accesible. El adaptador de geocodificación tiene tiempo de espera de 3 s y, si falla, se permite fijar el pin manualmente.
5. **Google Maps se descarta** por exigir facturación, por la restricción de caché y de mezcla con otros mapas, y por enviar a un tercero datos de navegación de los usuarios. El puerto permitiría adoptarlo si el contexto cambia.

### Consecuencias

- **Positivas:** costo cero, sin claves de API en el repositorio, proveedor intercambiable, menor exposición de datos de usuarios.
- **Negativas:** las teselas públicas no tienen SLA; la calidad del mapa base depende de OSM.
- **Atribución obligatoria:** «© OpenStreetMap contributors» visible en el mapa y en los términos.

### Verificación

- PS-04: con el proveedor de teselas bloqueado, la comparación y los cercanos siguen operando y se muestra el aviso.
- PI-GEO-01: el adaptador respeta el límite de 1 solicitud/s y usa la caché.

### Referencias

1. Google, «Google Maps Platform March 2025 changes». https://developers.google.com/maps/billing-and-pricing/march-2025 (consultado 2026-10-21).
2. Google, «Google Maps Platform core services pricing list». https://developers.google.com/maps/billing-and-pricing/pricing (consultado 2026-10-21).
3. Google, «Get started with Google Maps Platform». https://developers.google.com/maps/get-started (consultado 2026-10-21).
4. Google, «Google Maps Platform Terms of Service». https://cloud.google.com/maps-platform/terms (consultado 2026-10-21).
5. Google, «Google Maps Platform Service Specific Terms». https://cloud.google.com/maps-platform/terms/maps-service-terms (consultado 2026-10-21).
6. OpenStreetMap Foundation, «Tile Usage Policy». https://operations.osmfoundation.org/policies/tiles/ (consultado 2026-10-21).
7. OpenStreetMap, «Copyright and License». https://www.openstreetmap.org/copyright (consultado 2026-10-21).
8. OpenStreetMap Foundation, «Nominatim Usage Policy». https://operations.osmfoundation.org/policies/nominatim/ (consultado 2026-10-21).
9. Protomaps, «Basemap downloads». https://docs.protomaps.com/basemaps/downloads (consultado 2026-10-21).
