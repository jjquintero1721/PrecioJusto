-- PA-DAT-01: métricas de calidad de datos (ISO/IEC 25012) medibles sobre la base (MC-E2, tabla de RCD).
-- Ejecución: docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -A -F ";" -f -' < tests/datos/rcd.sql
-- Se mide sobre los datos semilla recién cargados (docker compose run --rm semillas node dist/semillas/sembrar.js --reiniciar).

WITH vigentes AS (
  SELECT pv.*, c.tipo_vigencia,
         EXTRACT(EPOCH FROM (now() - pv.observado_en)) / 86400 AS edad_dias
  FROM precio_vigente pv
  JOIN producto p ON p.id = pv.producto_id
  JOIN categoria c ON c.id = p.categoria_id
)
SELECT 'RCD-03' AS id, 'Precios no confiables (anómalos o confianza < 0,3) mostrados como vigentes' AS metrica,
       count(*) FILTER (WHERE estado = 'vigente' AND (confianza < 0.3 OR reporte_id IN (SELECT id FROM reporte_precio WHERE anomalo))) AS numerador,
       count(*) FILTER (WHERE confianza < 0.3 OR reporte_id IN (SELECT id FROM reporte_precio WHERE anomalo)) AS denominador
FROM vigentes
UNION ALL
SELECT 'RCD-04', 'Precios vigentes dentro de su vida media',
       count(*) FILTER (WHERE estado = 'vigente' AND edad_dias <= CASE tipo_vigencia WHEN 'fresco' THEN 3 ELSE 10 END),
       count(*) FILTER (WHERE estado = 'vigente')
FROM vigentes
UNION ALL
SELECT 'RCD-08', 'Presentaciones duplicadas (mismo producto, cantidad, unidad y empaque)',
       COALESCE(sum(n - 1), 0), (SELECT count(*) FROM presentacion)
FROM (SELECT count(*) AS n FROM presentacion GROUP BY producto_id, cantidad, unidad, unidades_por_empaque HAVING count(*) > 1) d
UNION ALL
SELECT 'RCD-09', 'Reportes con presentación, establecimiento, valor y fecha',
       count(*) FILTER (WHERE presentacion_id IS NOT NULL AND establecimiento_id IS NOT NULL AND valor_cop > 0 AND observado_en IS NOT NULL),
       count(*)
FROM reporte_precio
UNION ALL
SELECT 'RCD-10', 'Presentaciones con al menos 3 establecimientos con precio vigente',
       (SELECT count(*) FROM (SELECT presentacion_id FROM precio_vigente WHERE estado = 'vigente' GROUP BY presentacion_id HAVING count(*) >= 3) x),
       (SELECT count(*) FROM presentacion)
UNION ALL
SELECT 'RCD-11', 'Precios publicados con origen y fuente registrados',
       count(*) FILTER (WHERE pv.origen IS NOT NULL AND (r.fuente IS NOT NULL OR pv.origen = 'oficial')),
       count(*)
FROM precio_vigente pv LEFT JOIN reporte_precio r ON r.id = pv.reporte_id
UNION ALL
SELECT 'RCD-12', 'Casos de moderación resueltos con registro de auditoría',
       count(*) FILTER (WHERE EXISTS (SELECT 1 FROM auditoria a WHERE a.objeto_id = c.objeto_id OR a.objeto_id = c.id)),
       count(*)
FROM caso_moderacion c WHERE c.estado <> 'abierto'
UNION ALL
SELECT 'RCD-13', 'Columnas de coordenadas en tablas de personas (usuario, consentimiento, reputación, reportes, votos)',
       count(*), 0
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN ('usuario', 'consentimiento', 'reputacion', 'reporte_precio', 'voto_precio', 'solicitud_correccion', 'auditoria')
  AND column_name ~ '(lat|lon|ubicacion|coordenad|geo)';
