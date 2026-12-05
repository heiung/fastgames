# Fast Games — Brand Guidelines v2.0

## Tóm tắt nhanh (Quick Reference)
- **Hệ thống:** Fast Games — Sảnh Board Game 2D & 3D trực tuyến kết nối Room ID
- **Logo:** Biểu tượng **Isometric Fast-Cube** thuần hình học (**KHÔNG chữ**, không ký tự, không số)
- **Màu chủ đạo:** Đỏ Thương Hiệu (`#DC2626`) & Trắng Tinh Khiết (`#FFFFFF`)
- **Nguyên tắc màu:** Đơn sắc phẳng 100% — **TUYỆT ĐỐI KHÔNG dùng Gradient**, không đổ bóng màu cầu vồng
- **Typography:** `Be Vietnam Pro` (Heading & Body) + `JetBrains Mono` (Room ID, Elo, Notation)
- **Trang xem trực quan:** `/brand`

---

## 1. Ý tưởng thương hiệu & Biểu tượng Logo (Symbol-Only Mark)

### Triết lý thiết kế
Logo của **Fast Games** là biểu tượng khối lập phương đẳng trục (**Isometric Fast-Cube**) đại diện cho ba giá trị cốt lõi của sảnh Board Game 2D & 3D:
1. **Mặt trên (Diamond Facet — 1 chấm tròn):** Bàn cờ 2D/3D nhìn từ góc cao và điểm khởi đầu ván đấu.
2. **Mặt trái (Die Facet — 2 chấm chéo):** Xúc xắc truyền thống của các trò chơi bàn cờ (Cờ Tỷ Phú, Cờ Cá Ngựa).
3. **Mặt phải (Fast-Play Facet — Tam giác tiến 30°):** Nút phát động nhanh tức thì (vào phòng bằng Room ID chỉ trong một chạm).

### Quy tắc bắt buộc cho Logo
- **KHÔNG chứa chữ:** Không có thẻ `<text>`, không chữ cái (`F`, `G`, `S`), không số, không wordmark gắn liền trong file logo.
- **Đơn sắc phẳng (Flat Solid):** Chỉ sử dụng `#DC2626` và `#FFFFFF`. Không dùng `linearGradient`, `radialGradient`, `filter`, bóng mờ hoặc độ trong suốt `opacity`.
- **Khoảng trống an toàn (Clear Space):** Tối thiểu bằng `1x` (tương đương 1/4 chiều rộng khối biểu tượng) xung quanh 4 cạnh logo.
- **Kích thước tối thiểu:**
  - Digital UI / Favicon: `16px × 16px` (chỉ biểu tượng), `32px × 32px` (Header / Badge).
  - In ấn: `10mm` (biểu tượng), `24mm` (badge).

### 4 Biến thể chính thức (`public/brand/`)
| Biến thể | Tệp tin | Mô tả | Nền sử dụng |
|---|---|---|---|
| **Primary Badge** | `public/brand/logo-primary.svg` | Nền bo góc `#DC2626` + Cube `#FFFFFF` | Nền Trắng `#FFFFFF`, `#F8FAFC` |
| **Inverted Badge** | `public/brand/logo-inverted.svg` | Nền bo góc `#FFFFFF` + Cube `#DC2626` | Nền Đỏ `#DC2626`, `#B91C1C` |
| **Symbol Red** | `public/brand/logo-symbol-red.svg` | Biểu tượng Cube `#DC2626` không khung | Nền Trắng `#FFFFFF`, `#FEF2F2` |
| **Symbol White** | `public/brand/logo-symbol-white.svg` | Biểu tượng Cube `#FFFFFF` không khung | Nền Đỏ `#DC2626`, `#B91C1C` |

### Những điều TUYỆT ĐỐI CẤM (Don'ts)
- ❌ Chèn chữ, tên thương hiệu hoặc chữ cái viết tắt vào bên trong biểu tượng logo.
- ❌ Áp dụng dải chuyển màu (Gradient), ánh kim, neon hoặc hiệu ứng bóng đổ 3D mờ.
- ❌ Đổi màu sang bảng màu ngoài hệ Đỏ – Trắng – Mực Trung Tính.
- ❌ Kéo giãn, xoay nghiêng góc, cắt xén hoặc thêm viền phụ quanh các mặt khối.

---

## 2. Hệ thống màu đơn sắc (Solid Red & White Palette)

### Tỷ lệ phân bổ 60 – 30 – 10
- **60% Trắng & Nền sáng (`#FFFFFF`, `#F8FAFC`):** Nền trang, thẻ trò chơi, hộp thoại, bảng xếp hạng, không gian thở sạch sẽ.
- **30% Hệ Đỏ Thương Hiệu (`#DC2626`, `#B91C1C`, `#FEF2F2`):** Banner Hero, nút hành động chính (CTA), badge trạng thái, tab đang chọn, đường viền nhấn.
- **10% Hệ Mực Trung Tính (`#18181B`, `#52525B`, `#E4E4E7`):** Văn bản tiêu đề, nội dung đọc, đường kẻ phân tách.

### Bảng thông số màu (Color Specifications)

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

## 3. Hệ thống chữ (Typography)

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

## 4. Giọng điệu thương hiệu (Voice & Tone)
- **Nhanh gọn – Rõ ràng – Thân thiện:** Luôn đưa ra hướng dẫn ngắn gọn bằng tiếng Việt chuẩn dấu, ưu tiên hành động tức thì ("Vào phòng", "Tung xúc xắc", "Chơi với Máy").
- **Nhất quán giữa Tên và Biểu tượng:** Tên "Fast Games" khi hiển thị trong Header luôn đứng độc lập dưới dạng văn bản UI bên cạnh logo biểu tượng, không bao giờ hợp nhất chữ vào file SVG logo.
