import type { Locale } from '@/lib/i18n';

export function pdnMessages(locale: Locale) {
  const vi = locale === 'vi';
  return {
    back: vi ? 'Danh mục cảng' : 'Port directory',
    title: vi ? 'Cảng Đồng Nai (PDN)' : 'Dong Nai Port (PDN)',
    intro: vi
      ? 'Theo dõi kế hoạch tàu biển, tổng DWT và sản lượng hàng khai báo tại Cụm cảng Gò Dầu (A & B · sông Thị Vải) từ Cảng vụ Hàng hải Đồng Nai.'
      : 'Track planned ocean & VR-SB vessel calls, total DWT, and declared cargo tonnage at the Go Dau (A & B · Thi Vai River) cluster from the Dong Nai Maritime Authority.',
    sourceName: vi ? 'Cảng vụ Hàng hải Đồng Nai (VMA)' : 'Dong Nai Maritime Authority (VMA)',
    scopeBannerTitle: vi
      ? 'Phạm vi số liệu: Chỉ bao gồm Cụm Gò Dầu A & B (~33% doanh thu · hàng rời & hàng lỏng)'
      : 'Data scope: Covers Go Dau A & B Cluster only (~33% revenue · bulk & liquid cargo)',
    scopeBannerBody: vi
      ? 'Mảng sà lan container nội địa tại Phân cảng Long Bình Tân (chiếm ~67% doanh thu PDN, 1,53 triệu TEU/năm) không thuộc phạm vi công bố của Cảng vụ Hàng hải Đồng Nai nên chỉ hiển thị thông tin cơ bản ở tab Long Bình Tân.'
      : 'Domestic inland container barges at Long Binh Tan (~67% of PDN revenue, 1.53M TEU/yr) are outside the Dong Nai Maritime Authority feed and are shown as basic profile information only on the Long Binh Tan tab.',
    yearLabel: vi ? 'Năm báo cáo' : 'Report year',
    totalDwt: vi ? 'Tổng DWT kế hoạch (Gò Dầu)' : 'Planned DWT (Go Dau)',
    totalCalls: vi ? 'Tổng lượt tàu vào (Gò Dầu)' : 'Inbound vessel calls (Go Dau)',
    avgDwt: vi ? 'DWT bình quân / lượt' : 'Avg DWT / vessel call',
    declaredTonnes: vi ? 'Sản lượng hàng khai báo' : 'Declared cargo tonnage',
    declaredTonnesSub: vi ? 'tấn (TNE/MT theo VMA)' : 'tonnes (VMA declared)',
    peakMonth: vi ? 'Tháng cao điểm' : 'Peak month',
    tableTitle: vi
      ? 'Tổng hợp kế hoạch tàu & hàng hóa Cụm Gò Dầu theo tháng'
      : 'Monthly Go Dau cluster vessel & cargo breakdown',
    colMonth: vi ? 'Tháng' : 'Month',
    colGoDauB: vi ? 'Gò Dầu B (DWT · lượt)' : 'Go Dau B (DWT · calls)',
    colGoDauA: vi ? 'Gò Dầu A (DWT · lượt)' : 'Go Dau A (DWT · calls)',
    colTotalDwt: vi ? 'Tổng DWT' : 'Total DWT',
    colCalls: vi ? 'Tổng lượt' : 'Total calls',
    colTonnes: vi ? 'Hàng khai báo (tấn)' : 'Declared tonnes',
    colCoverage: vi ? 'Ngày có dữ liệu' : 'Covered days',
    totalRow: vi ? 'Tổng năm' : 'Year total',
    loadError: vi
      ? 'Không thể tải dữ liệu tàu Cảng Đồng Nai lúc này. Vui lòng thử lại sau.'
      : 'Could not load Dong Nai Port vessel data right now. Please try again later.',
    todayTitle: vi ? 'Tàu dự kiến vào Cụm Gò Dầu hôm nay' : 'Today’s planned arrivals at Go Dau',
    todayEmpty: vi
      ? 'Chưa ghi nhận lượt tàu biển/VR-SB dự kiến vào Gò Dầu A & B trong ngày hôm nay.'
      : 'No planned ocean or VR-SB arrivals recorded for Go Dau A & B today.',
    todayUnavailable: vi
      ? 'Chưa có dữ liệu kế hoạch tàu cho hôm nay từ Cảng vụ Hàng hải Đồng Nai.'
      : 'No vessel schedule snapshot available yet for today from the Dong Nai Maritime Authority.',
    todayError: vi
      ? 'Không thể tải danh sách tàu vào Gò Dầu hôm nay.'
      : 'Could not load today’s vessel arrivals for Go Dau.',
    cargoDry: vi ? 'Hàng khô / Hàng rời' : 'Dry / Bulk cargo',
    cargoLiquid: vi ? 'Hàng lỏng & Khí LPG' : 'Liquid & LPG',
    cargoGeneral: vi ? 'Hàng tổng hợp / Khác' : 'General / Other cargo',
  };
}
