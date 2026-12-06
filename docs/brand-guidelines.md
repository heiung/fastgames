# Fast Games — Brand Guidelines v4.0

- **Hệ thống nhận diện:** **Fast Games Identity System v4.0**
- **Biểu tượng chủ đạo:** **Xúc Xắc Tia Chớp** (Lightning Die) — thuần hình học (**KHÔNG chữ**, không ký tự, không số)
- **Kiến trúc màu:** Màu phẳng tuyệt đối (Zero Gradients) · Đỏ Tín Hiệu (`#DC2626`) + Nền tối Midnight (`#0F172A` / `#1E293B`) + 2 màu nhấn ngữ nghĩa Hổ Phách (`#F59E0B`) & Ngọc Bích (`#0D9488`) + Hệ 8 sắc độ trò chơi + Thang trung tính Slate.
- **Nguồn chân lý kỹ thuật (Single Source of Truth):**
  - Logo chính & bảng màu hệ thống: `shared/brandMark.ts` → `src/components/BrandLogo.tsx`
  - 19 biểu trưng trò chơi & 8 sắc độ: `shared/gameBrand.ts` → `src/components/GameLogo.tsx`
  - Tệp sinh tự động: `npm run brand:assets` (`scripts/generate-brand-assets.ts`)
  - Trang trực quan hóa: `/brand` (`src/components/BrandIdentityPage.tsx`)

---

## 1. Biểu trưng chính — Xúc Xắc Tia Chớp (Lightning Die)

### Ý niệm thiết kế
Biểu trưng **Xúc Xắc Tia Chớp** kết hợp 3 lớp hình học phẳng trên lưới chuẩn `64×64`:
1. **Khung Ô Gạch Trò Chơi (Game Tile):** Mặt nổi `56×54` (`x=4, y=3, rx=15`) cùng chân đế sâu `4` đơn vị (`y=7`, `#991B1B`) tạo cảm giác quân cờ / nút bấm chạm nổi.
2. **Viên Xúc Xắc (`x=15..49, y=15..49, rx=8`):** Khối vuông bo góc với 2 chấm đối xứng ở `(22.5, 22.5)` và `(41.5, 41.5)` bán kính `3.2` — đại diện cho 19 tựa game bàn cờ & chiến thuật.
3. **Tia Chớp (`35,12 22,34.5 30,34.5 27.5,52 42,29 34,29 38.5,12`):** Cắt chéo qua tâm xúc xắc trong vùng an toàn `[12, 52]`, giữ khoảng thở `>= 2` đơn vị với cả hai chấm góc để rõ nét ngay cả ở `16×16px`.

### 4 Biến thể chính thức

| Biến thể | Tệp SVG | Cấu trúc màu phẳng | Nền khuyến nghị |
| :--- | :--- | :--- | :--- |
| **Primary** | `public/brand/logo-primary.svg` | Đế `#991B1B`, mặt `#DC2626`, xúc xắc `#FFFFFF`, chấm `#991B1B`, tia chớp `#FBBF24` viền `#DC2626` | Trắng `#FFFFFF`, Slate 50 `#F8FAFC`, Midnight `#0F172A` |
| **Inverted** | `public/brand/logo-inverted.svg` | Đế `#CBD5E1`, mặt `#FFFFFF` viền `#E2E8F0`, xúc xắc `#DC2626`, chấm `#FFFFFF`, tia chớp `#F59E0B` viền `#FFFFFF` | Nền tối Midnight `#0F172A` / `#1E293B` |
| **Symbol Red** | `public/brand/logo-symbol-red.svg` | Xúc xắc & tia chớp đơn sắc `#DC2626` có rãnh cắt mặt nạ | Nền sáng `#FFFFFF`, `#FEF2F2`, in ấn 1 màu |
| **Symbol White** | `public/brand/logo-symbol-white.svg` | Xúc xắc & tia chớp âm bản `#FFFFFF` có rãnh cắt mặt nạ | Nền Đỏ `#DC2626`, Midnight `#0F172A` |

---

## 2. Hệ thống màu sắc (Tỷ lệ 70 / 20 / 10)

### 2.1 Nhóm Cốt lõi (Core)
- **Signal Red (`#DC2626`):** Hành động chính (CTA), mặt logo chính.
- **Crimson Deep (`#991B1B`):** Chân đế ô gạch logo, nút hủy/nguy hiểm.
- **Red Tint (`#FEF2F2` / viền `#FECACA`):** Nền cảnh báo nhẹ và nhãn sắc đỏ.
- **Midnight (`#0F172A`):** Khối Hero, Footer, tiêu đề chính, thẻ mời tối sang trọng.
- **Midnight Surface (`#1E293B`):** Bề mặt nâng cấp và viền trên nền Midnight.

### 2.2 Nhóm Màu nhấn & Ngữ nghĩa (Accent)
- **Amber (`#F59E0B` / `#FBBF24`) & Amber Ink (`#B45309`):** Tia chớp, huy hiệu Hạng 1, điểm Elo, trạng thái `Phòng chờ`.
- **Jade (`#0D9488`) & Jade Ink (`#0F766E`):** Trạng thái `Đang chơi`, trực tuyến, chiến thắng, micro Voice đang nói, xác nhận thành công.

### 2.3 Thang trung tính Slate (70% diện tích UI)
- `#475569` (Ink Soft) · `#64748B` (Muted) · `#94A3B8` (Subtle) · `#CBD5E1` (Input Border) · `#E2E8F0` (Card Border) · `#F1F5F9` (Surface) · `#F8FAFC` (Canvas) · `#FFFFFF` (White).

---

## 3. Bộ 19 Biểu trưng Trò chơi & 8 Sắc độ (Game Hues)

Toàn bộ 19 trò chơi dùng chung khung Ô Gạch `64×64` (`rx=15`, chân đế sâu 4 đơn vị) và 3 bậc hình học phẳng (`glyph` `#FFFFFF`, `soft` tint sáng cùng họ, `detail` sâu cùng họ):

| Sắc độ (Hue) | Mặt 600 | Đế Deep | Mảng phụ Soft | Nền nhạt Tint | Trò chơi áp dụng |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Crimson (Đỏ Son)** | `#DC2626` | `#991B1B` | `#FECACA` | `#FEF2F2` | Cờ Tướng, UNO, Catan |
| **Amber (Hổ Phách)** | `#D97706` | `#92400E` | `#FDE68A` | `#FFFBEB` | Ô Ăn Quan, Cờ Vây |
| **Emerald (Lục Bảo)** | `#059669` | `#065F46` | `#A7F3D0` | `#ECFDF5` | Cờ Lật (Othello), Cờ Tỷ Phú |
| **Teal (Ngọc Bích)** | `#0D9488` | `#115E59` | `#99F6E4` | `#F0FDFA` | Cờ Ca-rô, Codenames |
| **Blue (Lam Đại Dương)** | `#2563EB` | `#1E40AF` | `#BFDBFE` | `#EFF6FF` | Nối 4, Bắn Tàu |
| **Violet (Tím Huyền Bí)** | `#7C3AED` | `#5B21B6` | `#DDD6FE` | `#F5F3FF` | Splendor, Avalon, Spyfall |
| **Rose (Hồng Ngọc)** | `#DB2777` | `#9D174D` | `#FBCFE8` | `#FDF2F8` | Cờ Cá Ngựa, Mèo Nổ |
| **Midnight (Than Chì)** | `#334155` | `#0F172A` | `#CBD5E1` | `#F1F5F9` | Cờ Vua, Domino, Ma Sói |

---

## 4. Kiểu chữ (Typography)
- **Tiêu đề & Giao diện:** `Be Vietnam Pro`, `Inter`, `system-ui`, `sans-serif`
- **Mã phòng (Room ID) & Số liệu Elo:** `JetBrains Mono`, `ui-monospace`, `monospace`

---

## 5. Quy tắc bắt buộc
1. **Không chữ trong logo:** Tuyệt đối không đặt chữ cái hoặc số bên trong `<BrandLogo />`, `<GameLogo />` hay `public/brand/**/*.svg`.
2. **Không dùng gradient:** Cấm `linearGradient`, `radialGradient`, `linear-gradient(...)`, `filter`, `opacity` trong tài sản thương hiệu và khung UI.
3. **Đồng bộ tự động:** Mọi thay đổi hình học trong `shared/brandMark.ts` hoặc `shared/gameBrand.ts` phải chạy `npm run brand:assets` và vượt qua `npm test`.
