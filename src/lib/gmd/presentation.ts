export const GMD_HCM_PUBLIC_SOURCE =
  'https://cangvuhanghaitphcm.gov.vn/index.aspx?page=shipschedule&cat=3107';
export const GMD_HP_PUBLIC_SOURCE = 'https://cangvuhaiphong.gov.vn/ke-hoach-tau/';

export const GMD_SITES = [
  {
    id: 'gmd-nam-dinh-vu',
    vi: 'Nam Đình Vũ',
    en: 'Nam Dinh Vu',
    regionVi: 'Hải Phòng · Miền Bắc',
    regionEn: 'Hai Phong · Northern Vietnam',
    ownershipPercent: 62,
    color: 'var(--gmd-site-ndv, #0284c7)',
  },
  {
    id: 'gmd-gemalink',
    vi: 'Gemalink',
    en: 'Gemalink',
    regionVi: 'Cái Mép · Miền Nam',
    regionEn: 'Cai Mep · Southern Vietnam',
    ownershipPercent: 65.13,
    color: 'var(--gmd-site-gemalink, #d97706)',
  },
] as const;

export type GmdSiteId = (typeof GMD_SITES)[number]['id'];

export const CAI_MEP_PEERS = [
  {
    code: 'GMD_GEMALINK',
    name: 'Gemalink',
    vi: 'Cảng Quốc tế Gemalink (GMD · Terminal Link)',
    en: 'Gemalink International Port (GMD · Terminal Link)',
    isGmd: true,
    color: 'var(--cm-gemalink, #0284c7)',
  },
  {
    code: 'CMIT',
    name: 'CMIT',
    vi: 'Cảng Quốc tế Cái Mép (CMIT)',
    en: 'Cai Mep International Terminal (CMIT)',
    isGmd: false,
    color: 'var(--cm-cmit, #d97706)',
  },
  {
    code: 'TCIT',
    name: 'TCIT / TCCT',
    vi: 'Tân Cảng – Cái Mép (TCIT / TCCT)',
    en: 'Tan Cang – Cai Mep (TCIT / TCCT)',
    isGmd: false,
    color: 'var(--cm-tcit, #0d9488)',
  },
  {
    code: 'TCTT',
    name: 'TCTT',
    vi: 'Tân Cảng – Cái Mép Thị Vải (TCTT)',
    en: 'Tan Cang – Cai Mep Thi Vai (TCTT)',
    isGmd: false,
    color: 'var(--cm-tctt, #6366f1)',
  },
  {
    code: 'SSIT',
    name: 'SSIT',
    vi: 'Cảng Quốc tế SSA Việt Nam (SSIT)',
    en: 'SP-SSA International Terminal (SSIT)',
    isGmd: false,
    color: 'var(--cm-ssit, #e11d48)',
  },
] as const;

export type CaiMepPeerCode = (typeof CAI_MEP_PEERS)[number]['code'];
