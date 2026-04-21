# MiraiSpace — Stamp Collect (Plan)

Tính năng sưu tập tem qua quét QR tại sự kiện. 1 campaign active duy nhất, mọi user đã đăng nhập Space (kể cả external) tham gia. Mobile-first cho user, desktop cho admin.

---

## 1. Database (1 migration)

### Tables

**`stamp_campaigns`** — chỉ 1 row có `is_active=true` (partial unique index)
- `id, name, description, cover_image_url`
- `start_at, end_at` (nullable)
- `is_active boolean default false`
- `total_stamps int` (cached, update qua trigger)
- `completion_message text` (vd: "Đến quầy reward để nhận quà 🎁")
- `created_by`, timestamps

**`stamps`**
- `id, campaign_id` (FK CASCADE)
- `name, description, image_url`
- `is_hidden boolean default false`
- `claim_token text unique not null` (random 24 chars = payload QR)
- `sort_order int`, timestamps

**`stamp_claims`**
- `id, campaign_id, stamp_id, user_id, claimed_at`
- UNIQUE (stamp_id, user_id)
- Index (campaign_id, user_id)

**`stamp_completions`**
- `id, campaign_id, user_id, completed_at`
- UNIQUE (campaign_id, user_id)
- Auto-insert qua trigger khi count claims = total_stamps

### Functions
- `claim_stamp(p_token text)` SECURITY DEFINER → validate + insert claim + check completion → return JSON
- Trigger `enforce_single_active_campaign`

### RLS
- campaigns: anyone SELECT active; admin ALL
- stamps: anyone SELECT; admin ALL
- claims: user SELECT own; INSERT chỉ qua RPC; admin SELECT all
- completions: user SELECT own; admin SELECT all

### Storage
- Bucket `stamp-images` (public) cho ảnh stamp + cover
- QR images: generate client-side bằng `qrcode` lib, không lưu storage

---

## 2. Routes (App.tsx)

| Path | Component | Guard |
|---|---|---|
| `/space/stamps` | SpaceStamps | Auth |
| `/space/stamps/scan` | StampScanner | Auth |
| `/admin/stamps` | StampAdmin | requireAdmin |
| `/admin/stamps/:campaignId` | StampCampaignDetail | requireAdmin |

---

## 3. Components

### User (mobile-first)
- `pages/SpaceStamps.tsx` — header (cover, name, progress bar X/Y), grid 3-cột, FAB "Quét QR", banner completed
- `components/stamps/StampCard.tsx` — 3 trạng thái: collected (full màu) / locked (blur + grayscale + lock) / hidden (blur mạnh + "?")
- `pages/StampScanner.tsx` — full-screen camera (html5-qrcode), scan box, đèn flash, fallback nhập tay
- `components/stamps/StampClaimDialog.tsx` — popup sau scan: ảnh + tên + 2 nút "Thêm vào bộ sưu tập" / "Hủy"
- `components/stamps/StampCompletedBanner.tsx` — gradient + completion_message + confetti
- `components/stamps/StampDetailDialog.tsx` — bấm stamp đã collect

### Admin
- `pages/StampAdmin.tsx` — list campaigns, tạo mới, toggle active
- `pages/StampCampaignDetail.tsx` — 3 tabs: Stamps | Người chơi | Cài đặt
- `components/stamps/admin/StampForm.tsx` — CRUD stamp (upload ảnh, hidden toggle)
- `components/stamps/admin/StampQRDialog.tsx` — QR canvas + nút **Tải PNG** + **Sao chép payload**
- `components/stamps/admin/StampLeaderboard.tsx` — table user / progress / status / last claim, filter completed/in-progress, search
- Add menu vào `AdminSidebar.tsx` + icon Stamp vào bottom nav Space mobile

### Lib
- `lib/stampQR.ts` — generate QR PNG dataURL
- Deps mới: `html5-qrcode`, `qrcode`, `canvas-confetti`

---

## 4. User Flow

1. `/space/stamps` → progress + grid (collected / locked / blurred)
2. FAB → `/space/stamps/scan` → cấp camera → quét
3. Scan thành công → RPC `claim_stamp` → **show StampClaimDialog (popup kết quả)**
4. User bấm "Thêm vào bộ sưu tập" → đóng dialog → quay lại grid + toast
5. Stamp cuối → confetti + banner "Đến quầy reward..."

Token đã claimed → dialog báo "Bạn đã có tem này rồi" (không có nút confirm).

---

## 5. States

| State | UI |
|---|---|
| Loading | Skeleton grid 3×3 |
| Empty | Illustration + "Chưa có sự kiện sưu tập" |
| Error | Toast + retry |
| Camera denied | Hướng dẫn bật quyền |
| QR invalid | Toast đỏ, scan tiếp |
| Claim trùng | Dialog nhẹ |
| Hết hạn | Banner xám, grid read-only |
| Completed | Banner gradient + confetti 1 lần |

---

## 6. Anti-abuse

- Token random 24 chars (crypto)
- UNIQUE (stamp_id, user_id) ở DB
- Claim qua RPC SECURITY DEFINER
- Debounce scan 2s client + check claim mới nhất < 1s server
- RPC validate: token tồn tại + campaign active + trong khoảng start/end

---

## 7. Edge cases

- Đổi token sau khi đã có claims → giữ claims cũ
- Xóa stamp → CASCADE claims → cảnh báo
- 2 campaigns active → DB constraint reject
- Scan QR campaign cũ → reject "đã kết thúc"
- Network drop → idempotent (UNIQUE)
- External user → cho tham gia
- Camera không hỗ trợ → fallback nhập token tay

---

## 8. Build order

1. Migration + bucket + RLS
2. Admin: campaign + stamps CRUD + QR dialog
3. User grid page + states (chưa camera)
4. Scanner + claim dialog flow
5. Completion + confetti + banner
6. Admin leaderboard + monitoring
7. Polish anti-abuse + edge cases
