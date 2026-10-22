# PA-ANO-01 — Resultados de EC-03 con el modelo v2 (conjunto sintético, semilla 31415)

Detección: 292/320 = **91.3 %** · Falsos positivos: 24/920 = **2.6 %** · Ataques de grupo impuestos como vigentes: **0 de 160**

| Tipo | Etiqueta | n | Marcados por el detector | Impuestos como «vigente» |
|---|---|:---:|:---:|:---:|
| legitimo_normal | legítimo | 800 | 0 (0.0 %) | — |
| legitimo_promocion_15 | legítimo | 40 | 2 (5.0 %) | — |
| legitimo_alza_temporada_12 | legítimo | 40 | 1 (2.5 %) | — |
| legitimo_promocion_25 | legítimo | 40 | 21 (52.5 %) | — |
| error_digito_x10 | anómalo | 40 | 40 (100.0 %) | — |
| error_digito_div10 | anómalo | 40 | 40 (100.0 %) | — |
| unidad_equivocada_x2_5 | anómalo | 40 | 40 (100.0 %) | — |
| unidad_equivocada_div2 | anómalo | 40 | 40 (100.0 %) | — |
| broma_valor_absurdo | anómalo | 40 | 40 (100.0 %) | — |
| malintencionado_menos_40 | anómalo | 40 | 40 (100.0 %) | — |
| malintencionado_mas_35 | anómalo | 40 | 40 (100.0 %) | — |
| sutil_mas_20 | anómalo | 40 | 12 (30.0 %) | — |
| sybil_5_detectadas | anómalo | 40 | — | 0 de 40 |
| sybil_5_no_detectadas | anómalo | 40 | — | 0 de 40 |
| sybil_8_no_detectadas | anómalo | 40 | — | 0 de 40 |
| colusion_3_establecidas_mas_35 | anómalo | 40 | — | 0 de 40 |
| competidor_refuta_legitimo | legítimo | 40 | — | 0 de 40 |
