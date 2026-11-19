# ADR-0035: Entrega continua a staging en la misma máquina, promoción manual y reversión por versión

- **Estado:** Aceptado
- **Fecha:** 2026-11-19
- **Escenarios relacionados:** EC-18 (EC-12 del anexo 1), EC-04
- **ADR relacionados:** ADR-0017, ADR-0036

### Contexto y problema

El anexo 1 (opción B2) pide automatizar el camino desde un cambio en el repositorio hasta un entorno de staging, con una prueba de humo, promoción manual a producción, un procedimiento documentado de reversión y secretos fuera del repositorio. Hoy la integración continua valida cada cambio, pero el despliegue en Azure (ADR-0017) es manual: se copia el código a la máquina y se construyen las imágenes allí.

Fuerzas: EC-18 exige que un cambio válido llegue a staging en ≤ 15 min sin pasos manuales; el crédito de Azure for Students es limitado; la máquina tiene 2 vCPU y 4 GB; staging debe poder reconstruirse desde cero.

### Alternativas consideradas

| Alternativa | Ventajas | Desventajas |
|---|---|---|
| 1. Una segunda máquina virtual para staging | Aislamiento total de producción | Duplica el costo; dos máquinas que mantener |
| 2. **Staging como un segundo proyecto de Docker Compose en la misma máquina**, con su propia base y sus propios puertos, sin exposición pública | Sin costo adicional; mismo `compose.yaml`, misma imagen que irá a producción | Comparte CPU y memoria con producción; una carga pesada en staging puede afectar producción |
| 3. Construir las imágenes en la máquina en cada despliegue | No necesita transferir imágenes | Unos 7 min de CPU de la máquina de producción por cambio; la imagen de producción no sería la misma que se probó |
| 4. **Construir las imágenes una vez en GitHub Actions, etiquetadas con el commit**, y transferirlas a la máquina | La imagen escaneada y probada es exactamente la que se promueve; no consume CPU de la máquina | Transferencia de unos 250 MB por cambio |
| 5. Kubernetes con despliegue *blue-green* | Reversión instantánea | Descartado en ADR-0017 por costo y complejidad; queda como extensión no abordada |

### Decisión

- Se adoptan las **alternativas 2 y 4**. El flujo `.github/workflows/entrega.yml` se ejecuta en cada cambio integrado a `main`, después de las puertas de calidad (ADR-0036):
  1. Construye las imágenes `preciojusto-api:<commit>` y `preciojusto-web:<commit>`.
  2. Las escanea con Trivy y verifica el *quality gate* (ADR-0036).
  3. Las transfiere a la máquina por SSH, las carga y levanta el proyecto `pj-staging` con `VERSION=<commit>`.
  4. Ejecuta la prueba de humo con k6 contra staging desde la propia máquina.
  5. Si todo pasa, registra el commit como candidato a producción.
- **Staging** escucha solo en `127.0.0.1` (no se expone a internet), usa su propia base con datos de demostración y una sola réplica de la API para limitar el consumo de memoria. Si no existe, el primer despliegue lo crea, junto con sus secretos aleatorios.
- **Promoción a producción:** manual, con el flujo `promover.yml` (*workflow_dispatch*), que recibe el commit candidato, levanta el proyecto de producción con esa versión, ejecuta la misma prueba de humo por HTTPS y guarda la versión anterior.
- **Reversión:** el flujo `revertir.yml` vuelve a levantar producción con la versión anterior registrada. Las imágenes de las versiones recientes permanecen en la máquina, de modo que la reversión no construye ni transfiere nada. La base de datos no se revierte: las migraciones deben ser compatibles hacia atrás (solo aditivas).
- **Secretos:** la llave SSH de despliegue y el *host* viven en los secretos de GitHub Actions; las contraseñas y llaves de la aplicación, solo en los archivos `.env` de la máquina.

### Consecuencias

- **Positivas:** ningún paso manual entre un cambio integrado y staging; la reversión toma lo que tarda en reiniciarse un proyecto de Compose; costo adicional nulo.
- **Negativas:** staging y producción comparten la máquina (riesgo aceptado: staging solo recibe la prueba de humo); la reversión no deshace migraciones de base de datos; GitHub Actions necesita acceso SSH a la máquina (llave dedicada, sin contraseña, solo para el usuario de despliegue).

### Verificación

- EC-18: medir el tiempo desde la integración a `main` hasta la prueba de humo aprobada en staging (≤ 15 min).
- Reversión: medir el tiempo de `revertir.yml` hasta que producción responde con la versión anterior.
