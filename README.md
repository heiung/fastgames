# Fast Games — 19 Trò Chơi Bàn Cờ Trực Tuyến

Nền tảng trò chơi bàn cờ trực tuyến **3D WebGL (Three.js)** và **2D** gồm **19 trò chơi** chuẩn luật chính thức, hỗ trợ chơi trực tiếp qua **Mã Phòng (Room ID)**, đấu **AI Bot**, **Chat** và **Đàm thoại (WebRTC)** ngay trên trình duyệt.

## Danh sách 19 trò chơi

### Cờ & Đối kháng (2 người · Đấu AI & Bạn bè · 3D / 2D)
1. **Cờ Ca-rô** (`TT`) — chế độ 3×3 cổ điển & 25×25 (5 quân thắng)
2. **Cờ Vua** (`CH`) — chuẩn FIDE (Nhập thành, Bắt tốt qua đường, Phong cấp, Hòa lặp 3 lần)
3. **Cờ Tướng** (`XQ`) — chuẩn WXF (Sông, Cung Tướng, Cản Mã, Chặn Tượng, Lộ Mặt Tướng, cấm Trường chiếu)
4. **Cờ Lật** (`OT`) — chuẩn WOF 8×8
5. **Ô Ăn Quan** (`OA`) — chuẩn luật dân gian Việt Nam (rải quân, ăn liên hoàn, rải/vay dân)
6. **Thả Đĩa 4 Hàng** (`CF`) — chuẩn 7×6
7. **Cờ Vây** (`GO`) — bàn 9×9 · 13×13 · 19×19, luật Ko, cấm tự sát, Komi 6.5
8. **Bắn Tàu Chiến** (`BS`) — 5 chiến hạm chuẩn, radar 10×10, ẩn hạm đội địch

### Bài & Gia đình (2–6 người · Đấu AI & Bạn bè · Chat & Đàm thoại)
9. **Cờ Tỷ Phú** (`MP`)
10. **Cờ Cá Ngựa** (`CN`)
11. **Bài Sắc Màu** (`UN`) — bộ 108 lá, hô UNO, khiếu nại lá +4
12. **Mèo Nổ** (`EK`) — Gỡ Bom, chuỗi phản đòn Chặn (Nope), Tấn Công, Soi 3 lá, Đòi Bài
13. **Cờ Đô-mi-nô** (`DM`) — bộ 28 quân, bàn uốn chữ S

### Chiến thuật Phát triển (2–4 người · Đấu AI & Bạn bè · Chat & Đàm thoại)
14. **Đá Quý Hoàng Gia** (`SP`) — chip theo số người, giữ thẻ + Vàng, Quý Tộc, 15 điểm
15. **Đảo Định Cư** (`CT`) — 19 ô lục giác, 9 cảng, Snake Draft, Tên Cướp, 10 VP

### Nhóm đông & Suy luận (Bạn bè · Chat & Đàm thoại)
16. **Ma Sói** (`WW`) — 4–12 người
17. **Mật Danh** (`CD`) — 4–10 người, lưới 25 từ tiếng Việt
18. **Ai Là Gián Điệp** (`SF`) — 4–10 người, 24 địa điểm Việt hóa
19. **Kháng Chiến Bàn Tròn** (`AV`) — 5–10 người, Merlin / Percival / Sát thủ / Morgana

## Cài đặt & Chạy nội bộ

Ứng dụng chạy hoàn chỉnh ngay lập tức với máy chủ **Express + Socket.IO** tích hợp sẵn (không cần cấu hình Firebase hay Supabase):

```bash
npm install
npm run dev
```

Mở trình duyệt tại `http://localhost:3100`.

### Kiểm tra tĩnh, Unit Test & Build Production

```bash
npm run typecheck
npm test
npm run build
npm start
```

### Cấu hình biến môi trường tùy chọn

Sao chép `.env.example` thành `.env` nếu bạn muốn kết nối Firebase Realtime Database hoặc Supabase của riêng mình. Khi để trống, toàn bộ phòng chơi và AI vận hành hoàn toàn trên máy chủ Socket.IO nội bộ.
