import type { Locale } from '@/lib/i18n';
import type { SgpDirectSiteId } from './presentation';

type Text = Record<Locale, string>;

export type SgpTerminalProfile = {
  id: SgpDirectSiteId;
  name: Text;
  role: Text;
  description: Text;
  location: Text;
  operator: Text;
  website: string;
  photo: string;
  keySpecs: readonly [
    { label: Text; value: Text; note: Text },
    { label: Text; value: Text; note: Text },
    { label: Text; value: Text; note: Text },
  ];
  owners: readonly { name: Text; role: Text; percent: number }[];
  ownershipNote: Text;
};

export const SGP_PARENT_OWNERS = [
  {
    name: { vi: 'Tổng công ty Hàng hải Việt Nam (VIMC)', en: 'Vietnam Maritime Corp (VIMC)' },
    role: { vi: 'Công ty mẹ chi phối', en: 'Controlling parent' },
    percent: 65.45,
  },
  {
    name: { vi: 'Cổ đông tổ chức & đại chúng khác', en: 'Institutional & public investors' },
    role: { vi: 'Cổ đông phổ thông', en: 'Free float & others' },
    percent: 34.55,
  },
] as const;

export const SGP_TERMINAL_PROFILES: Record<SgpDirectSiteId, SgpTerminalProfile> = {
  'sgp-tan-thuan': {
    id: 'sgp-tan-thuan',
    name: { vi: 'Cảng Tân Thuận (Khu 1 & Khu 2)', en: 'Tan Thuan Port (Area 1 & Area 2)' },
    role: {
      vi: 'Cảng trực thuộc chủ lực · Số 1 phía Nam về xếp dỡ sắt thép',
      en: 'Core direct branch · Leading steel & general cargo port in Southern Vietnam',
    },
    description: {
      vi: 'Chi nhánh trực thuộc 100% của CTCP Cảng Sài Gòn tại Quận 7 (đã hợp nhất Tân Thuận 2 từ 01/01/2019). Khai thác 4 cầu chính K12–K12C cùng cầu Tân Thuận 2 (TAN.T.2), dẫn đầu khu vực phía Nam về hàng sắt thép (HRC, thép cuộn, phôi thép), container và hàng dự án.',
      en: '100%-owned flagship branch of Saigon Port in District 7 (merged with Tan Thuan 2 since Jan 2019). Operates main berths K12–K12C and Tan Thuan 2 (TAN.T.2), specializing in steel cargo, containers, and project equipment.',
    },
    location: {
      vi: 'Phường Tân Thuận Đông, Quận 7, TP. Hồ Chí Minh (Sông Sài Gòn)',
      en: 'Tan Thuan Dong Ward, District 7, Ho Chi Minh City (Saigon River)',
    },
    operator: {
      vi: 'Chi nhánh Cảng Tân Thuận – CTCP Cảng Sài Gòn (SGP)',
      en: 'Tan Thuan Port Branch – Saigon Port JSC (SGP)',
    },
    website: 'https://saigonport.vn/',
    photo: '/images/ports/sgp-tan-thuan.jpg',
    keySpecs: [
      {
        label: { vi: 'Quy mô cầu bến', en: 'Berth structure' },
        value: { vi: 'K12–K12C + Tân Thuận 2', en: 'K12–K12C + Tan Thuan 2' },
        note: {
          vi: 'Cầu K12, K12A, K12B, K12C (bến sà lan K12C1) & khu TAN.T.2',
          en: 'Berths K12, K12A, K12B, K12C (barge K12C1) & TAN.T.2',
        },
      },
      {
        label: { vi: 'Năng lực tiếp nhận tàu', en: 'Max vessel capacity' },
        value: { vi: 'Đến 60.000 DWT', en: 'Up to 60,000 DWT' },
        note: {
          vi: 'Tàu hàng rời, tàu thép & container giảm tải trên sông Sài Gòn',
          en: 'Lightened bulk, steel & container vessels on Saigon River',
        },
      },
      {
        label: { vi: 'Công suất thiết kế', en: 'Design capacity' },
        value: { vi: '~5 – 6 triệu tấn / năm', en: '~5–6M tons / year' },
        note: {
          vi: 'Tổng 950 m cầu bến; dẫn đầu phía Nam về sắt thép, bách hóa & container',
          en: '950 m total quay; Southern leader in steel, general cargo & containers',
        },
      },
    ],
    owners: [
      {
        name: { vi: 'CTCP Cảng Sài Gòn (SGP)', en: 'Saigon Port JSC (SGP)' },
        role: { vi: 'Chi nhánh trực thuộc', en: 'Direct branch' },
        percent: 100,
      },
    ],
    ownershipNote: {
      vi: 'Cảng Tân Thuận là chi nhánh hạch toán phụ thuộc (100% SGP). Loại trừ Cảng Tân Thuận Đông (TTD – thuộc TRANACO) và các cảng lân cận K15–K18.',
      en: 'Tan Thuan Port is a 100% direct branch of SGP. Strictly excludes Tan Thuan Dong Port (TTD – TRANACO) and neighboring berths K15–K18.',
    },
  },
  'sgp-hiep-phuoc': {
    id: 'sgp-hiep-phuoc',
    name: { vi: 'Cảng Sài Gòn – Hiệp Phước', en: 'Saigon – Hiep Phuoc Port' },
    role: {
      vi: 'Cảng vệ tinh chiến lược trên sông Soài Rạp thay thế cảng nội đô',
      en: 'Strategic Soai Rap River gateway terminal replacing inner-city docks',
    },
    description: {
      vi: 'Công ty con do SGP chi phối tại KCN Hiệp Phước (Nhà Bè) trên luồng Soài Rạp, sở hữu 800m cầu cảng chính (3 cầu tàu SG-HP), tiếp nhận tàu hàng tổng hợp, nông sản, phân bón, sắt thép, Ro-Ro và tàu khách đến 50.000 DWT giảm tải.',
      en: 'SGP-controlled subsidiary in Hiep Phuoc IP (Nha Be) along the Soai Rap channel, featuring 800m of main quay (3 SG-HP berths) handling bulk, agri-products, steel, Ro-Ro, and cruise vessels up to 50,000 DWT lightened.',
    },
    location: {
      vi: 'KCN Hiệp Phước, Huyện Nhà Bè, TP. Hồ Chí Minh (Sông Soài Rạp)',
      en: 'Hiep Phuoc Industrial Park, Nha Be, Ho Chi Minh City (Soai Rap River)',
    },
    operator: {
      vi: 'CTCP Cảng Sài Gòn – Hiệp Phước (SPHP)',
      en: 'Saigon – Hiep Phuoc Port JSC (SPHP)',
    },
    website: 'https://saigonport.vn/',
    photo: '/images/ports/sgp-hiep-phuoc.jpg',
    keySpecs: [
      {
        label: { vi: 'Quy mô cầu bến', en: 'Quay infrastructure' },
        value: { vi: '800 m · 3 cầu cảng', en: '800 m · 3 berths' },
        note: {
          vi: 'Cầu cảng số 1, 2, 3 SG-HP (rộng 60m) + 36 ha hậu phương',
          en: 'SG-HP Berths 1, 2 & 3 (60m wide) + 36 ha terminal area',
        },
      },
      {
        label: { vi: 'Năng lực tiếp nhận tàu', en: 'Max vessel capacity' },
        value: { vi: '50.000 DWT giảm tải', en: '50,000 DWT lightened' },
        note: {
          vi: 'Khai thác trực tiếp qua luồng hàng hải Soài Rạp (≤ 10,5m)',
          en: 'Direct access via Soai Rap maritime channel (≤ 10.5m draft)',
        },
      },
      {
        label: { vi: 'Công suất thiết kế', en: 'Design throughput' },
        value: { vi: '~8,7 triệu tấn / năm', en: '~8.7M tons / year' },
        note: {
          vi: 'Hàng rời, nông sản, phân bón, sắt thép, thiết bị dự án & Ro-Ro',
          en: 'Dry bulk, agri-cargo, fertilizer, steel, project cargo & Ro-Ro',
        },
      },
    ],
    owners: [
      {
        name: { vi: 'CTCP Cảng Sài Gòn (SGP)', en: 'Saigon Port JSC (SGP)' },
        role: { vi: 'Công ty mẹ chi phối', en: 'Controlling parent' },
        percent: 90.54,
      },
      {
        name: { vi: 'Cổ đông khác', en: 'Minority shareholders' },
        role: { vi: 'Cổ đông thiểu số', en: 'Minority interest' },
        percent: 9.46,
      },
    ],
    ownershipNote: {
      vi: 'Hợp nhất 100% doanh thu vào BCTC SGP. Chỉ tính 3 cầu cảng SG-HP, loại trừ cảng xi măng H.PHUOC, Tân Cảng Hiệp Phước (TCHP) và SPCT.',
      en: 'Fully consolidated into SGP financials. Strictly counts the 3 SG-HP berths, excluding cement terminal H.PHUOC, Tan Cang Hiep Phuoc (TCHP), and SPCT.',
    },
  },
};
