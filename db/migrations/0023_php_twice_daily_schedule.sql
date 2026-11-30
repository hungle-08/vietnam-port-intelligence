-- Run PHP vessel plan sync twice daily at 08:00 and 14:00 Vietnam time.
ALTER TABLE vessel_daily_jobs DROP CONSTRAINT IF EXISTS vessel_daily_jobs_run_hour_check;
ALTER TABLE vessel_daily_jobs ALTER COLUMN run_hour SET DEFAULT 8;
UPDATE vessel_daily_jobs SET run_hour = 8;
ALTER TABLE vessel_daily_jobs ADD CONSTRAINT vessel_daily_jobs_run_hour_check CHECK (run_hour = 8);
ALTER TABLE vessel_daily_jobs ADD COLUMN IF NOT EXISTS secondary_run_hour integer NOT NULL DEFAULT 14 CHECK (secondary_run_hour = 14);
WITH schedule AS (
 SELECT id,
  CASE
   WHEN (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::time < time '08:00'
    THEN (date_trunc('day', now() AT TIME ZONE 'Asia/Ho_Chi_Minh') + interval '8 hours') AT TIME ZONE 'Asia/Ho_Chi_Minh'
   WHEN (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::time < time '14:00'
    THEN (date_trunc('day', now() AT TIME ZONE 'Asia/Ho_Chi_Minh') + interval '14 hours') AT TIME ZONE 'Asia/Ho_Chi_Minh'
   ELSE (date_trunc('day', now() AT TIME ZONE 'Asia/Ho_Chi_Minh') + interval '1 day 8 hours') AT TIME ZONE 'Asia/Ho_Chi_Minh'
  END AS upcoming
 FROM vessel_daily_jobs WHERE id = 'php-vessel-dwt'
)
UPDATE vessel_daily_jobs j
SET next_run_at = schedule.upcoming, revision = revision + 1, updated_at = now()
FROM schedule
WHERE j.id = schedule.id;
