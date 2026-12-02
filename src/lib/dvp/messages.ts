import type { Locale } from '../i18n';

const vi = {
  title: 'Cảng Đình Vũ',
  intro:
    'Theo dõi kế hoạch tàu vào, sức chở DWT hàng ngày tại Cảng Đình Vũ (DVP) và so sánh thị phần cụm container bán đảo Đình Vũ.',
  back: 'Về danh mục cảng',
  terminalName: 'Cảng Đình Vũ',
  monthlyTitle: 'DWT và lượt tàu vào theo tháng',
  monthlyIntro: 'Theo kế hoạch · Tổng hợp theo tháng · Toàn bộ lượt tàu cập Cảng Đình Vũ (DINH VU)',
  year: 'Năm',
  apply: 'Xem',
  loading: 'Đang tải…',
  month: 'Tháng',
  dwt: 'Tổng DWT',
  calls: 'Lượt tàu vào',
  avgDwt: 'DWT TB/lượt',
  coverage: 'Ngày có dữ liệu',
  state: 'Trạng thái',
  total: 'Tổng số liệu hiện có',
  empty: 'Chưa có dữ liệu cho năm',
  error: 'Chưa thể tải dữ liệu DVP. Vui lòng thử lại sau.',
  retry: 'Thử lại',
  updated: 'Cập nhật',
  through: 'Dữ liệu đến',
  noUpdate: 'Chưa có dữ liệu',
  yearTotal: 'DWT đã ghi nhận trong năm',
  yearCalls: 'Lượt tàu cập Đình Vũ',
  avgDwtLabel: 'DWT trung bình / lượt',
  coverageLabel: 'Độ phủ dữ liệu năm',
  definition:
    'DWT là trọng tải thiết kế của tàu, không phải lượng hàng hay TEU bốc dỡ thực tế. Thống kê lọc riêng điểm đến DINH VU trong kế hoạch điều động của Cảng vụ Hàng hải Hải Phòng, không nhân tỷ lệ sở hữu và tách biệt với các cảng lân cận cùng khu vực Đình Vũ.',
  source: 'Nguồn: Cảng vụ Hàng hải Hải Phòng',
  missing: 'lượt tàu thiếu DWT; tổng chỉ bao gồm DWT đã biết.',
  status: {
    future: 'Chưa đến kỳ',
    'no-data': 'Chưa có dữ liệu',
    collecting: 'Đang tổng hợp',
    complete: 'Đã tổng hợp',
    incomplete: 'Dữ liệu chưa đầy đủ',
  },
};

const en: typeof vi = {
  title: 'Dinh Vu Port',
  intro:
    'Track planned inbound vessel calls and DWT at Dinh Vu Port (DVP) alongside Dinh Vu peninsula container corridor shares.',
  back: 'Back to port directory',
  terminalName: 'Dinh Vu Port',
  monthlyTitle: 'Monthly inbound DWT & vessel calls',
  monthlyIntro: 'Planned arrivals · Monthly totals · All inbound calls at Dinh Vu Port (DINH VU)',
  year: 'Year',
  apply: 'View',
  loading: 'Loading…',
  month: 'Month',
  dwt: 'Total DWT',
  calls: 'Planned arrivals',
  avgDwt: 'Avg DWT/call',
  coverage: 'Days with data',
  state: 'Status',
  total: 'Available data total',
  empty: 'No data available for',
  error: 'Unable to load DVP data. Please try again later.',
  retry: 'Try again',
  updated: 'Updated',
  through: 'Data through',
  noUpdate: 'No data yet',
  yearTotal: 'Recorded DWT this year',
  yearCalls: 'Dinh Vu arrivals',
  avgDwtLabel: 'Average DWT / call',
  coverageLabel: 'Year data coverage',
  definition:
    'DWT measures a vessel’s design deadweight capacity, not actual cargo or TEU handled. Totals strictly match destination DINH VU from Hai Phong Maritime Administration schedules, unscaled by ownership and separated from neighboring Dinh Vu terminals.',
  source: 'Source: Hai Phong Maritime Administration',
  missing: 'arrivals have no DWT; totals include known DWT only.',
  status: {
    future: 'Upcoming',
    'no-data': 'No data',
    collecting: 'In progress',
    complete: 'Aggregated',
    incomplete: 'Incomplete data',
  },
};

export function dvpMessages(locale: Locale) {
  return locale === 'vi' ? vi : en;
}
