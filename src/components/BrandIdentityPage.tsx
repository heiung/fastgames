import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Grid3X3,
  Layers,
  Palette,
  PlusCircle,
  ShieldCheck,
  Sparkles,
  Type,
  XCircle,
  Zap,
} from 'lucide-react';
import { ALL_GAME_TYPES, GAME_CATALOG } from '@shared/types';
import {
  BRAND_COLORS,
  MASTER_BOLT_POINTS,
  MASTER_DIE,
  MASTER_PIPS,
  MASTER_TILE,
  type BrandColorGroup,
  type BrandMarkVariant,
} from '@shared/brandMark';
import { BrandLogo } from './BrandLogo';
import {
  ALL_GAME_HUES,
  GAME_BRAND_REGISTRY,
  GAME_HUES,
  GameLogo,
  type GameHue,
  type GameLogoVariant,
} from './GameLogo';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';

interface BrandIdentityPageProps {
  onBackToLobby: () => void;
}

const MASTER_VARIANTS: Array<{
  id: BrandMarkVariant;
  title: string;
  subtitle: string;
  surfaceClass: string;
  href: string;
  fileName: string;
}> = [
  {
    id: 'primary',
    title: 'Biểu trưng Chính (Primary)',
    subtitle: 'Ô gạch Đỏ Tín Hiệu, xúc xắc Trắng, tia chớp Hổ Phách — dùng trên nền sáng.',
    surfaceClass: 'bg-white border-[#E2E8F0]',
    href: '/brand/logo-primary.svg',
    fileName: 'fastgames-logo-primary.svg',
  },
  {
    id: 'inverted',
    title: 'Biểu trưng Đảo Ngược (Inverted)',
    subtitle: 'Ô gạch Trắng nổi trên nền Midnight #0F172A, giữ trọn xúc xắc Đỏ và tia chớp Hổ Phách.',
    surfaceClass: 'bg-[#0F172A] border-[#1E293B]',
    href: '/brand/logo-inverted.svg',
    fileName: 'fastgames-logo-inverted.svg',
  },
  {
    id: 'symbol-red',
    title: 'Biểu tượng Đơn Sắc Đỏ (Symbol Red)',
    subtitle: 'Xúc xắc cắt rãnh tia chớp không khung — dùng in ấn, watermark, dấu đóng nền sáng.',
    surfaceClass: 'bg-[#FEF2F2] border-[#FECACA]',
    href: '/brand/logo-symbol-red.svg',
    fileName: 'fastgames-logo-symbol-red.svg',
  },
  {
    id: 'symbol-white',
    title: 'Biểu tượng Đơn Sắc Trắng (Symbol White)',
    subtitle: 'Bản âm bản 1 màu trắng tinh khiết — đặt trên nền Đỏ Tín Hiệu hoặc Midnight.',
    surfaceClass: 'bg-[#DC2626] border-[#B91C1C]',
    href: '/brand/logo-symbol-white.svg',
    fileName: 'fastgames-logo-symbol-white.svg',
  },
];

const COLOR_GROUPS: Array<{
  id: BrandColorGroup;
  title: string;
  description: string;
}> = [
  {
    id: 'core',
    title: 'Nhóm Cốt Lõi (Core Brand)',
    description: 'Đỏ Tín Hiệu dẫn hướng hành động, kết hợp cặp nền tối Midnight tạo chiều sâu chuyên nghiệp.',
  },
  {
    id: 'accent',
    title: 'Nhóm Màu Nhấn & Ngữ Nghĩa (Accent)',
    description: 'Hổ Phách dành cho tia chớp, Elo, phòng chờ; Ngọc Bích cho trạng thái trực tuyến, chiến thắng và Voice.',
  },
  {
    id: 'neutral',
    title: 'Hệ Trung Tính Slate (70% diện tích)',
    description: 'Thang xám xanh dịu mắt giúp giao diện thoáng, sạch và làm nổi bật 8 sắc độ trò chơi.',
  },
];

const SIZE_STEPS = [16, 24, 32, 48, 64, 96] as const;

const EMBLEM_MODES: Array<{ id: GameLogoVariant; label: string }> = [
  { id: 'badge', label: 'Ô gạch chuẩn' },
  { id: 'inverted-mono', label: 'Đảo ngược sáng' },
  { id: 'monochrome', label: 'Đơn sắc âm bản' },
];

const SYSTEM_RULES = [
  {
    title: 'Không chữ trong logo',
    detail: 'Biểu trưng Xúc Xắc Tia Chớp và toàn bộ 19 huy hiệu trò chơi tuyệt đối không chứa chữ cái, chữ số hay viết tắt.',
  },
  {
    title: 'Màu phẳng, không chuyển sắc',
    detail: '100% mảng màu phẳng thuần nhất trên mọi tệp SVG và bề mặt UI; tuyệt đối không dùng chuyển sắc (gradient) hay đổ bóng lên logo.',
  },
  {
    title: 'Một game — một sắc độ',
    detail: 'Mỗi trò chơi trong 19 tựa game gắn cố định với 1 trong 8 sắc độ chuẩn, đồng bộ giữa huy hiệu, chip thể loại và viền tương tác.',
  },
  {
    title: 'Chung khung ô gạch 64×64',
    detail: 'Khung bo góc rx=15 với chân đế nổi 4 đơn vị tạo cảm giác quân cờ chạm nổi thống nhất từ logo chính đến từng trò chơi.',
  },
  {
    title: 'Đỏ chỉ dành cho hành động chính',
    detail: 'Đỏ Tín Hiệu #DC2626 được tiết chế cho nút CTA chính (Tạo phòng, Vào phòng, Bắt đầu) để giữ nhịp thị giác rõ ràng.',
  },
  {
    title: 'Trung tính chiếm 70% giao diện',
    detail: 'Nền Slate 50 (#F8FAFC) và thẻ Trắng (#FFFFFF) giữ tỷ lệ 70/20/10, giúp người chơi tập trung tối đa vào bàn cờ.',
  },
] as const;

export function BrandIdentityPage({ onBackToLobby }: BrandIdentityPageProps) {
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  const [emblemMode, setEmblemMode] = useState<GameLogoVariant>('badge');
  const [hueFilter, setHueFilter] = useState<'all' | GameHue>('all');

  const handleCopyHex = async (hex: string) => {
    try {
      await navigator.clipboard.writeText(hex);
    } catch {
      // Fallback still gives visual feedback
    }
    setCopiedHex(hex);
    window.setTimeout(() => {
      setCopiedHex((prev) => (prev === hex ? null : prev));
    }, 1500);
  };

  const gamesByHue = useMemo(() => {
    const map: Record<GameHue, string[]> = {
      crimson: [],
      amber: [],
      emerald: [],
      teal: [],
      blue: [],
      violet: [],
      rose: [],
      midnight: [],
    };
    for (const id of ALL_GAME_TYPES) {
      const spec = GAME_BRAND_REGISTRY[id];
      map[spec.hue].push(GAME_CATALOG[id].name);
    }
    return map;
  }, []);

  const filteredGames = useMemo(() => {
    if (hueFilter === 'all') return ALL_GAME_TYPES;
    return ALL_GAME_TYPES.filter((id) => GAME_BRAND_REGISTRY[id].hue === hueFilter);
  }, [hueFilter]);

  const sampleGame = GAME_CATALOG.splendor;
  const sampleBrand = GAME_BRAND_REGISTRY.splendor;

  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-10 px-4 py-6 sm:px-6 sm:py-10">
      {/* 1. HERO ON MIDNIGHT */}
      <section className="relative overflow-hidden rounded-2xl border border-[#1E293B] bg-[#0F172A] p-6 sm:p-10 text-white shadow-sm">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-8 flex flex-col gap-4 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#334155] bg-[#1E293B] px-3 py-1 text-xs font-semibold text-[#FBBF24]">
                <Zap className="h-3.5 w-3.5" />
                Fast Games Identity System v4.0
              </span>
              <span className="inline-flex items-center rounded-full border border-[#334155] bg-[#1E293B] px-3 py-1 text-xs font-semibold text-[#94A3B8]">
                Màu phẳng · Không chữ trong logo
              </span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight">
              Bộ Nhận Diện Fast Games — <span className="text-[#FBBF24]">Xúc Xắc Tia Chớp</span>
            </h1>

            <p className="text-sm sm:text-base text-[#94A3B8] max-w-2xl leading-relaxed">
              Kiến trúc nhận diện toàn diện kết hợp Đỏ Tín Hiệu (<span className="font-mono-code text-white">#DC2626</span>),
              nền tối Midnight (<span className="font-mono-code text-white">#0F172A</span>), hai màu nhấn ngữ nghĩa Hổ Phách &amp; Ngọc Bích
              cùng hệ <strong className="text-white">8 sắc độ trò chơi</strong> đồng nhất trên khung ô gạch chạm nổi cho toàn bộ 19 tựa game.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button
                variant="outline"
                size="md"
                onClick={onBackToLobby}
                className="bg-white text-[#0F172A] border-white hover:bg-[#F1F5F9] hover:border-[#F1F5F9]"
              >
                <ArrowLeft className="h-4 w-4" />
                Quay về Sảnh Game
              </Button>

              <a
                href="/brand/logo-primary.svg"
                download="fastgames-logo-primary.svg"
                className="fg-btn-sheen inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border-2 border-[#DC2626] bg-[#DC2626] px-4 py-2 text-sm font-semibold text-white transition-all hover:bg-[#B91C1C] hover:border-[#B91C1C]"
              >
                <Download className="h-4 w-4" />
                Tải logo SVG
              </a>
            </div>
          </div>

          <div className="lg:col-span-4 flex flex-col items-center justify-center gap-5 rounded-2xl border border-[#1E293B] bg-[#1E293B]/60 p-6">
            <BrandLogo variant="primary" size={128} className="h-28 w-28 sm:h-32 sm:w-32 shrink-0" />
            <div className="flex flex-col items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                8 sắc độ hệ trò chơi
              </span>
              <div className="flex flex-wrap items-center justify-center gap-2" aria-label="8 sắc độ trò chơi">
                {ALL_GAME_HUES.map((hue) => (
                  <span
                    key={hue}
                    title={`${GAME_HUES[hue].label} (${GAME_HUES[hue].palette.primary})`}
                    className="h-5 w-5 rounded-full border-2 border-[#0F172A]"
                    style={{ backgroundColor: GAME_HUES[hue].palette.primary }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. MASTER LOGO */}
      <section className="flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#DC2626]">
            <Sparkles className="h-4 w-4" />
            <span>01 · Biểu trưng chính (Master Logo)</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F172A]">
            Xúc Xắc Tia Chớp — 4 Biến Thể &amp; Cấu Trúc Hình Học
          </h2>
          <p className="text-sm text-[#475569] max-w-3xl">
            Viên xúc xắc nghiêng cân bằng đặt trong ô gạch nổi đặc trưng, bị cắt chéo bởi tia chớp Hổ Phách — biểu đạt
            tốc độ ghép ván tức thì và tinh thần bàn cờ hiện đại mà không cần bất kỳ ký tự nào.
          </p>
        </div>

        {/* 4 Variant Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {MASTER_VARIANTS.map((v) => (
            <Card key={v.id} className="overflow-hidden flex flex-col justify-between">
              <div>
                <div
                  className={`flex h-40 items-center justify-center border-b p-6 ${v.surfaceClass}`}
                >
                  <BrandLogo variant={v.id} size={84} className="h-[84px] w-[84px]" />
                </div>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">{v.title}</CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                  <p className="text-xs text-[#64748B] leading-relaxed">{v.subtitle}</p>
                </CardContent>
              </div>
              <CardContent className="pt-0">
                <a
                  href={v.href}
                  download={v.fileName}
                  className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#0F172A] transition-colors hover:border-[#0F172A] hover:bg-[#F1F5F9]"
                >
                  <Download className="h-3.5 w-3.5 text-[#DC2626]" />
                  Tải SVG
                </a>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Construction Card + Size Strips */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Grid3X3 className="h-4 w-4 text-[#DC2626]" />
                Lưới cấu tạo 64×64 &amp; Vùng an toàn
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                <svg
                  viewBox="0 0 64 64"
                  width={224}
                  height={224}
                  className="h-52 w-52 sm:h-56 sm:w-56"
                  role="img"
                  aria-label="Sơ đồ lưới cấu tạo logo Fast Games 64x64"
                >
                  <rect x="0" y="0" width="64" height="64" fill="#FFFFFF" />
                  {[8, 16, 24, 32, 40, 48, 56].map((pos) => (
                    <g key={pos}>
                      <line x1={pos} y1="0" x2={pos} y2="64" stroke="#E2E8F0" strokeWidth="0.6" />
                      <line x1="0" y1={pos} x2="64" y2={pos} stroke="#E2E8F0" strokeWidth="0.6" />
                    </g>
                  ))}
                  {/* Tile base & dashed tile face */}
                  <rect
                    x={MASTER_TILE.base.x}
                    y={MASTER_TILE.base.y}
                    width={MASTER_TILE.base.width}
                    height={MASTER_TILE.base.height}
                    rx={MASTER_TILE.base.rx}
                    fill="none"
                    stroke="#CBD5E1"
                    strokeWidth="0.9"
                  />
                  <rect
                    x={MASTER_TILE.face.x}
                    y={MASTER_TILE.face.y}
                    width={MASTER_TILE.face.width}
                    height={MASTER_TILE.face.height}
                    rx={MASTER_TILE.face.rx}
                    fill="none"
                    stroke="#0F172A"
                    strokeWidth="1"
                    strokeDasharray="2.5 2"
                  />
                  {/* Safe area 12..52 */}
                  <rect
                    x="12"
                    y="12"
                    width="40"
                    height="40"
                    fill="none"
                    stroke="#DC2626"
                    strokeWidth="0.9"
                    strokeDasharray="2 2"
                  />
                  {/* Die & Bolt outlines */}
                  <g transform={`translate(0 ${MASTER_TILE.glyphOffsetY})`}>
                    <rect
                      x={MASTER_DIE.x}
                      y={MASTER_DIE.y}
                      width={MASTER_DIE.width}
                      height={MASTER_DIE.height}
                      rx={MASTER_DIE.rx}
                      fill="none"
                      stroke="#94A3B8"
                      strokeWidth="1"
                    />
                    {MASTER_PIPS.map((pip, idx) => (
                      <circle
                        key={idx}
                        cx={pip.cx}
                        cy={pip.cy}
                        r={pip.r}
                        fill="none"
                        stroke="#94A3B8"
                        strokeWidth="1"
                      />
                    ))}
                    <polygon
                      points={MASTER_BOLT_POINTS}
                      fill="none"
                      stroke="#94A3B8"
                      strokeWidth="1"
                      strokeLinejoin="round"
                    />
                  </g>
                </svg>
              </div>

              <div className="grid grid-cols-1 gap-2 text-xs text-[#475569]">
                <div className="flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-sm bg-[#0F172A]" />
                  <span>
                    <strong className="text-[#0F172A]">Khung ô gạch:</strong> Mặt 56×54 bo góc rx=15, chân đế nổi 4 đơn vị tạo khối xúc giác.
                  </span>
                </div>
                <div className="flex items-center gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-sm bg-[#DC2626]" />
                  <span>
                    <strong className="text-[#991B1B]">Vùng an toàn [12..52]:</strong> Toàn bộ xúc xắc và tia chớp nằm gọn trong khung 40×40.
                  </span>
                </div>
                <div className="flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-sm bg-[#94A3B8]" />
                  <span>
                    <strong className="text-[#0F172A]">Khoảng thở chấm &amp; tia chớp:</strong> Hai chấm góc cách cạnh tia chớp tối thiểu 2 đơn vị giúp rõ nét ở 16px.
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-7 flex flex-col justify-between">
            <CardHeader>
              <CardTitle className="text-base">Kiểm chứng đa kích thước (16px → 96px)</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
              {/* Light Strip */}
              <div className="flex flex-col gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                  Trên nền sáng (#FFFFFF) — Biến thể Chính
                </span>
                <div className="flex flex-wrap items-end justify-between gap-4 rounded-xl border border-[#E2E8F0] bg-white p-5">
                  {SIZE_STEPS.map((sz) => (
                    <div key={`light-${sz}`} className="flex flex-col items-center gap-2">
                      <BrandLogo variant="primary" size={sz} />
                      <span className="font-mono-code text-[11px] font-semibold text-[#64748B]">
                        {sz}px
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Dark Strip */}
              <div className="flex flex-col gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                  Trên nền tối Midnight (#0F172A) — Biến thể Chính &amp; Đảo Ngược
                </span>
                <div className="flex flex-wrap items-end justify-between gap-4 rounded-xl border border-[#1E293B] bg-[#0F172A] p-5">
                  {SIZE_STEPS.map((sz, i) => (
                    <div key={`dark-${sz}`} className="flex flex-col items-center gap-2">
                      <BrandLogo variant={i % 2 === 0 ? 'primary' : 'inverted'} size={sz} />
                      <span className="font-mono-code text-[11px] font-semibold text-[#94A3B8]">
                        {sz}px
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* 4 Do / Don't Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="border-[#99F6E4]">
            <CardContent className="p-4 flex flex-col gap-3">
              <div className="flex h-28 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white">
                <BrandLogo variant="primary" size={64} />
              </div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#0F766E]">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0D9488]" />
                Nên dùng · Đúng tỷ lệ &amp; màu phẳng
              </div>
              <p className="text-xs text-[#64748B]">
                Giữ nguyên tỷ lệ 1:1, 3 màu phẳng chuẩn và vùng đệm thoáng quanh khung ô gạch.
              </p>
            </CardContent>
          </Card>

          <Card className="border-[#FECACA]">
            <CardContent className="p-4 flex flex-col gap-3">
              <div className="relative flex h-28 items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]">
                <div className="relative inline-flex items-center justify-center">
                  <BrandLogo variant="primary" size={64} />
                  <span className="absolute rounded bg-[#0F172A] px-1.5 py-0.5 font-mono-code text-[10px] font-extrabold text-white">
                    FG
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#991B1B]">
                <XCircle className="h-4 w-4 shrink-0 text-[#DC2626]" />
                Không chèn chữ vào logo
              </div>
              <p className="text-xs text-[#64748B]">
                Tên thương hiệu Fast Games luôn đặt tách rời bên ngoài biểu trưng.
              </p>
            </CardContent>
          </Card>

          <Card className="border-[#FECACA]">
            <CardContent className="p-4 flex flex-col gap-3">
              <div className="flex h-28 items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]">
                <div className="relative flex h-16 w-16 overflow-hidden rounded-[15px] border-2 border-[#0F172A]">
                  <span className="flex-1 bg-[#DC2626]" />
                  <span className="flex-1 bg-[#F59E0B]" />
                  <span className="flex-1 bg-[#7C3AED]" />
                  <span className="absolute inset-0 flex items-center justify-center">
                    <XCircle className="h-8 w-8 text-white" />
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#991B1B]">
                <XCircle className="h-4 w-4 shrink-0 text-[#DC2626]" />
                Không đổ dải màu chuyển sắc
              </div>
              <p className="text-xs text-[#64748B]">
                Cấm áp dụng chuyển màu đa sắc, phát sáng neon hay bóng đổ mềm trực tiếp lên biểu trưng.
              </p>
            </CardContent>
          </Card>

          <Card className="border-[#FECACA]">
            <CardContent className="p-4 flex flex-col gap-3">
              <div className="flex h-28 items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]">
                <div className="scale-x-125 scale-y-75">
                  <BrandLogo variant="primary" size={58} />
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#991B1B]">
                <XCircle className="h-4 w-4 shrink-0 text-[#DC2626]" />
                Không bóp méo hoặc đổi màu tùy tiện
              </div>
              <p className="text-xs text-[#64748B]">
                Không kéo giãn lệch trục hoặc thay nền Đỏ Tín Hiệu bằng màu ngoài quy chuẩn.
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* 3. COLOR SYSTEM */}
      <section className="flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#DC2626]">
            <Palette className="h-4 w-4" />
            <span>02 · Hệ thống màu sắc (Color System)</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F172A]">
            Bảng Màu Phẳng 3 Tầng &amp; 8 Sắc Độ Trò Chơi
          </h2>
          <p className="text-sm text-[#475569] max-w-3xl">
            Nhấn vào từng thẻ màu để sao chép nhanh mã HEX. Toàn bộ màu chữ đều đạt chuẩn tương phản WCAG AA trở lên.
          </p>
        </div>

        {/* 3 Brand Color Groups */}
        <div className="flex flex-col gap-6">
          {COLOR_GROUPS.map((grp) => {
            const colors = BRAND_COLORS.filter((c) => c.group === grp.id);
            return (
              <div key={grp.id} className="flex flex-col gap-3">
                <div>
                  <h3 className="text-base font-bold text-[#0F172A]">{grp.title}</h3>
                  <p className="text-xs text-[#64748B]">{grp.description}</p>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                  {colors.map((c) => {
                    const isCopied = copiedHex === c.hex;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handleCopyHex(c.hex)}
                        className="group flex flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white text-left shadow-xs transition-all hover:border-[#0F172A] hover:shadow-sm cursor-pointer"
                      >
                        <div
                          className={`flex h-20 w-full items-end justify-between p-3.5 ${
                            c.bordered ? 'border-b border-[#E2E8F0]' : ''
                          }`}
                          style={{ backgroundColor: c.hex }}
                        >
                          <span
                            className={`font-mono-code text-sm font-extrabold tracking-wider ${
                              c.darkText ? 'text-[#0F172A]' : 'text-white'
                            }`}
                          >
                            {c.hex}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              c.darkText
                                ? 'bg-white/90 text-[#0F172A] border border-[#E2E8F0]'
                                : 'bg-[#0F172A]/40 text-white'
                            }`}
                          >
                            {isCopied ? (
                              <>
                                <Check className="h-3 w-3" />
                                Đã chép
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                Chép HEX
                              </>
                            )}
                          </span>
                        </div>
                        <div className="flex flex-1 flex-col gap-1.5 p-3.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-[#0F172A]">{c.name}</span>
                            <span className="font-mono-code text-[11px] text-[#64748B] truncate">
                              {c.token}
                            </span>
                          </div>
                          <p className="text-xs text-[#475569] leading-relaxed">{c.usage}</p>
                          <span className="mt-auto pt-1 text-[11px] font-semibold text-[#64748B]">
                            {c.contrast}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* 8 Game Hues Block */}
        <div className="flex flex-col gap-3 pt-2">
          <div>
            <h3 className="text-base font-bold text-[#0F172A]">8 sắc độ trò chơi (Game Hues)</h3>
            <p className="text-xs text-[#64748B]">
              Mỗi sắc độ cung cấp 4 bậc phẳng đồng bộ: Mặt 600, Đế Deep, Mảng phụ Soft và Nền nhạt Tint.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {ALL_GAME_HUES.map((hue) => {
              const spec = GAME_HUES[hue];
              const p = spec.palette;
              const swatches = [
                { label: '600', hex: p.primary },
                { label: 'Deep', hex: p.deep },
                { label: 'Soft', hex: p.soft },
                { label: 'Tint', hex: p.surface },
              ];
              return (
                <Card key={hue} className="overflow-hidden">
                  <div className="grid grid-cols-4 h-12 border-b border-[#E2E8F0]">
                    {swatches.map((s) => (
                      <button
                        key={s.label}
                        type="button"
                        onClick={() => handleCopyHex(s.hex)}
                        title={`Chép ${s.label}: ${s.hex}`}
                        className="h-full w-full cursor-pointer transition-opacity hover:opacity-90"
                        style={{ backgroundColor: s.hex }}
                        aria-label={`Sao chép mã màu ${spec.label} ${s.label} ${s.hex}`}
                      />
                    ))}
                  </div>
                  <CardContent className="p-3.5 flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#0F172A]">{spec.label}</span>
                      <span
                        className="font-mono-code rounded-md border px-1.5 py-0.5 text-[11px] font-bold"
                        style={{
                          backgroundColor: p.surface,
                          borderColor: p.border,
                          color: p.ink,
                        }}
                      >
                        {p.primary}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1 text-[10px] font-mono-code text-[#64748B]">
                      <span>Deep {p.deep}</span>
                      <span>·</span>
                      <span>Soft {p.soft}</span>
                    </div>
                    <p className="text-xs text-[#475569] leading-relaxed">
                      {gamesByHue[hue].join(', ')}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>

        {/* Proportion Bar 70 / 20 / 10 */}
        <Card>
          <CardContent className="p-5 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-bold text-[#0F172A]">Tỷ lệ phân bổ màu chuẩn 70 / 20 / 10</span>
              <span className="text-xs text-[#64748B]">Cân bằng giữa sự sang trọng và nhận diện trò chơi</span>
            </div>

            <div className="flex h-7 w-full overflow-hidden rounded-xl border border-[#E2E8F0]">
              <div
                className="flex items-center justify-center bg-[#F1F5F9] text-[11px] font-bold text-[#0F172A]"
                style={{ width: '70%' }}
              >
                70% Trung tính
              </div>
              <div
                className="flex items-center justify-center bg-[#0F172A] text-[11px] font-bold text-white"
                style={{ width: '13%' }}
              >
                13%
              </div>
              <div
                className="flex items-center justify-center bg-[#DC2626] text-[11px] font-bold text-white"
                style={{ width: '7%' }}
              >
                7%
              </div>
              <div
                className="flex items-center justify-center bg-[#F59E0B] text-[11px] font-bold text-[#0F172A]"
                style={{ width: '5%' }}
              >
                5%
              </div>
              <div
                className="flex items-center justify-center bg-[#0D9488] text-[11px] font-bold text-white"
                style={{ width: '5%' }}
              >
                5%
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 text-xs text-[#475569]">
              <div>
                <strong className="text-[#0F172A]">70% Trung tính:</strong> Nền Slate 50, bề mặt Trắng, viền Slate 200.
              </div>
              <div>
                <strong className="text-[#0F172A]">20% Midnight &amp; Đỏ:</strong> Khối Hero, chân trang, tiêu đề và nút CTA chính.
              </div>
              <div>
                <strong className="text-[#0F172A]">10% Nhấn &amp; 8 Sắc Độ:</strong> Hổ Phách, Ngọc Bích và huy hiệu 19 trò chơi.
              </div>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* 4. 19 GAME EMBLEMS */}
      <section className="flex flex-col gap-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#DC2626]">
              <Layers className="h-4 w-4" />
              <span>03 · Bộ 19 biểu trưng trò chơi (19 Game Emblems)</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F172A]">
              Khung Ô Gạch Chạm Nổi &amp; 8 Sắc Độ Định Danh ({filteredGames.length}/{ALL_GAME_TYPES.length})
            </h2>
          </div>

          {/* Mode Toggle */}
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F1F5F9] p-1">
            {EMBLEM_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setEmblemMode(m.id)}
                className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition-all cursor-pointer ${
                  emblemMode === m.id
                    ? 'bg-[#0F172A] text-white shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Hue Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setHueFilter('all')}
            className={`min-h-[38px] rounded-xl border px-3 text-xs font-semibold transition-all cursor-pointer ${
              hueFilter === 'all'
                ? 'border-[#0F172A] bg-[#0F172A] text-white'
                : 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
            }`}
          >
            Tất cả ({ALL_GAME_TYPES.length})
          </button>
          {ALL_GAME_HUES.map((hue) => {
            const spec = GAME_HUES[hue];
            const active = hueFilter === hue;
            return (
              <button
                key={hue}
                type="button"
                onClick={() => setHueFilter(hue)}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? 'border-[#0F172A] bg-[#0F172A] text-white'
                    : 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
                }`}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: spec.palette.primary }}
                />
                <span>
                  {spec.label} ({gamesByHue[hue].length})
                </span>
              </button>
            );
          })}
        </div>

        {/* 19-Game Grid */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredGames.map((gameId) => {
            const meta = GAME_CATALOG[gameId];
            const brand = GAME_BRAND_REGISTRY[gameId];
            const isMono = emblemMode === 'monochrome';
            return (
              <Card key={gameId} className="overflow-hidden flex flex-col justify-between">
                <div>
                  <div
                    className={`flex flex-col items-center gap-4 border-b p-5 ${
                      isMono
                        ? 'bg-[#0F172A] border-[#1E293B] text-white'
                        : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#0F172A]'
                    }`}
                  >
                    <GameLogo
                      gameType={gameId}
                      variant={emblemMode}
                      size={64}
                      className="h-16 w-16 shrink-0"
                    />
                    <div className="flex items-end gap-3">
                      {([24, 32, 44] as const).map((sz) => (
                        <div key={sz} className="flex flex-col items-center gap-1">
                          <GameLogo gameType={gameId} variant={emblemMode} size={sz} decorative />
                          <span
                            className={`font-mono-code text-[10px] ${
                              isMono ? 'text-[#94A3B8]' : 'text-[#64748B]'
                            }`}
                          >
                            {sz}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <CardContent className="p-4 flex flex-col gap-2">
                    <div className="flex flex-col items-start gap-1.5">
                      <h3 className="text-sm font-bold text-[#0F172A] leading-snug break-words">{meta.name}</h3>
                      <span
                        className="max-w-full rounded-md border px-2 py-0.5 text-[11px] font-semibold leading-tight"
                        style={{
                          backgroundColor: brand.palette.surface,
                          borderColor: brand.palette.border,
                          color: brand.palette.ink,
                        }}
                      >
                        {brand.editionTag}
                      </span>
                    </div>
                    <p
                      className="text-xs font-bold leading-snug"
                      style={{ color: brand.palette.ink }}
                    >
                      {brand.emblemTitle}
                    </p>
                    <p className="text-xs text-[#64748B] leading-relaxed">{brand.motifLabel}</p>
                  </CardContent>
                </div>

                <CardContent className="px-4 pb-4 pt-0">
                  <a
                    href={`/brand/games/${gameId}.svg`}
                    download={`fastgames-${gameId}.svg`}
                    className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#0F172A] transition-colors hover:border-[#0F172A] hover:bg-[#F1F5F9]"
                  >
                    <Download className="h-3.5 w-3.5" style={{ color: brand.palette.primary }} />
                    Tải SVG
                  </a>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* 5. TYPOGRAPHY */}
      <section className="flex flex-col gap-5">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#DC2626]">
            <Type className="h-4 w-4" />
            <span>04 · Hệ thống kiểu chữ (Typography)</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F172A]">
            Be Vietnam Pro &amp; JetBrains Mono
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle className="text-base">Be Vietnam Pro — Giao diện &amp; Tiêu đề</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4 divide-y divide-[#E2E8F0]">
              <div className="flex flex-col gap-1">
                <span className="font-mono-code text-[11px] font-semibold text-[#64748B]">
                  H1 · 30–36px · ExtraBold 800 · -0.02em
                </span>
                <p className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F172A]">
                  Bàn cờ trực tuyến mượt mà cho mọi cuộc vui
                </p>
              </div>
              <div className="flex flex-col gap-1 pt-4">
                <span className="font-mono-code text-[11px] font-semibold text-[#64748B]">
                  H2 · 20–24px · Bold 700 · -0.02em
                </span>
                <p className="text-xl font-bold tracking-tight text-[#0F172A]">
                  Danh sách 19 trò chơi chiến thuật &amp; suy luận
                </p>
              </div>
              <div className="flex flex-col gap-1 pt-4">
                <span className="font-mono-code text-[11px] font-semibold text-[#64748B]">
                  H3 · 16–18px · Bold 700
                </span>
                <p className="text-base font-bold text-[#0F172A]">
                  Phòng chờ ghép bàn nhanh cùng bạn bè qua Room ID
                </p>
              </div>
              <div className="flex flex-col gap-1 pt-4">
                <span className="font-mono-code text-[11px] font-semibold text-[#64748B]">
                  Body · 14–16px · Regular 400 · Slate 600 (#475569)
                </span>
                <p className="text-sm text-[#475569] leading-relaxed">
                  Hỗ trợ đầy đủ dấu tiếng Việt sắc nét ở mọi kích thước màn hình từ điện thoại 390px đến màn hình rộng 1440px.
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-5 flex flex-col justify-between">
            <CardHeader>
              <CardTitle className="text-base">JetBrains Mono — Mã Phòng &amp; Chỉ Số Elo</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="rounded-xl border border-[#1E293B] bg-[#0F172A] p-4 text-white flex flex-col gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                  Mẫu Room ID trên nền Midnight
                </span>
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono-code rounded-lg border border-[#334155] bg-[#1E293B] px-3 py-1.5 text-lg font-extrabold tracking-widest text-white">
                    CH842910
                  </span>
                  <span className="font-mono-code rounded-lg border border-[#334155] bg-[#1E293B] px-3 py-1.5 text-lg font-extrabold tracking-widest text-[#FBBF24]">
                    SP509314
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4 flex items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold text-[#92400E]">Điểm Xếp Hạng (Elo)</span>
                  <p className="text-xs text-[#64748B] mt-0.5">Chữ số thẳng cột dễ so sánh trên bảng xếp hạng</p>
                </div>
                <span className="font-mono-code text-2xl font-extrabold text-[#B45309] tabular-nums">
                  1,648
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* 6. UI IN USE */}
      <section className="flex flex-col gap-5">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#DC2626]">
            <ShieldCheck className="h-4 w-4" />
            <span>05 · Thành phần giao diện thực tế (UI in Use)</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F172A]">
            Ứng Dụng Nhận Diện Trên Hệ Thống Sản Phẩm
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Buttons & Status Badges */}
          <Card className="lg:col-span-6">
            <CardHeader>
              <CardTitle className="text-base">Hệ nút bấm &amp; Huy hiệu trạng thái</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
              <div className="flex flex-wrap items-center gap-2.5">
                <Button variant="primary" size="sm">Hành động chính</Button>
                <Button variant="accent" size="sm">Nhấn viền đỏ</Button>
                <Button variant="secondary" size="sm">Phụ trung tính</Button>
                <Button variant="outline" size="sm">Khung viền</Button>
                <Button variant="destructive" size="sm">Xin thua / Hủy</Button>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-[#E2E8F0] pt-4">
                <Badge variant="emerald">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#0D9488]" />
                  Đang chơi
                </Badge>
                <Badge variant="gold">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]" />
                  Phòng chờ
                </Badge>
                <Badge variant="tint">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#DC2626]" />
                  Mất kết nối
                </Badge>
                <Badge variant="sky">Mới</Badge>
                <Badge variant="purple">Ma Sói</Badge>
              </div>

              {/* Header Lockup */}
              <div className="flex flex-col gap-2 border-t border-[#E2E8F0] pt-4">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                  Khóa thương hiệu trên thanh điều hướng (Header Lockup)
                </span>
                <div className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-white px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <BrandLogo variant="primary" size={34} />
                    <span className="text-lg font-extrabold tracking-tight text-[#0F172A]">
                      Fast Games
                    </span>
                  </div>
                  <Badge variant="dark">v4.0</Badge>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Midnight Ticket + Sample Game Card */}
          <div className="lg:col-span-6 flex flex-col gap-5">
            <div className="rounded-2xl border border-[#1E293B] bg-[#0F172A] p-5 text-white shadow-sm flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                  Thẻ mời Room ID trên nền Midnight
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#334155] bg-[#1E293B] px-2.5 py-0.5 text-xs font-semibold text-[#FBBF24]">
                  Trực tuyến
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 text-[#0F172A]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <GameLogo gameType="splendor" size={28} decorative className="shrink-0" />
                  <div className="min-w-0">
                    <div className="font-mono-code text-base font-extrabold tracking-widest text-[#0F172A]">
                      SP402819
                    </div>
                    <div className="text-[11px] text-[#64748B]">Splendor · 2–4 người</div>
                  </div>
                </div>
                <Button variant="primary" size="sm">
                  Vào phòng
                </Button>
              </div>
            </div>

            {/* Sample Game Card */}
            <Card
              style={{ ['--game-hue' as string]: sampleBrand.palette.primary }}
              className="group fg-card-interactive hover:border-[var(--game-hue)]"
            >
              <CardHeader className="pb-3">
                <div className="flex items-start gap-3.5">
                  <GameLogo gameType="splendor" size={52} decorative className="shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="truncate group-hover:text-[var(--game-hue)]">
                        {sampleGame.name}
                      </CardTitle>
                      <span
                        className="font-mono-code shrink-0 rounded-md border px-1.5 py-0.5 text-[11px] font-bold"
                        style={{
                          backgroundColor: sampleBrand.palette.surface,
                          borderColor: sampleBrand.palette.border,
                          color: sampleBrand.palette.ink,
                        }}
                      >
                        {sampleGame.roomPrefix}
                      </span>
                    </div>
                    <span
                      className="mt-1 inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold"
                      style={{
                        backgroundColor: sampleBrand.palette.surface,
                        borderColor: sampleBrand.palette.border,
                        color: sampleBrand.palette.ink,
                      }}
                    >
                      {sampleBrand.editionTag}
                    </span>
                    <p className="mt-1.5 text-xs text-[#64748B]">{sampleGame.tagline}</p>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="flex items-center gap-2 border-t border-[#E2E8F0] pt-3">
                  <Button variant="outline" size="sm" className="flex-1 text-xs">
                    <Bot className="h-4 w-4" style={{ color: sampleBrand.palette.primary }} />
                    Đấu Máy
                  </Button>
                  <Button variant="primary" size="sm" className="flex-1 text-xs">
                    <PlusCircle className="h-4 w-4" />
                    Tạo phòng
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* 7. SYSTEM RULES SUMMARY */}
      <section className="flex flex-col gap-5">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#DC2626]">
            <CheckCircle2 className="h-4 w-4" />
            <span>06 · Nguyên tắc vận hành hệ thống</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F172A]">
            6 Quy Tắc Vàng Của Bộ Nhận Diện v4.0
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SYSTEM_RULES.map((rule, index) => (
            <Card key={rule.title}>
              <CardContent className="p-5 flex flex-col gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#0F172A] font-mono-code text-xs font-bold text-[#FBBF24]">
                    0{index + 1}
                  </span>
                  <h3 className="text-sm font-bold text-[#0F172A]">{rule.title}</h3>
                </div>
                <p className="text-xs text-[#475569] leading-relaxed">{rule.detail}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </main>
  );
}
