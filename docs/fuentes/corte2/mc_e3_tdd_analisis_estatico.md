---
titulo: Informe de TDD y análisis estático
subtitulo: Ciclo prueba–código–refactorización en las reglas de negocio, cobertura, análisis estático y tratamiento de hallazgos
codigo: MC-E3
asignatura: Modelos de Calidad
corte: "2"
version: "1.0"
fecha: 2026-10-21
salida: entregables/corte2/calidad/MC_E3_Informe_TDD_Analisis_Estatico.docx
historial:
  - version: "1.0"
    fecha: 2026-10-21
    descripcion: Entrega del corte 2.
---

# Introducción

Este informe presenta la evidencia del desarrollo guiado por pruebas (TDD) de las reglas de negocio del núcleo, la cobertura alcanzada, los resultados del análisis estático y las acciones tomadas sobre los hallazgos. Corresponde al entregable 3 de Modelos de Calidad (corte 2) y verifica las métricas MP-09, MP-15, MP-16, MP-17 y MP-18 del plan de calidad (MC-E1). Sigue lo que pide la guía: la evidencia del ciclo prueba–código–refactorización (@sec:tdd), la cobertura (@sec:cobertura), los resultados del análisis estático (@sec:estatico) y las acciones sobre los hallazgos críticos (@sec:incidencias).

Todas las cifras de este documento son **mediciones reales** obtenidas sobre el repositorio el 21 de octubre de 2026; los archivos de evidencia están en `docs/evidencias/`.

Tabla: Entorno de medición {#tab:entorno}

| Elemento | Valor |
|---|---|
| Sistema operativo | Windows 11 (desarrollo); Linux en contenedores para PostgreSQL/PostGIS y SonarQube |
| Entorno de ejecución | Node.js 26.5 (local) y 24.22 (imágenes); TypeScript 5.9.3 |
| Pruebas | Vitest 5.0.5, Testcontainers 12 con `postgis/postgis:16-3.4-alpine`, Playwright 1.64 (Edge) |
| Análisis estático | `tsc --strict`, ESLint 10 + typescript-eslint 8.72 + eslint-plugin-security 4.2, dependency-cruiser 18.7, SonarQube Community 26.10 (SonarScanner CLI), `pnpm audit` |

# Desarrollo guiado por pruebas {#sec:tdd}

## Método

Cada regla de negocio del paquete de dominio (`src/domain`) se desarrolló con el ciclo de Beck [1]:

1. **Rojo** — se escribe la especificación ejecutable (`*.spec.ts`), se ejecuta y se confirma que falla; commit `test(domain): … (rojo)` con la salida de la ejecución en `docs/evidencias/tdd/NN-*-rojo.txt`.
2. **Verde** — la implementación mínima que hace pasar las pruebas; commit `feat(domain): … (verde)` con la salida en `*-verde.txt`.
3. **Refactorización** — mejora del diseño sin cambiar el comportamiento (constantes con nombre, eliminación de duplicación, separación de responsabilidades), verificada con las mismas pruebas; commit `refactor(domain): …`.

El paquete de dominio es TypeScript puro, sin dependencias de infraestructura (regla verificada por dependency-cruiser), lo que permite ejecutar cada ciclo en menos de un segundo.

## Evidencia en el historial de Git

Tabla: Ciclos de TDD registrados en el historial (commits rojo → verde → refactorización) {#tab:ciclos}

| Regla | Pruebas | Rojo | Verde | Refactorización | Mejora del refactor |
|---|:---:|:---:|:---:|:---:|---|
| RN-01 Normalización por unidad | PU-NOR-01..08 | `45fedb0` | `07528d1` | `8ebef2f` | Tabla única de unidades (dimensión y factor) en lugar de `switch` repetidos |
| RN-03 Vigencia por categoría | PU-VIG-01..05 | `c00b2e9` | `f26159b` | `86793f3` | Política de vigencia como tabla y constantes con nombre |
| RN-04/05/06/08 Confianza | PU-CNF-01..12 | `7fc5df3` | `3a707e9` | `60212a4` | Parámetros con nombre; funciones de agrupación, combinación y estado |
| RN-07 Anomalías | PU-ANO-01..06 | `bdc81c8` | `f18bcd1` | `bd949d8` | Mediana compartida; parámetros del detector con nombre |
| RN-02 Coincidencia de productos | PU-CAT-01..05 | `71bd365` | `eb16674` | `94a56a9` | Palabras vacías y umbral de duplicados con nombre |
| RN-10/11 Geografía | PU-GEO-01, PU-DUP-01..02, PU-CER-01..02 | `c0d3600` | `acd7a44` | `9db463c` | Parámetros geográficos con nombre; clasificación de precisión separada |
| RN-12 Orden neutral | PU-ORD-01..06 | `32d6511` | `adf728b` | `46e64c4` | Estrategias de orden por criterio y desempate total explícito |
| Modelo de confianza v2 (ADR-0023) | PU-ANO-07..08, PU-CNF-13..15 | `32ba740` | `64cd78f` | `f054bc7` | Regla de publicación del grupo separada y documentada |

Las 8 reglas tienen su commit de prueba antes del de implementación (**100 %**).

## Pruebas que protegen propiedades del dominio

Además de casos con valores concretos, algunas pruebas verifican **propiedades**: la invariancia del orden de la comparación ante atributos comerciales (perfil de comercio, promociones, reputación) y su independencia del orden de entrada en 20 permutaciones (PU-ORD-04 y PU-ORD-05, escenario EC-06); y la independencia de fuentes, según la cual tres reportes de una misma fuente valen como uno (PU-CNF-06, RN-08).

## La evaluación de EC-03 llevó a un segundo ciclo

El modelo de confianza inicial pasó todas sus pruebas unitarias, pero la evaluación con un conjunto sintético etiquetado (PA-ANO-01) mostró que **no cumplía EC-03**: detección del 85,9 % (meta ≥ 90 %) y 80 de 160 ataques de grupo impuestos como «vigentes». Se escribieron primero las pruebas de las tres reglas nuevas (rojo, `32ba740`), luego su implementación (`64cd78f`) y su refactorización (`f054bc7`). El modelo v2 alcanzó 91,3 % de detección, 2,6 % de falsos positivos y 0 ataques impuestos (ADR-0023). La lección para el proceso es que las pruebas unitarias verifican que el código hace lo que el diseño dice, pero no que el diseño sea suficiente: para eso hace falta una evaluación con datos representativos.

# Cobertura {#sec:cobertura}

Tabla: Cobertura medida con @vitest/coverage-v8 {#tab:cobertura}

| Paquete | Pruebas | Sentencias | Ramas | Funciones | Líneas | Umbral (MP-16) | Resultado |
|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| Dominio (`src/domain`) | 52 | 98,5 % | 95,3 % | 98,6 % | **99,4 %** | ≥ 90 % | Cumple |
| API (`src/api`) | 24 (8 unitarias + 16 de integración) | 78,3 % | 62,9 % | 79,2 % | **83,0 %** | ≥ 70 % global | Cumple |
| Global (SonarQube, dominio + API) | — | — | — | — | **80,5 %** | ≥ 70 % | Cumple |

![Cobertura de pruebas por paquete {#fig:cobertura} | Fuente: Elaboración propia a partir de docs/evidencias/cobertura-*.json y SonarQube.](../../diagramas/render/c2-cobertura.png)

La cobertura de ramas de la API (62,9 %) es la más baja: corresponde principalmente a ramas de error de la moderación (fusión de establecimientos y suspensión de cuentas) y de la renovación de sesión, que aún no tienen prueba de integración. Quedan como acción de mejora para el corte 3.

Las pruebas de integración se ejecutan contra **PostgreSQL 16 + PostGIS real** en un contenedor efímero, y validan las respuestas contra los esquemas del contrato (pruebas de contrato). Entre ellas, PA-PRV-01 audita que, tras consultas con ubicación, no quede ninguna coordenada de usuario en las tablas ni en la bitácora (EC-09).

# Análisis estático {#sec:estatico}

## Herramientas y justificación

Se usaron cinco herramientas complementarias, todas ejecutadas de verdad sobre el código:

Tabla: Herramientas de análisis estático {#tab:herramientas}

| Herramienta | Qué detecta | Por qué |
|---|---|---|
| `tsc --strict` | Errores de tipos, nulos no controlados (`noUncheckedIndexedAccess`) | Primera barrera; obligatoria en CI |
| ESLint + typescript-eslint (reglas con información de tipos) + eslint-plugin-security | Promesas sin manejar, uso inseguro de `any`, patrones inseguros | Reglas específicas de TypeScript y de seguridad para Node |
| dependency-cruiser | Violaciones de los límites del monolito modular | Verifica la arquitectura (ADR-0001, ADR-0006) y protege EC-05 |
| SonarQube Community 26.10 | Bugs, vulnerabilidades, *security hotspots*, olores, duplicación, deuda técnica, cobertura | Herramienta sugerida por la guía; vista integrada de la calidad |
| `pnpm audit` | Vulnerabilidades conocidas en dependencias | Seguridad de la cadena de suministro |

## Resultados iniciales y finales

Tabla: Hallazgos del análisis estático antes y después de las acciones {#tab:hallazgos}

| Herramienta | Hallazgo | Inicial | Final | Acción |
|---|---|:---:|:---:|---|
| ESLint | `no-misused-promises` (promesas sin manejar en manejadores de eventos) | 17 | 0 | Corregido: `void` explícito y manejo de errores |
| ESLint | `no-unsafe-*` (valores `any`) | 8 | 0 | Corregido: tipado de variables de entorno de Vite y de respuestas |
| ESLint | `no-unnecessary-type-assertion` | 3 | 0 | Corregido |
| ESLint (seguridad) | `detect-object-injection` | 13 | 0 | Analizado: falsos positivos (claves restringidas por tipos); regla desactivada con justificación en la configuración |
| ESLint (seguridad) | `detect-non-literal-fs-filename` | 2 | 0 | Analizado: rutas fijas derivadas de `__dirname`; supresión puntual justificada |
| SonarQube | Bug crítico S2871 (`sort()` de números sin comparador) | 1 | 0 | Corregido |
| SonarQube | Olor S8786 (expresión regular con retroceso superlineal) | 1 | 0 | Corregido: reemplazada por operaciones de cadena |
| SonarQube | Olor S9379 (`autoFocus` inaccesible) | 1 | 0 | Corregido: se prioriza la accesibilidad (EC-13) |
| `pnpm audit` | Vulnerabilidades altas en fastify < 5.12.5 (4 altas, 3 moderadas) | 7 | 0 | Corregido: actualización a 5.12.7 en todo el *workspace* (INC-02) |
| dependency-cruiser | Violaciones de límites entre módulos | 0 | 0 | — (la regla sí detecta una violación provocada a propósito) |

![Hallazgos del análisis estático: inicial y tras las acciones {#fig:estatico} | Fuente: docs/evidencias/eslint-*.txt, sonarqube-*.json y auditoria-dependencias.txt.](../../diagramas/render/c2-analisis-estatico.png)

Tabla: Métricas finales de SonarQube (puerta de calidad aprobada) {#tab:sonar}

| Métrica | Valor | Umbral (MC-E1) |
|---|:---:|:---:|
| Bugs / vulnerabilidades / *security hotspots* | 0 / 0 / 0 | 0 críticos (MP-15) |
| Olores de código | 0 | — |
| Calificaciones de fiabilidad, seguridad y mantenibilidad | A / A / A | A (MP-18) |
| Deuda técnica (índice SQALE) | 0 min | — |
| Duplicación | 0,0 % | < 3 % (MP-18) |
| Líneas de código analizadas | 3 992 | — |
| Cobertura | 80,5 % | ≥ 70 % (MP-16) |

# Acciones sobre los hallazgos: registro de incidencias {#sec:incidencias}

Tabla: Incidencias detectadas y su tratamiento {#tab:incidencias}

| Id. | Origen | Descripción | Severidad | Tratamiento | Estado |
|:---:|---|---|:---:|---|:---:|
| INC-01 | Pruebas del dominio | Un cambio de estilo dejó 3 pruebas en rojo: un reemplazo automático eliminó las barras invertidas de una expresión regular. El commit se encadenó a la salida del comando sin comprobar su código de error | Alta | Corregido en `1005a5f` con la clase Unicode `\p{Diacritic}`; desde entonces cada commit exige código de salida 0 de las pruebas | Cerrada |
| INC-02 | `pnpm audit` | fastify 5.11.3 con avisos de severidad alta (evasión de validación y de autenticación por URL malformada) | Alta | Actualización a 5.12.7 (`28457cf`) y regresión completa en verde | Cerrada |
| INC-03 | Evaluación PA-ANO-01 | El modelo de confianza v1 no cumplía EC-03 (detección 85,9 %; 80/160 ataques impuestos) | Crítica | ADR-0023 (modelo v2) con TDD; nueva evaluación: cumple | Cerrada |
| INC-04 | Pruebas de sistema | Dos controles con el mismo nombre accesible («Ingresar», «Registrar precio») en la navegación y en el formulario | Media | Pestañas renombradas («Cuenta», «Registrar») | Cerrada |
| INC-05 | SonarQube | Bug de orden numérico, expresión regular costosa y `autoFocus` inaccesible | Alta | Corregidos (@tab:hallazgos) | Cerrada |

# Referencias {-}

1. K. Beck, *Test-Driven Development: By Example*. Boston, MA, EE. UU.: Addison-Wesley, 2003.
2. ISO/IEC 25010:2023, *Systems and software engineering — SQuaRE — Product quality model*. Ginebra, Suiza: ISO, 2023.
3. SonarSource, «SonarQube Community Build documentation». [En línea]. Disponible: https://docs.sonarsource.com/sonarqube-community-build/ [Consultado: 21-oct-2026].
4. typescript-eslint, «Typed linting». [En línea]. Disponible: https://typescript-eslint.io/getting-started/typed-linting/ [Consultado: 21-oct-2026].
