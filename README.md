# Fast Games — Nền Tảng 19 Trò Chơi Bàn Cờ Trực Tuyến

**Fast Games** là nền tảng trò chơi bàn cờ trực tuyến chạy hoàn toàn trên trình duyệt, quy tụ **19 trò chơi kinh điển & hiện đại** được thiết kế với bàn chơi **WebGL 3D (Three.js)** kết hợp góc nhìn **2D chiến thuật**, vận hành đúng **luật thi đấu chính thức**, tích hợp **AI đa cấp độ**, **trò chuyện đa kênh**, **đàm thoại giọng nói ngang hàng (WebRTC)** và cơ chế **vào bàn tức thì qua Mã Phòng (`Room ID`)**.

Toàn bộ trò chơi được xây dựng theo kiến trúc **máy chủ độc lập (`Express + Socket.IO`)** nên có thể tải về và chơi ngay chỉ với `npm install && npm run dev` mà không cần bất kỳ tài khoản hay khóa kết nối đám mây nào.

---

## Mục lục

- [Điểm nổi bật](#điểm-nổi-bật)
- [Danh mục 19 trò chơi](#danh-mục-19-trò-chơi)
- [Kiến trúc hệ thống](#kiến-trúc-hệ-thống)
- [Cấu trúc thư mục](#cấu-trúc-thư-mục)
- [Yêu cầu hệ thống & Cài đặt nhanh](#yêu-cầu-hệ-thống--cài-đặt-nhanh)
- [Các lệnh phát triển & Kiểm thử](#các-lệnh-phát-triển--kiểm-thử)
- [Cấu hình biến môi trường tùy chọn](#cấu-hình-biến-môi-trường-tùy-chọn)
- [Hướng dẫn mở rộng thêm trò chơi mới](#hướng-dẫn-mở-rộng-thêm-trò-chơi-mới)
- [Công nghệ sử dụng](#công-nghệ-sử-dụng)

---

## Điểm nổi bật

- **Thao tác trực tiếp trên bàn chơi (`Direct In-Screen Manipulation`):** Chọn nước đi, thả đĩa, đặt làng/đường, lật thẻ, tung xúc xắc và xoay góc nhìn camera ngay trong khung cảnh 3D/2D mượt mà, tương thích hoàn chỉnh cả **Desktop** lẫn **Mobile**.
- **Chuẩn hóa 100% luật thi đấu chính thức:** Áp dụng nghiêm ngặt các quy tắc chuyên sâu từ các liên đoàn và nhà phát hành gốc (FIDE, WXF, WOF, luật dân gian Việt Nam, v.v.), đi kèm **Sổ tay luật chơi 3 ngăn** (*Cách chơi · Quy tắc đặc biệt · Điều kiện thắng/hòa*) mở trực tiếp ngay trong từng phòng.
- **Bảo mật trạng thái ẩn phía máy chủ (`Per-Viewer State Sanitization`):** Mọi thông tin riêng tư — bài trên tay đối thủ, thứ tự cọc rút, tọa độ hạm đội chưa đánh chìm, bản đồ mật danh của Đội trưởng, vai trò ẩn và tầm nhìn ban đêm — đều được lọc tách biệt cho từng người chơi trước khi gửi xuống trình duyệt, chống gian lận qua DevTools/Network.
- **Hệ thống AI đa cấp độ (`Dễ · Trung bình · Khó`):** Hỗ trợ đấu máy trên **15/19 trò chơi** với các thuật toán chuyên biệt (Minimax toàn cây, Alpha-Beta Pruning kết hợp bảng điểm vị trí, săn tàu theo xác suất, tối ưu chuỗi bài và tài nguyên).
- **Mã phòng thông minh (`^[A-Z]{2}\d{6}$`):** Mỗi trò chơi có tiền tố 2 chữ cái riêng biệt (VD: `CH123456`, `CT123456`, `AV123456`). Khi nhập mã tại sảnh, hệ thống tự động nhận diện trò chơi và kiểm soát sức chứa tối thiểu/tối đa theo đúng luật.
- **Giao tiếp tích hợp (`Chat đa kênh & Đàm thoại WebRTC`):** Nhắn tin thời gian thực và gọi thoại P2P độ trễ thấp trực tiếp trong phòng. Các trò chơi suy luận ẩn vai tự động phân tách kênh chat (Cả làng / Kênh Sói / Kênh Linh hồn) và tự động khóa micro ngoài pha hợp lệ.
- **Kiến trúc truyền tải kép (`Dual RoomTransport`):** Mặc định vận hành nội bộ qua **Express + Socket.IO** (không yêu cầu cấu hình cloud). Khi cần mở rộng quy mô, có thể tùy chọn bật **Firebase Realtime Database** (đồng bộ phòng không cần máy chủ riêng) và **Supabase** (đăng nhập tài khoản, lưu lịch sử đấu và bảng xếp hạng Elo) chỉ bằng biến môi trường `.env`.

---

## Danh mục 19 trò chơi

| # | Tên trò chơi | Mã phòng | Phân nhóm | Số người | Chế độ | Hiển thị | Giao tiếp | Điểm nhấn luật chính thức |
| :-: | :--- | :-: | :--- | :-: | :--- | :-: | :-: | :--- |
| 1 | **Cờ Ca-rô** | `TT` | Cờ & Đối kháng | 2 | AI & Bạn bè | 3D / 2D | — | Chọn bàn `3×3` cổ điển (3 quân) hoặc `25×25` (5 quân liên tiếp), luân phiên quyền đi trước giữa các ván. |
| 2 | **Cờ Vua** | `CH` | Cờ & Đối kháng | 2 | AI & Bạn bè | 3D / 2D | — | Chuẩn FIDE: Nhập thành 6 điều kiện, Bắt tốt qua đường, Phong cấp, Thế pat, Lặp thế 3 lần & Luật 50 nước. |
| 3 | **Cờ Tướng** | `XQ` | Cờ & Đối kháng | 2 | AI & Bạn bè | 3D / 2D | — | Chuẩn WXF: Sông, Cung `3×3`, Cản Mã, Chặn Mắt Tượng, Ngòi Pháo, cấm Lộ mặt Tướng & cấm Trường chiếu. |
| 4 | **Cờ Lật** | `OT` | Cờ & Đối kháng | 2 | AI & Bạn bè | 3D / 2D | — | Chuẩn WOF `8×8`: Kẹp lật chuỗi quân theo 8 hướng, tự động nhường lượt khi không có nước đi hợp lệ. |
| 5 | **Ô Ăn Quan** | `OA` | Cờ & Đối kháng | 2 | AI & Bạn bè | 3D / 2D | — | Chuẩn dân gian Việt Nam: Rải quân nối tiếp 2 chiều, ăn liên hoàn, rải lại 5 dân / vay dân & Hết Quan tàn dân. |
| 6 | **Thả Đĩa 4 Hàng** | `CF` | Cờ & Đối kháng | 2 | AI & Bạn bè | 3D / 2D | — | Khung đứng `7×6` rơi theo trọng lực, nối 4 đĩa ngang/dọc/chéo, giữ tỷ số lũy kế nhiều ván. |
| 7 | **Cờ Vây** | `GO` | Cờ & Đối kháng | 2 | AI & Bạn bè | 3D / 2D | — | Chọn bàn `9×9` · `13×13` · `19×19`; tính Khí, bắt quân, cấm tự sát, luật Ko, bỏ lượt kép & tính điểm Khu vực (`Komi 6.5`). |
| 8 | **Bắn Tàu Chiến** | `BS` | Cờ & Đối kháng | 2 | AI & Bạn bè | 3D / 2D | Chat & Thoại | Đủ 5 chiến hạm chuẩn (`5-4-3-3-2`) trên lưới `10×10`, ẩn hạm đội địch cho đến khi bị đánh chìm, radar tác chiến. |
| 9 | **Cờ Tỷ Phú** | `MP` | Bài & Gia đình | 2–4 | AI & Bạn bè | 3D | Chat & Thoại | Vốn khởi điểm `$1,500`, mua/đấu giá đất, xây đều Nhà → Khách sạn, thế chấp `+10%`, luật 3 lượt Tù & thanh lý phá sản. |
| 10 | **Cờ Cá Ngựa** | `CN` | Bài & Gia đình | 2–4 | AI & Bạn bè | 3D | Chat & Thoại | Tung 2 xí ngầu, xuất quân khi ra Đôi hoặc `1-6`, cản ngựa, đá ngựa về chuồng, leo bậc `1→6` xếp kín chuồng đích. |
| 11 | **Bài Sắc Màu** | `UN` | Bài & Gia đình | 2–6 | AI & Bạn bè | 3D | Chat & Thoại | Bộ 108 lá chuẩn, Đảo chiều 2 người thành Mất lượt, hô bài cuối & bắt lỗi `+2`, khiếu nại lá Đổi màu `+4` (`+4`/`+6`). |
| 12 | **Mèo Nổ** | `EK` | Bài & Gia đình | 2–5 | AI & Bạn bè | 3D | Chat & Thoại | Gỡ Bom & bí mật gài lại vị trí bất kỳ, chuỗi phản đòn Chặn có đồng hồ đếm ngược, Tấn công cộng dồn, Soi 3 lá, Đòi bài & Cặp Mèo. |
| 13 | **Cờ Đô-mi-nô** | `DM` | Bài & Gia đình | 2–4 | AI & Bạn bè | 3D | Chat & Thoại | Bộ 28 quân `[0\|0]..[6\|6]`, chuỗi nối chữ S trên bàn, rút Nọc khi bí nước & đếm tổng chấm khi khóa bàn. |
| 14 | **Đá Quý Hoàng Gia** | `SP` | Chiến thuật Phát triển | 2–4 | AI & Bạn bè | 3D | Chat & Thoại | Ngân hàng đá quý theo sĩ số (`4/5/7`), giới hạn 10 chip, giữ thẻ nhận Vàng, giảm giá vĩnh viễn, Quý tộc & vòng cuối 15 điểm. |
| 15 | **Đảo Định Cư** | `CT` | Chiến thuật Phát triển | 2–4 | AI & Bạn bè | 3D | Chat & Thoại | 19 ô lục giác + 9 cảng (`3:1` & `2:1`), đặt Làng vòng rắn, quy tắc khoảng cách, Tướng cướp khi đổ `7`, Đường dài nhất, Đội quân mạnh nhất & 10 VP. |
| 16 | **Ma Sói** | `WW` | Nhóm đông & Suy luận | 4–12 | Bạn bè | 3D | Chat & Thoại | Quản trò tự động Đêm/Ngày: Bảo Vệ → Ma Sói (kênh riêng) → Tiên Tri → Phù Thủy → Thợ Săn bắn cuối trước khi xét thắng thua. |
| 17 | **Mật Danh** | `CD` | Nhóm đông & Suy luận | 4–10 | Bạn bè | 3D | Chat & Thoại | Lưới `5×5` từ vựng tiếng Việt, bản đồ màu riêng cho 2 Đội trưởng, gợi ý `1 từ + số lượng`, chạm thẻ Sát thủ thua ngay. |
| 18 | **Ai Là Gián Điệp** | `SF` | Nhóm đông & Suy luận | 4–10 | Bạn bè | 3D | Chat & Thoại | 24 địa điểm Việt hóa kèm vai trò cụ thể, đồng hồ 8 phút, bỏ phiếu tố cáo đồng thuận hoặc Gián điệp lộ diện đoán địa điểm. |
| 19 | **Kháng Chiến Bàn Tròn** | `AV` | Nhóm đông & Suy luận | 5–10 | Bạn bè | 3D | Chat & Thoại | Merlin, Percival, Sát thủ, Morgana, Mordred, Oberon; 5 Nhiệm vụ, tối đa 5 lần bác bỏ đội & pha Ám sát Merlin cuối ván. |

---

## Kiến trúc hệ thống

Toàn bộ luật chơi và AI được viết dưới dạng **hàm thuần (`pure deterministic functions`)** trong `shared/games/*.ts` để dùng chung thống nhất giữa máy chủ **Node.js Socket.IO (`server/`)**, bộ xử lý giao dịch **RTDB (`shared/firebaseRoomReducer.ts`)** và bộ kiểm thử tự động **Vitest (`tests/`)**.

```mermaid
flowchart LR
  UI["Trình duyệt (React 19 · Three.js · WebRTC)"]
  Transport["RoomTransport (SocketRoomClient / FirebaseRoomClient)"]
  Manager["RoomManager & Bộ lập lịch AI / Đếm ngược"]
  Registry["shared/gameRegistry.ts (Điều phối 19 trò chơi)"]
  Engines["shared/games/*.ts (Luật chơi & AI thuần)"]
  Sanitizer["Per-Viewer Privacy Sanitizer (Lọc bài & vai ẩn)"]

  UI -- "Hành động / Chat / Tín hiệu Voice" --> Transport
  Transport --> Manager
  Manager --> Registry
  Registry --> Engines
  Engines --> Sanitizer
  Sanitizer -- "PublicRoomState riêng cho từng người chơi" --> Transport
  Transport --> UI
```

### Nguyên tắc tách lớp
1. **Logic luật chơi độc lập UI (`shared/`):** Không phụ thuộc DOM hay React; mọi nước đi bất hợp lệ đều bị từ chối với thông báo tiếng Việt rõ ràng trước khi ghi trạng thái mới.
2. **Tải động từng trò chơi (`Code Splitting`):** Toàn bộ giao diện 3D trong `src/games/*` được tải lười (`React.lazy` + `Suspense`), giúp tốc độ tải sảnh chính luôn nhẹ và nhanh.
3. **Vận hành WebGL an toàn:** Mỗi bàn chơi 3D đều quản lý vòng đời `ResizeObserver`, dọn tài nguyên GPU (`disposeSceneResources`) khi rời phòng và có chế độ hiển thị dự phòng khi trình duyệt không hỗ trợ WebGL.

---

## Cấu trúc thư mục

```text
fastgames/
├── shared/                     # Mã nguồn dùng chung giữa Client, Server và Tests
│   ├── types.ts                # Kiểu dữ liệu, danh mục 19 trò chơi (GAME_CATALOG)
│   ├── roomId.ts               # Sinh, chuẩn hóa và xác thực mã phòng ^[A-Z]{2}\d{6}$
│   ├── gameRules.ts            # Bộ sổ tay luật chơi chính thức 3 ngăn cho cả 19 trò chơi
│   ├── gameRegistry.ts         # Điểm điều phối khởi tạo, bước đi, AI, đếm ngược & lọc ẩn
│   ├── firebaseRoomReducer.ts  # Bộ reducer trạng thái phòng tuần tự hóa JSON
│   └── games/                  # 19 engine luật chơi & AI độc lập (tictactoe..avalon)
├── server/                     # Máy chủ nội bộ Express + Socket.IO + WebRTC signaling
│   ├── index.ts                # HTTP server, phục vụ Vite dev / dist/ và Socket.IO
│   └── roomManager.ts          # Quản lý phòng, hàng đợi lượt AI, đồng hồ pha & voice
├── src/                        # Ứng dụng giao diện React 19 + Tailwind CSS v4 + Three.js
│   ├── App.tsx                 # Định tuyến phòng, tự động chọn RoomTransport
│   ├── components/             # Sảnh 19 game, tạo phòng, phòng chờ, chat/voice, luật chơi, BXH
│   ├── games/                  # 19 giao diện 3D/2D WebGL cùng tiện ích đồ họa (threeHelpers.ts)
│   └── lib/                    # SocketRoomClient, FirebaseRoomClient, WebRTC voice, âm thanh, thống kê
├── tests/                      # Bộ kiểm thử đơn vị Vitest (luật chơi, ẩn bài/vai, phòng, AI)
├── public/                     # Biểu trưng thương hiệu, favicon & web manifest
├── design-system/              # Tài liệu token màu sắc & hệ thống thiết kế
├── .env.example                # Mẫu biến môi trường tùy chọn (không chứa khóa thật)
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## Yêu cầu hệ thống & Cài đặt nhanh

### Yêu cầu môi trường
- **Node.js** `>= 20.x`
- **npm** `>= 10.x`
- Trình duyệt hiện đại hỗ trợ **WebGL2** và **WebRTC** (Chrome, Edge, Firefox, Safari)

### 1. Tải mã nguồn & cài đặt thư viện

```bash
git clone https://github.com/heiung/fastgames.git
cd fastgames
npm install
```

### 2. Chạy môi trường phát triển (`Development`)

```bash
npm run dev
```

Mở trình duyệt tại **`http://localhost:3100`**.

- Máy chủ Express + Socket.IO và Vite chạy chung một cổng nên có thể tạo phòng, đấu AI hoặc mở nhiều tab trình duyệt để chơi nhiều người ngay lập tức.
- Nếu cổng `3100` đang bận (và bạn không ghim biến `PORT`), máy chủ tự động thử các cổng kế tiếp (`3101`, `3102`, ...).
- Để chọn cổng cố định (ví dụ `3200`):

```powershell
# Windows PowerShell
$env:PORT = "3200"
npm run dev
```

```bash
# macOS / Linux
PORT=3200 npm run dev
```

### 3. Build & chạy bản Production độc lập

```bash
npm run build
npm start
```

Lệnh `npm start` khởi chạy máy chủ Express + Socket.IO phục vụ trực tiếp thư mục `dist/` đã tối ưu hóa.

---

## Các lệnh phát triển & Kiểm thử

| Lệnh | Mô tả |
| :--- | :--- |
| `npm run dev` | Chạy máy chủ phát triển tích hợp Express + Socket.IO + Vite HMR |
| `npm run build` | Đóng gói bản production (code-splitting từng trò chơi vào `dist/`) |
| `npm start` | Chạy máy chủ production phục vụ `dist/` và đồng bộ phòng Socket.IO |
| `npm run typecheck` | Kiểm tra kiểu dữ liệu TypeScript toàn dự án (`tsc --noEmit`) |
| `npm test` | Chạy toàn bộ bộ kiểm thử đơn vị Vitest (luật thi đấu, AI, bảo mật trạng thái ẩn, phòng) |

---

## Cấu hình biến môi trường tùy chọn

Sao chép tệp `.env.example` thành `.env` **chỉ khi** bạn muốn kết nối dịch vụ đám mây của riêng mình. Khi để trống (hoặc không tạo tệp `.env`), hệ thống tự động vận hành ở **chế độ nội bộ qua Socket.IO** và toàn bộ 19 trò chơi đều hoạt động đầy đủ.

| Biến môi trường | Mặc định | Mục đích |
| :--- | :--- | :--- |
| `PORT` | `3100` | Cổng lắng nghe của máy chủ `server/index.ts`. |
| `VITE_FIREBASE_PROJECT_ID` | *(trống)* | ID dự án Firebase nếu muốn dùng Realtime Database thay cho Socket.IO. |
| `VITE_FIREBASE_DATABASE_URL` | *(trống)* | Đường dẫn Realtime Database của dự án Firebase. |
| `VITE_FIREBASE_API_KEY` | *(trống)* | Khóa API web công khai của dự án Firebase. |
| `VITE_FIREBASE_APP_ID` | *(trống)* | App ID web của dự án Firebase. |
| `VITE_FIREBASE_AUTH_DOMAIN` | *(trống)* | Auth Domain của dự án Firebase. |
| `VITE_FIREBASE_STORAGE_BUCKET` | *(trống)* | Storage Bucket của dự án Firebase. |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | *(trống)* | Messaging Sender ID của dự án Firebase. |
| `VITE_SUPABASE_URL` | *(trống)* | URL dự án Supabase (tùy chọn cho đăng nhập, lưu lịch sử đấu và BXH Elo). |
| `VITE_SUPABASE_ANON_KEY` | *(trống)* | Khóa công khai (`anon` / `publishable`) của dự án Supabase. |
| `VITE_ADMIN_EMAIL` | *(trống)* | Email tài khoản quản trị mặc định (tùy chọn khi bật Supabase Auth). |

> **Lưu ý bảo mật:** Không bao giờ commit tệp `.env` hoặc các khóa dịch vụ thật lên Git. Tệp `.gitignore` đã cấu hình chặn sẵn `.env`, `.env.*` (ngoại trừ `.env.example`).

---

## Hướng dẫn mở rộng thêm trò chơi mới

Kiến trúc của **Fast Games** cho phép bổ sung trò chơi mới theo 4 bước nhất quán:

1. **Khai báo danh mục & mã phòng:** Thêm định danh vào `GameType`, `ALL_GAME_TYPES`, `GAME_CATALOG` trong `shared/types.ts`, gán tiền tố 2 chữ cái duy nhất tại `shared/roomId.ts` và viết sổ tay luật 3 ngăn tại `shared/gameRules.ts`.
2. **Xây dựng engine thuần (`shared/games/<ten-game>.ts`):** Triển khai các hàm `create*State`, `apply*Action`, `get*ActiveSeat`, `pick*AIAction` (nếu hỗ trợ AI), `tick*State` (nếu có đồng hồ pha) và `sanitize*State` (nếu có thông tin ẩn).
3. **Đăng ký vào bộ điều phối (`shared/gameRegistry.ts`):** Nối engine mới vào `gameRegistry.ts` để cả `RoomManager` (Socket.IO) lẫn `firebaseRoomReducer` (RTDB) và `statsService.ts` tự động hỗ trợ.
4. **Tạo giao diện & kiểm thử:** Xây dựng màn chơi tương tác theo `StandardGameViewProps` tại `src/games/<ten-game>/`, gắn `React.lazy()` trong `src/components/RoomView.tsx`, thêm biểu tượng ở `src/components/HomeLobby.tsx` và viết test xác minh luật tại `tests/`.

---

## Công nghệ sử dụng

- **Giao diện & Đồ họa:** React 19, TypeScript 5.8, Vite 7, Tailwind CSS v4, Radix UI, Lucide Icons, Three.js (WebGL 3D)
- **Thời gian thực & Đàm thoại:** Express 4, Socket.IO 4, WebRTC P2P Mesh Voice Chat
- **Luật chuyên biệt & Kiểm thử:** `chess.js`, Vitest 3, `jsdom`
- **Mở rộng đám mây tùy chọn:** Firebase Realtime Database SDK, Supabase JS SDK
