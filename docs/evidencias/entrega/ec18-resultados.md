# EC-18 (EC-12 del anexo 1): entrega continua con controles de calidad

Mediciones del 2026-11-19 en GitHub Actions y en la máquina virtual de Azure (Standard_B2als_v2, North Central US).

## Cambios defectuosos bloqueados (3 de 3)

| Pull request | Defecto inyectado | Control que lo bloqueó | Evidencia |
|---|---|---|---|
| #12 | Prueba unitaria de la canasta con un valor esperado incorrecto | Pruebas (job «Tipos, lint, arquitectura y pruebas»); el escaneo y el quality gate ni siquiera se ejecutaron | `AssertionError: expected 33201 to be 33200` |
| #13 | Imagen web con una versión antigua de Caddy (2.7.4) y sin parches del sistema base | Trivy (job «Construcción y escaneo de imágenes») | 6 vulnerabilidades ALTAS con corrección disponible |
| #14 | Código con subexpresiones idénticas (`xs.length > 0 && xs.length > 0`) | Quality gate de SonarQube | `QUALITY GATE STATUS: FAILED` |

Ninguno se integró a `main`; los tres pull requests se cerraron sin fusionar. Detalle en `ec18-defectos-bloqueados.txt`.

## Cambio válido hasta staging

| Momento | Hora (UTC) |
|---|---|
| Integración a `main` (fusión del PR #15) | 17:49:23 |
| CI en `main` aprobado | 17:54:19 |
| Entrega: construcción, Trivy, transferencia, despliegue y prueba de humo | 17:54:23 → 17:56:30 |
| **Tiempo total hasta staging con la prueba de humo aprobada** | **7 min 7 s** (meta ≤ 15 min, sin pasos manuales) |

Pasos de la entrega: construcción de imágenes con caché 10 s, Trivy 26 s, transferencia 10 s, despliegue 17 s, prueba de humo 35 s.

El primer intento de entrega (commit `d37a524`) falló en el último paso del script de despliegue: al registrar las versiones, `cat` de un archivo que aún no existía hizo fallar el script con `pipefail`. Staging quedó arriba, pero la prueba de humo no se ejecutó y la versión no quedó como candidata. Se corrigió en el PR #15 (registrado como incidencia).

## Promoción manual y reversión

| Acción | Flujo | Despliegue | Prueba de humo | Total del flujo |
|---|---|---|---|---|
| Promover `d37a524` | `promover.yml` | 16 s | 22 s | 45 s |
| Promover `67a6d38` | `promover.yml` | 16 s | 22 s | 47 s |
| Revertir a `d37a524` | `revertir.yml` | **17 s** | 23 s | 47 s (meta ≤ 5 min) |

La reversión no construye ni transfiere imágenes: usa las que ya están en la máquina. Después de las pruebas, producción se volvió a promover a `67a6d38`.

## Resultado

| Medida | Meta | Resultado | Estado |
|---|---|---|---|
| Cambios defectuosos bloqueados | 100 % | 3 de 3 | Cumple |
| Cambio válido hasta staging, sin pasos manuales | ≤ 15 min | 7 min 7 s | Cumple |
| Reversión de producción | ≤ 5 min | 17 s de despliegue, 47 s con la prueba de humo | Cumple |
