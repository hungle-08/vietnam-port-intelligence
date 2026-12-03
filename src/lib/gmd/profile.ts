import type { Locale } from '@/lib/i18n';
import type { GmdSiteId } from './presentation';

type Text = Record<Locale, string>;
const text = (vi: string, en: string): Text => ({ vi, en });

export type GmdTerminalProfile = {
  id: GmdSiteId;
  name: Text;
  role: Text;
  description: Text;
  location: Text;
  operator: Text;
  photo: string;
  website: string;
  keySpecs: Array<{ label: Text; value: Text; note: Text }>;
  owners: Array<{ name: Text; role: Text; percent: number }>;
  ownershipNote: Text;
};

export const GMD_WEBSITE = 'https://www.gemadept.com.vn/';

export const GMD_TERMINAL_PROFILES: Record<GmdSiteId, GmdTerminalProfile> = {
  'gmd-nam-dinh-vu': {
    id: 'gmd-nam-dinh-vu',
    name: text('Cảng Nam Đình Vũ', 'Nam Dinh Vu Port'),
    role: text(
      'Cảng container sông chủ lực lớn nhất cụm sông Cấm · GĐ 1–2–3',
      'Largest river container terminal on the Cam River · Phases 1–3',
    ),
    description: text(
      'Cảng Nam Đình Vũ là cảng cửa ngõ chủ lực của Gemadept tại Hải Phòng, tọa lạc ở hạ lưu sông Bạch Đằng – Khu phi thuế quan và KCN Nam Đình Vũ. Giai đoạn 3 vận hành từ cuối năm 2025 nâng tổng chiều dài cầu bến lên 1,5 km với 7 cầu tàu, tiếp nhận cỡ tàu container lớn nhất khu vực Đình Vũ.',
      'Nam Dinh Vu is Gemadept’s flagship northern gateway port in Hai Phong, positioned at the downstream mouth of the Bach Dang River. Phase 3 commenced operations in late 2025, expanding the complex to 1.5 km of quay across 7 berths for the largest container vessels in Dinh Vu.',
    ),
    location: text(
      'KCN Nam Đình Vũ, phường Đông Hải 2, quận Hải An, TP. Hải Phòng',
      'Nam Dinh Vu Industrial Park, Hai An District, Hai Phong',
    ),
    operator: text(
      'Công ty Cổ phần Cảng Nam Đình Vũ (Công ty con GMD)',
      'Nam Dinh Vu Port JSC (GMD subsidiary)',
    ),
    photo: '/images/ports/gmd.jpg',
    website: 'https://www.gemadept.com.vn/',
    keySpecs: [
      {
        label: text('Quy mô cầu bến', 'Berths & quay length'),
        value: text('7 cầu · 1.500 m', '7 berths · 1,500 m'),
        note: text(
          'Tổng diện tích 65 ha (GĐ 1, 2 & 3) với vũng quay tàu rộng nhất khu vực.',
          '65 ha total footprint across Phases 1–3 with the widest turning basin in Dinh Vu.',
        ),
      },
      {
        label: text('Năng lực tiếp nhận tàu', 'Vessel acceptance'),
        value: text('Đến 48.000 DWT', 'Up to 48,000 DWT'),
        note: text(
          'Tiếp nhận tàu container feeder & nội Á cỡ lớn nhất vào khu vực sông Cấm.',
          'Handles the largest intra-Asia and feeder container ships calling Cam River.',
        ),
      },
      {
        label: text('Công suất thiết kế TEU', 'Design container capacity'),
        value: text('~2,0 triệu TEU/năm', '~2.0 million TEU/year'),
        note: text(
          'Sau khi hoàn thành đầy đủ cả 3 giai đoạn khai thác (2025–2026).',
          'Full 3-phase design capacity following Phase 3 launch (2025–2026).',
        ),
      },
    ],
    owners: [
      {
        name: text('CTCP Gemadept (GMD)', 'Gemadept Corporation (GMD)'),
        role: text('Công ty mẹ chi phối', 'Controlling parent'),
        percent: 62,
      },
      {
        name: text('Đối tác & cổ đông khác', 'Joint partners & others'),
        role: text('Góp vốn', 'Minority equity'),
        percent: 38,
      },
    ],
    ownershipNote: text(
      'Gemadept nắm giữ khoảng 62% vốn điều lệ và hợp nhất toàn phần kết quả kinh doanh của Cảng Nam Đình Vũ. Số liệu DWT không nhân tỷ lệ sở hữu.',
      'Gemadept holds ~62% and fully consolidates Nam Dinh Vu Port. DWT figures reflect 100% of planned inbound vessels without ownership weighting.',
    ),
  },
  'gmd-gemalink': {
    id: 'gmd-gemalink',
    name: text('Cảng Quốc tế Gemalink', 'Gemalink International Port'),
    role: text(
      'Siêu cảng container nước sâu lớn nhất cụm Cái Mép – Thị Vải',
      'Largest deep-water container terminal in Cai Mep – Thi Vai',
    ),
    description: text(
      'Gemalink là liên doanh giữa Gemadept và Terminal Link (thuộc tập đoàn tàu biển CMA CGM), tọa lạc ngay cửa sông Cái Mép – Thị Vải với độ sâu luồng và trước bến đạt -16,5 m. Cảng nằm trong top 19 cảng thương mại thế giới có khả năng đón thế hệ siêu tàu container mẹ lên tới 24.000 TEU (~250.000 DWT) đi thẳng châu Âu và Mỹ.',
      'Gemalink is a joint venture between Gemadept and Terminal Link (CMA CGM Group) at the mouth of Cai Mep – Thi Vai, featuring -16.5 m depth to welcome 24,000 TEU (~250,000 DWT) ultra-large container vessels on direct Europe and US mainline loops.',
    ),
    location: text(
      'Khu vực Cái Mép – Thị Vải, TP. Phú Mỹ, Bà Rịa – Vũng Tàu (TP.HCM mở rộng)',
      'Cai Mep – Thi Vai, Phu My, Ba Ria – Vung Tau',
    ),
    operator: text(
      'CTCP Cảng Cái Mép Gemadept – Terminal Link (Gemalink)',
      'Cai Mep Gemadept – Terminal Link Port JSC (Gemalink)',
    ),
    photo: '/images/ports/gmd-gemalink-aerial.jpg',
    website: 'https://gml.gemadept.com.vn/',
    keySpecs: [
      {
        label: text('Quy mô cầu bến', 'Berths & quay length'),
        value: text('800 m cầu chính (GĐ1)', '800 m main quay (Ph.1)'),
        note: text(
          'Tổng 72 ha; gồm cầu chính đón tàu mẹ, bến feeder/sà lan 260 m; quy hoạch GĐ2 nâng lên 1.150 m.',
          '72 ha footprint; 800 m mainline quay + 260 m feeder berth; Phase 2 expands to 1,150 m.',
        ),
      },
      {
        label: text('Năng lực tiếp nhận tàu', 'Vessel acceptance'),
        value: text('Đến 250.000 DWT', 'Up to 250,000 DWT'),
        note: text(
          'Đón siêu tàu container mẹ tới 24.000 TEU (chiều dài ~400 m, độ sâu -16,5 m).',
          'Accommodates up to 24,000 TEU ULCVs (~400 m LOA, -16.5 m alongside depth).',
        ),
      },
      {
        label: text('Công suất thiết kế TEU', 'Design container capacity'),
        value: text('1,5 → 3,0 triệu TEU/năm', '1.5 → 3.0M TEU/year'),
        note: text(
          'Giai đoạn 1 đạt 1,5 triệu TEU/năm; hoàn thiện Giai đoạn 2 đạt 3,0 triệu TEU/năm.',
          'Phase 1 capacity 1.5M TEU/year; Phase 2 expansion brings total to 3.0M TEU/year.',
        ),
      },
    ],
    owners: [
      {
        name: text('CTCP Gemadept (GMD)', 'Gemadept Corporation (GMD)'),
        role: text('Liên doanh (Lợi ích kinh tế)', 'Joint venture partner'),
        percent: 65.13,
      },
      {
        name: text('Terminal Link (CMA CGM)', 'Terminal Link (CMA CGM)'),
        role: text('Đối tác chiến lược', 'Strategic carrier partner'),
        percent: 25,
      },
      {
        name: text('Cổ đông khác', 'Other investors'),
        role: text('Góp vốn', 'Minority equity'),
        percent: 9.87,
      },
    ],
    ownershipNote: text(
      'Dù GMD nắm ~65,13% lợi ích kinh tế, theo điều lệ liên doanh cần tỷ lệ biểu quyết tối thiểu 76% nên Gemalink được hạch toán là công ty liên kết trên BCTC GMD. Số liệu DWT phản ánh 100% lượt tàu vào cảng.',
      'Although GMD holds ~65.13% economic interest, JV charter voting thresholds (76%) classify Gemalink as an associate on GMD’s financials. DWT counts 100% of planned inbound calls.',
    ),
  },
};
