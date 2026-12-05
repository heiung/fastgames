# Fast Games — 19 3D & 2D Online Board Games

Nền tảng board game trực tuyến **3D WebGL (Three.js)** và **2D** gồm **19 trò chơi** chuẩn luật chính thức, hỗ trợ chơi trực tiếp qua **Room ID**, đấu **AI Bot**, **Chat** và **Voice (WebRTC)** ngay trên trình duyệt.

## Danh sách 19 trò chơi

### Cờ & Đối kháng (2 người · Đấu AI & Bạn bè · 3D / 2D)
1. **Cờ Ca-rô 3×3 & 25×25 (Tic-Tac-Toe / Gomoku)** (`TT`)
2. **Cờ Vua (Chess)** (`CH`) — chuẩn FIDE (Nhập thành, Bắt tốt qua đường, Phong cấp, Hòa lặp 3 lần)
3. **Cờ Tướng (Xiangqi)** (`XQ`) — chuẩn WXF (Sông, Cung Tướng, Cản Mã, Chặn Tượng, Lộ Mặt Tướng, cấm Trường chiếu)
4. **Cờ Lật 3D (Othello / Reversi)** (`OT`) — chuẩn WOF 8×8
5. **Ô Ăn Quan 3D** (`OA`) — chuẩn luật dân gian Việt Nam (rải quân, ăn liên hoàn, rải/vay dân)
6. **Thả Đĩa 4 Hàng 3D (Connect Four)** (`CF`) — chuẩn 7×6
7. **Cờ Vây 3D (Go)** (`GO`) — bàn 9×9 · 13×13 · 19×19, luật Ko, cấm tự sát, Komi 6.5
8. **Bắn Tàu Chiến 3D (Battleship)** (`BS`) — 5 chiến hạm chuẩn, radar 10×10 3D, ẩn hạm đội địch

### Bài & Gia đình (2–6 người · Đấu AI & Bạn bè · 3D + Chat/Voice)
9. **Cờ Tỷ Phú 3D (Monopoly)** (`MP`)
10. **Cờ Cá Ngựa 3D** (`CN`)
11. **UNO Sắc Màu 3D** (`UN`) — bộ 108 lá, hô UNO, khiếu nại Wild +4
12. **Mèo Nổ 3D (Exploding Kittens)** (`EK`) — Defuse, chuỗi phản đòn Nope, Attack, See the Future, Favor
13. **Dominoes 3D** (`DM`) — bộ 28 quân Double-Six, bàn uốn chữ S

### Chiến thuật Euro (2–4 người · Đấu AI & Bạn bè · 3D + Chat/Voice)
14. **Đá Quý Hoàng Gia 3D (Splendor)** (`SP`) — chip theo số người, giữ thẻ + Vàng, Quý Tộc, 15 điểm
15. **Đảo Định Cư 3D (Catan)** (`CT`) — 19 ô lục giác 3D, 9 cảng, Snake Draft, Tên Cướp, 10 VP

### Nhóm đông & Suy luận (Bạn bè · 3D + Chat/Voice)
16. **Ma Sói 3D (Werewolf)** (`WW`) — 4–12 người
17. **Mật Danh Tiếng Việt 3D (Codenames)** (`CD`) — 4–10 người, lưới 25 từ tiếng Việt
18. **Ai Là Gián Điệp 3D (Spyfall)** (`SF`) — 4–10 người, 24 địa điểm Việt hóa
19. **Kháng Chiến: Bàn Tròn 3D (Avalon)** (`AV`) — 5–10 người, Merlin / Percival / Assassin / Morgana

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
