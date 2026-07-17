## Mục tiêu

Mở rộng nền tảng MyMirai thành **multi-tenant SaaS** cho module Sự kiện / Vé / Check-in / SePay. Superadmin MiraiJC tạo & quản lý các **tài khoản khách hàng** (bên thứ ba). Khách đăng nhập vào **Admin 2** — giao diện gọn, tối giản, chỉ chứa các chức năng liên quan tới sự kiện của họ. Dữ liệu tách biệt tuyệt đối qua `tenant_id` + RLS. Thiết kế phẳng, không màu mè, ưu tiên dễ dùng.

---

## 1. Database

### Bảng `tenants`
| Cột | Mô tả |
|---|---|
| `id` uuid PK | |
| `name` text | Tên tổ chức / công ty khách |
| `slug` text unique | Dùng cho URL & định danh |
| `owner_email` text | Email đăng nhập |
| `owner_user_id` uuid FK auth.users | |
| `contact_phone` text | Liên hệ |
| `logo_url` text | Logo hiển thị trong Admin 2 |
| `brand_color` text | Màu nhấn (tùy chọn, mặc định primary) |
| `expires_at` timestamptz | Ngày hết hạn sử dụng |
| `is_active` boolean | Bật/tắt nhanh |
| `plan` text | free / standard / enterprise (metadata) |
| `max_events` int | Giới hạn số event (nullable = unlimited) |
| `max_tickets_per_month` int | Giới hạn số vé phát/tháng |
| `sepay_api_token` text | Token SePay riêng |
| `sepay_account_number` text | |
| `sepay_bank_code` text | |
| `sepay_account_holder` text | |
| `sender_email_name` text | Tên hiển thị khi gửi email vé |
| `notes` text | Ghi chú nội bộ superadmin |
| `created_at` / `updated_at` | |

### Role & helper
- Thêm `'tenant_admin'` vào enum `app_role`.
- `get_user_tenant_id(uuid)` — đã có, giữ nguyên.
- `is_tenant_expired(uuid)` — đã có.
- `can_access_tenant_row(uuid)` — đã có; dùng nhất quán trong RLS.
- Thêm `tenant_usage_stats(tenant_id)` — returns jsonb (events_count, tickets_count, revenue_this_month).

### Cột `tenant_id UUID NULL` (FK tenants ON DELETE CASCADE)
Áp dụng cho: `events`, `event_registrations`, `event_ticket_tiers`, `tickets`, `fpt_student_registrations`, `kiosk_sessions`, `ticket_sessions`, `google_sheets` (sheet đồng bộ sự kiện của tenant), `speakers` (nếu tenant dùng speaker).
- `NULL` = dữ liệu MiraiJC gốc.
- Trigger `BEFORE INSERT` tự gắn `tenant_id` từ `get_user_tenant_id(auth.uid())`.

### RLS pattern (áp dụng đồng nhất)
- SELECT/UPDATE/DELETE: `can_access_tenant_row(tenant_id)`
- INSERT: `can_access_tenant_row(tenant_id) AND NOT is_tenant_expired(tenant_id)` (tenant hết hạn → chỉ đọc, không ghi mới)
- Superadmin vẫn thấy tất cả.

### Bảng phụ
- `tenant_audit_log` — mọi hành động superadmin lên tenant (create/edit/expire/reset password) để truy vết.

---

## 2. Backend (edge functions)

### Mới
**`tenant-admin`** (superadmin only, verify_jwt=true) — actions:
- `list` (kèm usage stats)
- `create` (tạo auth user + role + row tenants + audit log)
- `update` (thông tin, giới hạn, expires_at, is_active)
- `reset_password`
- `delete` (soft-delete: is_active=false + optional purge sau X ngày)
- `impersonate` (superadmin lấy short-lived session để hỗ trợ khách — có audit)
- `get_usage` (dashboard số liệu)

**`tenant-self`** (tenant_admin only) — actions cho khách tự quản:
- `get_profile` / `update_profile` (logo, tên hiển thị, sender name)
- `update_sepay` (token, STK, ngân hàng, chủ TK)
- `test_sepay` (gọi API SePay verify token hợp lệ)
- `get_usage` (số event / vé đã dùng vs giới hạn)

### Cập nhật edge functions hiện có
Tất cả function xử lý sự kiện/vé đọc `tenant_id` từ event/registration → nếu có tenant, dùng cấu hình của tenant:
- `verify-event-payment`, `verify-payment` → SePay token tenant
- `send-ticket-email`, `send-fpt-payment-email` → sender name tenant, footer branding tenant
- `generate-ticket` → template mặc định hoặc template riêng của tenant (v2)
- `manual-send-ticket`, `manual-confirm-payment` → check quyền tenant_admin trên tenant sở hữu

### Chặn quá hạn
- Trong AuthContext: fetch tenant sau login → nếu `expires_at < now()` hoặc `!is_active` → `signOut()` + toast "Tài khoản đã hết hạn hoặc bị vô hiệu hóa".
- RLS INSERT đã chặn ở tầng DB.
- Cron `check-tenant-expiry` (daily): gửi email cảnh báo 7 ngày / 1 ngày trước hết hạn.

---

## 3. Frontend

### Trang mới
- `src/pages/TenantAdmin.tsx` — layout **Admin 2** dành cho tenant_admin. Route `/tenant`.
- `src/pages/tenant/TenantEvents.tsx` — quản lý sự kiện (reuse component `Events` với filter tenant).
- `src/pages/tenant/TenantTickets.tsx` — vé & check-in.
- `src/pages/tenant/TenantCheckIn.tsx` — mở kiosk / scan QR.
- `src/pages/tenant/TenantSepay.tsx` — cấu hình thanh toán.
- `src/pages/tenant/TenantProfile.tsx` — thông tin công ty, logo, đổi mật khẩu.
- `src/pages/tenant/TenantUsage.tsx` — dashboard usage (events, vé, doanh thu).

### Component mới
- `src/components/tenant/TenantSidebar.tsx` — sidebar tối giản 5 mục: Dashboard, Sự kiện, Vé/Check-in, Thanh toán SePay, Cài đặt.
- `src/components/tenant/TenantHeader.tsx` — logo tenant + user menu + badge "Hết hạn còn N ngày".
- `src/components/TenantManagement.tsx` — trang superadmin trong `/admin/tenants`:
  - Bảng danh sách (tên, email, plan, expires, is_active, usage)
  - Nút Tạo mới, Sửa, Reset password, Vô hiệu hóa, Xóa, Impersonate
  - Filter: active/expired/all, search theo tên/email
- `src/components/tenant/TenantFormDialog.tsx` — form create/edit
- `src/components/tenant/TenantUsageCard.tsx`

### Cập nhật hiện có
- `AuthContext.tsx`:
  - Thêm `tenant` state, `isTenantExpired`, `tenantDaysLeft`
  - Redirect logic: tenant_admin → `/tenant`; nếu vào `/admin` → redirect
- `ProtectedRoute.tsx`: prop `requireTenantAdmin`, `requireSuperadmin`
- `Admin.tsx`: nếu tenant_admin → redirect `/tenant`
- `AdminSidebar.tsx`: giữ item "Khách hàng" (đã có) cho superadmin
- `App.tsx`: route `/tenant/*` gói `<ProtectedRoute requireTenantAdmin>`
- `Events.tsx`, `Tickets.tsx`, `Kiosk.tsx`, `CheckTicket.tsx`, `FptStudentManagement.tsx`: RLS lo filter, chỉ đảm bảo UI không hardcode "MiraiJC"

### Nguyên tắc thiết kế Admin 2
- Sidebar cố định trái, không collapse phức tạp
- Không dùng gradient, không glass effect nặng — nền `bg-background`, border phẳng
- Typography: rõ ràng, không animation thừa
- Tất cả label tiếng Việt
- Trang mặc định = Dashboard với 4 số liệu lớn: Sự kiện đang mở / Vé đã bán / Doanh thu tháng / Ngày còn lại
- Empty state hướng dẫn từng bước (Tạo sự kiện đầu tiên → Cấu hình SePay → Bán vé)

---

## 4. Luồng người dùng

### Superadmin tạo khách hàng
1. `/admin/tenants` → "Thêm khách hàng"
2. Nhập: Tên công ty, Email, Password (auto-gen được), Ngày hết hạn, Plan, Giới hạn events/tickets
3. Submit → edge function `tenant-admin.create` → hiển thị credentials 1 lần (kèm nút Copy)
4. (Tùy chọn) gửi email chào mừng với link đăng nhập

### Khách hàng đăng nhập lần đầu
1. Login → redirect `/tenant`
2. Onboarding checklist trên Dashboard:
   - [ ] Cập nhật thông tin công ty & logo
   - [ ] Đổi mật khẩu
   - [ ] Cấu hình SePay (bắt buộc để bán vé thu tiền)
   - [ ] Tạo sự kiện đầu tiên
3. Sau đó tự do sử dụng như MiraiJC

### Khách bán vé
- Event tạo bởi tenant có `tenant_id` gắn tự động
- Trang đăng ký công khai (`/events/:id/register`) không đổi — RLS cho phép anon đọc event active
- Payment webhook đọc `tenant_id` từ registration → dùng SePay token tenant
- Email vé gửi từ `notify.miraijc.id.vn` nhưng tên hiển thị = `sender_email_name` của tenant (vd: "Ban tổ chức ABC")

### Hết hạn
- 7/3/1 ngày trước: email cảnh báo
- Sau hết hạn: login vẫn được nhưng redirect trang "Tài khoản hết hạn — liên hệ MiraiJC"
- Superadmin gia hạn → `expires_at` mới → tenant dùng tiếp bình thường
- Dữ liệu **không bị xóa** khi hết hạn, chỉ block ghi mới

---

## 5. Bảo mật

- `sepay_api_token` lưu plaintext trong DB; RLS: chỉ tenant chủ sở hữu + superadmin đọc được. Edge function dùng service_role.
- (Nâng cấp sau) mã hóa bằng pgsodium với key trong Vault.
- Impersonate: log đầy đủ ai / khi nào / tenant nào; session TTL 30 phút.
- Rate limit `tenant-admin` action: 30 req/phút/user.
- Audit log immutable (chỉ insert, không update/delete).

---

## 6. Kỹ thuật (chi tiết cho dev)

### Migration order
1. Enum `app_role` += `tenant_admin` (đã có).
2. Table `tenants` — thêm cột mới (slug, contact_phone, logo_url, brand_color, plan, max_events, max_tickets_per_month, sender_email_name, notes).
3. Table `tenant_audit_log`.
4. Cột `tenant_id` cho các bảng liệt kê + trigger `assign_tenant_id_on_insert` (đã có, gắn vào từng bảng).
5. Cập nhật RLS policies dùng `can_access_tenant_row` + `is_tenant_expired`.
6. GRANT cho `authenticated` / `service_role` theo pattern chuẩn.

### Edge functions
- `tenant-admin` — mở rộng actions hiện có.
- `tenant-self` — mới.
- `check-tenant-expiry` — cron daily.
- Refactor `verify-event-payment`, `verify-payment`, `send-ticket-email`, `send-fpt-payment-email`, `generate-ticket`, `manual-*` để đọc tenant config.

### Frontend structure
```
src/pages/tenant/
  ├── TenantAdmin.tsx        (layout wrapper)
  ├── Dashboard.tsx
  ├── Events.tsx             (wrapper reuse)
  ├── Tickets.tsx
  ├── CheckIn.tsx
  ├── Sepay.tsx
  ├── Profile.tsx
  └── Usage.tsx
src/components/tenant/
  ├── TenantSidebar.tsx
  ├── TenantHeader.tsx
  ├── TenantOnboarding.tsx
  ├── TenantUsageCard.tsx
  └── TenantExpiredGate.tsx
src/components/admin/
  ├── TenantManagement.tsx
  ├── TenantFormDialog.tsx
  └── TenantAuditLog.tsx
```

---

## 7. Không phạm vi

- Không đụng MiraiSpace, Polaroid, Donate, Stamp, Quiz, Discord, F1, HoYoverse, Manga, Music — tenant không thấy các module này.
- Không hỗ trợ custom domain riêng cho tenant (v1).
- Không tách storage bucket riêng — dùng chung `pandoru-images`, `avatars`, `ticket-templates` với path prefix `tenant/{tenant_id}/...`.
- Không có billing/thanh toán tự động — MiraiJC thu tiền offline, superadmin nhập tay `expires_at`.

---

## 8. Các bước triển khai (theo thứ tự)

1. **DB migration** — mở rộng `tenants`, thêm `tenant_audit_log`, gắn `tenant_id` các bảng còn thiếu, cập nhật RLS đồng nhất.
2. **Edge functions** — nâng cấp `tenant-admin`, tạo `tenant-self`, `check-tenant-expiry`, refactor payment/email functions đọc tenant config.
3. **AuthContext + ProtectedRoute + routing** — enforce redirect & expiry check.
4. **Superadmin UI** — `TenantManagement` với đầy đủ CRUD + audit + impersonate.
5. **Admin 2 UI** — layout, sidebar, Dashboard, Profile, SePay, Usage.
6. **Wrapper các trang Events/Tickets/CheckIn** cho tenant reuse code.
7. **Onboarding checklist** + trang "Hết hạn".
8. **Cron cảnh báo hết hạn** + email templates.
9. **Test end-to-end**: tạo tenant → login → onboarding → tạo event → khách mua vé → SePay verify với token riêng → check-in → hết hạn → gia hạn.
