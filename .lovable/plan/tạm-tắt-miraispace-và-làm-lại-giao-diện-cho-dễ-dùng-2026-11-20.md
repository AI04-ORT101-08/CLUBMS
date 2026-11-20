# Tạm tắt MiraiSpace và làm lại giao diện cho dễ dùng

## Mục tiêu
Website gọn, dễ hiểu: người dùng vào là biết bấm đâu. MiraiSpace tạm tắt (không xoá dữ liệu, bật lại được).

## 1. Tạm tắt MiraiSpace
- Thêm công tắc "Bật/Tắt MiraiSpace" trong Cài đặt hệ thống (superadmin). Mặc định: TẮT.
- Khi tắt: mọi trang `/space/...` hiện trang thông báo "MiraiSpace đang tạm dừng" + nút về trang chủ.
- Ẩn mọi liên kết MiraiSpace trên menu, trang chủ, chân trang; ẩn nút bug-report nổi trên Space.
- Trang chủ không còn chuyển khách sang `/space/auth`.
- Quản lý Space (kiểm duyệt, Polaroid, Quiz, Stamps) ẩn khỏi menu admin khi tắt.
- Dữ liệu, bài viết, tài khoản giữ nguyên.

## 1b. Bỏ tính năng Speaker
- Gỡ các trang Speaker (công khai + quản lý) khỏi website và menu; đường dẫn cũ về trang chủ.
- Dữ liệu cũ giữ lại trong hệ thống, không xoá.

## 2. Trang chủ công khai mới (khách)
Một trang duy nhất, 3 việc chính:
- Mua vé sự kiện
- Tra cứu vé của tôi
- Đăng nhập thành viên CLB
Thêm phụ: Donate.

## 3. Khu quản trị: một bố cục thống nhất
- Thanh bên trái cố định (mobile: menu gọn), chia nhóm rõ:
  - Tổng quan
  - Sự kiện: Sự kiện, Vé, Kiosk check-in, Duyệt SV FPT
  - Thành viên: Danh sách, Duyệt đăng ký, Tài khoản, Ban của tôi, Reset mật khẩu
  - Tài chính: Quỹ CLB, Shopping, Google Sheets
  - Công việc & liên lạc: Nhiệm vụ, Email CLB, Discord
  - Hệ thống (superadmin): Cài đặt, Khách hàng, Đồng bộ, Bug reports
- Menu chỉ hiện mục người dùng có quyền.
- Mỗi trang cùng khung: tiêu đề + mô tả 1 dòng + nút hành động chính góc phải + nội dung.
- Trang Tổng quan: thẻ số liệu chính + lối tắt việc hay làm, bỏ phần rườm rà.

## 4. Làm lại giao diện từng trang
Theo nguyên tắc: nền đặc, chữ rõ, bảng gọn, nút chính duy nhất mỗi màn, trạng thái trống/lỗi/đang tải rõ ràng, dùng tốt trên điện thoại. Giữ màu đỏ Mirai.
Thứ tự: Trang chủ → Đăng nhập → Tổng quan → Sự kiện/Vé/Kiosk → Thành viên → Tài chính → Còn lại (Tasks, Email, Discord, Bug reports, Tenant).

## 5. Ổn định lại tính năng (sửa lỗi, không đổi cách dùng)
- Mail quỹ CLB, trả lời bug report, gửi bug report: đang dùng bộ gửi mail cũ gây lỗi định dạng (giống lỗi mail nội bộ đã sửa). Chuyển sang bộ gửi mới, nội dung có bản HTML + bản chữ thường.
- Rà toàn bộ các chức năng gửi mail/thanh toán/vé: thống nhất cách báo lỗi, không để màn hình trắng hay lỗi khó hiểu.
- Rà các trang chính: kiểm tra lỗi khi tải, khi không có dữ liệu, khi mất mạng; sửa lỗi phát hiện.
- Xử lý các cảnh báo trong mục theo dõi dự án.

## Không thay đổi
Đăng nhập, phân quyền, thanh toán SePay, bảo mật vé (1 thiết bị, watermark), dữ liệu. Chỉ đổi giao diện + công tắc Space.

## Chi tiết kỹ thuật
- Cờ `miraispace_enabled` trong `system_settings`; hook `useFeatureFlag`; component `SpaceDisabledGate` bọc các route `/space/*`.
- Layout mới `AdminShell` (sidebar shadcn) bọc các route Protected; config menu một file với quyền theo role.
- `PageHeader` dùng chung; đồng bộ token trong `src/index.css`, cập nhật DESIGN.md + .impeccable/design.json.
- `send-fund-email`, `submit-bug-report`, `reply-bug-report` bỏ denomailer, dùng nodemailer như `send-club-email`; deploy lại.
- Kiểm tra bằng Playwright desktop + mobile sau mỗi nhóm trang.
