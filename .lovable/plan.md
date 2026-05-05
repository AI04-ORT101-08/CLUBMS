
## Thay đổi

### 1. `src/components/CreatePostDialog.tsx`
- Thay thế `<Input>` cho caption polaroid (khoảng dòng 233) thành `<Textarea>` để người dùng có thể nhập nhiều dòng
- Giữ style nhỏ gọn (rows=2, resize-none)

### 2. `src/components/PolaroidPostDisplay.tsx`  
- Thêm `whitespace-pre-wrap` vào thẻ `<p>` hiển thị caption (dòng 344) để giữ nguyên xuống dòng khi hiển thị

Thay đổi nhỏ, chỉ 2 file.
