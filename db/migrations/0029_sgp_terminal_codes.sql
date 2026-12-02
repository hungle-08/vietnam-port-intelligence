-- 0029_sgp_terminal_codes.sql
-- Standardizes Saigon Port (SGP) direct berth codes and Cai Mep - Thi Vai JV codes
-- in hcm_vtp_arrivals, removing earlier coarse 'SGP' matches on Ben Nghe (K15*),
-- Rau Qua (K16), Bong Sen (K17-K18), Khanh Hoi (K1-K10), and non-SGP berths.

UPDATE hcm_vtp_arrivals
SET terminal_code = NULL
WHERE terminal_code = 'SGP';

-- 1. Tan Thuan (SGP 100% direct branch: Tan Thuan 1 K12* + Tan Thuan 2 TAN.T.2)
UPDATE hcm_vtp_arrivals
SET terminal_code = 'SGP_TAN_THUAN'
WHERE upper(trim(berth_name)) IN ('K12', 'K12A', 'K12B', 'K12C', 'K12C1', 'TAN.T.2')
   OR (upper(berth_name) LIKE '%TÂN THUẬN%' AND upper(berth_name) NOT LIKE '%TÂN THUẬN ĐÔNG%')
   OR (upper(berth_name) LIKE '%TAN THUAN%' AND upper(berth_name) NOT LIKE '%TAN THUAN DONG%');

-- 2. Saigon - Hiep Phuoc (SGP ~90.54% subsidiary: CAU CANG SO 1/2/3 SG-HP)
UPDATE hcm_vtp_arrivals
SET terminal_code = 'SGP_HIEP_PHUOC'
WHERE upper(berth_name) LIKE '%SG-HP%'
   OR upper(berth_name) LIKE '%SGHP%'
   OR upper(berth_name) LIKE '%SÀI GÒN - HIỆP PHƯỚC%'
   OR upper(berth_name) LIKE '%SAI GON - HIEP PHUOC%';

-- 3. Saigon Port buoys (CSG - classified cleanly but excluded from hard-berth SGP overview)
UPDATE hcm_vtp_arrivals
SET terminal_code = 'SGP_BUOYS'
WHERE upper(berth_name) LIKE '%- CSG%'
   OR upper(berth_name) LIKE '%-CSG%';

-- 4. Thi Vai General Port ODA (SGP 21% JV)
UPDATE hcm_vtp_arrivals
SET terminal_code = 'THI_VAI_ODA'
WHERE upper(berth_name) LIKE '%TỔNG HỢP THỊ VẢI%'
   OR upper(berth_name) LIKE '%TONG HOP THI VAI%';
