
Tối ưu Kiosk cho iPad ngang (1024×768 / 1180×820) — tận dụng layout 2 cột và hiển thị banner sự kiện.

## Thay đổi

**1. Lấy thêm dữ liệu sự kiện**
- Trong `verify-kiosk-password/index.ts`: trả thêm `thumbnail_url`, `event_date`, `location` (nếu có) cùng kiosk session.

**2. Layout 2 cột cho iPad ngang (`src/pages/Kiosk.tsx`)**
- Container chính chuyển từ `max-w-2xl` → `max-w-6xl`, dùng grid `lg:grid-cols-2 gap-6` cho các bước `info` / `payment` / `success`.
- **Cột trái (Banner sự kiện)** — sticky, hiển thị:
  - Ảnh thumbnail sự kiện (aspect-video, rounded-2xl, object-cover)
  - Tên sự kiện (text-3xl bold)
  - Ngày, địa điểm (icon Calendar, MapPin)
  - Giá vé Kiosk nổi bật
  - Logo MyMirai + tag "Kiosk thanh toán"
- **Cột phải**: form nhập info / QR thanh toán / màn hình success hiện tại.

**3. Responsive**
- Mobile/portrait: vẫn 1 cột (banner trên, form dưới) — `grid-cols-1 lg:grid-cols-2`.
- Trên iPad ngang (≥1024px): 2 cột chia đều, không scroll dọc thừa.
- Tăng padding/font cho touch (`text-lg`, `h-12` cho input/button).

**4. Màn hình login Kiosk**
- Cũng mở rộng card login ra giữa với banner sự kiện đã chọn (preview ảnh + tên sau khi chọn event từ dropdown).

## Files

- `src/pages/Kiosk.tsx` — refactor JSX layout (login + 3 bước), không đổi business logic.
- `supabase/functions/verify-kiosk-password/index.ts` — thêm field event vào response.

## Lưu ý
- Không thay đổi logic thanh toán, realtime, fullscreen, auto-logout.
- Thumbnail đã có sẵn trong bảng `events` (bucket `pandoru-images`).
