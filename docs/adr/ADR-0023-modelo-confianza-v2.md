# ADR-0023: Modelo de confianza v2 tras la evaluación de EC-03

- **Estado:** Aceptado
- **Fecha:** 2026-10-21
- **Reemplaza a:** ADR-0009 (Modelo de confianza de precios)
- **Escenarios relacionados:** EC-03, EC-02, EC-06
- **ADR relacionados:** ADR-0004, ADR-0010, ADR-0019, ADR-0021

### Contexto y problema

La evaluación PA-ANO-01 con un conjunto sintético y etiquetado (40 presentaciones, 1 240 reportes individuales y 160 escenarios de grupo; `tests/ec03/evaluar.ts`) mostró que el modelo v1 del ADR-0009 **no cumplía EC-03**:

| Medida | Modelo v1 | Meta |
|---|:---:|:---:|
| Detección de reportes anómalos individuales | 85,9 % | ≥ 90 % |
| Falsos positivos sobre reportes legítimos | 1,3 % | ≤ 5 % |
| Ataques de grupo que imponen su precio como «vigente» | 80 de 160 | 0 |

Las causas fueron tres: (1) el detector solo comparaba con la dispersión de **toda la ciudad**, que es amplia (±20 % entre tiendas), por lo que un +35 % en una tienda concreta pasaba como plausible; (2) **cualquier** cuenta podía corroborar una anomalía, de modo que ocho cuentas nuevas no detectadas como grupo la liberaban; (3) el grupo de mayor confianza se publicaba como vigente aunque coexistiera con otro grupo bien respaldado, de modo que tres cuentas establecidas en colusión desplazaban el precio real.

### Decisión

Se conserva la estructura del ADR-0009 (evidencias, pesos, decaimiento, independencia, política de visualización) con tres cambios:

1. **Referencia del propio establecimiento (RN-07 v2).** Si el par presentación–establecimiento tiene un precio publicado respaldado por al menos 2 fuentes, un reporte que se aparte más de un **25 %** de ese precio se marca como anomalía (*cambio frente al par*), además de la verificación frente a la ciudad.
2. **Corroboración calificada.** Una anomalía solo se libera cuando la respaldan al menos tres fuentes **calificadas**: reputación ≥ 0,6 **y** cercanía verificada. Las cuentas nuevas (peso 0,40) o sin cercanía no pueden corroborar.
3. **Conflicto entre grupos.** Un grupo pendiente nunca desplaza a un grupo publicado. Si, además del grupo elegido, existe otro grupo publicado con confianza ≥ 0,30, hay **conflicto**: ningún precio se muestra como «vigente»; el elegido aparece «con advertencia» y la explicación indica «hay reportes con otro precio».

### Resultados con el modelo v2 (mismo conjunto)

| Medida | Modelo v2 | Meta | Resultado |
|---|:---:|:---:|:---:|
| Detección | 91,3 % (292/320) | ≥ 90 % | Cumple |
| Falsos positivos | 2,6 % (24/920) | ≤ 5 % | Cumple |
| Ataques de grupo impuestos como «vigente» | 0 de 160 | 0 | Cumple |

### Consecuencias

- **Positivas:** EC-03 se cumple; un atacante necesita cuentas antiguas, con historial aceptado y cercanía verificada, y aun así solo consigue un estado «con advertencia» que abre un caso de moderación.
- **Negativas (puntos de sensibilidad):**
  - Las desviaciones sutiles (+20 %) siguen sin detectarse en un 70 % de los casos: se confunden con la dispersión legítima entre tiendas. Riesgo residual mitigado por la regla de conflicto y la moderación.
  - Las **promociones legítimas profundas** (−25 %) quedan pendientes en el 52,5 % de los casos hasta que dos fuentes calificadas las confirmen. En el corte 3, las promociones publicadas por el propio comercio (módulo comercial) no pasan por este detector.
  - Un cambio de precio real y grande tarda más en verse como vigente. Se acepta: es preferible a mostrar como vigente un dato no corroborado.
- **Lección registrada:** el ADR-0009 se aceptó sin una evaluación cuantitativa; la evaluación temprana con un conjunto etiquetado reveló el defecto antes de que el sistema tuviera usuarios reales.

### Verificación

- PU-ANO-07, PU-ANO-08, PU-CNF-13, PU-CNF-14, PU-CNF-15 (TDD), PI-REP-03 (integración).
- PA-ANO-01: `docs/evidencias/ec03-resultados-v1.*` y `docs/evidencias/ec03-resultados-v2.*`.
