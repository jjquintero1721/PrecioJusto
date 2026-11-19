---
titulo: Guion de demostración
subtitulo: Recorrido del sistema integrado para la sustentación del proyecto
codigo: SUST-02
asignatura: Arquitectura de Software II y Modelos de Calidad
corte: "3"
version: "1.0"
fecha: 2026-11-03
salida: entregables/corte3/ambas/Guion_Demostracion.docx
historial:
  - version: "1.0"
    fecha: 2026-11-03
    descripcion: Versión inicial para la sustentación del corte 3.
---

# Preparación (antes de la sustentación) {#sec:preparacion}

1. Iniciar Docker Desktop y, desde la raíz del repositorio, ejecutar `docker compose up --build`. El primer arranque tarda cerca de un minuto.
2. Reiniciar los datos de demostración para que no queden rastros de las pruebas: `docker compose run --rm semillas node dist/semillas/sembrar.js --reiniciar`.
3. Abrir tres ventanas del navegador en http://localhost:8080 (o en https://preciojusto-armenia.northcentralus.cloudapp.azure.com si se usa el despliegue en Azure, encendiendo antes la máquina virtual): una sin sesión (consumidor), una con `comercio@preciojusto.test` y otra con `moderador@preciojusto.test`. La contraseña de las cuentas de demostración está en `SEMILLA_CONTRASENA_DEMO` de `.env.example`.
4. Tener a mano la vista de herramientas del navegador en modo móvil (390 × 844) y la carpeta `docs/evidencias/` para mostrar resultados.
5. Plan B si algo falla: las capturas del sistema están en `docs/diagramas/render/capturas/` y los resultados de las pruebas en `docs/evidencias/`.

# Recorrido (15 minutos) {#sec:recorrido}

Tabla: Pasos de la demostración {#tab:pasos}

| Min. | Quién | Acción en pantalla | Qué se explica (escenario o decisión) |
|:---:|---|---|---|
| 0–1 | Consumidor | Página de inicio; buscar «panella» (con un error) y «arroz» | Búsqueda con normalización, sinónimos y similitud (RF-01); limitación conocida en palabras cortas (INC-13); plataforma informativa, sin ventas (alcance) |
| 1–3 | Consumidor | Comparar: cambiar el criterio entre precio por unidad, distancia y precio + desplazamiento; abrir la explicación de un precio | Orden solo por el criterio declarado (EC-06, ADR-0013); precio por kg, L o unidad; estados y confianza (EC-03, ADR-0009/0023) |
| 3–4 | Consumidor | Bloque «Promociones publicadas por los comercios»; activar «Considerar descuentos directos» | Promociones aparte y etiquetadas (RN-C12, ADR-0025); el usuario decide si cuentan |
| 4–5 | Consumidor | Simular el mapa caído (bloquear tile.openstreetmap.org en las herramientas) | La comparación sigue con aviso (EC-08, ADR-0007) |
| 5–7 | Reportante | Registrar un precio desde el móvil; activar el modo sin conexión, registrar otro y reconectar | Registro en ≤ 15 s (EC-01) y sincronización sin duplicados (EC-10, ADR-0014) |
| 7–9 | Comercio | «Mi comercio»: cambiar un precio oficial; volver a la comparación del consumidor | El precio del comercio aparece marcado; propagación medida ≤ 30 s entre réplicas (EC-02, ADR-0012) |
| 9–10 | Comercio | Crear una promoción del 10 %; ver su vista previa y su estado | Reglas RN-C01 a RN-C04; límites del plan (RF-C11) |
| 10–11 | Moderador | Cola de moderación: un reclamo de establecimiento, «Verificar comercio» | Verificación de titularidad (ADR-0027); el núcleo no conoce el módulo comercial (puerto RegistroDecisiones, ADR-0024) |
| 11–12 | Equipo | Mostrar `docs/evidencias/carga` y la regla de dependencias en CI | EC-04 y EC-07 con k6; arquitectura verificada en cada integración |
| 12–13 | Consumidor | «Canasta»: agregar cinco productos, cambiar entre «Más productos disponibles» y «Menor total», abrir el detalle de un establecimiento | Ampliación A1: faltantes que no suman como cero (RN-K03), criterio declarado (RN-K04), canasta guardada solo en el dispositivo (ADR-0033); EC-17 con p95 2,16 s |
| 13–15 | Equipo | GitHub Actions: un PR de defecto bloqueado (#12 a #14), la ejecución de «Entrega a staging» y «Revertir producción» | Ampliación B2: quality gate y Trivy en cada PR, staging automático con prueba de humo, promoción manual y reversión en 17 s (EC-18, ADR-0035, ADR-0036) |

# Mensajes clave {#sec:mensajes}

1. **Neutralidad verificable.** Ningún pago cambia el orden; los planes solo dan más espacio, y una prueba automatizada lo comprueba.
2. **Datos colaborativos confiables.** Cada precio muestra de dónde viene, qué tan reciente es y por qué se confía en él.
3. **Arquitectura que absorbió el cambio.** El módulo comercial entró por puertos sin rediseño, aunque modificó más archivos del núcleo de lo previsto, sobre todo en la PWA (AS2-E6).
4. **La ampliación como segunda medición.** La canasta modificó 7 archivos del núcleo (10,1 %) porque solo lee la proyección, y la entrega continua bloqueó los tres defectos inyectados.
5. **Lo que cambiaríamos.** Invalidar la caché en todas las réplicas y dar puntos de extensión a la PWA.

# Preguntas probables {#sec:preguntas}

Tabla: Preguntas probables y respuesta breve {#tab:preguntas}

| Pregunta | Respuesta breve |
|---|---|
| ¿Por qué un monolito modular y no microservicios? | Un equipo de dos personas y un dominio pequeño; los módulos y las reglas de dependencia dan la separación sin el costo operativo (ADR-0001). |
| ¿Cómo evitan los precios falsos? | Confianza por fuentes independientes, decaimiento temporal, detección de anomalías con desviación robusta y moderación (EC-03: 91,3 % de detección, 2,6 % de falsos positivos). |
| ¿Qué pasa si un comercio publica un precio distinto al de la comunidad? | El oficial pesa 0,70; si la comunidad lo contradice después, se marca el conflicto con advertencia (ADR-0012). |
| ¿Cobran a los comercios por aparecer primero? | No. Ver EC-06 y RN-C06; la prueba de invariancia del orden lo verifica. |
| ¿Por qué no se usó Wompi real? | Wompi entrega llaves solo a negocios registrados; la demostración usa una pasarela compatible con su API (ADR-0032). |
| ¿Por qué la canasta no se guarda en el servidor? | Para no crear un registro de los hábitos de compra de cada persona (perfilamiento, Ley 1581); se guarda en el dispositivo y funciona con o sin cuenta (ADR-0033). |
| ¿Cómo se revierte un despliegue defectuoso? | Con el flujo «Revertir producción», que vuelve a la versión anterior con las imágenes ya cargadas en la máquina: 17 s. La base de datos no se revierte, por eso las migraciones son solo aditivas (ADR-0035). |
| ¿Cumplieron EC-05? | Sin rediseño estructural sí; el umbral de archivos no: 22 archivos del núcleo (32 %) frente a 13 previstos. Se explica y se propone la mejora. |
