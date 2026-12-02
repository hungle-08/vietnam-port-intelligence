-- Seed twice-daily (08:00 & 14:00 Vietnam time) cron job for Da Nang Port (CDN) VMA schedules.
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
  'cdn-vessel-dwt',
  true,
  1,
  8,
  14,
  'http://tttb.cangvuhanghaidanang.gov.vn',
  CASE
    WHEN EXTRACT(HOUR FROM (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')) < 8
      THEN (((now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date + interval '8 hours') AT TIME ZONE 'Asia/Ho_Chi_Minh')
    WHEN EXTRACT(HOUR FROM (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')) < 14
      THEN (((now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date + interval '14 hours') AT TIME ZONE 'Asia/Ho_Chi_Minh')
    ELSE ((((now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date + 1) + interval '8 hours') AT TIME ZONE 'Asia/Ho_Chi_Minh')
  END
)
ON CONFLICT (id) DO NOTHING;
