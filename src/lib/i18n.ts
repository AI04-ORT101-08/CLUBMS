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

  // Friends
  "friends.title": { vi: "Bạn bè", en: "Friends", ja: "友達" },
  "friends.count": { vi: "Bạn bè", en: "Friends", ja: "友達" },
  "friends.requests": { vi: "Lời mời kết bạn", en: "Friend Requests", ja: "友達リクエスト" },
  "friends.requestsShort": { vi: "Yêu cầu kết bạn", en: "Requests", ja: "リクエスト" },
  "friends.requestCount": { vi: "Yêu cầu", en: "Requests", ja: "リクエスト" },
  "friends.accept": { vi: "Chấp nhận", en: "Accept", ja: "承認" },
  "friends.decline": { vi: "Từ chối", en: "Decline", ja: "拒否" },
  "friends.noRequests": { vi: "Không có lời mời nào", en: "No friend requests", ja: "友達リクエストはありません" },
  "friends.noFriends": { vi: "Chưa có bạn bè nào", en: "No friends yet", ja: "まだ友達がいません" },
  "friends.noFriendsShort": { vi: "Chưa có bạn bè", en: "No friends", ja: "友達なし" },
  "friends.findFriends": { vi: "Tìm bạn bè", en: "Find friends", ja: "友達を探す" },
  "friends.findShort": { vi: "Tìm bạn", en: "Find", ja: "探す" },
  "friends.suggestions": { vi: "Gợi ý kết bạn", en: "Friend Suggestions", ja: "友達の提案" },
  "friends.noSuggestions": { vi: "Không có gợi ý nào", en: "No suggestions", ja: "提案はありません" },
  "friends.accepted": { vi: "Đã chấp nhận lời mời kết bạn!", en: "Friend request accepted!", ja: "友達リクエストを承認しました！" },
  "friends.declined": { vi: "Đã từ chối lời mời kết bạn", en: "Friend request declined", ja: "友達リクエストを拒否しました" },
  "friends.removed": { vi: "Đã hủy kết bạn", en: "Unfriended", ja: "友達を解除しました" },
  "friends.requestSentShort": { vi: "Đã gửi lời mời kết bạn", en: "Friend request sent", ja: "友達リクエストを送信しました" },
  "friends.noRequestsFull": { vi: "Không có yêu cầu kết bạn nào", en: "No friend requests", ja: "友達リクエストはありません" },

  // Stats
  "stats.title": { vi: "Thống kê", en: "Statistics", ja: "統計" },
  "stats.postsToday": { vi: "Bài viết hôm nay", en: "Posts today", ja: "今日の投稿" },
  "stats.totalPosts": { vi: "Tổng bài viết", en: "Total posts", ja: "投稿数" },

  // Notifications
  "notif.title": { vi: "Thông báo", en: "Notifications", ja: "通知" },
  "notif.markAllRead": { vi: "Đánh dấu đã đọc tất cả", en: "Mark all as read", ja: "すべて既読にする" },
  "notif.readAll": { vi: "Đọc tất cả", en: "Read all", ja: "すべて既読" },
  "notif.empty": { vi: "Không có thông báo", en: "No notifications", ja: "通知はありません" },
  "notif.noNotifications": { vi: "Chưa có thông báo", en: "No notifications yet", ja: "まだ通知がありません" },

  // Messages
  "msg.title": { vi: "Tin nhắn", en: "Messages", ja: "メッセージ" },
  "msg.noFriends": { vi: "Chưa có bạn bè nào", en: "No friends yet", ja: "まだ友達がいません" },

  // Vouchers
  "voucher.noVouchers": { vi: "Chưa có voucher nào", en: "No vouchers yet", ja: "まだバウチャーがありません" },
  "voucher.code": { vi: "Mã", en: "Code", ja: "コード" },
  "voucher.expiry": { vi: "HSD", en: "Exp", ja: "有効期限" },
  "voucher.unlimited": { vi: "Không giới hạn", en: "Unlimited", ja: "無制限" },

  // CreatePost dialog
  "createPost.tagFriends": { vi: "Gắn thẻ bạn bè", en: "Tag friends", ja: "友達をタグ付け" },
  "createPost.searchFriends": { vi: "Tìm bạn bè...", en: "Search friends...", ja: "友達を検索..." },
  "createPost.noFriends": { vi: "Chưa có bạn bè", en: "No friends", ja: "友達なし" },
  "createPost.notFound": { vi: "Không tìm thấy", en: "Not found", ja: "見つかりません" },
  "createPost.compressing": { vi: "Đang nén video", en: "Compressing video", ja: "動画を圧縮中" },

  // Notification content for friend actions
  "notifContent.friendAcceptedTitle": { vi: "Lời mời kết bạn được chấp nhận", en: "Friend request accepted", ja: "友達リクエストが承認されました" },
  "notifContent.friendAccepted": { vi: "đã chấp nhận lời mời kết bạn của bạn.", en: "accepted your friend request.", ja: "があなたの友達リクエストを承認しました。" },
  "notifContent.someone": { vi: "Ai đó", en: "Someone", ja: "誰か" },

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
  "misc.copied": { vi: "Đã sao chép", en: "Copied", ja: "コピーしました" },
  "misc.goBack": { vi: "Quay lại", en: "Go back", ja: "戻る" },
  "misc.noData": { vi: "Chưa có dữ liệu", en: "No data available", ja: "データがありません" },
  "misc.cantLoad": { vi: "Không thể tải dữ liệu", en: "Failed to load data", ja: "データの読み込みに失敗しました" },
  "misc.ended": { vi: "Đã kết thúc", en: "Ended", ja: "終了" },
  "misc.user": { vi: "Người dùng", en: "User", ja: "ユーザー" },
  "misc.tryAgain": { vi: "Vui lòng thử lại", en: "Please try again", ja: "もう一度お試しください" },

  // HoYoverse tab
  "hoyo.codes": { vi: "Codes", en: "Codes", ja: "コード" },
  "hoyo.calendar": { vi: "Lịch", en: "Calendar", ja: "カレンダー" },
  "hoyo.characters": { vi: "Nhân vật", en: "Characters", ja: "キャラクター" },
  "hoyo.news": { vi: "Tin tức", en: "News", ja: "ニュース" },
  "hoyo.events": { vi: "Sự kiện", en: "Events", ja: "イベント" },
  "hoyo.notices": { vi: "Thông báo", en: "Notices", ja: "お知らせ" },
  "hoyo.info": { vi: "Thông tin", en: "Info", ja: "情報" },
  "hoyo.searchChar": { vi: "Tìm nhân vật...", en: "Search characters...", ja: "キャラクター検索..." },
  "hoyo.cantLoadChars": { vi: "Không thể tải danh sách nhân vật", en: "Failed to load characters", ja: "キャラクターの読み込みに失敗" },
  "hoyo.calendarNotSupported": { vi: "Lịch sự kiện chưa được hỗ trợ", en: "Event calendar not supported yet", ja: "イベントカレンダーは未対応" },
  "hoyo.noCalendarData": { vi: "Chưa có dữ liệu lịch", en: "No calendar data", ja: "カレンダーデータなし" },

  // F1 tab
  "f1.standings": { vi: "BXH", en: "Standings", ja: "順位" },
  "f1.results": { vi: "Kết quả", en: "Results", ja: "結果" },
  "f1.schedule": { vi: "Lịch đua", en: "Schedule", ja: "スケジュール" },
  "f1.drivers": { vi: "Tay đua", en: "Drivers", ja: "ドライバー" },
  "f1.teams": { vi: "Đội đua", en: "Teams", ja: "チーム" },
  "f1.teamPrincipal": { vi: "Đội trưởng", en: "Team Principal", ja: "チーム代表" },
  "f1.base": { vi: "Trụ sở", en: "Base", ja: "拠点" },
  "f1.engine": { vi: "Động cơ", en: "Power Unit", ja: "パワーユニット" },
  "f1.firstSeason": { vi: "Mùa đầu tiên", en: "First Season", ja: "初シーズン" },
  "f1.cantLoadData": { vi: "Không thể tải dữ liệu F1", en: "Failed to load F1 data", ja: "F1データの読み込みに失敗" },
  "f1.hideSchedule": { vi: "Ẩn lịch phiên đua", en: "Hide session schedule", ja: "セッションスケジュールを隠す" },
  "f1.showSchedule": { vi: "Xem lịch phiên đua chi tiết", en: "View session schedule", ja: "セッションスケジュールを表示" },

  // Manga tab
  "manga.search": { vi: "Tìm kiếm", en: "Search", ja: "検索" },
  "manga.findSource": { vi: "Tìm nguồn ảnh", en: "Find Image Source", ja: "画像ソース検索" },
  "manga.searchPlaceholder": { vi: "Nhập tên manga...", en: "Enter manga name...", ja: "マンガ名を入力..." },
  "manga.pasteUrl": { vi: "Dán URL ảnh manga...", en: "Paste manga image URL...", ja: "マンガ画像のURLを貼り付け..." },
  "manga.uploadImage": { vi: "Hoặc tải ảnh lên", en: "Or upload image", ja: "または画像をアップロード" },
  "manga.noDescription": { vi: "Không có mô tả.", en: "No description.", ja: "説明なし。" },
  "manga.sauceError": { vi: "Không thể kết nối đến SauceNAO. Vui lòng thử lại sau.", en: "Cannot connect to SauceNAO. Please try again later.", ja: "SauceNAOに接続できません。後でもう一度お試しください。" },

  // WuWa tab
  "wuwa.characters": { vi: "Nhân vật", en: "Characters", ja: "キャラクター" },
  "wuwa.weapons": { vi: "Vũ khí", en: "Weapons", ja: "武器" },
  "wuwa.searchPlaceholder": { vi: "Tìm kiếm...", en: "Search...", ja: "検索..." },
  "wuwa.cantLoad": { vi: "Không thể tải dữ liệu. Vui lòng thử lại.", en: "Failed to load data. Please try again.", ja: "データの読み込みに失敗しました。もう一度お試しください。" },

  // Donate
  "donate.title": { vi: "MiraiKohi", en: "MiraiKohi", ja: "MiraiKohi" },
  "donate.paymentTitle": { vi: "Thanh toán Donate", en: "Donate Payment", ja: "寄付決済" },
  "donate.minAmount": { vi: "Số tiền tối thiểu là", en: "Minimum amount is", ja: "最低金額は" },
  "donate.chooseAmount": { vi: "Chọn số tiền để donate", en: "Choose an amount to donate", ja: "寄付金額を選択" },
  "donate.thankYou": { vi: "Cảm ơn bạn! 💖", en: "Thank you! 💖", ja: "ありがとう！💖" },
  "donate.confirmed": { vi: "đã được xác nhận.", en: "has been confirmed.", ja: "が確認されました。" },
  "donate.expired": { vi: "Hết giờ", en: "Expired", ja: "期限切れ" },
  "donate.expiredTime": { vi: "Hết thời gian", en: "Time expired", ja: "時間切れ" },
  "donate.verifying": { vi: "Đang xác nhận...", en: "Verifying...", ja: "確認中..." },
  "donate.verifyPayment": { vi: "Xác nhận thanh toán", en: "Verify payment", ja: "支払いを確認" },
  "donate.notVerified": { vi: "Chưa xác nhận được", en: "Not verified yet", ja: "まだ確認されていません" },
  "donate.tryAfterTransfer": { vi: "Vui lòng thử lại sau khi chuyển khoản", en: "Please try again after transferring", ja: "送金後にもう一度お試しください" },
  "donate.bank": { vi: "Ngân hàng", en: "Bank", ja: "銀行" },
  "donate.accountNumber": { vi: "Số TK", en: "Account No.", ja: "口座番号" },
  "donate.accountName": { vi: "Chủ TK", en: "Account Name", ja: "口座名" },
  "donate.amount": { vi: "Số tiền", en: "Amount", ja: "金額" },
  "donate.content": { vi: "Nội dung", en: "Content", ja: "内容" },
  "donate.leaderboard": { vi: "Bảng xếp hạng", en: "Leaderboard", ja: "ランキング" },
  "donate.loginRequired": { vi: "Đăng nhập để donate", en: "Login to donate", ja: "寄付するにはログイン" },
  "donate.support": { vi: "Ủng hộ hoạt động của CLB Mirai", en: "Support Mirai Club activities", ja: "Miraiクラブの活動を支援" },
  "donate.verifyError": { vi: "Lỗi xác thực", en: "Verification error", ja: "認証エラー" },

  // Profile
  "profile.title": { vi: "Profile", en: "Profile", ja: "プロフィール" },
  "profile.personalInfo": { vi: "Thông tin cá nhân", en: "Personal Info", ja: "個人情報" },
  "profile.edit": { vi: "Chỉnh sửa", en: "Edit", ja: "編集" },
  "profile.bio": { vi: "Tiểu sử", en: "Bio", ja: "自己紹介" },
  "profile.bioPlaceholder": { vi: "Giới thiệu về bạn...", en: "Tell about yourself...", ja: "自己紹介..." },
  "profile.dob": { vi: "Ngày sinh", en: "Date of Birth", ja: "生年月日" },
  "profile.gender": { vi: "Giới tính", en: "Gender", ja: "性別" },
  "profile.relationship": { vi: "Mối quan hệ", en: "Relationship", ja: "交際状況" },
  "profile.hometown": { vi: "Quê quán", en: "Hometown", ja: "出身地" },
  "profile.hometownPlaceholder": { vi: "Thành phố, tỉnh...", en: "City, province...", ja: "市、県..." },
  "profile.education": { vi: "Học tại", en: "Education", ja: "学歴" },
  "profile.educationPlaceholder": { vi: "Trường học, đại học...", en: "School, university...", ja: "学校、大学..." },
  "profile.workplace": { vi: "Nơi làm việc", en: "Workplace", ja: "職場" },
  "profile.workplacePlaceholder": { vi: "Công ty, tổ chức...", en: "Company, organization...", ja: "会社、組織..." },
  "profile.worksAt": { vi: "Làm việc tại", en: "Works at", ja: "勤務先" },
  "profile.noInfo": { vi: "Chưa có thông tin. Nhấn \"Chỉnh sửa\" để thêm.", en: "No info yet. Tap \"Edit\" to add.", ja: "情報がありません。「編集」をタップして追加してください。" },
  "profile.accountSettings": { vi: "Cài đặt tài khoản", en: "Account Settings", ja: "アカウント設定" },
  "profile.displayName": { vi: "Tên hiển thị", en: "Display Name", ja: "表示名" },
  "profile.namePlaceholder": { vi: "Nhập tên mới", en: "Enter new name", ja: "新しい名前を入力" },
  "profile.noName": { vi: "Chưa đặt tên", en: "No name set", ja: "名前未設定" },
  "profile.avatar": { vi: "Ảnh đại diện", en: "Avatar", ja: "アバター" },
  "profile.avatarHint": { vi: "Nhấn vào biểu tượng camera trên avatar để đổi ảnh (tối đa 2MB)", en: "Tap the camera icon on avatar to change photo (max 2MB)", ja: "アバターのカメラアイコンをタップして写真を変更（最大2MB）" },
  "profile.posts": { vi: "Bài viết", en: "Posts", ja: "投稿" },
  "profile.notFound": { vi: "Không tìm thấy người dùng", en: "User not found", ja: "ユーザーが見つかりません" },
  "profile.friendRequest": { vi: "Lời mời kết bạn", en: "Friend Request", ja: "友達リクエスト" },
  "profile.addFriend": { vi: "Kết bạn", en: "Add Friend", ja: "友達追加" },
  "profile.requestSent": { vi: "Đã gửi", en: "Sent", ja: "送信済み" },
  "profile.friends": { vi: "Bạn bè", en: "Friends", ja: "友達" },
  "profile.accept": { vi: "Chấp nhận", en: "Accept", ja: "承認" },
  "profile.decline": { vi: "Từ chối", en: "Decline", ja: "拒否" },
  "profile.sentRequest": { vi: "Đã gửi lời mời kết bạn", en: "Friend request sent", ja: "友達リクエストを送信しました" },
  "profile.acceptedRequest": { vi: "Đã chấp nhận lời mời kết bạn", en: "Friend request accepted", ja: "友達リクエストを承認しました" },
  "profile.declinedRequest": { vi: "Đã từ chối lời mời kết bạn", en: "Friend request declined", ja: "友達リクエストを拒否しました" },
  "profile.unfriended": { vi: "Đã hủy kết bạn", en: "Unfriended", ja: "友達を解除しました" },
  "profile.nameUpdated": { vi: "Đã cập nhật tên", en: "Name updated", ja: "名前を更新しました" },
  "profile.nameUpdateError": { vi: "Không thể cập nhật tên", en: "Failed to update name", ja: "名前の更新に失敗しました" },
  "profile.avatarUpdated": { vi: "Đã cập nhật ảnh đại diện", en: "Avatar updated", ja: "アバターを更新しました" },
  "profile.avatarUploadError": { vi: "Không thể tải lên ảnh", en: "Failed to upload image", ja: "画像のアップロードに失敗しました" },
  "profile.fileTooLarge": { vi: "File quá lớn", en: "File too large", ja: "ファイルが大きすぎます" },
  "profile.fileTooLargeDesc": { vi: "Vui lòng chọn ảnh nhỏ hơn 2MB", en: "Please choose an image under 2MB", ja: "2MB以下の画像を選択してください" },
  "profile.invalidFile": { vi: "File không hợp lệ", en: "Invalid file", ja: "無効なファイル" },
  "profile.invalidFileDesc": { vi: "Vui lòng chọn file ảnh", en: "Please choose an image file", ja: "画像ファイルを選択してください" },
  "profile.infoUpdated": { vi: "Đã cập nhật thông tin cá nhân", en: "Personal info updated", ja: "個人情報を更新しました" },
  "profile.infoUpdateError": { vi: "Không thể cập nhật thông tin", en: "Failed to update info", ja: "情報の更新に失敗しました" },
  "profile.select": { vi: "Chọn", en: "Select", ja: "選択" },

  // Gender options
  "gender.male": { vi: "Nam", en: "Male", ja: "男性" },
  "gender.female": { vi: "Nữ", en: "Female", ja: "女性" },
  "gender.other": { vi: "Khác", en: "Other", ja: "その他" },
  "gender.preferNot": { vi: "Không muốn chia sẻ", en: "Prefer not to say", ja: "回答しない" },

  // Relationship options
  "rel.single": { vi: "Độc thân", en: "Single", ja: "独身" },
  "rel.inRelationship": { vi: "Đang hẹn hò", en: "In a relationship", ja: "交際中" },
  "rel.engaged": { vi: "Đã đính hôn", en: "Engaged", ja: "婚約中" },
  "rel.married": { vi: "Đã kết hôn", en: "Married", ja: "既婚" },
  "rel.complicated": { vi: "Phức tạp", en: "It's complicated", ja: "複雑" },
  "rel.preferNot": { vi: "Không muốn chia sẻ", en: "Prefer not to say", ja: "回答しない" },

  // Chat
  "chat.viewProfile": { vi: "Xem trang cá nhân", en: "View Profile", ja: "プロフィールを見る" },
  "chat.changeEmoji": { vi: "Đổi emoji nhanh", en: "Change quick emoji", ja: "クイック絵文字を変更" },
  "chat.changeNickname": { vi: "Đổi biệt danh", en: "Change nickname", ja: "ニックネームを変更" },
  "chat.selectEmoji": { vi: "Chọn emoji nhanh", en: "Select quick emoji", ja: "クイック絵文字を選択" },
  "chat.searchEmoji": { vi: "Tìm emoji...", en: "Search emoji...", ja: "絵文字を検索..." },
  "chat.nickname": { vi: "Biệt danh", en: "Nickname", ja: "ニックネーム" },
  "chat.sendFirst": { vi: "Hãy gửi tin nhắn đầu tiên!", en: "Send the first message!", ja: "最初のメッセージを送ろう！" },
  "chat.you": { vi: "Bạn", en: "You", ja: "あなた" },
  "chat.replying": { vi: "Trả lời", en: "Replying to", ja: "返信先" },
  "chat.yourself": { vi: "chính mình", en: "yourself", ja: "自分" },
  "chat.reply": { vi: "Trả lời", en: "Reply", ja: "返信" },
  "chat.react": { vi: "Thả cảm xúc", en: "React", ja: "リアクション" },
  "chat.sendMedia": { vi: "Gửi ảnh/video", en: "Send photo/video", ja: "写真/動画を送信" },
  "chat.dropMedia": { vi: "Thả ảnh/video vào đây", en: "Drop photos/videos here", ja: "写真/動画をここにドロップ" },
  "chat.changedEmoji": { vi: "đã đổi biểu tượng thành", en: "changed the emoji to", ja: "絵文字を変更しました：" },
  "chat.setNickname": { vi: "đã đặt biệt danh của", en: "set the nickname of", ja: "のニックネームを設定しました：" },
  "chat.to": { vi: "thành", en: "to", ja: "" },
  "chat.friend": { vi: "bạn bè", en: "friend", ja: "友達" },
  "chat.me": { vi: "mình", en: "me", ja: "自分" },

  // Music
  "music.searchTitle": { vi: "Tìm kiếm nhạc", en: "Search Music", ja: "音楽検索" },
  "music.searchPlaceholder": { vi: "Tìm bài hát, nghệ sĩ...", en: "Search songs, artists...", ja: "曲、アーティストを検索..." },
  "music.searchHint": { vi: "Nhập tên bài hát để tìm kiếm", en: "Enter a song name to search", ja: "曲名を入力して検索" },
  "music.searchError": { vi: "Lỗi tìm kiếm", en: "Search error", ja: "検索エラー" },
  "music.playNow": { vi: "Chơi ngay", en: "Play now", ja: "今すぐ再生" },
  "music.addToQueue": { vi: "Thêm vào queue", en: "Add to queue", ja: "キューに追加" },
  "music.addedToPlaylist": { vi: "Đã thêm vào playlist", en: "Added to playlist", ja: "プレイリストに追加しました" },
  "music.removeFromQueue": { vi: "Xoá khỏi queue", en: "Remove from queue", ja: "キューから削除" },
  "music.playlist": { vi: "Playlist", en: "Playlist", ja: "プレイリスト" },
  "music.tracks": { vi: "bài", en: "tracks", ja: "曲" },
  "music.emptyPlaylist": { vi: "Playlist trống", en: "Playlist is empty", ja: "プレイリストは空です" },
  "music.noTrack": { vi: "Chưa có bài hát nào", en: "No track playing", ja: "再生中の曲はありません" },
  "music.loopOff": { vi: "Lặp: tắt", en: "Loop: off", ja: "ループ：オフ" },
  "music.loopOne": { vi: "Lặp: 1 bài", en: "Loop: one", ja: "ループ：1曲" },
  "music.loopAll": { vi: "Lặp: tất cả", en: "Loop: all", ja: "ループ：全曲" },
  "music.addError": { vi: "Lỗi thêm bài", en: "Error adding track", ja: "曲の追加エラー" },
  "music.createPlaylistError": { vi: "Lỗi tạo playlist", en: "Error creating playlist", ja: "プレイリスト作成エラー" },
  "music.devNote": { vi: "Miraify hiện tại đang trong quá trình phát triển và có thể gặp một số vấn đề về kĩ thuật", en: "Miraify is currently in development and may experience some technical issues", ja: "Miraifyは現在開発中であり、技術的な問題が発生する可能性があります" },

  // Friend search
  "friendSearch.title": { vi: "Tìm bạn bè", en: "Find Friends", ja: "友達を探す" },
  "friendSearch.placeholder": { vi: "Tìm theo tên hoặc email...", en: "Search by name or email...", ja: "名前またはメールで検索..." },
  "friendSearch.noResults": { vi: "Không tìm thấy người dùng nào", en: "No users found", ja: "ユーザーが見つかりません" },
  "friendSearch.hint": { vi: "Nhập tên hoặc email để tìm kiếm", en: "Enter name or email to search", ja: "名前またはメールを入力して検索" },
  "friendSearch.addFriend": { vi: "Kết bạn", en: "Add Friend", ja: "友達追加" },
  "friendSearch.sent": { vi: "Đã gửi", en: "Sent", ja: "送信済み" },
  "friendSearch.accept": { vi: "Chấp nhận", en: "Accept", ja: "承認" },
  "friendSearch.unfriend": { vi: "Hủy bạn", en: "Unfriend", ja: "友達解除" },
  "friendSearch.requestSent": { vi: "Đã gửi lời mời kết bạn!", en: "Friend request sent!", ja: "友達リクエストを送信しました！" },
  "friendSearch.requestAccepted": { vi: "Đã chấp nhận lời mời kết bạn!", en: "Friend request accepted!", ja: "友達リクエストを承認しました！" },
  "friendSearch.unfriended": { vi: "Đã hủy kết bạn", en: "Unfriended", ja: "友達を解除しました" },
  "friendSearch.requestTitle": { vi: "Lời mời kết bạn", en: "Friend Request", ja: "友達リクエスト" },
  "friendSearch.requestAcceptedTitle": { vi: "Lời mời kết bạn được chấp nhận", en: "Friend request accepted", ja: "友達リクエストが承認されました" },
};

export function t(key: string, lang: SystemLanguage): string {
  return translations[key]?.[lang] || translations[key]?.["vi"] || key;
}

export function tWith(lang: SystemLanguage) {
  return (key: string) => t(key, lang);
}
