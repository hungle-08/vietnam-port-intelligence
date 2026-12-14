# Cloudflare Worker cho lịch đồng bộ kế hoạch tàu (PHP, GMD, CDN, Đồng Nai)

Worker thống nhất thay thế toàn bộ Vercel Crons cho 4 nguồn kế hoạch tàu. Lịch chạy hàng ngày theo giờ Việt Nam (UTC+7):

- **Khung sáng:** `08:02` (chính), `08:22` (kiểm tra lại 1), `08:42` (kiểm tra lại 2)
- **Khung chiều:** `14:02` (chính), `14:22` (kiểm tra lại 1), `14:42` (kiểm tra lại 2)

Cloudflare dùng giờ UTC nên cấu hình `2,22,42 1,7 * * *` chỉ tốn **1 Cron Trigger** (tổng toàn tài khoản 2/5 Cron Triggers của gói Free cùng với `vietnam-port-youtube-live`).

## Cơ chế Hybrid

- **CDN (Đà Nẵng) & Đồng Nai:** Worker gọi `GET /api/cron/cdn-vessel-plans` và `GET /api/cron/dongnai-vessel-plans` trên Vercel để giữ crawl nhiều subrequest trên Vercel (không đụng giới hạn 50 subrequests của Cloudflare Free).
- **PHP (Hải Phòng) & GMD (TP.HCM – Vũng Tàu):**
  1. Worker gọi `GET ?probe=1` trước — nếu job đã hoàn thành ở lượt `:02` (`due: false`) thì các lượt `:22` và `:42` bỏ qua ngay, không gọi thừa sang server Cảng vụ.
  2. Nếu `due: true`, Worker fetch trực tiếp 4 trang HTML từ Cloudflare Edge, nén `gzip` rồi `POST` về endpoint Vercel để Next.js parse, kiểm tra hợp lệ và lưu Neon DB.

## Chuẩn bị

- Có tài khoản Cloudflare Workers và còn ít nhất 1 Cron Trigger trong hạn mức (tối đa 5 trên gói Free).
- Website Vercel production đã deploy bản mới nhất có nhánh `GET ?probe=1` và `POST` cho PHP/GMD, và biến môi trường `CRON_SECRET` đã thiết lập trên Vercel.
- `APP_URL` là URL gốc HTTPS của website Vercel (ví dụ `https://example.vercel.app`); `CRON_SECRET` phải trùng chính xác với Vercel. Không đưa secret vào source hay chat.

## Tạo và triển khai Worker

1. Trong Cloudflare Dashboard, mở **Workers & Pages** → **Create application** → **Create Worker**. Đặt tên `vietnam-port-vessel-plans` và triển khai Worker mặc định ban đầu.
2. Vào **Settings → Variables and Secrets**:
   - Thêm `APP_URL` dạng **Text** với URL gốc HTTPS của Vercel.
   - Thêm `CRON_SECRET` dạng **Secret**, trùng chính xác giá trị `CRON_SECRET` trên Vercel.
3. Trong terminal tại thư mục gốc repository, đăng nhập (nếu chưa đăng nhập) và triển khai:

   ```bash
   npx wrangler@4 login
   npx wrangler@4 deploy --config workers/vessel-plans/wrangler.toml --keep-vars
   ```

   `--keep-vars` giữ nguyên biến và secret đã thiết lập trong Dashboard.
4. Kiểm tra **Settings → Triggers → Cron Triggers** đã hiển thị lịch `2,22,42 1,7 * * *`. Thay đổi cron trên Cloudflare có thể mất đến 15 phút để lan truyền.
5. Kiểm tra **Workers Logs** và **Cron Events** sau lượt chạy tiếp theo (dòng log `Vessel plans cron: php=..., gmd=..., cdn=..., dongnai=...`) và đối chiếu bảng `vessel_daily_job_runs` trên Neon.

## Kiểm thử local

```bash
npm test -- tests/vessel-plans-worker.test.ts
```
