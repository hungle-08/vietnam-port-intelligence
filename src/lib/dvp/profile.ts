import type { Locale } from '@/lib/i18n';
import { PORT_COLORS } from '@/lib/ports/colors';
import { DVP_WEBSITE } from './presentation';

type Text = Record<Locale, string>;
const text = (vi: string, en: string): Text => ({ vi, en });

export type DvpKeySpec = {
  label: Text;
  value: Text;
  note: Text;
};

export type DvpOutputDisclosure = {
  value: Text;
  period: Text;
  kind: 'actual' | 'target';
  sourceLabel: Text;
  sourceUrl: string;
};

export type DvpOwnerItem = {
  name: Text;
  role: Text;
  percent: number;
};

export type DvpEcosystemAsset = {
  id: string;
  name: Text;
  relation: Text;
  ownershipPercent: number;
  location: Text;
  scale: Text;
  description: Text;
  sourceUrl: string;
};

export const DVP_ANNUAL_REPORT_2025 =
  'https://dinhvuport.com.vn/userdata/IR/2026/16-20260313---DVP---ANNUAL-REPORT-2025.pdf';
export const DVP_AGM_2026_URL =
  'https://dinhvuport.com.vn/vn/blog/297/Cang-Dinh-Vu-to-chuc-hop-Dai-hoi-dong-co-dong-thuong-nien-nam-2026.htm';
export const DVP_INFRA_URL = 'https://dinhvuport.com.vn/vn/infrastructure.html';

export const DVP_PORT_PROFILE = {
  color: PORT_COLORS.dinhVu,
  ticker: 'DVP',
  exchange: 'HOSE',
  photo: '/images/ports/dvp.jpg',
  website: DVP_WEBSITE,
  infraUrl: DVP_INFRA_URL,
  title: text('Cảng Đình Vũ', 'Dinh Vu Port'),
  role: text(
    'Cảng container hiệu suất cao · Bán đảo Đình Vũ, Hải Phòng · Niêm yết HOSE',
    'High-efficiency container terminal · Dinh Vu Peninsula, Hai Phong · Listed HOSE',
  ),
  description: text(
    'Cảng Đình Vũ là cảng biển container duy nhất do Công ty Cổ phần Đầu tư và Phát triển Cảng Đình Vũ (DVP) trực tiếp sở hữu và khai thác tại cửa sông Bạch Đằng, bán đảo Đình Vũ. Cảng khai thác chủ lực hàng container tuyến nội Á cùng hàng tổng hợp và tàu Ro-Ro chở ô tô, nổi bật với hiệu suất khai thác cao và tệp khách hàng hãng tàu ổn định (như SITC).',
    'Dinh Vu Port is the sole seaport terminal directly owned and operated by Dinh Vu Port Investment and Development JSC (DVP) on the Dinh Vu Peninsula at the Bach Dang River mouth. It specializes in intra-Asia container cargo alongside general cargo and Ro-Ro vehicles, recognized for high operating efficiency and stable carrier relationships such as SITC.',
  ),
  location: text(
    'Bán đảo Đình Vũ, phường Đông Hải, TP. Hải Phòng',
    'Dinh Vu Peninsula, Dong Hai Ward, Hai Phong',
  ),
  operator: text(
    'CTCP Đầu tư và Phát triển Cảng Đình Vũ (DVP · HOSE)',
    'Dinh Vu Port Investment & Development JSC (DVP · HOSE)',
  ),
  keySpecs: [
    {
      label: text('Quy mô cầu bến & bãi', 'Quay & yard infrastructure'),
      value: text('2 cầu · 425 m', '2 berths · 425 m'),
      note: text(
        'Cầu C1 (236,8 m) & C2 (188,2 m) · Toàn cảng 24 ha · Bãi container 22 ha',
        'Berths C1 (236.8 m) & C2 (188.2 m) · 24 ha total · 22 ha container yard',
      ),
    },
    {
      label: text('Năng lực tiếp nhận tàu', 'Published vessel acceptance'),
      value: text('Đến 50.000 DWT', 'Up to 50,000 DWT'),
      note: text(
        'Container, hàng bách hóa tổng hợp & Ro-Ro · Kho CFS 1.800 m² · Bãi ô tô 12.000 m²',
        'Containers, general cargo & Ro-Ro · 1,800 m² CFS · 12,000 m² vehicle yard',
      ),
    },
    {
      label: text('Sản lượng & năng lực giới thiệu', 'Throughput & advertised capability'),
      value: text('513.942 TEU (2025)', '513,942 TEU (2025)'),
      note: text(
        'Kế hoạch ĐHĐCĐ 2026: 650.000 TEU · Năng lực giới thiệu >600.000 TEU/năm',
        '2026 AGM target: 650,000 TEU · Advertised capability >600,000 TEU/year',
      ),
    },
  ] satisfies DvpKeySpec[],
  outputs: [
    {
      value: text('513.942 TEU', '513,942 TEU'),
      period: text('Thực hiện cả năm 2025', 'Full year 2025 actual'),
      kind: 'actual',
      sourceLabel: text('BCTN DVP 2025, trang 20', 'DVP Annual Report 2025, p. 20'),
      sourceUrl: `${DVP_ANNUAL_REPORT_2025}#page=21`,
    },
    {
      value: text('650.000 TEU', '650,000 TEU'),
      period: text('Kế hoạch cả năm 2026 (ĐHĐCĐ 22/04/2026)', 'Full year 2026 target (AGM 22 Apr 2026)'),
      kind: 'target',
      sourceLabel: text('ĐHĐCĐ thường niên DVP 2026', 'DVP 2026 AGM disclosure'),
      sourceUrl: DVP_AGM_2026_URL,
    },
  ] satisfies DvpOutputDisclosure[],
  outputNote: text(
    'Phân tách rõ sản lượng thực hiện 2025 (513.942 TEU, BCTN trang 20), kế hoạch ĐHĐCĐ 2026 (650.000 TEU) và năng lực giới thiệu (>600.000 TEU/năm). Không suy diễn tỷ lệ sử dụng từ DWT vì DWT là sức chở thiết kế của tàu.',
    'Separates verified 2025 actual throughput (513,942 TEU, AR p. 20), 2026 AGM target (650,000 TEU), and advertised capability (>600,000 TEU/yr). Utilisation is not inferred from vessel DWT.',
  ),
  scopeSummary: text(
    'Dữ liệu tàu hàng ngày lấy từ kế hoạch điều động của Cảng vụ Hàng hải Hải Phòng, lọc chính xác điểm đến DINH VU (mã nội bộ dvp-dinh-vu), tách biệt hoàn toàn với Nam Đình Vũ, Nam Hải Đình Vũ, PTSC Đình Vũ và Euro Đình Vũ. Không nhân tỷ lệ sở hữu và không cộng gộp hệ thống PHP.',
    'Daily vessel activity comes from Hai Phong Maritime Administration schedules, strictly matching destination DINH VU (internal ID dvp-dinh-vu) and excluding Nam Dinh Vu, Nam Hai Dinh Vu, PTSC Dinh Vu, and Euro Dinh Vu. Physical arrivals are reported unscaled and standalone from PHP totals.',
  ),
  ownershipAsOf: '2025-12-31',
  ownershipSource: `${DVP_ANNUAL_REPORT_2025}#page=17`,
  owners: [
    {
      name: text('CTCP Cảng Hải Phòng (PHP)', 'Port of Hai Phong JSC (PHP)'),
      role: text('Công ty mẹ chi phối', 'Controlling parent'),
      percent: 51,
    },
    {
      name: text('CTCP Vật tư Nông sản', 'Agricultural Products & Materials JSC'),
      role: text('Cổ đông lớn', 'Major shareholder'),
      percent: 18.7,
    },
    {
      name: text('America LLC', 'America LLC'),
      role: text('Cổ đông lớn', 'Major shareholder'),
      percent: 8.533,
    },
    {
      name: text('Các cổ đông khác (gộp)', 'Other shareholders (combined)'),
      role: text('Tự do chuyển nhượng', 'Free float & others'),
      percent: 21.767,
    },
  ] satisfies DvpOwnerItem[],
  ownershipNote: text(
    'Cơ cấu cổ đông tại 31/12/2025 theo Báo cáo thường niên DVP 2025 (trang 16). Đây là số liệu hồ sơ công bố định kỳ, không cập nhật theo ngày.',
    'Shareholder breakdown as of 31 Dec 2025 per DVP Annual Report 2025 (page 16). Reflects periodic corporate disclosures rather than a daily feed.',
  ),
} as const;

export const DVP_ECOSYSTEM_ASSETS: readonly DvpEcosystemAsset[] = [
  {
    id: 'dvp-depot-minh-phuong',
    name: text('Bãi container Cảng Đình Vũ (Depot Minh Phương)', 'Dinh Vu Port Container Depot (Minh Phuong)'),
    relation: text('100% DVP trực tiếp đầu tư & vận hành', '100% DVP directly owned & operated'),
    ownershipPercent: 100,
    location: text('Lô KB4, KCN Minh Phương, Hải Phòng (cách cảng ~1,5 km)', 'Lot KB4, Minh Phuong IP, Hai Phong (~1.5 km from port)'),
    scale: text('4,4 ha · sức chứa ~3.000 TEU', '4.4 ha · ~3,000 TEU capacity'),
    description: text(
      'Bãi hậu phương chuyên lưu giữ vỏ/container hàng, đóng rút hàng, sửa chữa vệ sinh vỏ, kiểm tra container lạnh (PTI) và tập kết thông quan sát cao tốc Hà Nội – Hải Phòng.',
      'Inland support depot providing laden/empty container storage, stuffing & unstuffing, maintenance, reefer PTI checks, and customs consolidation adjacent to the Hanoi – Hai Phong Expressway.',
    ),
    sourceUrl: DVP_WEBSITE,
  },
  {
    id: 'dvp-sitc-dinh-vu',
    name: text('Công ty TNHH Tiếp vận SITC – Đình Vũ', 'SITC – Dinh Vu Logistics Co., Ltd.'),
    relation: text('Liên doanh DVP 51% · SITC 49% (công ty liên kết)', 'JV: DVP 51% · SITC 49% (associate)'),
    ownershipPercent: 51,
    location: text('Khu công nghiệp Đình Vũ, Hải Phòng', 'Dinh Vu Industrial Park, Hai Phong'),
    scale: text('~15 ha bãi depot, kho CFS & kho ngoại quan', '~15 ha depot, CFS & bonded warehouse'),
    description: text(
      'Liên doanh logistics chiến lược giữa DVP và hãng tàu SITC Shipping Asia, cung cấp dịch vụ depot, kho CFS và hậu cần xuất nhập khẩu — tạo nguồn hàng ổn định cho các tuyến nội Á cập Cảng Đình Vũ.',
      'Strategic logistics joint venture between DVP and SITC Shipping Asia offering depot, CFS, and bonded warehousing—anchoring steady intra-Asia liner volume for Dinh Vu Port.',
    ),
    sourceUrl: 'https://sitc-dinhvu.com/',
  },
] as const;

export const DVP_ECOSYSTEM_NOTE = text(
  'Hai cơ sở hậu cần trên là bãi container/depot trên cạn, không có cầu tàu biển nên không phát sinh lượt tàu cập bến trong thống kê DWT hàng ngày.',
  'Both supporting facilities are inland container depots with no ocean-going berths and are excluded from daily vessel DWT totals.',
);
