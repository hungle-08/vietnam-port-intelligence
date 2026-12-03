import { PDN_EPORT_URL, PDN_WEBSITE } from './presentation';

export type BilingualText = { vi: string; en: string };

export const PDN_PORT_PROFILE = {
  ticker: 'PDN',
  exchange: 'HOSE',
  photo: '/images/ports/pdn-godau.jpg',
  website: PDN_WEBSITE,
  eportUrl: PDN_EPORT_URL,
  name: {
    vi: 'CTCP Cảng Đồng Nai',
    en: 'Dong Nai Port JSC',
  },
  location: {
    vi: 'KCN Gò Dầu (sông Thị Vải, Xã Phước Thái) & Long Bình Tân (sông Đồng Nai, TP. Biên Hòa), tỉnh Đồng Nai',
    en: 'Go Dau IP (Thi Vai River, Phuoc Thai) & Long Binh Tan (Dong Nai River, Bien Hoa), Dong Nai Province',
  },
  summary: {
    vi: 'Doanh nghiệp cảng biển loại I trực thuộc Tổng Công ty Sonadezi (SNZ nắm 51%), vận hành 2 trung tâm khai thác lớn là Cụm cảng nước sâu Gò Dầu A & B trên sông Thị Vải (đón tàu đến 30.000 DWT) và Phân cảng Long Bình Tân trên sông Đồng Nai, phục vụ hơn 50 KCN vùng kinh tế trọng điểm phía Nam.',
    en: 'Class-I port operator majority-owned by Sonadezi (SNZ 51%), operating two major hubs: the Go Dau A & B deep-water cluster on the Thi Vai River (vessels up to 30,000 DWT) and Long Binh Tan on the Dong Nai River, serving 50+ industrial parks across Southern Vietnam.',
  },
  keySpecs: [
    {
      label: { vi: 'Cụm Gò Dầu (A & B)', en: 'Go Dau Cluster (A & B)' },
      value: { vi: '8 cầu đang khai thác + B6', en: '8 active berths + B6' },
      note: {
        vi: 'Gò Dầu A (A1–A3) & Gò Dầu B (B1–B5) ven sông Thị Vải; cầu B6 (30.000 DWT) đã hoàn tất nạo vét',
        en: 'Go Dau A (A1–A3) & Go Dau B (B1–B5) on the Thi Vai River; Berth B6 (30,000 DWT) dredged',
      },
    },
    {
      label: { vi: 'Cỡ tàu lớn nhất (Gò Dầu)', en: 'Max vessel class (Go Dau)' },
      value: { vi: '30.000 DWT', en: '30,000 DWT' },
      note: {
        vi: 'Chuyên khai thác hàng rời, xỉ sắt, than, alumin, xi măng, sắt thép, hóa chất và khí hóa lỏng LPG',
        en: 'Handles dry bulk, iron slag, coal, alumina, cement, steel, chemicals, and LPG tankers',
      },
    },
    {
      label: { vi: 'Tổng quy mô toàn hệ thống', en: 'Total system footprint' },
      value: { vi: '78,7 ha · ~9 triệu tấn/năm', en: '78.7 ha · ~9M tonnes/yr' },
      note: {
        vi: 'Bao gồm Gò Dầu A/B (~33% doanh thu) và Long Bình Tân (~67% doanh thu mảng sà lan container)',
        en: 'Includes Go Dau A/B (~33% revenue) and Long Binh Tan (~67% domestic barge container revenue)',
      },
    },
  ],
  revenueSplit: {
    containerPercent: 67,
    generalBulkPercent: 33,
    containerNote: {
      vi: 'Mảng Container – Kho vận (1.061 tỷ đồng · 1,53 triệu TEU năm 2025, chủ yếu sà lan nội địa tại Long Bình Tân — chưa có dữ liệu tàu trực tuyến)',
      en: 'Container & Logistics (VND 1,061B · 1.53M TEU in 2025, primarily inland barges at Long Binh Tan — not covered by maritime feed)',
    },
    generalBulkNote: {
      vi: 'Mảng Hàng tổng hợp – Hàng rời – Hàng lỏng (515 tỷ đồng · 7,65 triệu tấn năm 2025, chủ yếu tàu biển & VR-SB tại Gò Dầu A & B — ĐANG THEO DÕI TRỰC TIẾP)',
      en: 'General, Bulk & Liquid Cargo (VND 515B · 7.65M tonnes in 2025, ocean & VR-SB vessels at Go Dau A & B — LIVE TRACKED)',
    },
  },
  financials: [
    {
      period: { vi: 'Thực hiện cả năm 2025 (ĐHĐCĐ 2026)', en: 'FY 2025 Actual (2026 AGM)' },
      kind: 'actual' as const,
      revenue: { vi: '1.616 tỷ đồng', en: 'VND 1,616B' },
      profit: { vi: 'LNST 436 tỷ đồng (+26% YoY)', en: 'NPAT VND 436B (+26% YoY)' },
      note: {
        vi: 'Container đạt 1,53 triệu TEU (1.061 tỷ, ~67%); Hàng tổng hợp đạt 7,65 triệu tấn (515 tỷ, ~33%). Cổ tức 40%.',
        en: 'Container: 1.53M TEU (VND 1,061B, ~67%); General/bulk: 7.65M tonnes (VND 515B, ~33%). 40% dividend.',
      },
    },
    {
      period: { vi: 'Thực hiện 9 tháng đầu năm 2026', en: '9M 2026 Actual' },
      kind: 'actual' as const,
      revenue: { vi: 'Biên gộp ~40%', en: '~40% gross margin' },
      profit: { vi: 'LNST >369 tỷ đồng (+11% YoY)', en: 'NPAT >VND 369B (+11% YoY)' },
      note: {
        vi: 'Hoàn thành ~81% kế hoạch lợi nhuận năm 2026. Đẩy nhanh dự án cầu B6 (30.000 DWT) và kho xăng dầu Gò Dầu cung ứng sân bay Long Thành.',
        en: '~81% of FY 2026 profit target achieved. Advancing Berth B6 (30,000 DWT) and Go Dau fuel depot for Long Thanh Airport.',
      },
    },
  ],
  financialNote: {
    vi: 'Số liệu tài chính theo báo cáo ĐHĐCĐ thường niên 2026 và BCTC 9T/2026 của CTCP Cảng Đồng Nai. Tổng DWT kế hoạch và tấn hàng khai báo trong các biểu đồ bên trên chỉ phản ánh hoạt động tàu biển & tàu pha sông biển tại Cụm Gò Dầu (A & B).',
    en: 'Financial figures per PDN 2026 AGM report and 9M 2026 disclosures. Planned DWT and declared cargo tonnage above reflect only ocean & VR-SB vessel calls at the Go Dau (A & B) cluster.',
  },
  zoneProfiles: {
    PDN_GO_DAU_B: {
      title: { vi: 'Bến cảng Gò Dầu B (BC187)', en: 'Go Dau B Terminal (BC187)' },
      river: { vi: 'Sông Thị Vải · KCN Gò Dầu, xã Phước Thái, Đồng Nai', en: 'Thi Vai River · Go Dau IP, Phuoc Thai, Dong Nai' },
      berths: { vi: '5 cầu đang khai thác (B1–B5) + cầu B6 (30.000 DWT) đang hoàn thiện', en: '5 active berths (B1–B5) + Berth B6 (30,000 DWT) nearing completion' },
      maxVessel: { vi: 'Đến 30.000 DWT (thực tế ghi nhận tàu đến 29.794 DWT)', en: 'Up to 30,000 DWT (observed vessels up to 29,794 DWT)' },
      cargoFocus: {
        vi: 'Trọng tâm hàng rời trọng tải lớn (xỉ sắt, than, alumin, phôi thép, tôn cuộn) và dự án kho xăng dầu Gò Dầu cung ứng nhiên liệu sân bay Long Thành.',
        en: 'Core heavy-bulk terminal (iron slag, coal, alumina, steel coils/billets) and host of the Go Dau fuel depot project supplying Long Thanh International Airport.',
      },
    },
    PDN_GO_DAU_A: {
      title: { vi: 'Bến cảng Gò Dầu A (BC186)', en: 'Go Dau A Terminal (BC186)' },
      river: { vi: 'Sông Thị Vải · KCN Gò Dầu, xã Phước Thái, Đồng Nai', en: 'Thi Vai River · Go Dau IP, Phuoc Thai, Dong Nai' },
      berths: { vi: '3 cầu cảng (A1, A2, A3 · cầu A3 dài ~220 m)', en: '3 berths (A1, A2, A3 · Berth A3 ~220 m)' },
      maxVessel: { vi: 'Đến 20.000 – 30.000 DWT (tùy cầu A1–A3)', en: 'Up to 20,000–30,000 DWT (across Berths A1–A3)' },
      cargoFocus: {
        vi: 'Khai thác kết hợp hàng tổng hợp, xi măng, bột đá, hóa chất và tàu khí hóa lỏng (LPG) tần suất cao phục vụ các KCN Đồng Nai – Bà Rịa – Vũng Tàu.',
        en: 'Handles general cargo, cement, mineral powder, industrial chemicals, and high-frequency LPG tankers serving Dong Nai and Ba Ria–Vung Tau industrial parks.',
      },
    },
  },
  shareholders: [
    {
      name: {
        vi: 'Tổng Công ty Phát triển Khu công nghiệp (Sonadezi · SNZ)',
        en: 'Sonadezi Corporation (UPCoM: SNZ)',
      },
      role: { vi: 'Công ty mẹ chi phối', en: 'Controlling parent' },
      percent: 51.0,
    },
    {
      name: {
        vi: 'Tổng Công ty CP Đường sông Miền Nam (Sowatco · SWC)',
        en: 'Southern Waterborne Transport Corp (UPCoM: SWC)',
      },
      role: { vi: 'Cổ đông chiến lược vận tải thủy', en: 'Strategic waterway partner' },
      percent: 20.25,
    },
    {
      name: {
        vi: 'CTCP Transimex (HOSE: TMS)',
        en: 'Transimex Corporation (HOSE: TMS)',
      },
      role: { vi: 'Cổ đông chiến lược logistics', en: 'Strategic logistics investor' },
      percent: 9.63,
    },
    {
      name: {
        vi: 'Cổ đông tổ chức & cá nhân khác',
        en: 'Other institutional & public shareholders',
      },
      role: { vi: 'Tự do chuyển nhượng trên HOSE', en: 'HOSE free float & others' },
      percent: 19.12,
    },
  ],
};

export const PDN_LONG_BINH_TAN_PROFILE = {
  title: {
    vi: 'Phân cảng Long Bình Tân (Sông Đồng Nai)',
    en: 'Long Binh Tan Branch (Dong Nai River)',
  },
  bannerTitle: {
    vi: 'Chưa cung cấp số liệu theo dõi tàu/sà lan cho mảng Container nội địa (chiếm ~67% doanh thu PDN)',
    en: 'Live vessel/barge tracking unavailable for the Domestic Container Barge segment (~67% of PDN revenue)',
  },
  banner: {
    vi: 'Phân cảng Long Bình Tân là trung tâm khai thác mảng Container – Kho vận đóng góp khoảng 67% doanh thu khai thác của PDN (1.061 tỷ đồng · 1,53 triệu TEU năm 2025). Tuy nhiên, gần như toàn bộ sản lượng container tại đây vận chuyển bằng sà lan container nội địa (thuộc quản lý Cảng vụ Đường thủy nội địa, không công bố trên cổng Cảng vụ Hàng hải Đồng Nai) và hệ thống ePort (vietnamhub.vn) yêu cầu tài khoản đăng nhập riêng. Vì vậy trang này chỉ cung cấp hồ sơ thông tin cơ bản và không hiển thị biểu đồ DWT/lượt tàu cho Long Bình Tân để tránh phản ánh sai lệch quy mô khai thác thực tế.',
    en: 'Long Binh Tan is PDN’s container & logistics hub, generating roughly 67% of operating revenue (VND 1,061B and 1.53M TEU in 2025). However, almost all container traffic moves via domestic inland barges regulated by the Inland Waterways Authority (not published on the Dong Nai Maritime Authority VMA portal), while PDN’s vietnamhub.vn ePort requires customer login. Accordingly, this tab provides basic facility information only and intentionally omits vessel/DWT charts to avoid misrepresenting true terminal throughput.',
  },
  specs: [
    {
      label: { vi: 'Vị trí địa lý', en: 'Location' },
      value: {
        vi: 'Phường Long Bình Tân, TP. Biên Hòa, Đồng Nai',
        en: 'Long Binh Tan Ward, Bien Hoa, Dong Nai',
      },
      note: {
        vi: 'Ngay chân cầu Đồng Nai, mặt tiền Quốc lộ 1 — cửa ngõ kết nối hơn 50 KCN Đồng Nai, Bình Dương và TP.HCM',
        en: 'At the foot of Dong Nai Bridge on National Highway 1 — gateway to 50+ industrial parks across Dong Nai, Binh Duong, and HCMC',
      },
    },
    {
      label: { vi: 'Cầu bến & Cỡ tàu', en: 'Berths & Vessel Class' },
      value: {
        vi: 'Cầu số 2, Cầu số 3 & cầu liên kết · ≤5.000 DWT',
        en: 'Berth 2, Berth 3 & connecting wharf · ≤5,000 DWT',
      },
      note: {
        vi: 'Nằm trên sông Đồng Nai; phục vụ chủ lực sà lan container trung chuyển đi Cát Lái & cụm nước sâu Cái Mép – Thị Vải',
        en: 'On the Dong Nai River; serves container feeder barges connecting to Cat Lai and the Cai Mep – Thi Vai deep-water hub',
      },
    },
    {
      label: { vi: 'Mảng hàng & Quy mô 2025', en: 'Cargo Focus & 2025 Scale' },
      value: {
        vi: '1,53 triệu TEU · 1.061 tỷ đồng (~67% doanh thu)',
        en: '1.53M TEU · VND 1,061B (~67% of revenue)',
      },
      note: {
        vi: 'Đóng rút container, bãi container rỗng mở rộng (+2 ha), kho ngoại quan và dịch vụ đầu kéo điện / logistics xanh',
        en: 'Container stuffing/unstuffing, expanded empty container depot (+2 ha), bonded warehouses, and electric tractor green logistics',
      },
    },
    {
      label: { vi: 'Hạ tầng giao thông 2025', en: '2025 Traffic Access' },
      value: {
        vi: 'Phân luồng 2 chiều dưới gầm cầu Đồng Nai',
        en: 'Two-way routing under Dong Nai Bridge',
      },
      note: {
        vi: 'Triển khai từ đầu 2025 giúp xe container ra vào Quốc lộ 1 thuận lợi, giảm ùn tắc nút giao Ngã tư Vũng Tàu',
        en: 'Implemented in early 2025 to streamline National Highway 1 access and relieve Vung Tau Intersection congestion',
      },
    },
  ],
  sowatcoDistinction: {
    vi: 'Lưu ý phân biệt: Trên dữ liệu Cảng vụ Hàng hải Đồng Nai có mã K0005 ("Cảng thủy nội địa Long Bình") tiếp nhận tàu container như SOWATCO MASTER — đây là Cảng SOWATCO Long Bình (TP. Thủ Đức, thuộc Tổng Công ty Đường sông Miền Nam – SWC), KHÔNG thuộc tài sản khai thác của PDN và được hệ thống loại trừ hoàn toàn.',
    en: 'Scope distinction: Dong Nai VMA records harbour code K0005 ("Long Binh Inland Port") handling container vessels such as SOWATCO MASTER — that facility belongs to SOWATCO (SWC, Thu Duc City), NOT PDN, and is strictly excluded from PDN data.',
  },
};
