-- Persistent ship specification cache keyed by IMO number for Da Nang Maritime Authority (VMA).
CREATE TABLE IF NOT EXISTS cdn_vma_ships (
  imo_number text PRIMARY KEY,
  ship_name text NOT NULL,
  flag_code text,
  dwt numeric(12,3),
  gt numeric(12,3),
  loa numeric(8,2),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Seed cache from existing arrival records that already carry positive DWT/GT/LOA.
INSERT INTO cdn_vma_ships (imo_number, ship_name, flag_code, dwt, gt, loa, updated_at)
SELECT DISTINCT ON (imo_number)
  imo_number,
  vessel_name,
  flag_code,
  CASE WHEN dwt > 0 THEN dwt ELSE NULL END,
  CASE WHEN gt > 0 THEN gt ELSE NULL END,
  CASE WHEN loa > 0 THEN loa ELSE NULL END,
  now()
FROM cdn_vma_arrivals
WHERE imo_number IS NOT NULL
  AND trim(imo_number) <> ''
  AND (dwt > 0 OR gt > 0 OR loa > 0)
ORDER BY imo_number, (dwt IS NOT NULL AND dwt > 0) DESC, updated_at DESC
ON CONFLICT (imo_number) DO UPDATE SET
  ship_name = EXCLUDED.ship_name,
  flag_code = COALESCE(EXCLUDED.flag_code, cdn_vma_ships.flag_code),
  dwt = COALESCE(cdn_vma_ships.dwt, EXCLUDED.dwt),
  gt = COALESCE(cdn_vma_ships.gt, EXCLUDED.gt),
  loa = COALESCE(cdn_vma_ships.loa, EXCLUDED.loa),
  updated_at = now();
