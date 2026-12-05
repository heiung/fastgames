import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Gamepad2,
  Layers,
  Palette,
  Ruler,
  ShieldCheck,
  Type,
} from 'lucide-react';
import {
  ALL_GAME_TYPES,
  GAME_CATALOG,
  type GameCategory,
} from '@shared/types';
import { BrandLogo, type BrandLogoVariant } from './BrandLogo';
import {
  GAME_BRAND_REGISTRY,
  GameLogo,
  type GameLogoVariant,
} from './GameLogo';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Input } from './ui/input';

interface BrandIdentityPageProps {
  onBackToLobby: () => void;
}

interface ColorTokenSpec {
  name: string;
  hex: string;
  rgb: string;
  token: string;
  usage: string;
  contrast: string;
  darkText: boolean;
  bordered?: boolean;
}

const BRAND_COLORS: ColorTokenSpec[] = [
  {
    name: 'Đỏ Thương Hiệu (Primary Red)',
    hex: '#DC2626',
    rgb: 'rgb(220, 38, 38)',
    token: '--color-primary',
    usage: 'Nút CTA chính, Hero, Tab đang chọn, Logo chính',
    contrast: '4.83:1 trên Trắng (AA)',
    darkText: false,
  },
  {
    name: 'Trắng Tinh Khiết (Primary White)',
    hex: '#FFFFFF',
    rgb: 'rgb(255, 255, 255)',
    token: '--color-card',
    usage: 'Nền Card, Header, Hộp thoại, chữ trên nền Đỏ',
    contrast: '17.7:1 với Mực Đen (AAA)',
    darkText: true,
    bordered: true,
  },
  {
    name: 'Đỏ Thẫm (Crimson Deep)',
    hex: '#B91C1C',
    rgb: 'rgb(185, 28, 28)',
    token: '--color-primary-hover',
    usage: 'Trạng thái Hover CTA, khối phụ trên Hero, chữ nhấn',
    contrast: '5.95:1 trên #FEF2F2 (AA)',
    darkText: false,
  },
  {
    name: 'Đỏ Đậm (Crimson Dark)',
    hex: '#991B1B',
    rgb: 'rgb(153, 27, 27)',
    token: '--color-destructive',
    usage: 'Hành động cảnh báo: Xin thua, Rời phòng, Đăng xuất',
    contrast: '7.98:1 trên Trắng (AAA)',
    darkText: false,
  },
  {
    name: 'Hồng Phẳng Nhẹ (Red Tint)',
    hex: '#FEF2F2',
    rgb: 'rgb(254, 242, 242)',
    token: '--color-secondary',
    usage: 'Nền ô Icon, Badge phụ, trạng thái Hover nhẹ (Solid Hex)',
    contrast: 'Kết hợp chữ #B91C1C',
    darkText: true,
    bordered: true,
  },
  {
    name: 'Nền Trang (Canvas Off-White)',
    hex: '#F8FAFC',
    rgb: 'rgb(248, 250, 252)',
    token: '--color-background',
    usage: 'Nền tổng thể toàn hệ thống, ô nhập liệu mặc định',
    contrast: '16.9:1 với #18181B (AAA)',
    darkText: true,
    bordered: true,
  },
  {
    name: 'Mực Chính (Neutral Ink)',
    hex: '#18181B',
    rgb: 'rgb(24, 24, 27)',
    token: '--color-foreground',
    usage: 'Tiêu đề H1–H4, văn bản chính, quân cờ O / Đen',
    contrast: '17.7:1 trên Trắng (AAA)',
    darkText: false,
  },
  {
    name: 'Mực Phụ (Muted Ink)',
    hex: '#52525B',
    rgb: 'rgb(82, 82, 91)',
    token: '--color-muted-foreground',
    usage: 'Mô tả phụ, nhãn trường nhập liệu, thông tin phụ',
    contrast: '7.0:1 trên Trắng (AAA)',
    darkText: false,
  },
  {
    name: 'Viền Khối (Neutral Border)',
    hex: '#E4E4E7',
    rgb: 'rgb(228, 228, 231)',
    token: '--color-border',
    usage: 'Đường viền Card, ngăn cách bảng và thanh điều hướng',
    contrast: 'Đường nét tách bạch trên Trắng',
    darkText: true,
    bordered: true,
  },
];

const LOGO_VARIANTS: {
  id: BrandLogoVariant;
  title: string;
  subtitle: string;
  file: string;
  surfaceClass: string;
  labelClass: string;
}[] = [
  {
    id: 'primary',
    title: 'Biểu Tượng Chính (Primary Badge)',
    subtitle: 'Khối bo góc Đỏ #DC2626 + Biểu tượng Trắng #FFFFFF',
    file: '/brand/logo-primary.svg',
    surfaceClass: 'bg-white border border-[#E4E4E7]',
    labelClass: 'text-[#18181B]',
  },
  {
    id: 'inverted',
    title: 'Biểu Tượng Đảo Ngược (Inverted)',
    subtitle: 'Khối bo góc Trắng #FFFFFF + Biểu tượng Đỏ #DC2626',
    file: '/brand/logo-inverted.svg',
    surfaceClass: 'bg-[#DC2626] border border-[#B91C1C]',
    labelClass: 'text-white',
  },
  {
    id: 'symbol-red',
    title: 'Biểu Tượng Trần Đỏ (Symbol Red)',
    subtitle: 'Không khung bao — dùng trên nền Trắng hoặc #FEF2F2',
    file: '/brand/logo-symbol-red.svg',
    surfaceClass: 'bg-[#FEF2F2] border border-[#FECACA]',
    labelClass: 'text-[#18181B]',
  },
  {
    id: 'symbol-white',
    title: 'Biểu Tượng Trần Trắng (Symbol White)',
    subtitle: 'Không khung bao — dùng trên nền Đỏ #DC2626 / #B91C1C',
    file: '/brand/logo-symbol-white.svg',
    surfaceClass: 'bg-[#B91C1C] border border-[#991B1B]',
    labelClass: 'text-white',
  },
];

const GAME_CATEGORY_FILTERS: Array<{ id: 'all' | GameCategory; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'strategy', label: 'Cờ & Đối kháng' },
  { id: 'family', label: 'Bài & Gia đình' },
  { id: 'euro', label: 'Chiến thuật Phát triển' },
  { id: 'party', label: 'Nhóm đông & Suy luận' },
];

const GAME_LOGO_MODES: Array<{ id: GameLogoVariant; label: string }> = [
  { id: 'badge', label: 'Màu Độc Bản' },
  { id: 'inverted-mono', label: 'Đảo Sáng' },
  { id: 'monochrome', label: 'Đơn Sắc' },
];

export function BrandIdentityPage({ onBackToLobby }: BrandIdentityPageProps) {
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  const [sampleRoomCode, setSampleRoomCode] = useState('AI123456');
  const [gameCategory, setGameCategory] = useState<'all' | GameCategory>('all');
  const [gameLogoMode, setGameLogoMode] = useState<GameLogoVariant>('badge');

  const visibleGameIds = useMemo(() => {
    if (gameCategory === 'all') return ALL_GAME_TYPES;
    return ALL_GAME_TYPES.filter((id) => GAME_CATALOG[id].category === gameCategory);
  }, [gameCategory]);

  const handleCopyHex = async (hex: string, keyId = hex) => {
    try {
      await navigator.clipboard.writeText(hex);
      setCopiedHex(keyId);
      setTimeout(() => setCopiedHex(null), 1600);
    } catch {
      setCopiedHex(keyId);
      setTimeout(() => setCopiedHex(null), 1600);
    }
  };

  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-6 sm:px-6 sm:py-10">
      {/* Top Hero Banner — Flat Solid Red & White */}
      <section className="overflow-hidden rounded-3xl border-2 border-[#B91C1C] bg-[#DC2626] p-6 sm:p-10 text-white shadow-sm">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-8 flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-bold text-[#DC2626]">
                <ShieldCheck className="h-3.5 w-3.5" />
                Brand Identity System v3.0
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white bg-[#B91C1C] px-3 py-1 text-xs font-semibold text-white">
                Logo Nền Tảng + 19 Biểu Tượng Trò Chơi Độc Bản
              </span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight text-white">
              Bộ Nhận Diện Thương Hiệu Hệ Thống &amp; 19 Trò Chơi
            </h1>

            <p className="text-sm sm:text-base text-[#FEF2F2] max-w-2xl leading-relaxed">
              Kiến trúc hai tầng đồng nhất gồm biểu tượng nền tảng{' '}
              <strong className="text-white">Isometric Fast-Cube</strong> và{' '}
              <strong className="text-white">19 bộ nhận diện trò chơi vector độc bản</strong> — tuyệt đối không sử dụng icon tạm, không chèn chữ trong logo và không dùng dải chuyển sắc.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button variant="accent" onClick={onBackToLobby}>
                <ArrowLeft className="h-4 w-4" />
                Quay về Sảnh Game
              </Button>
              <a
                href="/brand/logo-primary.svg"
                download="fast-games-logo-primary.svg"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white bg-[#B91C1C] px-4 py-2 text-sm font-semibold text-white hover:bg-[#991B1B] transition-colors"
              >
                <Download className="h-4 w-4" />
                Tải Logo SVG Chính
              </a>
            </div>
          </div>

          <div className="lg:col-span-4 flex justify-center">
            <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-white bg-[#B91C1C] p-6 w-full max-w-[280px]">
              <BrandLogo variant="inverted" size={112} title="Fast Games Primary Inverted Mark" />
              <div className="text-center">
                <p className="text-xs font-bold uppercase tracking-widest text-white">
                  Isometric Fast-Cube
                </p>
                <p className="text-[11px] text-[#FEF2F2] mt-0.5">
                  Biểu tượng thuần hình học 64×64
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 1: Symbol-Only Logo System */}
      <section className="flex flex-col gap-5">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 text-[#DC2626] text-xs font-bold uppercase tracking-wider">
            <Layers className="h-4 w-4" />
            <span>01 · Hệ Thống Biểu Tượng Logo</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#18181B]">
            Logo Biểu Tượng Không Chữ — 4 Biến Thể Chính Thức
          </h2>
          <p className="text-sm text-[#52525B]">
            Mỗi biến thể chỉ sử dụng đúng hai sắc độ phẳng #DC2626 và #FFFFFF, tuyệt đối không chứa ký tự chữ cái hay hiệu ứng chuyển màu.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {LOGO_VARIANTS.map((item) => (
            <Card key={item.id} className="overflow-hidden flex flex-col justify-between">
              <div className={`flex h-44 items-center justify-center p-6 ${item.surfaceClass}`}>
                <BrandLogo variant={item.id} size={96} title={item.title} />
              </div>
              <CardContent className="p-4 flex flex-col gap-3">
                <div>
                  <h3 className="text-sm font-bold text-[#18181B]">{item.title}</h3>
                  <p className="text-xs text-[#52525B] mt-1 leading-relaxed">{item.subtitle}</p>
                </div>
                <a
                  href={item.file}
                  download
                  className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl border border-[#E4E4E7] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#18181B] hover:border-[#DC2626] hover:bg-[#FEF2F2] hover:text-[#DC2626] transition-colors"
                >
                  <Download className="h-3.5 w-3.5" />
                  Tải tệp SVG
                </a>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Technical Grid, Clear Space & Scale Strip */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Ruler className="h-4 w-4 text-[#DC2626]" />
                Lưới Kỹ Thuật &amp; Vùng An Toàn (Clear Space 1x)
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex items-center justify-center rounded-2xl border border-[#E4E4E7] bg-[#F8FAFC] p-5">
                <svg
                  viewBox="0 0 320 200"
                  className="w-full max-w-[380px] h-auto"
                  role="img"
                  aria-label="Sơ đồ lưới xây dựng và khoảng trống an toàn logo"
                >
                  {/* Grid lines */}
                  <rect x="20" y="16" width="280" height="168" rx="12" fill="#FFFFFF" stroke="#E4E4E7" strokeWidth="1.5" />
                  {/* Safe zone border */}
                  <rect x="84" y="28" width="152" height="144" fill="#FEF2F2" stroke="#DC2626" strokeWidth="1.5" strokeDasharray="5 4" />
                  {/* Dimension bars */}
                  <line x1="84" y1="100" x2="112" y2="100" stroke="#B91C1C" strokeWidth="2" />
                  <line x1="208" y1="100" x2="236" y2="100" stroke="#B91C1C" strokeWidth="2" />
                  <line x1="160" y1="28" x2="160" y2="52" stroke="#B91C1C" strokeWidth="2" />
                  <line x1="160" y1="148" x2="160" y2="172" stroke="#B91C1C" strokeWidth="2" />
                  {/* Center 96x96 logo */}
                  <g transform="translate(112, 52) scale(1.5)">
                    <rect x="4" y="4" width="56" height="56" rx="14" fill="#DC2626" />
                    <path
                      fill="#FFFFFF"
                      fillRule="evenodd"
                      clipRule="evenodd"
                      d="M32 11 L48.5 20.5 L32 30 L15.5 20.5 Z M32 17.7 A2.8 2.8 0 1 0 32 23.3 A2.8 2.8 0 1 0 32 17.7 Z M13.8 23.5 L30.3 33 L30.3 52 L13.8 42.5 Z M19.2 30.4 A2.4 2.4 0 1 0 19.2 35.2 A2.4 2.4 0 1 0 19.2 30.4 Z M24.9 40.3 A2.4 2.4 0 1 0 24.9 45.1 A2.4 2.4 0 1 0 24.9 40.3 Z M33.7 33 L50.2 23.5 L50.2 42.5 L33.7 52 Z M38.2 34.0 L46.6 34.55 L38.2 44.8 Z"
                    />
                  </g>
                </svg>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="rounded-xl border border-[#E4E4E7] bg-[#F8FAFC] p-3">
                  <p className="font-bold text-[#18181B]">Góc chuẩn 30°</p>
                  <p className="text-[#52525B] mt-1">3 mặt khối lập phương cân xứng, không chữ.</p>
                </div>
                <div className="rounded-xl border border-[#E4E4E7] bg-[#F8FAFC] p-3">
                  <p className="font-bold text-[#18181B]">Khoảng thở 1x</p>
                  <p className="text-[#52525B] mt-1">Tối thiểu 25% bề rộng logo ở cả 4 phía.</p>
                </div>
                <div className="rounded-xl border border-[#E4E4E7] bg-[#F8FAFC] p-3">
                  <p className="font-bold text-[#18181B]">Kích thước tối thiểu</p>
                  <p className="text-[#52525B] mt-1">16px (Favicon) · 32px (UI Header).</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle className="text-base">Khả Năng Hiển Thị Đa Kích Cỡ</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <p className="text-xs text-[#52525B]">
                Kiểm chứng độ sắc nét của biểu tượng ở mọi kích thước từ Favicon trình duyệt tới màn hình Splash.
              </p>
              <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-[#E4E4E7] bg-[#F8FAFC] p-5">
                {[16, 24, 32, 48, 64, 88].map((sz) => (
                  <div key={sz} className="flex flex-col items-center gap-2">
                    <BrandLogo variant="primary" size={sz} title={`Logo ${sz}px`} />
                    <span className="font-mono-code text-[11px] font-bold text-[#52525B]">
                      {sz}px
                    </span>
                  </div>
                ))}
              </div>
              <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3.5 text-xs text-[#B91C1C]">
                <strong>Quy tắc khóa nhận diện:</strong> Tên thương hiệu &ldquo;Fast Games&rdquo; luôn hiển thị tách rời dưới dạng chữ giao diện bên cạnh biểu tượng — không lồng chữ vào trong logo.
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Do's and Don'ts */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="border-2 border-[#DC2626] p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <Badge variant="solid">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Nên dùng
              </Badge>
              <span className="text-xs font-bold text-[#DC2626]">Chuẩn 100%</span>
            </div>
            <div className="flex h-24 items-center justify-center rounded-xl bg-[#F8FAFC] border border-[#E4E4E7]">
              <BrandLogo variant="primary" size={56} />
            </div>
            <p className="text-xs text-[#52525B]">
              Dùng đúng tỷ lệ 1:1, màu đơn sắc #DC2626 và #FFFFFF, không thêm chữ.
            </p>
          </Card>

          <Card className="border border-[#E4E4E7] p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <Badge variant="danger">
                <Ban className="h-3.5 w-3.5" />
                Cấm
              </Badge>
              <span className="text-xs font-bold text-[#991B1B]">Chèn chữ</span>
            </div>
            <div className="flex h-24 items-center justify-center rounded-xl bg-[#FEF2F2] border border-[#FECACA]">
              <div className="relative flex h-14 w-14 items-center justify-center rounded-xl bg-[#DC2626]">
                <span className="text-lg font-extrabold text-white tracking-tight">FG</span>
              </div>
            </div>
            <p className="text-xs text-[#52525B]">
              Tuyệt đối không đặt chữ cái, viết tắt hay chữ ký tên vào bên trong khung logo.
            </p>
          </Card>

          <Card className="border border-[#E4E4E7] p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <Badge variant="danger">
                <Ban className="h-3.5 w-3.5" />
                Cấm
              </Badge>
              <span className="text-xs font-bold text-[#991B1B]">Dùng Gradient</span>
            </div>
            <div className="flex h-24 items-center justify-center rounded-xl bg-[#FEF2F2] border border-[#FECACA]">
              <div className="flex h-14 w-14 overflow-hidden rounded-xl border border-[#DC2626]">
                <div className="w-1/3 bg-[#991B1B]" />
                <div className="w-1/3 bg-[#DC2626]" />
                <div className="w-1/3 bg-[#FECACA]" />
              </div>
            </div>
            <p className="text-xs text-[#52525B]">
              Không dùng chuyển sắc, ánh kim, bóng mờ đa lớp hoặc pha nhiều tông màu.
            </p>
          </Card>

          <Card className="border border-[#E4E4E7] p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <Badge variant="danger">
                <Ban className="h-3.5 w-3.5" />
                Cấm
              </Badge>
              <span className="text-xs font-bold text-[#991B1B]">Sai màu / Méo</span>
            </div>
            <div className="flex h-24 items-center justify-center rounded-xl bg-[#FEF2F2] border border-[#FECACA]">
              <div className="flex h-10 w-16 items-center justify-center rounded-xl bg-[#15803D] text-white">
                <BrandLogo variant="symbol-white" size={28} />
              </div>
            </div>
            <p className="text-xs text-[#52525B]">
              Không kéo dãn tỷ lệ 1:1 hoặc thay đổi màu ngoài hệ Đỏ – Trắng quy định.
            </p>
          </Card>
        </div>
      </section>

      {/* Section 2: 19 Bespoke Game Sub-Brand Identities */}
      <section className="flex flex-col gap-5">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 text-[#DC2626] text-xs font-bold uppercase tracking-wider">
            <Gamepad2 className="h-4 w-4" />
            <span>02 · Bộ Nhận Diện Độc Bản 19 Trò Chơi</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#18181B]">
            19 Biểu Tượng Vector Hình Học Riêng Biệt (Không Dùng Logo Tạm)
          </h2>
          <p className="text-sm text-[#52525B] max-w-3xl leading-relaxed">
            Mỗi trò chơi sở hữu biểu tượng hình học độc bản trên lưới chuẩn 64×64 (xuất tệp SVG 512×512), bảng màu phẳng riêng đạt tương phản chữ WCAG AA, nhãn định danh thuần Việt và phiên bản khuôn đơn sắc hiển thị sắc nét từ 18px đến 128px.
          </p>
        </div>

        {/* Category Filter + Logo Variant Mode Switcher */}
        <div className="flex flex-col gap-3 rounded-2xl border border-[#E4E4E7] bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {GAME_CATEGORY_FILTERS.map((cat) => {
              const count =
                cat.id === 'all'
                  ? ALL_GAME_TYPES.length
                  : ALL_GAME_TYPES.filter((id) => GAME_CATALOG[id].category === cat.id).length;
              const active = gameCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setGameCategory(cat.id)}
                  className={`min-h-[38px] rounded-xl border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'border-[#DC2626] bg-[#DC2626] text-white'
                      : 'border-[#E4E4E7] bg-[#F8FAFC] text-[#52525B] hover:border-[#FECACA] hover:bg-[#FEF2F2] hover:text-[#DC2626]'
                  }`}
                >
                  {cat.label} ({count})
                </button>
              );
            })}
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-1 rounded-xl border border-[#E4E4E7] bg-[#F8FAFC] p-1">
            {GAME_LOGO_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setGameLogoMode(m.id)}
                className={`min-h-[34px] whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors cursor-pointer ${
                  gameLogoMode === m.id
                    ? 'bg-[#18181B] text-white'
                    : 'text-[#52525B] hover:text-[#18181B]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* 19 Game Brand Identity Spec Cards */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {visibleGameIds.map((gameId) => {
            const meta = GAME_CATALOG[gameId];
            const brand = GAME_BRAND_REGISTRY[gameId];
            const swatches = [
              { label: 'Nền khối', hex: brand.palette.badgeBg },
              { label: 'Chủ đạo', hex: brand.palette.primary },
              { label: 'Điểm nhấn', hex: brand.palette.secondary },
              { label: 'Nền nhãn', hex: brand.palette.surface },
            ];

            return (
              <Card key={gameId} className="overflow-hidden flex flex-col justify-between">
                <div>
                  {/* Specimen Stage */}
                  <div
                    className="flex items-center justify-between gap-4 border-b border-[#E4E4E7] px-5 py-5"
                    style={{
                      backgroundColor:
                        gameLogoMode === 'monochrome'
                          ? '#18181B'
                          : gameLogoMode === 'inverted-mono'
                          ? brand.palette.primary
                          : brand.palette.surface,
                    }}
                  >
                    <GameLogo
                      gameType={gameId}
                      variant={gameLogoMode}
                      size={76}
                      className={gameLogoMode === 'monochrome' ? 'text-white shrink-0' : 'shrink-0'}
                    />

                    {/* Multi-Scale Legibility Strip */}
                    <div className="flex flex-col items-end gap-2">
                      <span
                        className="font-mono-code rounded-md px-2 py-0.5 text-[11px] font-bold tracking-wider"
                        style={
                          gameLogoMode === 'badge'
                            ? {
                                backgroundColor: '#FFFFFF',
                                color: brand.palette.ink,
                                border: `1px solid ${brand.palette.border}`,
                              }
                            : {
                                backgroundColor: '#FFFFFF',
                                color: '#18181B',
                              }
                        }
                      >
                        MÃ {meta.roomPrefix}
                      </span>
                      <div className="flex items-center gap-2 rounded-xl border border-[#E4E4E7] bg-white px-2.5 py-1.5">
                        <GameLogo gameType={gameId} variant="badge" size={28} decorative />
                        <GameLogo gameType={gameId} variant="inverted-mono" size={24} decorative />
                        <GameLogo
                          gameType={gameId}
                          variant="monochrome"
                          size={20}
                          decorative
                          className="text-[#18181B]"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Brand Metadata */}
                  <div className="p-5 flex flex-col gap-3">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-base font-extrabold text-[#18181B]">{meta.name}</h3>
                        <span
                          className="inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold"
                          style={{
                            backgroundColor: brand.palette.surface,
                            borderColor: brand.palette.border,
                            color: brand.palette.ink,
                          }}
                        >
                          {brand.editionTag}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs font-bold text-[#18181B]">
                        Biểu tượng: {brand.emblemTitle}
                      </p>
                      <p className="mt-1 text-xs text-[#52525B] leading-relaxed">
                        {brand.motifLabel}
                      </p>
                    </div>

                    {/* 4-Color Solid Swatches */}
                    <div className="grid grid-cols-4 gap-1.5 pt-1">
                      {swatches.map((sw) => {
                        const keyId = `${gameId}-${sw.hex}`;
                        const isCopied = copiedHex === keyId;
                        return (
                          <button
                            key={sw.label}
                            type="button"
                            onClick={() => handleCopyHex(sw.hex, keyId)}
                            title={`Sao chép ${sw.hex} (${sw.label})`}
                            className="flex flex-col items-start gap-1 rounded-lg border border-[#E4E4E7] bg-[#F8FAFC] p-1.5 text-left hover:border-[#DC2626] transition-colors cursor-pointer"
                          >
                            <span
                              className="h-5 w-full rounded-md border border-black/10"
                              style={{ backgroundColor: sw.hex }}
                            />
                            <span className="font-mono-code text-[10px] font-bold text-[#18181B] truncate w-full">
                              {isCopied ? 'Đã chép' : sw.hex}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* SVG Download Footer */}
                <div className="px-5 pb-5 pt-0">
                  <a
                    href={brand.svgFile}
                    download={`fast-games-${gameId}.svg`}
                    className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-[#E4E4E7] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#18181B] hover:border-[#DC2626] hover:bg-[#FEF2F2] hover:text-[#DC2626] transition-colors"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Tải Logo {meta.name} (SVG)
                  </a>
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Section 3: Solid Color System */}
      <section className="flex flex-col gap-5">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 text-[#DC2626] text-xs font-bold uppercase tracking-wider">
            <Palette className="h-4 w-4" />
            <span>03 · Hệ Màu Đơn Sắc Nền Tảng</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#18181B]">
            Bảng Màu Đỏ – Trắng Chủ Đạo (Zero Gradients)
          </h2>
          <p className="text-sm text-[#52525B]">
            Nhấn vào từng ô màu để sao chép mã HEX. Tuân thủ tỷ lệ 60% Trắng – 30% Đỏ – 10% Mực Trung Tính.
          </p>
        </div>

        {/* 60-30-10 Proportion Bar */}
        <Card className="p-4">
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs font-semibold text-[#52525B]">
              <span>Tỷ lệ phân bổ không gian giao diện (60 / 30 / 10)</span>
              <span className="font-mono-code text-[#18181B]">100% Flat Solid Hex</span>
            </div>
            <div className="flex h-5 w-full overflow-hidden rounded-full border border-[#E4E4E7]">
              <div className="w-[60%] bg-white border-r border-[#E4E4E7]" title="60% Trắng & Nền sáng" />
              <div className="w-[30%] bg-[#DC2626]" title="30% Đỏ thương hiệu" />
              <div className="w-[10%] bg-[#18181B]" title="10% Mực trung tính" />
            </div>
            <div className="flex flex-wrap gap-4 text-xs text-[#52525B]">
              <span><strong className="text-[#18181B]">60%</strong> Trắng / #F8FAFC</span>
              <span><strong className="text-[#DC2626]">30%</strong> Đỏ #DC2626 / #FEF2F2</span>
              <span><strong className="text-[#18181B]">10%</strong> Mực #18181B / #52525B</span>
            </div>
          </div>
        </Card>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {BRAND_COLORS.map((c) => {
            const isCopied = copiedHex === c.hex;
            return (
              <Card key={c.hex} className="overflow-hidden flex flex-col justify-between">
                <button
                  type="button"
                  onClick={() => handleCopyHex(c.hex)}
                  className={`flex h-24 w-full items-end justify-between p-4 text-left transition-opacity hover:opacity-95 cursor-pointer ${
                    c.bordered ? 'border-b border-[#E4E4E7]' : ''
                  }`}
                  style={{ backgroundColor: c.hex }}
                  title={`Nhấn để sao chép ${c.hex}`}
                >
                  <span
                    className={`font-mono-code text-base font-bold ${
                      c.darkText ? 'text-[#18181B]' : 'text-white'
                    }`}
                  >
                    {c.hex}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold ${
                      c.darkText
                        ? 'bg-[#F4F4F5] text-[#18181B]'
                        : 'bg-white text-[#DC2626]'
                    }`}
                  >
                    {isCopied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    {isCopied ? 'Đã chép' : 'Chép HEX'}
                  </span>
                </button>
                <div className="p-4 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#18181B]">{c.name}</h3>
                  </div>
                  <p className="text-xs text-[#52525B] leading-relaxed">{c.usage}</p>
                  <div className="mt-1 flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E4E7] pt-2 text-[11px] text-[#52525B]">
                    <span className="font-mono-code">{c.token}</span>
                    <span className="font-semibold text-[#18181B]">{c.contrast}</span>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Section 4: Typography */}
      <section className="flex flex-col gap-5">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 text-[#DC2626] text-xs font-bold uppercase tracking-wider">
            <Type className="h-4 w-4" />
            <span>04 · Hệ Thống Chữ (Typography)</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#18181B]">
            Be Vietnam Pro &amp; JetBrains Mono
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <Card className="lg:col-span-7 p-5 flex flex-col gap-4">
            <div className="flex flex-col gap-3 border-b border-[#E4E4E7] pb-4">
              <span className="text-xs font-mono-code font-bold text-[#DC2626]">H1 · 36px · ExtraBold 800</span>
              <p className="text-3xl font-extrabold text-[#18181B] tracking-tight">
                Sảnh Board Game 2D &amp; 3D Trực Tuyến
              </p>
            </div>
            <div className="flex flex-col gap-2 border-b border-[#E4E4E7] pb-4">
              <span className="text-xs font-mono-code font-bold text-[#DC2626]">H2 · 24px · Bold 700</span>
              <p className="text-2xl font-bold text-[#18181B]">
                Tham gia tức thì bằng mã phòng 8 ký tự
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-xs font-mono-code font-bold text-[#DC2626]">Body · 16px · Regular 400</span>
              <p className="text-base text-[#52525B] leading-relaxed">
                Phông chữ Be Vietnam Pro hỗ trợ dấu tiếng Việt chuẩn xác, sắc nét trên mọi kích thước màn hình từ điện thoại 390px tới màn hình lớn 1440px.
              </p>
            </div>
          </Card>

          <Card className="lg:col-span-5 p-5 flex flex-col justify-between gap-4">
            <div className="flex flex-col gap-3">
              <span className="text-xs font-mono-code font-bold text-[#DC2626]">JetBrains Mono · Room ID &amp; Elo</span>
              <div className="rounded-2xl border-2 border-[#DC2626] bg-[#FEF2F2] p-4 flex items-center justify-between">
                <span className="text-xs font-semibold text-[#B91C1C]">ROOM ID</span>
                <span className="font-mono-code text-2xl font-bold tracking-widest text-[#DC2626]">
                  AI123456
                </span>
              </div>
              <div className="rounded-2xl border border-[#E4E4E7] bg-[#F8FAFC] p-4 flex items-center justify-between">
                <span className="text-xs font-semibold text-[#52525B]">ĐIỂM XẾP HẠNG ELO</span>
                <span className="font-mono-code text-xl font-bold text-[#18181B]">1,540</span>
              </div>
            </div>
            <p className="text-xs text-[#52525B]">
              Dữ liệu mã phòng, chỉ số Elo và ký hiệu nước đi luôn dùng font đơn cách (Monospace) để dễ đọc nhanh.
            </p>
          </Card>
        </div>
      </section>

      {/* Section 5: UI Components & Real-World Mockups */}
      <section className="flex flex-col gap-5">
        <div className="flex flex-col gap-1">
          <h2 className="text-xl sm:text-2xl font-bold text-[#18181B]">
            05 · Ứng Dụng Thành Phần Giao Diện &amp; Thực Tế
          </h2>
          <p className="text-sm text-[#52525B]">
            Các nút bấm, thẻ mời phòng và biểu tượng ứng dụng áp dụng đồng bộ hệ màu Đỏ – Trắng phẳng.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Card className="p-5 flex flex-col gap-4">
            <h3 className="text-base font-bold text-[#18181B]">Nút Bấm, Nhãn &amp; Ô Nhập Liệu</h3>
            <div className="flex flex-wrap gap-2.5">
              <Button variant="primary">Nút Chính (#DC2626)</Button>
              <Button variant="accent">Viền Đỏ (#FFFFFF)</Button>
              <Button variant="secondary">Nút Phụ</Button>
              <Button variant="destructive">Cảnh Báo (#991B1B)</Button>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge variant="solid">2D &amp; 3D</Badge>
              <Badge variant="tint">Đang kết nối</Badge>
              <Badge variant="outline">Đủ 2P</Badge>
              <Badge variant="dark">Ma Sói</Badge>
              <Badge variant="default">Phòng chờ</Badge>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <Input
                value={sampleRoomCode}
                onChange={(e) => setSampleRoomCode(e.target.value.toUpperCase())}
                maxLength={8}
                aria-label="Thử nhập Room ID mẫu"
                className="font-mono-code uppercase tracking-widest"
              />
              <Button variant="primary" onClick={() => handleCopyHex(sampleRoomCode)}>
                Thử nghiệm
              </Button>
            </div>
          </Card>

          {/* Mocked Room Invite Ticket + Header Lockup */}
          <Card className="p-5 flex flex-col gap-4">
            <h3 className="text-base font-bold text-[#18181B]">Mẫu Khóa Thương Hiệu &amp; Thẻ Mời Phòng</h3>
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E4E4E7] bg-[#F8FAFC] p-4">
              <div className="flex items-center gap-3">
                <BrandLogo variant="primary" size={44} />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-lg font-extrabold tracking-tight text-[#18181B]">
                      Fast Games
                    </span>
                    <span className="rounded-md bg-[#DC2626] px-2 py-0.5 text-[11px] font-bold text-white">
                      2D &amp; 3D
                    </span>
                  </div>
                  <p className="text-xs text-[#52525B]">Chữ thương hiệu đặt độc lập bên ngoài biểu tượng</p>
                </div>
              </div>
              <div className="rounded-xl border border-[#E4E4E7] bg-white p-2.5">
                <BrandLogo variant="symbol-red" size={32} />
              </div>
            </div>

            <div className="rounded-2xl border-2 border-[#DC2626] bg-[#DC2626] p-4 text-white flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <BrandLogo variant="inverted" size={44} />
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#FEF2F2]">
                    Thẻ Mời Bàn Chơi
                  </p>
                  <p className="font-mono-code text-xl font-extrabold tracking-widest text-white">
                    {sampleRoomCode || 'AI123456'}
                  </p>
                </div>
              </div>
              <span className="rounded-xl bg-white px-3 py-2 text-xs font-bold text-[#DC2626]">
                Sẵn sàng
              </span>
            </div>
          </Card>
        </div>
      </section>
    </main>
  );
}
