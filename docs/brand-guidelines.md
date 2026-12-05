# Fast Games — Brand Guidelines v3.0

## Tóm tắt nhanh (Quick Reference)
- **Hệ thống:** Fast Games — Sảnh Board Game trực tuyến kết nối Room ID
- **Kiến trúc thương hiệu 2 tầng:**
  1. **Thương hiệu Nền tảng (Master Brand):** Biểu tượng **Isometric Fast-Cube** thuần hình học (**KHÔNG chữ**, không ký tự, không số), bảng màu phẳng **Đỏ `#DC2626` – Trắng `#FFFFFF`**.
  2. **Nhận diện 19 Trò Chơi (Sub-Brand Game Identities):** 19 biểu tượng vector hình học độc bản trên lưới `64×64` (xuất tệp SVG `512×512` tại `public/brand/games/<gameId>.svg`), **tuyệt đối không sử dụng icon thư viện tạm**, không chứa chữ trong SVG và không dùng dải chuyển sắc.
- **Typography:** `Be Vietnam Pro` (Heading & Body) + `JetBrains Mono` (Room ID, Elo, Notation)
- **Trang xem trực quan:** `/brand`

---

## 1. Biểu tượng Nền tảng (Master Symbol-Only Mark)

### Triết lý thiết kế
Logo nền tảng của **Fast Games** là khối lập phương đẳng trục (**Isometric Fast-Cube**) đại diện cho ba giá trị cốt lõi:
1. **Mặt trên (1 chấm tròn):** Bàn cờ nhìn từ góc cao và điểm khởi đầu ván đấu.
2. **Mặt trái (2 chấm chéo):** Xúc xắc truyền thống của các trò chơi bàn cờ.
3. **Mặt phải (Tam giác tiến 30°):** Nút phát động nhanh tức thì (vào phòng bằng Room ID chỉ trong một chạm).

### Quy tắc bắt buộc cho mọi Logo (Nền tảng & 19 Trò chơi)
- **KHÔNG dùng logo tạm:** Tuyệt đối không dùng bộ icon UI phổ thông (`lucide-react`, emoji, ký tự chữ viết tắt) làm biểu tượng đại diện trò chơi.
- **KHÔNG chứa chữ:** Không có thẻ `<text>`, `<tspan>`, không chữ cái hay số lồng bên trong tệp SVG logo.
- **Đơn sắc phẳng (Flat Solid):** Tuyệt đối không dùng `linearGradient`, `radialGradient`, bóng mờ đa lớp hay `opacity` pha loãng trong SVG logo.
- **Khoảng trống an toàn (Clear Space):** Tối thiểu `1x` (1/4 chiều rộng khối biểu tượng) xung quanh 4 cạnh logo.
- **Kích thước tối thiểu:** `16px × 16px` (Favicon / nhãn mini), `32px × 32px` (Header / Room Top Bar), `52px × 52px` (Thẻ trò chơi / Phòng chờ).

### 4 Biến thể Logo Nền tảng (`public/brand/`)
| Biến thể | Tệp tin | Mô tả | Nền sử dụng |
|---|---|---|---|
| **Primary Badge** | `public/brand/logo-primary.svg` | Nền bo góc `#DC2626` + Cube `#FFFFFF` | Nền Trắng `#FFFFFF`, `#F8FAFC` |
| **Inverted Badge** | `public/brand/logo-inverted.svg` | Nền bo góc `#FFFFFF` + Cube `#DC2626` | Nền Đỏ `#DC2626`, `#B91C1C` |
| **Symbol Red** | `public/brand/logo-symbol-red.svg` | Biểu tượng Cube `#DC2626` không khung | Nền Trắng `#FFFFFF`, `#FEF2F2` |
| **Symbol White** | `public/brand/logo-symbol-white.svg` | Biểu tượng Cube `#FFFFFF` không khung | Nền Đỏ `#DC2626`, `#B91C1C` |

---

## 2. Kiến trúc Bộ Nhận Diện 19 Trò Chơi (`shared/gameBrand.ts` & `public/brand/games/`)

Mỗi trò chơi được định nghĩa tập trung tại `shared/gameBrand.ts` và hiển thị qua component `<GameLogo />` với 3 biến thể chính thức:
- **`badge` (Mặc định):** Khối bo góc chuẩn `56×56` (`rx="14"` trong khung `64×64`) cùng các lớp hình học phẳng đặc trưng của trò chơi.
- **`inverted-mono`:** Khối bo góc trắng `#FFFFFF` mang khuôn đơn sắc tô màu chủ đạo (`palette.primary`) của trò chơi.
- **`monochrome`:** Biểu tượng khuôn đơn sắc không khung (`currentColor`, `fillRule="evenodd"`) dùng trên nút bộ lọc đang chọn nền Đỏ `#DC2626` hoặc bản in một màu.

### Bảng quy chuẩn 19 Trò Chơi

| Mã | Trò chơi | Tên biểu tượng | Nhãn định danh | Nền khối | Chủ đạo | Điểm nhấn | Tệp SVG chính thức |
|---|---|---|---|---|---|---|---|
| `TT` | **Cờ Ca-rô** | Ma Trận Chéo Tròn Cân Xứng | Đối Kháng Lưới Giao Điểm | `#065F46` | `#059669` | `#FACC15` | `public/brand/games/tictactoe.svg` |
| `CH` | **Cờ Vua** | Chiến Mã Vương Miện Hoàng Gia | Chiến Thuật Quân Vương Quốc Tế | `#1E3A8A` | `#1D4ED8` | `#FACC15` | `public/brand/games/chess.svg` |
| `XQ` | **Cờ Tướng** | Ấn Tướng Cửu Cung Sơn Mài | Cửu Cung Sông Sở Hán | `#991B1B` | `#DC2626` | `#FBBF24` | `public/brand/games/xiangqi.svg` |
| `OT` | **Cờ Lật** | Tứ Quân Đảo Sắc Đen Trắng | Kẹp Chuỗi Quân Tám Hướng | `#064E3B` | `#047857` | `#18181B` | `public/brand/games/othello.svg` |
| `OA` | **Ô Ăn Quan** | Sân Gạch Bán Nguyệt Rải Sỏi | Di Sản Dân Gian Việt Nam | `#78350F` | `#B45309` | `#FBBF24` | `public/brand/games/oanquan.svg` |
| `CF` | **Thả Đĩa 4 Hàng** | Khung Đứng Bốn Đĩa Liên Hoàn | Khung Trọng Lực Bảy Cột | `#1E3A8A` | `#2563EB` | `#EAB308` | `public/brand/games/connectfour.svg` |
| `GO` | **Cờ Vây** | Bàn Gỗ Vàng Đá Đen Trắng | Lãnh Thổ Giao Điểm Đen Trắng | `#1E293B` | `#0F172A` | `#D97706` | `public/brand/games/go.svg` |
| `BS` | **Bắn Tàu Chiến** | Màn Quét Chiến Hạm Khóa Đích | Hạm Đội Tác Chiến Hải Quân | `#0C4A6E` | `#0284C7` | `#EF4444` | `public/brand/games/battleship.svg` |
| `MP` | **Cờ Tỷ Phú** | Khách Sạn Đỏ & Khế Ước Đất | Đế Chế Bất Động Sản | `#B45309` | `#D97706` | `#DC2626` | `public/brand/games/monopoly.svg` |
| `CN` | **Cờ Cá Ngựa** | Chiến Mã Cá Ngựa Bờm Vàng | Đua Ngựa Xuất Chuồng Tứ Sắc | `#5B21B6` | `#7C3AED` | `#FACC15` | `public/brand/games/cangua.svg` |
| `UN` | **Bài Sắc Màu** | Xấp Bài Tứ Sắc Xoáy Đảo Chiều | Đấu Bài Đổi Sắc Trăm Lá | `#18181B` | `#E11D48` | `#FACC15` | `public/brand/games/uno.svg` |
| `EK` | **Mèo Nổ** | Mèo Bom Ngòi Lửa Chớp Nổ | Rút Bài Gỡ Bom Sinh Tồn | `#C2410C` | `#EA580C` | `#FACC15` | `public/brand/games/explodingkittens.svg` |
| `DM` | **Cờ Đô-mi-nô** | Song Quân Ngà Nút Đỏ Đen | Nối Chuỗi Hai Tám Quân Ngà | `#1E293B` | `#334155` | `#DC2626` | `public/brand/games/dominoes.svg` |
| `SP` | **Đá Quý Hoàng Gia** | Viên Ngọc Giác Cắt Vương Miện | Thương Gia Đá Quý Phục Hưng | `#581C87` | `#7E22CE` | `#FACC15` | `public/brand/games/splendor.svg` |
| `CT` | **Đảo Định Cư** | Tam Lục Giác & Ngôi Làng Đảo | Khai Phá Đảo Mười Chín Lục Giác | `#0369A1` | `#15803D` | `#EAB308` | `public/brand/games/catan.svg` |
| `WW` | **Ma Sói** | Sói Hú Trăng Tròn Đêm Thẳm | Ẩn Vai Lửa Trại Đêm Trăng | `#1E1B4B` | `#4338CA` | `#FACC15` | `public/brand/games/werewolf.svg` |
| `CD` | **Mật Danh** | Bản Đồ Mật Mã Đỏ Lam | Giải Mã Mạng Lưới Điệp Viên | `#18181B` | `#DC2626` | `#2563EB` | `public/brand/games/codenames.svg` |
| `SF` | **Ai Là Gián Điệp** | Điệp Viên Ẩn Danh & Ghim Mật | Vấn Đáp Truy Tìm Địa Điểm Mật | `#0F172A` | `#0891B2` | `#38BDF8` | `public/brand/games/spyfall.svg` |
| `AV` | **Kháng Chiến Bàn Tròn** | Khiên Bàn Tròn & Thanh Thánh Kiếm | Hiệp Sĩ Trung Thành & Năm Nhiệm Vụ | `#312E81` | `#4F46E5` | `#FACC15` | `public/brand/games/avalon.svg` |

---

## 3. Hệ thống màu đơn sắc Nền tảng (Solid Red & White Palette)

### Tỷ lệ phân bổ 60 – 30 – 10
- **60% Trắng & Nền sáng (`#FFFFFF`, `#F8FAFC`):** Nền trang, thẻ trò chơi, hộp thoại, bảng xếp hạng, không gian thở sạch sẽ.
- **30% Hệ Đỏ Thương Hiệu (`#DC2626`, `#B91C1C`, `#FEF2F2`):** Banner Hero, nút hành động chính (CTA), badge trạng thái, tab đang chọn, đường viền nhấn.
- **10% Hệ Mực Trung Tính (`#18181B`, `#52525B`, `#E4E4E7`):** Văn bản tiêu đề, nội dung đọc, đường kẻ phân tách.

| Tên màu | Hex | RGB | CSS Variable | Tương phản & Công dụng |
|---|---|---|---|---|
| **Primary Brand Red** | `#DC2626` | `rgb(220, 38, 38)` | `--color-primary` | 4.83:1 trên `#FFFFFF` (AA). CTA chính, Hero, Active tab, Logo |
| **Primary White** | `#FFFFFF` | `rgb(255, 255, 255)` | `--color-card` | Nền Card, Header, Dialog, chữ trên nền `#DC2626` |
| **Crimson Deep** | `#B91C1C` | `rgb(185, 28, 28)` | `--color-primary-hover` | 5.95:1 trên `#FEF2F2`. Hover CTA, khối phụ trên Hero, chữ nhấn |
| **Crimson Dark** | `#991B1B` | `rgb(153, 27, 27)` | `--color-destructive` | 7.98:1 trên `#FFFFFF` (AAA). Nút Xin thua, Đăng xuất, Rời phòng |
| **Red Tint** | `#FEF2F2` | `rgb(254, 242, 242)` | `--color-secondary` | Nền badge phẳng, ô icon, trạng thái hover nhẹ (Solid Hex) |
| **Red Soft Border** | `#FECACA` | `rgb(254, 202, 202)` | `--color-red-border` | Viền mảnh cho thẻ/badge nền `#FEF2F2` |
| **Canvas Off-White** | `#F8FAFC` | `rgb(248, 250, 252)` | `--color-background` | Nền trang tổng thể, ô nhập liệu mặc định |
| **Neutral Surface** | `#F4F4F5` | `rgb(244, 244, 245)` | `--color-muted` | Nút phụ, khung TabsList, badge trung tính |
| **Neutral Border** | `#E4E4E7` | `rgb(228, 228, 231)` | `--color-border` | Viền thẻ Card, ngăn cách hàng bảng |
| **Neutral Ink** | `#18181B` | `rgb(24, 24, 27)` | `--color-foreground` | 17.7:1 trên `#FFFFFF` (AAA). Tiêu đề, chữ chính |
| **Muted Ink** | `#52525B` | `rgb(82, 82, 91)` | `--color-muted-foreground` | 7.0:1 trên `#FFFFFF` (AAA). Mô tả phụ, nhãn |

---

## 4. Hệ thống chữ (Typography)

```css
--font-heading: 'Be Vietnam Pro', 'Inter', system-ui, sans-serif;
--font-body: 'Be Vietnam Pro', 'Inter', system-ui, sans-serif;
--font-mono: 'JetBrains Mono', ui-monospace, monospace;
```

| Cấp độ | Font | Weight | Size (Desktop / Mobile) | Line Height |
|---|---|---|---|---|
| H1 Hero | Be Vietnam Pro | 800 | 36px / 24px | 1.20 |
| H2 Section | Be Vietnam Pro | 700 | 24px / 20px | 1.25 |
| H3 Card Title | Be Vietnam Pro | 700 | 18px / 18px | 1.35 |
| Body | Be Vietnam Pro | 400–500 | 16px / 14px | 1.50 |
| Room ID / Elo | JetBrains Mono | 700 | 14–16px | 1.40 |

---

## 5. Giọng điệu thương hiệu (Voice & Tone)
- **Thuần Việt – Nhanh gọn – Rõ ràng:** Toàn bộ tên trò chơi, nhãn định danh và hướng dẫn dùng tiếng Việt chuẩn xác, không chèn ngoặc tiếng Anh hay hậu tố kỹ thuật vào tiêu đề.
- **Nhất quán giữa Tên và Biểu tượng:** Biểu tượng luôn đứng độc lập bên cạnh tên văn bản giao diện (`decorative` khi đặt cạnh tên để tránh lặp ngữ nghĩa trên trình đọc màn hình).
