import type { Locale } from '../i18n';

const vi = {
  title: 'Cảng Đà Nẵng',
  intro: 'Theo dõi kế hoạch tàu cập cảng và sức chở DWT tại Bến cảng Tiên Sa (CDN).',
  back: 'Về danh mục cảng',
  terminalName: 'Cảng Tiên Sa',
  monthlyTitle: 'DWT và lượt tàu vào',
  monthlyIntro: 'Theo kế hoạch · Tổng hợp theo tháng · Toàn bộ lượt cập Bến cảng Tiên Sa',
  year: 'Năm',
  apply: 'Xem',
  loading: 'Đang tải…',
  month: 'Tháng',
  dwt: 'Tổng DWT',
  calls: 'Lượt tàu vào',
  coverage: 'Ngày có dữ liệu',
  state: 'Trạng thái',
  total: 'Tổng số liệu hiện có',
  empty: 'Chưa có dữ liệu cho năm',
  error: 'Chưa thể tải dữ liệu CDN. Vui lòng thử lại sau.',
  retry: 'Thử lại',
  updated: 'Cập nhật',
  through: 'Dữ liệu đến',
  noUpdate: 'Chưa có dữ liệu',
  yearTotal: 'DWT đã ghi nhận trong năm',
  yearCalls: 'Lượt tàu cập Tiên Sa',
  definition:
    'DWT là trọng tải thiết kế của tàu, không phải lượng hàng bốc dỡ. Thống kê gộp chung toàn bộ lượt tàu cập Bến cảng Tiên Sa (BC78), bao gồm cả tàu cập thẳng và tàu chuyển cầu từ khu neo/hoa tiêu, không phân tách loại hàng.',
  source: 'Nguồn: Cảng vụ Hàng hải Đà Nẵng',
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
  title: 'Port of Da Nang',
  intro: 'Track planned inbound vessel calls and DWT capacity at Tien Sa Port (CDN).',
  back: 'Back to port directory',
  terminalName: 'Tien Sa Port',
  monthlyTitle: 'Inbound DWT & vessel calls',
  monthlyIntro: 'Planned arrivals · Monthly totals · All inbound calls at Tien Sa Port',
  year: 'Year',
  apply: 'View',
  loading: 'Loading…',
  month: 'Month',
  dwt: 'Total DWT',
  calls: 'Planned arrivals',
  coverage: 'Days with data',
  state: 'Status',
  total: 'Available data total',
  empty: 'No data available for',
  error: 'Unable to load CDN data. Please try again later.',
  retry: 'Try again',
  updated: 'Updated',
  through: 'Data through',
  noUpdate: 'No data yet',
  yearTotal: 'Recorded DWT this year',
  yearCalls: 'Tien Sa arrivals',
  definition:
    'DWT is a vessel’s design deadweight capacity, not actual cargo handled. Totals combine all inbound vessels berthing at Tien Sa Port (BC78)—both direct arrivals and anchorage shifts—without splitting by cargo type.',
  source: 'Source: Da Nang Maritime Administration',
  missing: 'arrivals have no DWT; totals include known DWT only.',
  status: {
    future: 'Upcoming',
    'no-data': 'No data',
    collecting: 'In progress',
    complete: 'Aggregated',
    incomplete: 'Incomplete data',
  },
};

export function cdnMessages(locale: Locale) {
  return locale === 'vi' ? vi : en;
}
