import type { Locale } from '@/lib/i18n';
import { PORT_COLORS } from '@/lib/ports/colors';

type Text = Record<Locale, string>;
const text = (vi: string, en: string): Text => ({ vi, en });

export type CdnKeySpec = {
  label: Text;
  value: Text;
  note: Text;
};

export type CdnOwnerItem = {
  name: Text;
  role: Text;
  percent: number;
};

export const CDN_WEBSITE = 'https://danangport.com/';

export const CDN_TIEN_SA_PROFILE = {
  color: PORT_COLORS.tanVu,
  ticker: 'CDN',
  exchange: 'HNX',
  photo: '/images/ports/cdn-tiensa.jpg',
  website: CDN_WEBSITE,
  title: text('Bến cảng Tiên Sa', 'Tien Sa Port'),
  role: text(
    'Cửa ngõ biển Hành lang Kinh tế Đông – Tây (EWEC) · Thành lập 1901',
    'Maritime gateway of the East–West Economic Corridor (EWEC) · Est. 1901',
  ),
  description: text(
    'Tiên Sa là khu bến khai thác cốt lõi của Công ty Cổ phần Cảng Đà Nẵng (CDN), nằm trong vịnh Đà Nẵng kín gió được che chắn tự nhiên bởi bán đảo Sơn Trà, núi Hải Vân và đê chắn sóng dài 450 m, thuận lợi khai thác quanh năm. Cảng phục vụ hàng hóa xuất nhập khẩu khu vực miền Trung – Tây Nguyên, hàng quá cảnh Lào – Đông Bắc Thái Lan và đón tàu khách quốc tế cỡ lớn.',
    'Tien Sa is the flagship port complex of Da Nang Port JSC (CDN), sheltered inside Da Nang Bay by Son Tra Peninsula, Hai Van Pass and a 450 m breakwater for year-round operations. It serves Central Vietnam and Central Highlands trade, transit cargo along EWEC (Laos & Northeast Thailand), and large international cruise liners.',
  ),
  location: text(
    'Bán đảo Sơn Trà, phường Thọ Quang, quận Sơn Trà, TP. Đà Nẵng',
    'Son Tra Peninsula, Tho Quang Ward, Son Tra District, Da Nang',
  ),
  operator: text(
    'Công ty Cổ phần Cảng Đà Nẵng (CDN · HNX)',
    'Da Nang Port Joint Stock Company (CDN · HNX)',
  ),
  expansion: text(
    'Trung tâm Dịch vụ Logistics Hòa Vang (mở rộng hậu cần, giảm tải bãi Tiên Sa)',
    'Hoa Vang Logistics Service Center (inland logistics hub easing Tien Sa yard load)',
  ),
  keySpecs: [
    {
      label: text('Quy mô cầu bến', 'Commercial berths'),
      value: text('7 cầu · ~1.700 m', '7 berths · ~1,700 m'),
      note: text(
        'TS1A, TS1B, TS2A, TS2B, TS3, TS4, TS5 · Độ sâu -10,0 đến -14,3 m',
        'TS1A–TS5 · Alongside depth -10.0 m to -14.3 m',
      ),
    },
    {
      label: text('Năng lực tiếp nhận tàu', 'Vessel acceptance'),
      value: text('Đến 70.000 DWT', 'Up to 70,000 DWT'),
      note: text(
        'Container 50.000 DWT (~4.000 TEU) · Tàu khách 170.000 GT',
        'Container 50,000 DWT (~4,000 TEU) · Cruise 170,000 GT',
      ),
    },
    {
      label: text('Công suất thiết kế TEU', 'Design container capacity'),
      value: text('~1 triệu TEU/năm', '~1 million TEU/year'),
      note: text(
        'Tổng công suất thiết kế danh định ~12 triệu tấn hàng hóa/năm',
        'Nominal total cargo design capacity ~12 million tonnes/year',
      ),
    },
  ] satisfies CdnKeySpec[],
  scopeSummary: text(
    'Dữ liệu tàu trong báo cáo lấy từ kế hoạch điều động của Cảng vụ Hàng hải Đà Nẵng (mã bến BC78). Tổng hợp toàn bộ lượt tàu cập 7 cầu bến Tiên Sa (TS1A–TS5), gồm tàu cập thẳng và tàu chuyển cầu từ khu neo/hoa tiêu, gộp chung không phân tách loại hàng.',
    'Vessel activity data comes from Da Nang Maritime Administration schedules (harbour code BC78). Totals cover all inbound vessels berthing across Tien Sa’s seven commercial berths (TS1A–TS5), including direct calls and anchorage shifts, combined without cargo splitting.',
  ),
  ownershipAsOf: '2025-12-31',
  owners: [
    {
      name: text('Tổng công ty Hàng hải Việt Nam (VIMC)', 'Vietnam Maritime Corporation (VIMC)'),
      role: text('Công ty mẹ', 'Parent company'),
      percent: 75,
    },
    {
      name: text('Wan Hai Lines (Singapore) Pte Ltd', 'Wan Hai Lines (Singapore) Pte Ltd'),
      role: text('Cổ đông chiến lược', 'Strategic investor'),
      percent: 20.29,
    },
    {
      name: text('Các cổ đông khác (gộp)', 'Other shareholders (combined)'),
      role: text('Tự do chuyển nhượng', 'Free float'),
      percent: 4.71,
    },
  ] satisfies CdnOwnerItem[],
  ownershipNote: text(
    'Cơ cấu cổ đông của CDN rất cô đặc với VIMC (75%) và đối tác hãng tàu chiến lược Wan Hai Lines (20,29%) nắm tổng cộng 95,29% vốn điều lệ. Tỷ lệ sở hữu căn cứ theo công bố hồ sơ doanh nghiệp định kỳ, không phải dữ liệu cập nhật theo ngày.',
    'CDN has a highly concentrated shareholder base, with parent VIMC (75%) and strategic carrier Wan Hai Lines (20.29%) holding 95.29% combined. Figures reflect periodic corporate disclosures rather than a daily feed.',
  ),
} as const;
