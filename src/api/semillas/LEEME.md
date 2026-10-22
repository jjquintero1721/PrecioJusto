# Datos semilla

| Archivo / origen | Tipo de dato | Licencia / atribución |
|---|---|---|
| `sipsa_armenia_mercar.csv` | **Datos reales**: precios **mayoristas** por kg de la central Mercar (Armenia) extraídos de los anexos diarios del SIPSA (13, 15, 19 y 20 de octubre de 2026) con `tools/src/sipsa-a-csv.ts` | Fuente: Departamento Administrativo Nacional de Estadística (DANE), SIPSA — www.dane.gov.co. Uso conforme a los términos y condiciones del DANE. Se usan solo como **referencia** (banda de anomalías y dato informativo), nunca como precio de una tienda (ADR-0015). |
| `src/semillas/sembrar.ts` (catálogo, establecimientos, cuentas y reportes) | **Datos sintéticos** generados con semilla fija | Elaboración propia. Los establecimientos y cuentas son ficticios; los barrios son reales. Todos los reportes llevan `origen = 'sintetico'` y la interfaz los rotula «dato de demostración». |

Las credenciales de las cuentas de demostración se definen en `.env.example` (`SEMILLA_CONTRASENA_DEMO`).
