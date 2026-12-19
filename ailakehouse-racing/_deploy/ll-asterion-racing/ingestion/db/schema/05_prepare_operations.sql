MERGE INTO requirement_source target
USING (SELECT requirement_id, document_id FROM design_requirement) source
ON (target.requirement_id = source.requirement_id AND target.document_id = source.document_id)
WHEN NOT MATCHED THEN INSERT (requirement_id, document_id)
VALUES (source.requirement_id, source.document_id)
/
UPDATE thermal_notice SET embedding = VECTOR_EMBEDDING(ALL_MINILM_L12_V2 USING (title || ' ' || detail) AS DATA)
/
MERGE INTO readiness_zone target
USING (
  SELECT s.site_id, s.site_name || ' planning area' AS zone_name,
         SDO_GEOMETRY(2003, 4326, NULL, SDO_ELEM_INFO_ARRAY(1, 1003, 1),
           SDO_ORDINATE_ARRAY(
             s.longitude - 0.025, s.latitude - 0.018,
             s.longitude + 0.025, s.latitude - 0.018,
             s.longitude + 0.025, s.latitude + 0.018,
             s.longitude - 0.025, s.latitude + 0.018,
             s.longitude - 0.025, s.latitude - 0.018
           )) AS boundary
  FROM readiness_site s
) source
ON (source.site_id = target.zone_id)
WHEN NOT MATCHED THEN INSERT (zone_id, site_id, zone_name, boundary)
VALUES (source.site_id, source.site_id, source.zone_name, source.boundary)
/
