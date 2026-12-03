import type { Locale } from '@/lib/i18n';
import { VGR_COLOR, VGR_EPORT_URL, VGR_WEBSITE } from './presentation';

type Text = Record<Locale, string>;
const text = (vi: string, en: string): Text => ({ vi, en });

export type VgrKeySpec = {
  label: Text;
  value: Text;
  note: Text;
};

export type VgrFinancialDisclosure = {
  period: Text;
  kind: 'actual' | 'target';
  revenue: Text;
  pbt: Text;
  note: Text;
};

export type VgrOwnerItem = {
  name: Text;
  role: Text;
  percent: number;
};

export const VGR_PORT_PROFILE = {
  color: VGR_COLOR,
  ticker: 'VGR',
  exchange: 'UPCOM',
  photo: '/images/ports/vgr-aerial.jpg',
  website: VGR_WEBSITE,
  eportUrl: VGR_EPORT_URL,
  title: text('Cảng Xanh VIP (VIP Greenport)', 'VIP Greenport'),
  role: text(
    'Cảng container hiện đại · KKT Đình Vũ – Cát Hải, Hải Phòng · Công ty con Viconship (VSC)',
    'Modern container terminal · Dinh Vu – Cat Hai EZ, Hai Phong · Viconship (VSC) subsidiary',
  ),
  description: text(
    'Cảng Xanh VIP (VIP Greenport) là cảng biển container duy nhất do Công ty Cổ phần Cảng Xanh VIP (VGR) trực tiếp sở hữu và vận hành tại hạ lưu sông Cấm, Khu kinh tế Đình Vũ – Cát Hải. Sở hữu lợi thế hậu thuẫn từ công ty mẹ Viconship (VSC) và cổ đông chiến lược hãng tàu Evergreen Marine, cảng duy trì hiệu suất xếp dỡ cao, dòng tiền mạnh và đang triển khai lộ trình chuyển sàn từ UPCoM sang HOSE năm 2026.',
    'VIP Greenport is the sole container seaport directly owned and operated by VIP Greenport JSC (VGR) along the downstream Cam River in Dinh Vu – Cat Hai Economic Zone. Backed by parent Viconship (VSC) and strategic liner Evergreen Marine Corp., the terminal delivers high berth productivity, strong cash flow, and is progressing a 2026 plan to transfer from UPCoM to HOSE.',
  ),
  location: text(
    'Khu kinh tế Đình Vũ – Cát Hải, phường Đông Hải, TP. Hải Phòng',
    'Dinh Vu – Cat Hai Economic Zone, Dong Hai Ward, Hai Phong',
  ),
  operator: text(
    'CTCP Cảng Xanh VIP (VGR · UPCoM)',
    'VIP Greenport Joint Stock Company (VGR · UPCoM)',
  ),
  keySpecs: [
    {
      label: text('Quy mô cầu bến & bãi', 'Quay & terminal footprint'),
      value: text('2 bến · 400 m', '2 berths · 400 m'),
      note: text(
        'Diện tích bãi container 20 ha · Độ sâu trước bến -9,5 m · Chuẩn ISPS & ISO',
        '20 ha container yard · -9.5 m alongside depth · ISPS & ISO certified',
      ),
    },
    {
      label: text('Năng lực tiếp nhận tàu', 'Max vessel acceptance'),
      value: text('Đến 42.000 DWT', 'Up to 42,000 DWT'),
      note: text(
        'Tương đương ~2.500 TEU · Chiều dài tàu (LOA) tối đa 226 m · Khai thác 24/7',
        'Up to ~2,500 TEU · Max LOA 226 m · 24/7 continuous operations',
      ),
    },
    {
      label: text('Sức chứa bãi & thiết bị', 'Yard capacity & cranes'),
      value: text('12.000 TEU · 2.000 ổ lạnh', '12,000 TEU · 2,000 reefers'),
      note: text(
        '5 cẩu tuyến cầu tàu (45–100+ tấn) · Năng suất xếp dỡ bình quân ~28 moves/giờ/cẩu',
        '5 quay cranes (45–100+ tons) · Average productivity ~28 moves/hour/crane',
      ),
    },
  ] satisfies VgrKeySpec[],
  financials: [
    {
      period: text('Thực hiện cả năm 2025', 'Full year 2025 actual'),
      kind: 'actual',
      revenue: text('1.153 tỷ đồng', 'VND 1,153B'),
      pbt: text('LNTT ~559 tỷ đồng (+43% YoY)', 'PBT ~VND 559B (+43% YoY)'),
      note: text(
        'Doanh thu +6% YoY; lợi nhuận tăng mạnh nhờ tài sản hết khấu hao, điều chỉnh đơn giá nội địa và bồi thường bảo hiểm.',
        'Revenue +6% YoY; profit boosted by depreciated assets, domestic tariff adjustments, and insurance compensation.',
      ),
    },
    {
      period: text('Kế hoạch ĐHĐCĐ năm 2026', 'Full year 2026 AGM plan'),
      kind: 'target',
      revenue: text('1.021,6 tỷ đồng', 'VND 1,021.6B'),
      pbt: text('LNTT 371 tỷ đồng · Cổ tức ≥20%', 'PBT VND 371B · Dividend ≥20%'),
      note: text(
        'Kế hoạch thận trọng khi không còn thu nhập bảo hiểm đột biến; kèm lộ trình chuyển niêm yết từ UPCoM sang HOSE.',
        'Conservative budget excluding one-off insurance gains; accompanied by the UPCoM-to-HOSE listing transfer plan.',
      ),
    },
  ] satisfies VgrFinancialDisclosure[],
  financialNote: text(
    'Số liệu trên là kết quả/kế hoạch tài chính doanh nghiệp (doanh thu & LNTT), không phải sản lượng TEU. Không suy diễn tỷ lệ sử dụng công suất TEU từ DWT tàu theo kế hoạch.',
    'Figures above are corporate revenue and PBT disclosures rather than TEU throughput. TEU utilisation is never inferred from planned vessel DWT.',
  ),
  scopeSummary: text(
    'Dữ liệu tàu hàng ngày lấy từ bản lưu toàn vùng của Cảng vụ Hàng hải Hải Phòng, lọc chính xác điểm đến VIP GREEN PORT (và biến thể VIP GREENPORT). Tách biệt tuyệt đối với Cảng Xanh (GREEN PORT) và Cảng Nam Hải Đình Vũ thuộc công ty mẹ Viconship (VSC).',
    'Daily vessel data comes from whole-region Hai Phong Maritime Administration schedules, strictly matching destination VIP GREEN PORT (and VIP GREENPORT). Strictly excludes parent Viconship’s separate Greenport (GREEN PORT) and Nam Hai Dinh Vu terminals.',
  ),
  ownershipAsOf: '2025-12-31',
  owners: [
    {
      name: text('CTCP Container Việt Nam (VSC / Viconship)', 'Vietnam Container Shipping JSC (VSC)'),
      role: text('Công ty mẹ chi phối', 'Controlling parent'),
      percent: 54.35,
    },
    {
      name: text('Evergreen Marine Corp. (Taiwan)', 'Evergreen Marine Corp. (Taiwan)'),
      role: text('Cổ đông chiến lược', 'Strategic liner investor'),
      percent: 21.74,
    },
    {
      name: text('CTCP Quản lý quỹ Leadvisors', 'Leadvisors Fund Management JSC'),
      role: text('Cổ đông tổ chức lớn', 'Major institutional investor'),
      percent: 13.7,
    },
    {
      name: text('Các cổ đông khác (gộp)', 'Other shareholders (combined)'),
      role: text('Tự do chuyển nhượng', 'Free float & others'),
      percent: 10.21,
    },
  ] satisfies VgrOwnerItem[],
  ownershipNote: text(
    'VSC giảm tỷ lệ sở hữu từ 74,35% về 54,35% từ giữa năm 2025 nhằm tăng tỷ lệ lưu hành và đáp ứng điều kiện chuyển sàn HOSE; nhóm Leadvisors ghi nhận nâng tỷ lệ quanh mức 13,7%–14,92% trong các đợt cập nhật cuối 2025–2026. Số liệu là hồ sơ công bố định kỳ, không cập nhật theo ngày.',
    'VSC reduced its stake from 74.35% to 54.35% in mid-2025 to broaden free float ahead of the HOSE transfer; Leadvisors reported ~13.7%–14.92% across late-2025/2026 disclosures. Figures reflect periodic disclosures rather than a daily feed.',
  ),
} as const;

export const VGR_VSC_SCOPE_CLARIFICATION = {
  title: text(
    'Phân tách phạm vi trong hệ sinh thái Viconship (VSC)',
    'Scope separation within the Viconship (VSC) ecosystem',
  ),
  summary: text(
    'VGR là doanh nghiệp thuần khai thác duy nhất Cảng Xanh VIP. Các cảng biển khác cùng thuộc Tập đoàn Viconship tại Hải Phòng là pháp nhân độc lập và được loại trừ hoàn toàn khỏi số liệu lượt tàu & DWT của VGR:',
    'VGR is a pure-play operator of VIP Greenport only. Other Hai Phong seaports owned by parent Viconship are separate legal terminals and are strictly excluded from VGR arrival and DWT totals:',
  ),
  excludedTerminals: [
    {
      code: 'GREEN PORT',
      name: text('Cảng Xanh (Greenport)', 'Greenport (GREEN PORT)'),
      note: text(
        'Thuộc trực tiếp VSC; cùng đón tàu Evergreen nên dễ nhầm với VIP GREEN PORT nếu không lọc chính xác tên bến.',
        'Directly owned by VSC; also serves Evergreen vessels and must be strictly separated from VIP GREEN PORT.',
      ),
    },
    {
      code: 'NAM HAI DINH VU',
      name: text('Cảng Nam Hải Đình Vũ', 'Nam Hai Dinh Vu Port'),
      note: text(
        'Công ty con riêng của VSC tại bán đảo Đình Vũ; xuất hiện riêng với vai trò cảng so sánh trong Tab Cụm bán đảo Đình Vũ.',
        'Separate VSC subsidiary on Dinh Vu Peninsula; shown independently as a peer in the Dinh Vu Corridor tab.',
      ),
    },
  ],
} as const;
