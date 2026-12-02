import type { Locale } from '../i18n';

const vi = {
  title: 'Gemadept',
  intro:
    'Theo dõi kế hoạch tàu cập cảng và sức chở DWT tại 2 cảng biển chủ lực Nam Đình Vũ và Gemalink (GMD).',
  back: 'Về danh mục cảng',
  monthlyTitle: 'DWT và lượt tàu vào',
  monthlyIntro: 'Theo kế hoạch · Tổng hợp theo tháng · Không điều chỉnh theo tỷ lệ sở hữu',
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
  error: 'Chưa thể tải dữ liệu GMD. Vui lòng thử lại sau.',
  retry: 'Thử lại',
  updated: 'Cập nhật',
  through: 'Dữ liệu đến',
  noUpdate: 'Chưa có dữ liệu',
  yearTotal: 'DWT đã ghi nhận trong năm',
  yearCalls: 'Lượt vào theo kế hoạch',
  definition:
    'DWT là trọng tải thiết kế của tàu, không phải sản lượng TEU hay tấn hàng bốc dỡ thực tế. Thống kê tổng hợp toàn bộ lượt tàu vào tại Cảng Nam Đình Vũ (Cảng vụ Hải Phòng) và Cảng Quốc tế Gemalink (Cảng vụ TP.HCM – Vũng Tàu), không nhân tỷ lệ sở hữu và loại trừ các cảng đã thoái vốn (Nam Hải, Nam Hải Đình Vũ).',
  source: 'Nguồn: Cảng vụ Hải Phòng & Cảng vụ TP.HCM – Vũng Tàu',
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
  title: 'Gemadept',
  intro:
    'Track planned inbound vessel calls and DWT capacity across GMD’s two flagship seaports: Nam Dinh Vu and Gemalink.',
  back: 'Back to port directory',
  monthlyTitle: 'Inbound DWT & vessel calls',
  monthlyIntro: 'Planned arrivals · Monthly totals · No ownership weighting',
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
  error: 'Unable to load GMD data. Please try again later.',
  retry: 'Try again',
  updated: 'Updated',
  through: 'Data through',
  noUpdate: 'No data yet',
  yearTotal: 'Recorded DWT this year',
  yearCalls: 'Planned arrivals',
  definition:
    'DWT is a vessel’s design deadweight capacity, not actual TEU or cargo throughput. Totals combine planned inbound arrivals at Nam Dinh Vu (Hai Phong Maritime Admin) and Gemalink (HCMC – Vung Tau Maritime Admin) without ownership weighting, excluding divested terminals (Nam Hai, Nam Hai Dinh Vu).',
  source: 'Source: Hai Phong & HCMC – Vung Tau Maritime Administrations',
  missing: 'arrivals have no DWT; totals include known DWT only.',
  status: {
    future: 'Upcoming',
    'no-data': 'No data',
    collecting: 'In progress',
    complete: 'Aggregated',
    incomplete: 'Incomplete data',
  },
};

export function gmdMessages(locale: Locale) {
  return locale === 'vi' ? vi : en;
}
