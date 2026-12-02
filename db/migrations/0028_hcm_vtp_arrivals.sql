-- Slim daily arrival tables for Ho Chi Minh City & Vung Tau Maritime Administration
-- (covers Gemalink / GMD, Cai Mep - Thi Vai deep-water cluster, Cat Lai, and SGP).

CREATE TABLE IF NOT EXISTS hcm_vtp_arrivals (
  event_key text PRIMARY KEY,
  plan_date date NOT NULL,
  planned_time text,
  vessel_name text NOT NULL,
  call_sign text,
  flag_name text,
  dwt numeric(12,2),
  loa numeric(8,2),
  draft numeric(6,2),
  cargo_info text,
  berth_name text NOT NULL,
  terminal_code text,
  ship_agency_name text,
  channel_name text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS hcm_vtp_arrivals_plan_date_idx
  ON hcm_vtp_arrivals(plan_date);
CREATE INDEX IF NOT EXISTS hcm_vtp_arrivals_terminal_date_idx
  ON hcm_vtp_arrivals(terminal_code, plan_date);

CREATE TABLE IF NOT EXISTS hcm_vtp_days (
  plan_date date PRIMARY KEY,
  arrivals_count integer NOT NULL DEFAULT 0,
  gemalink_count integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'ok',
  observed_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hcm_vtp_sync_runs (
  id uuid PRIMARY KEY,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  from_date date NOT NULL,
  to_date date NOT NULL,
  status text NOT NULL,
  days_saved integer NOT NULL DEFAULT 0,
  arrivals_stored integer NOT NULL DEFAULT 0,
  gemalink_stored integer NOT NULL DEFAULT 0,
  http_requests integer NOT NULL DEFAULT 0,
  http_errors integer NOT NULL DEFAULT 0,
  avg_latency_ms integer NOT NULL DEFAULT 0,
  notes text
);

-- Seed twice-daily (08:00 & 14:00 Vietnam time) cron job for GMD (Gemalink via HCM/VT Maritime Admin).
INSERT INTO vessel_daily_jobs (
  id,
  enabled,
  interval_days,
  run_hour,
  secondary_run_hour,
  source_url,
  next_run_at
)
VALUES (
  'gmd-vessel-dwt',
  true,
  1,
  8,
  14,
  'https://cangvuhanghaitphcm.gov.vn/index.aspx?page=shipschedule&cat=3107',
  CASE
    WHEN EXTRACT(HOUR FROM (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')) < 8
      THEN (((now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date + interval '8 hours') AT TIME ZONE 'Asia/Ho_Chi_Minh')
    WHEN EXTRACT(HOUR FROM (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')) < 14
      THEN (((now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date + interval '14 hours') AT TIME ZONE 'Asia/Ho_Chi_Minh')
    ELSE ((((now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date + 1) + interval '8 hours') AT TIME ZONE 'Asia/Ho_Chi_Minh')
  END
)
ON CONFLICT (id) DO NOTHING;
