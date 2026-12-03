-- Shared Dong Nai Maritime Authority (VMA / portofAuthority=11) vessel schedule, shifting, cargo, and ship spec cache.
-- Designed to serve PDN (Go Dau A & B, with Long Binh Tan stored regionally) now and PAP (Phuoc An) with zero extra migrations or cron jobs.

CREATE TABLE IF NOT EXISTS dongnai_vma_arrivals (
  schedule_id bigint PRIMARY KEY,
  itinerary_no text,
  plan_date date NOT NULL,
  arrived_at timestamptz,
  vessel_name text NOT NULL,
  imo_number text,
  flag_code text,
  vr_code text,
  harbour_code text,
  wharf_code text,
  berth_name text,
  terminal_code text,
  berth_code text,
  via_shifting boolean NOT NULL DEFAULT false,
  dwt numeric(14,3),
  gt numeric(14,3),
  loa numeric(10,3),
  ship_agency_name text,
  payload jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS dongnai_vma_arrivals_plan_date_idx ON dongnai_vma_arrivals(plan_date);
CREATE INDEX IF NOT EXISTS dongnai_vma_arrivals_terminal_date_idx ON dongnai_vma_arrivals(terminal_code, plan_date);
CREATE INDEX IF NOT EXISTS dongnai_vma_arrivals_harbour_date_idx ON dongnai_vma_arrivals(harbour_code, plan_date);
CREATE INDEX IF NOT EXISTS dongnai_vma_arrivals_itinerary_idx ON dongnai_vma_arrivals(itinerary_no) WHERE itinerary_no IS NOT NULL;

CREATE TABLE IF NOT EXISTS dongnai_vma_shiftings (
  shifting_id bigint PRIMARY KEY,
  itinerary_no text NOT NULL,
  shifting_date date,
  shifting_at timestamptz,
  vessel_name text NOT NULL,
  from_harbour_code text,
  to_harbour_code text,
  to_wharf_code text,
  to_wharf_name text,
  to_terminal_code text,
  to_berth_code text,
  reason_to_shift text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS dongnai_vma_shiftings_itinerary_idx ON dongnai_vma_shiftings(itinerary_no);
CREATE INDEX IF NOT EXISTS dongnai_vma_shiftings_terminal_date_idx ON dongnai_vma_shiftings(to_terminal_code, shifting_date);

CREATE TABLE IF NOT EXISTS dongnai_vma_cargos (
  cargolist_id bigint PRIMARY KEY,
  itinerary_no text NOT NULL,
  vessel_name text NOT NULL,
  port_harbour_code text,
  port_wharf_code text,
  terminal_code text,
  berth_code text,
  cargo_category_name text,
  cargo_type_name text,
  cargo_code_name text,
  description text,
  quantity numeric(16,3),
  unit text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS dongnai_vma_cargos_itinerary_idx ON dongnai_vma_cargos(itinerary_no);
CREATE INDEX IF NOT EXISTS dongnai_vma_cargos_terminal_idx ON dongnai_vma_cargos(terminal_code, cargo_type_name);

CREATE TABLE IF NOT EXISTS dongnai_vma_ships (
  imo_number text PRIMARY KEY,
  ship_name text NOT NULL,
  flag_code text,
  dwt numeric(12,3),
  gt numeric(12,3),
  loa numeric(8,2),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS dongnai_vma_sync_runs (
  id uuid PRIMARY KEY,
  from_date date NOT NULL,
  to_date date NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  status text NOT NULL CHECK (status IN ('running', 'success', 'failed')),
  arrivals_stored integer NOT NULL DEFAULT 0,
  pdn_arrivals_stored integer NOT NULL DEFAULT 0,
  pap_arrivals_stored integer NOT NULL DEFAULT 0,
  shiftings_stored integer NOT NULL DEFAULT 0,
  cargos_stored integer NOT NULL DEFAULT 0,
  http_requests integer NOT NULL DEFAULT 0,
  http_errors integer NOT NULL DEFAULT 0,
  avg_latency_ms integer,
  notes text
);

-- Seed twice-daily (08:00 & 14:00 Vietnam time) cron job for Dong Nai Maritime Authority VMA schedules.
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
  'dongnai-vessel-dwt',
  true,
  1,
  8,
  14,
  'http://123.25.204.166',
  CASE
    WHEN EXTRACT(HOUR FROM (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')) < 8
      THEN (((now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date + interval '8 hours') AT TIME ZONE 'Asia/Ho_Chi_Minh')
    WHEN EXTRACT(HOUR FROM (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')) < 14
      THEN (((now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date + interval '14 hours') AT TIME ZONE 'Asia/Ho_Chi_Minh')
    ELSE ((((now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date + 1) + interval '8 hours') AT TIME ZONE 'Asia/Ho_Chi_Minh')
  END
)
ON CONFLICT (id) DO NOTHING;
