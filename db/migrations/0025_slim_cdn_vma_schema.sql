-- Slim down CDN VMA tables from 119 columns to 46 clean columns while preserving all stored rows.

-- 1. cdn_vma_arrivals: 48 -> 20 columns
ALTER TABLE cdn_vma_arrivals
 ADD COLUMN via_shifting boolean NOT NULL DEFAULT false,
 ADD COLUMN harbour_code text,
 ADD COLUMN wharf_code text,
 ADD COLUMN berth_name text;

UPDATE cdn_vma_arrivals
SET via_shifting = (is_cdn_berth AND NOT is_cdn_direct),
    harbour_code = COALESCE(effective_harbour_code, port_harbour_code),
    wharf_code = COALESCE(effective_wharf_code, port_wharf_code),
    berth_name = COALESCE(effective_berth_name, anchoring_port_wharf_name),
    cdn_berth_code = COALESCE(effective_cdn_berth_code, cdn_berth_code);

ALTER TABLE cdn_vma_arrivals RENAME COLUMN time_of_arrival TO arrived_at;

DROP INDEX IF EXISTS cdn_vma_arrivals_harbour_date_idx;

ALTER TABLE cdn_vma_arrivals
 DROP COLUMN time_of_departure,
 DROP COLUMN raw_time_of_arrival,
 DROP COLUMN notice_ship_type,
 DROP COLUMN call_sign,
 DROP COLUMN registry_number,
 DROP COLUMN flag_name,
 DROP COLUMN vr_code,
 DROP COLUMN route_level_code,
 DROP COLUMN arrival_port_code,
 DROP COLUMN port_region_code,
 DROP COLUMN port_harbour_code,
 DROP COLUMN port_wharf_code,
 DROP COLUMN anchoring_port_wharf_name,
 DROP COLUMN channel_code,
 DROP COLUMN channel_name,
 DROP COLUMN init_from,
 DROP COLUMN is_cdn_direct,
 DROP COLUMN effective_harbour_code,
 DROP COLUMN effective_wharf_code,
 DROP COLUMN effective_berth_name,
 DROP COLUMN effective_cdn_berth_code,
 DROP COLUMN nt,
 DROP COLUMN breadth,
 DROP COLUMN max_draft,
 DROP COLUMN shown_draft_f,
 DROP COLUMN shown_draft_a,
 DROP COLUMN clearance_height,
 DROP COLUMN power,
 DROP COLUMN unit_power,
 DROP COLUMN ship_agency_code,
 DROP COLUMN pilot_names,
 DROP COLUMN tugboat_names,
 DROP COLUMN source_url;

CREATE INDEX cdn_vma_arrivals_harbour_date_idx ON cdn_vma_arrivals(harbour_code, plan_date);

-- 2. cdn_vma_shiftings: 38 -> 13 columns
ALTER TABLE cdn_vma_shiftings
 DROP COLUMN raw_shifting_date,
 DROP COLUMN imo_number,
 DROP COLUMN call_sign,
 DROP COLUMN registry_number,
 DROP COLUMN flag_code,
 DROP COLUMN flag_name,
 DROP COLUMN vr_code,
 DROP COLUMN from_wharf_code,
 DROP COLUMN from_label,
 DROP COLUMN to_harbour_name,
 DROP COLUMN to_label,
 DROP COLUMN channel_code,
 DROP COLUMN channel_name,
 DROP COLUMN dwt,
 DROP COLUMN gt,
 DROP COLUMN nt,
 DROP COLUMN loa,
 DROP COLUMN max_draft,
 DROP COLUMN shown_draft_f,
 DROP COLUMN shown_draft_a,
 DROP COLUMN ship_agency_name,
 DROP COLUMN tax_code_agency,
 DROP COLUMN pilot_names,
 DROP COLUMN tugboat_names,
 DROP COLUMN payload,
 DROP COLUMN first_seen_at;

-- 3. cdn_vma_cargos: 33 -> 13 columns
ALTER TABLE cdn_vma_cargos
 DROP COLUMN itinerary_schedule_id,
 DROP COLUMN schedule_anchorage_id,
 DROP COLUMN document_name,
 DROP COLUMN document_year,
 DROP COLUMN sequence_no,
 DROP COLUMN notice_ship_type,
 DROP COLUMN time_of_arrival,
 DROP COLUMN time_of_departure,
 DROP COLUMN port_region_code,
 DROP COLUMN port_harbour_name,
 DROP COLUMN port_wharf_code,
 DROP COLUMN port_wharf_name,
 DROP COLUMN cargo_category,
 DROP COLUMN cargo_type,
 DROP COLUMN cargo_code,
 DROP COLUMN cont_quantity,
 DROP COLUMN teus_quantity,
 DROP COLUMN danger_cargo,
 DROP COLUMN modified_at,
 DROP COLUMN payload,
 DROP COLUMN first_seen_at;
