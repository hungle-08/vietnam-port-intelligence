import type { Locale } from '@/lib/i18n';

export function sgpMessages(locale: Locale) {
  return locale === 'vi'
    ? {
        back: 'Danh mục cảng',
        title: 'Cảng Sài Gòn (SGP)',
        intro:
          'Tổng hợp kế hoạch tàu vào 2 cảng cầu bến cứng trực tiếp (Tân Thuận & Sài Gòn – Hiệp Phước) và tách riêng 4 cảng liên doanh tại cụm Cái Mép – Thị Vải.',
        yearTotal: 'Tổng DWT vào cảng',
        yearCalls: 'Tổng lượt tàu vào',
        through: 'Dữ liệu đến',
        monthlyTitle: 'DWT tàu vào cảng theo tháng',
        monthlyIntro:
          'Mỗi tháng tổng hợp sức chở thiết kế (DWT) và số lượt tàu cập cầu bến cứng theo kế hoạch của Cảng vụ Hàng hải TP.HCM – Vũng Tàu.',
        month: 'Tháng',
        dwt: 'Tổng DWT',
        calls: 'Lượt tàu',
        coverage: 'Ngày có dữ liệu',
        state: 'Trạng thái',
        total: 'Tổng cộng',
        empty: 'Chưa có dữ liệu cho năm',
        error: 'Không thể tải dữ liệu Cảng Sài Gòn lúc này.',
        retry: 'Thử lại',
        noUpdate: 'Chưa có dữ liệu',
        source: 'Nguồn: Cảng vụ Hàng hải TP.HCM – Vũng Tàu',
        updated: 'Cập nhật gần nhất',
        definition:
          'Tổng quan SGP chỉ tính tàu vào 2 cảng cầu bến cứng hợp nhất (Tân Thuận 100% và Sài Gòn – Hiệp Phước 90,54%), không tính bến phao chuyển tải CSG và khu Nhà Rồng – Khánh Hội đã ngừng khai thác hàng hóa chính. 4 cảng liên doanh tại Cái Mép được theo dõi ở tab riêng.',
        missing: 'lượt tàu chưa ghi DWT trên nguồn.',
        status: {
          complete: 'Đã tổng hợp',
          collecting: 'Đang thu thập',
          incomplete: 'Dữ liệu chưa đầy đủ',
          'no-data': 'Chưa có dữ liệu',
          future: 'Chưa đến tháng',
        },
      }
    : {
        back: 'Port directory',
        title: 'Saigon Port (SGP)',
        intro:
          'Tracks planned inbound vessels across Saigon Port’s two consolidated hard-berth terminals (Tan Thuan & Saigon – Hiep Phuoc), with four Cai Mep – Thi Vai joint ventures tracked separately.',
        yearTotal: 'Inbound vessel DWT',
        yearCalls: 'Inbound vessel calls',
        through: 'Data through',
        monthlyTitle: 'Monthly inbound vessel DWT',
        monthlyIntro:
          'Monthly totals of planned inbound vessel deadweight tonnage (DWT) and arrivals at consolidated hard-berth terminals from HCMC – Vung Tau Maritime Admin.',
        month: 'Month',
        dwt: 'Total DWT',
        calls: 'Arrivals',
        coverage: 'Days covered',
        state: 'Status',
        total: 'Total',
        empty: 'No data recorded for',
        error: 'Unable to load Saigon Port data right now.',
        retry: 'Retry',
        noUpdate: 'No data yet',
        source: 'Source: HCMC – Vung Tau Maritime Administration',
        updated: 'Last updated',
        definition:
          'SGP overview aggregates planned inbound calls at two consolidated hard-berth terminals only (Tan Thuan 100% and Saigon – Hiep Phuoc 90.54%), excluding CSG transfer buoys and the converted Nha Rong – Khanh Hoi area. Four Cai Mep joint ventures are tracked in a dedicated tab.',
        missing: 'arrivals had no DWT listed on the source.',
        status: {
          complete: 'Complete',
          collecting: 'In progress',
          incomplete: 'Incomplete data',
          'no-data': 'No data',
          future: 'Upcoming',
        },
      };
}
