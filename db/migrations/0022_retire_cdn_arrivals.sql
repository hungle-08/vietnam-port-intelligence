-- Retire the Da Nang / Tien Sa container arrivals feature and drop its tables/view.
DROP VIEW IF EXISTS cdn_monthly_arrival_stats;
DROP TABLE IF EXISTS cdn_arrivals;
DROP TABLE IF EXISTS cdn_vessels;
DROP TABLE IF EXISTS cdn_source_queue;
DROP TABLE IF EXISTS cdn_sync_config;
DROP TABLE IF EXISTS cdn_dwt_lookups;
