import type { Locale } from '../i18n';

const vi = {
  title: 'Cảng Xanh VIP',
  intro:
    'Theo dõi kế hoạch tàu vào, sức chở DWT hàng ngày tại Cảng Xanh VIP (VGR) và so sánh thị phần cụm container bán đảo Đình Vũ.',
  back: 'Về danh mục cảng',
  terminalName: 'Cảng Xanh VIP',
  monthlyTitle: 'DWT và lượt tàu vào theo tháng',
  monthlyIntro:
    'Theo kế hoạch · Tổng hợp theo tháng · Toàn bộ lượt tàu cập Cảng Xanh VIP (VIP GREEN PORT)',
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
  error: 'Chưa thể tải dữ liệu VGR. Vui lòng thử lại sau.',
  retry: 'Thử lại',
  updated: 'Cập nhật',
  through: 'Dữ liệu đến',
  noUpdate: 'Chưa có dữ liệu',
  yearTotal: 'DWT đã ghi nhận trong năm',
  yearCalls: 'Lượt tàu cập Cảng Xanh VIP',
  avgDwtLabel: 'DWT trung bình / lượt',
  coverageLabel: 'Độ phủ dữ liệu năm',
  definition:
    'DWT là trọng tải thiết kế của tàu, không phải lượng hàng hay TEU bốc dỡ thực tế. Thống kê lọc chính xác điểm đến VIP GREEN PORT từ bản lưu toàn vùng của Cảng vụ Hàng hải Hải Phòng, tách biệt hoàn toàn với Cảng Xanh (GREEN PORT) và Nam Hải Đình Vũ của công ty mẹ VSC.',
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
  title: 'VIP Greenport',
  intro:
    'Track planned inbound vessel calls and DWT at VIP Greenport (VGR) alongside Dinh Vu peninsula container corridor shares.',
  back: 'Back to port directory',
  terminalName: 'VIP Greenport',
  monthlyTitle: 'Monthly inbound DWT & vessel calls',
  monthlyIntro:
    'Planned arrivals · Monthly totals · All inbound calls at VIP Greenport (VIP GREEN PORT)',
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
  error: 'Unable to load VGR data. Please try again later.',
  retry: 'Try again',
  updated: 'Updated',
  through: 'Data through',
  noUpdate: 'No data yet',
  yearTotal: 'Recorded DWT this year',
  yearCalls: 'VIP Greenport arrivals',
  avgDwtLabel: 'Average DWT / call',
  coverageLabel: 'Year data coverage',
  definition:
    'DWT measures a vessel’s design deadweight capacity, not actual cargo or TEU handled. Totals strictly match destination VIP GREEN PORT from whole-region Hai Phong Maritime Administration schedules, excluding parent VSC’s separate Greenport (GREEN PORT) and Nam Hai Dinh Vu terminals.',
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

export function vgrMessages(locale: Locale) {
  return locale === 'vi' ? vi : en;
}
