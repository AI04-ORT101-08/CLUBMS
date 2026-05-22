## Mục tiêu
Cho phép superadmin tạo tài khoản khách hàng (bên thứ ba). Khách đăng nhập → vào **Admin 2** (giao diện gọn) chỉ quản lý sự kiện/vé/check-in/SePay của riêng họ. Dữ liệu MiraiJC và khách hoàn toàn tách biệt qua `tenant_id` + RLS.

## Database (migration mới)

**Bảng `tenants`:**
- `id`, `name`, `owner_email`, `owner_user_id` (FK auth.users), `expires_at` (ngày hết hạn sử dụng), `is_active`, `sepay_api_token` (encrypted text), `sepay_account_number`, `sepay_bank_code`, `sepay_account_holder`, `created_at`

**Role mới:** thêm `'tenant_admin'` vào enum `app_role`.

**Thêm cột `tenant_id UUID NULL` (FK tenants)** cho:
- `events`, `event_registrations`, `event_ticket_tiers`, `tickets`, `fpt_student_registrations`, `kiosk_sessions`, `ticket_sessions`
- `NULL` = thuộc về MiraiJC (giữ data cũ).

**Security definer function:**
- `get_user_tenant_id(uuid)` → tenant của user đó (từ `tenants.owner_user_id`)
- `is_tenant_expired(uuid)` → check `expires_at < now()`

**RLS update:** mọi policy hiện tại trên 9 bảng trên thêm điều kiện:
- MiraiJC admin (`has_role(uid,'admin'/'superadmin')`) → thấy hàng có `tenant_id IS NULL`
- Tenant admin → thấy hàng có `tenant_id = get_user_tenant_id(uid)`
- Insert luôn tự gắn `tenant_id` của caller qua trigger `BEFORE INSERT`.

## Backend (edge functions)

**Mới: `tenant-admin` edge function** (verify_jwt = true, superadmin only)
- Actions: `create_tenant`, `update_tenant`, `delete_tenant`, `list_tenants`, `reset_password`
- Tạo user qua admin API + cấp role `tenant_admin` + tạo row `tenants`.

**Update các edge function hiện có:**
- `verify-event-payment`, `verify-payment`, `send-fpt-payment-email`, `send-ticket-email`, `generate-ticket`: đọc `tenant_id` từ event/registration → nếu có tenant, dùng SePay token của tenant đó thay vì secret global; sender email cũng tách (mặc định dùng `notify.miraijc.id.vn` nhưng kèm tên tenant).
- `auth` flow: chặn login nếu `is_tenant_expired` trả true (qua trigger trên session hoặc check trong AuthContext).

## Frontend

**Mới:**
- `src/pages/TenantAdmin.tsx` — Admin 2 (layout đơn giản, sidebar 3 mục: Sự kiện, Check-in, SePay) — route `/tenant`.
- `src/components/TenantManagement.tsx` — UI superadmin trong `/admin`: tab "Khách hàng" với danh sách + dialog create/edit (email, tên, password, ngày hết hạn).
- `src/components/TenantSepayConfig.tsx` — form SePay (token, STK, ngân hàng, chủ TK).

**Update:**
- `AuthContext.tsx`: thêm `userRole === 'tenant_admin'`, `tenant`, `isTenantExpired`. Nếu tenant expired → signOut + báo lỗi "Tài khoản đã hết hạn sử dụng".
- `ProtectedRoute.tsx`: thêm `requireTenantAdmin`; nếu `tenant_admin` truy cập `/admin` → redirect `/tenant`.
- `Admin.tsx`: nếu là `tenant_admin` redirect sang `/tenant`. Thêm sidebar item "Khách hàng" cho superadmin.
- `Events.tsx`, `Tickets.tsx`, `FptStudentManagement.tsx`, `Kiosk.tsx`, `CheckTicket.tsx`: filter mặc định theo tenant đã có RLS lo, không cần code thay đổi nhiều — chỉ cần đảm bảo `tenant_id` được set khi tạo mới (qua trigger DB).
- `App.tsx`: thêm route `/tenant` với `<ProtectedRoute requireTenantAdmin>`.

## Luồng hết hạn
- Khi `tenant_admin` login → AuthContext fetch tenant → nếu `expires_at < now()` → `signOut()` + toast "Tài khoản hết hạn".
- RLS cũng kiểm `NOT is_tenant_expired(tenant_id)` trong policy INSERT/UPDATE để chặn ghi data mới sau khi hết hạn.

## Bảo mật SePay token
- `sepay_api_token` lưu plaintext trong DB nhưng RLS chỉ cho `tenant_admin` chủ sở hữu xem (và superadmin). Edge functions dùng service_role để đọc nội bộ.
- (Có thể tăng cường mã hoá sau bằng pgsodium nếu cần.)

## Giới hạn / không thay đổi
- Không động đến MiraiSpace, Polaroid, Donate, Stamp, Quiz, Discord — chỉ event/ticket/checkin/fpt.
- Vé FPT trả phí của tenant: dùng SePay token của tenant.
- Kiosk URL `/kiosk/:eventId` tự nhận tenant từ event.

## Các bước triển khai
1. Migration DB (tenants table, role mới, tenant_id columns, RLS, triggers, helper functions).
2. Edge function `tenant-admin` + cập nhật verify-payment để đọc SePay per-tenant.
3. AuthContext + ProtectedRoute + route `/tenant`.
4. UI `TenantManagement` trong Admin (superadmin).
5. UI `TenantAdmin` page + `TenantSepayConfig`.
6. Test luồng: tạo tenant → login → tạo event → khách mua vé → SePay verify với token riêng.
