# Pipeline quay video demo

Quay video demo (~3 phút) trên web **production**, có giọng đọc tiếng Việt, con trỏ chuột hiển thị rõ và hiệu ứng zoom vào chỗ bấm chuột.

```
scenes.mjs ──► 01-tts.mjs ──► 02-record.mjs ──► 03-render.mjs ──► output/demo.mp4
 (kịch bản)    giọng đọc       quay Playwright     zoom + ghép tiếng    + demo.srt
```

| Bước | Lệnh | Việc làm |
|---|---|---|
| 1 | `npm run tts` | Sinh file giọng đọc `work/audio/*.mp3` bằng `edge-tts`, đo thời lượng từng cảnh |
| 2 | `npm run record` | Mở Chromium, chạy kịch bản trên production, mỗi cảnh chờ đủ thời lượng giọng đọc. Ghi `work/raw.webm` và `work/timeline.json` (thời điểm, vị trí các cú bấm) |
| 3 | `npm run render` | Zoom mượt vào mỗi điểm bấm, đặt giọng đọc đúng thời điểm, xuất `output/demo.mp4` và `output/demo.srt` |

## Cài đặt (một lần)

Yêu cầu: Node.js 18+, Python 3, `ffmpeg` (kèm `ffprobe`).

```bash
cd demo
npm install
npm run setup      # cài Chromium cho Playwright, tạo .venv và cài edge-tts, tạo .env nếu chưa có
```

Điền tài khoản demo vào `demo/.env` (file này đã được `.gitignore`, **không commit**). Xem mẫu ở `demo/.env.example`.

## Chạy

```bash
npm run all        # = tts → record → render
```

Hoặc chạy từng bước, ví dụ chỉ quay lại và render khi chỉnh kịch bản thao tác:

```bash
npm run record && npm run render
```

Video thành phẩm: `demo/output/demo.mp4` (phụ đề nhúng sẵn, bật/tắt trong trình phát) và `demo/output/demo.srt`.

## Chỉnh sửa

| Muốn đổi | Sửa ở đâu |
|---|---|
| Lời thuyết minh, thứ tự cảnh, thao tác trên web | `scenes.mjs` (sau khi sửa lời, chạy lại `npm run all`) |
| Giọng đọc, tốc độ | `DEMO_VOICE`, `DEMO_RATE` trong `.env` (nam: `vi-VN-NamMinhNeural`, nữ: `vi-VN-HoaiMyNeural`; tốc độ như `-5%`, `+10%`) |
| Mức zoom | `DEMO_ZOOM` (1.5 mặc định; `1` để tắt) |
| Xem trình duyệt khi quay | `DEMO_HEADLESS=0` |
| Zoom/giọng đọc lệch so với hình | `DEMO_VIDEO_OFFSET` (giây, có thể âm), chỉnh nhỏ như `0.2` rồi `npm run render` (hoặc `record` nếu đổi offset) |
| Ghi cứng phụ đề vào hình | `DEMO_BURN_SUBS=1` |

## Lưu ý quan trọng

- **Quay trên production:** kịch bản mặc định chỉ *xem* dữ liệu và điền form đăng tin nhưng **không bấm gửi**. Đặt `DEMO_SUBMIT=1` nếu muốn bấm "Đăng tin" thật (sẽ tạo tin thật trên production).
- Backend free trên Vercel có thể chậm ở lần gọi đầu. Mở trang web một lần trước khi quay để "làm nóng".
- `edge-tts` dùng dịch vụ đọc của Microsoft Edge nên cần Internet. Thỉnh thoảng bị giới hạn tốc độ; script tự thử lại.
- Một cảnh bước nào đó lỗi (không tìm thấy phần tử) sẽ được bỏ qua kèm cảnh báo `⚠` trong log, video vẫn được quay tiếp. Xem log để biết cảnh cần sửa selector trong `scenes.mjs`.
- Thư mục `work/`, `output/`, `.venv/`, `node_modules/` và `.env` đều được `.gitignore`.
