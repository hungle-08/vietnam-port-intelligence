export const SGP_PUBLIC_SOURCE =
  'https://cangvuhanghaitphcm.gov.vn/index.aspx?page=shipschedule&cat=3107';

export const SGP_DIRECT_SITES = [
  {
    id: 'sgp-tan-thuan',
    terminalCode: 'SGP_TAN_THUAN',
    vi: 'Cảng Tân Thuận',
    en: 'Tan Thuan Port',
    regionVi: 'Quận 7 · Sông Sài Gòn',
    regionEn: 'District 7 · Saigon River',
    ownershipPercent: 100,
    color: 'var(--sgp-site-tt, #0284c7)',
  },
  {
    id: 'sgp-hiep-phuoc',
    terminalCode: 'SGP_HIEP_PHUOC',
    vi: 'Sài Gòn – Hiệp Phước',
    en: 'Saigon – Hiep Phuoc',
    regionVi: 'Nhà Bè · Sông Soài Rạp',
    regionEn: 'Nha Be · Soai Rap River',
    ownershipPercent: 90.54,
    color: 'var(--sgp-site-hp, #0d9488)',
  },
] as const;

export type SgpDirectSiteId = (typeof SGP_DIRECT_SITES)[number]['id'];

export const SGP_JV_SITES = [
  {
    code: 'SSIT',
    name: 'SSIT',
    vi: 'Cảng Quốc tế SSA – Cái Mép (SSIT)',
    en: 'SP-SSA International Terminal (SSIT)',
    ownershipPercent: 38.93,
    capacityVi: '~1,2 triệu TEU / năm',
    capacityEn: '~1.2M TEU / year',
    partnerVi: 'SSA Marine (Hoa Kỳ) & VIMC',
    partnerEn: 'SSA Marine (US) & VIMC',
    cargoVi: 'Container tàu mẹ, hàng siêu trường',
    cargoEn: 'Mother container vessels & project cargo',
    color: 'var(--sgp-jv-ssit, #e11d48)',
  },
  {
    code: 'SP_PSA',
    name: 'SP-PSA',
    vi: 'Cảng Quốc tế SP-PSA',
    en: 'SP-PSA International Port',
    ownershipPercent: 36,
    capacityVi: '~700K TEU & 1,4M tấn rời / năm',
    capacityEn: '~700K TEU & 1.4M tons bulk / yr',
    partnerVi: 'PSA International (Singapore) & VIMC',
    partnerEn: 'PSA International (Singapore) & VIMC',
    cargoVi: 'Hàng rời nông sản, bắp, lúa mì, thép',
    cargoEn: 'Agri-bulk, corn, wheat & steel cargo',
    color: 'var(--sgp-jv-sppsa, #d97706)',
  },
  {
    code: 'THI_VAI_ODA',
    name: 'Thị Vải ODA',
    vi: 'Cảng Tổng hợp Thị Vải (ODA)',
    en: 'Thi Vai General Port (ODA)',
    ownershipPercent: 21,
    capacityVi: '~1,6 – 2,0 triệu tấn / năm',
    capacityEn: '~1.6–2.0M tons / year',
    partnerVi: 'Liên danh nhà đầu tư Việt Nam',
    partnerEn: 'Vietnam investor consortium',
    cargoVi: 'Hàng tổng hợp, hàng rời, bách hóa',
    cargoEn: 'General cargo, dry bulk & breakbulk',
    color: 'var(--sgp-jv-thivai, #6366f1)',
  },
  {
    code: 'CMIT',
    name: 'CMIT',
    vi: 'Cảng Quốc tế Cái Mép (CMIT)',
    en: 'Cai Mep International Terminal (CMIT)',
    ownershipPercent: 15,
    capacityVi: '~1,1 – 1,2 triệu TEU / năm',
    capacityEn: '~1.1–1.2M TEU / year',
    partnerVi: 'APM Terminals (Maersk) & VIMC',
    partnerEn: 'APM Terminals (Maersk) & VIMC',
    cargoVi: 'Container nước sâu đi Âu – Mỹ',
    cargoEn: 'Deep-water mainline container terminal',
    color: 'var(--sgp-jv-cmit, #0284c7)',
  },
] as const;

export type SgpJvCode = (typeof SGP_JV_SITES)[number]['code'];
