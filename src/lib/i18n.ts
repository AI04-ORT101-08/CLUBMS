import type { SystemLanguage } from "@/contexts/LanguageContext";

const translations: Record<string, Record<SystemLanguage, string>> = {
  // Navigation / Tabs
  "nav.home": { vi: "Trang chủ", en: "Home", ja: "ホーム" },
  "nav.manga": { vi: "Manga", en: "Manga", ja: "マンガ" },
  "nav.music": { vi: "Nhạc", en: "Music", ja: "音楽" },
  "nav.notifications": { vi: "Thông báo", en: "Notifications", ja: "通知" },
  "nav.menu": { vi: "Menu", en: "Menu", ja: "メニュー" },
  "nav.event": { vi: "Sự kiện", en: "Event", ja: "イベント" },

  // Menu items
  "menu.profile": { vi: "Trang cá nhân", en: "Profile", ja: "プロフィール" },
  "menu.friends": { vi: "Bạn bè", en: "Friends", ja: "友達" },
  "menu.findFriends": { vi: "Tìm bạn bè", en: "Find Friends", ja: "友達を探す" },
  "menu.buyTickets": { vi: "Mua vé", en: "Buy Tickets", ja: "チケット購入" },
  "menu.myTickets": { vi: "Vé của bạn", en: "My Tickets", ja: "マイチケット" },
  "menu.donate": { vi: "Donate", en: "Donate", ja: "寄付" },
  "menu.internalAccount": { vi: "Tài khoản nội bộ", en: "Internal Account", ja: "内部アカウント" },
  "menu.homepage": { vi: "Trang chủ", en: "Homepage", ja: "ホームページ" },
  "menu.lightMode": { vi: "Chế độ sáng", en: "Light Mode", ja: "ライトモード" },
  "menu.darkMode": { vi: "Chế độ tối", en: "Dark Mode", ja: "ダークモード" },
  "menu.language": { vi: "Ngôn ngữ / Language", en: "Language", ja: "言語" },
  "menu.logout": { vi: "Đăng xuất", en: "Log Out", ja: "ログアウト" },
  "menu.login": { vi: "Đăng nhập", en: "Log In", ja: "ログイン" },
  "menu.modDashboard": { vi: "Mod Dashboard", en: "Mod Dashboard", ja: "モッドダッシュボード" },

  // Post related
  "post.whatsOnYourMind": { vi: "Bạn đang nghĩ gì?", en: "What's on your mind?", ja: "何を考えていますか？" },
  "post.createPost": { vi: "Đăng bài", en: "Create Post", ja: "投稿する" },
  "post.expandMore": { vi: "Xem thêm", en: "See more", ja: "もっと見る" },
  "post.collapse": { vi: "Thu gọn", en: "Collapse", ja: "折りたたむ" },
  "post.translating": { vi: "Đang dịch...", en: "Translating...", ja: "翻訳中..." },
  "post.showOriginal": { vi: "Xem nội dung gốc", en: "Show original", ja: "原文を表示" },
  "post.translateTo": { vi: "Dịch sang", en: "Translate to", ja: "に翻訳" },
  "post.aiContent": { vi: "(bài viết có nội dung tạo bởi AI)", en: "(post contains AI-generated content)", ja: "(AIが生成したコンテンツを含む投稿)" },
  "post.reposted": { vi: "Đã repost", en: "Reposted", ja: "リポスト済み" },
  "post.allPostsShown": { vi: "Đã hiển thị tất cả bài viết", en: "All posts displayed", ja: "すべての投稿を表示しました" },
  "post.noPostsYet": { vi: "Chưa có bài viết nào", en: "No posts yet", ja: "まだ投稿がありません" },
  "post.user": { vi: "Người dùng", en: "User", ja: "ユーザー" },
  "post.edited": { vi: "đã chỉnh sửa", en: "edited", ja: "編集済み" },
  "post.editPost": { vi: "Chỉnh sửa bài viết", en: "Edit post", ja: "投稿を編集" },
  "post.deletePost": { vi: "Xoá bài viết", en: "Delete post", ja: "投稿を削除" },
  "post.report": { vi: "Báo cáo", en: "Report", ja: "報告" },
  "post.suggestTag": { vi: "Đề xuất tag", en: "Suggest tag", ja: "タグを提案" },

  // Sensitive content
  "sensitive.title": { vi: "Nội dung nhạy cảm", en: "Sensitive content", ja: "センシティブなコンテンツ" },
  "sensitive.warning": { vi: "Cân nhắc trước khi xem", en: "Consider before viewing", ja: "閲覧前にご検討ください" },
  "sensitive.view": { vi: "Xem nội dung", en: "View content", ja: "コンテンツを表示" },
  "sensitive.blur": { vi: "Làm mờ", en: "Blur", ja: "ぼかし" },

  // Comments
  "comment.write": { vi: "Viết bình luận...", en: "Write a comment...", ja: "コメントを書く..." },
  "comment.viewAll": { vi: "Xem tất cả bình luận", en: "View all comments", ja: "すべてのコメントを表示" },
  "comment.reply": { vi: "Trả lời", en: "Reply", ja: "返信" },
  "comment.replies": { vi: "phản hồi", en: "replies", ja: "件の返信" },
  "comment.loading": { vi: "Đang tải...", en: "Loading...", ja: "読み込み中..." },

  // Sidebar
  "sidebar.contacts": { vi: "Liên hệ", en: "Contacts", ja: "連絡先" },
  "sidebar.noMessages": { vi: "Chưa có tin nhắn", en: "No messages yet", ja: "メッセージはまだありません" },
  "sidebar.filter": { vi: "Lọc", en: "Filter", ja: "フィルター" },
  "sidebar.allTags": { vi: "Tất cả", en: "All", ja: "すべて" },

  // Friend requests
  "friends.requests": { vi: "Lời mời kết bạn", en: "Friend Requests", ja: "友達リクエスト" },
  "friends.accept": { vi: "Chấp nhận", en: "Accept", ja: "承認" },
  "friends.decline": { vi: "Từ chối", en: "Decline", ja: "拒否" },
  "friends.noRequests": { vi: "Không có lời mời nào", en: "No friend requests", ja: "友達リクエストはありません" },

  // Notifications
  "notif.title": { vi: "Thông báo", en: "Notifications", ja: "通知" },
  "notif.markAllRead": { vi: "Đánh dấu đã đọc tất cả", en: "Mark all as read", ja: "すべて既読にする" },
  "notif.empty": { vi: "Không có thông báo", en: "No notifications", ja: "通知はありません" },

  // Share dialog
  "share.title": { vi: "Chia sẻ bài viết", en: "Share post", ja: "投稿をシェア" },
  "share.copyLink": { vi: "Sao chép liên kết", en: "Copy link", ja: "リンクをコピー" },
  "share.copied": { vi: "Đã sao chép!", en: "Copied!", ja: "コピーしました！" },

  // Repost
  "repost.title": { vi: "Repost bài viết", en: "Repost", ja: "リポスト" },
  "repost.caption": { vi: "Thêm caption (tuỳ chọn)", en: "Add caption (optional)", ja: "キャプションを追加（任意）" },
  "repost.button": { vi: "Repost", en: "Repost", ja: "リポスト" },

  // Report
  "report.title": { vi: "Báo cáo bài viết", en: "Report post", ja: "投稿を報告" },
  "report.reason": { vi: "Lý do báo cáo", en: "Report reason", ja: "報告理由" },
  "report.submit": { vi: "Gửi báo cáo", en: "Submit report", ja: "報告を送信" },

  // Auth
  "auth.loginRequired": { vi: "Đăng nhập để sử dụng", en: "Login required", ja: "ログインが必要です" },

  // Misc
  "misc.loading": { vi: "Đang tải...", en: "Loading...", ja: "読み込み中..." },
  "misc.error": { vi: "Có lỗi xảy ra", en: "An error occurred", ja: "エラーが発生しました" },
  "misc.save": { vi: "Lưu", en: "Save", ja: "保存" },
  "misc.cancel": { vi: "Huỷ", en: "Cancel", ja: "キャンセル" },
  "misc.delete": { vi: "Xoá", en: "Delete", ja: "削除" },
  "misc.confirm": { vi: "Xác nhận", en: "Confirm", ja: "確認" },
  "misc.search": { vi: "Tìm kiếm", en: "Search", ja: "検索" },
};

export function t(key: string, lang: SystemLanguage): string {
  return translations[key]?.[lang] || translations[key]?.["vi"] || key;
}

export function tWith(lang: SystemLanguage) {
  return (key: string) => t(key, lang);
}
