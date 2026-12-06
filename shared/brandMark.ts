export type BrandMarkVariant = 'primary' | 'inverted' | 'symbol-red' | 'symbol-white';

export type BrandColorGroup = 'core' | 'accent' | 'neutral';

export interface BrandColorSpec {
  id: string;
  group: BrandColorGroup;
  name: string;
  hex: string;
  rgb: string;
  token: string;
  usage: string;
  contrast: string;
  darkText: boolean;
  bordered?: boolean;
}

export const BRAND_COLORS: readonly BrandColorSpec[] = [
  // Core brand
  {
    id: 'signal-red',
    group: 'core',
    name: 'Đỏ Tín Hiệu (Signal Red)',
    hex: '#DC2626',
    rgb: 'rgb(220, 38, 38)',
    token: '--color-primary',
    usage: 'Nút hành động chính (CTA), mặt ô gạch logo chủ đạo, trạng thái nhấn mạnh',
    contrast: '4.83:1 trên #FFFFFF (AA)',
    darkText: false,
  },
  {
    id: 'red-deep',
    group: 'core',
    name: 'Đỏ Trầm (Crimson Deep)',
    hex: '#991B1B',
    rgb: 'rgb(153, 27, 27)',
    token: '--color-destructive',
    usage: 'Chân đế ô gạch logo, chấm xúc xắc, nút hủy / xin thua',
    contrast: '7.98:1 trên #FFFFFF (AAA)',
    darkText: false,
  },
  {
    id: 'red-tint',
    group: 'core',
    name: 'Hồng Nhạt (Red Tint)',
    hex: '#FEF2F2',
    rgb: 'rgb(254, 242, 242)',
    token: '--color-secondary',
    usage: 'Bề mặt cảnh báo nhẹ, nhãn sắc đỏ (đi kèm viền #FECACA)',
    contrast: '5.95:1 với chữ #B91C1C',
    darkText: true,
    bordered: true,
  },
  {
    id: 'midnight',
    group: 'core',
    name: 'Than Chì Đêm (Midnight)',
    hex: '#0F172A',
    rgb: 'rgb(15, 23, 42)',
    token: '--color-midnight',
    usage: 'Khối Hero, chân trang, thẻ tối sang trọng và mực tiêu đề chính',
    contrast: '17.8:1 trên #FFFFFF (AAA)',
    darkText: false,
  },
  {
    id: 'midnight-2',
    group: 'core',
    name: 'Than Chì Nổi (Midnight Surface)',
    hex: '#1E293B',
    rgb: 'rgb(30, 41, 59)',
    token: '--color-midnight-elevated',
    usage: 'Bề mặt nâng cấp trên nền Midnight và viền khối tối',
    contrast: '14.6:1 với chữ #FFFFFF',
    darkText: false,
  },

  // Accent
  {
    id: 'amber',
    group: 'accent',
    name: 'Hổ Phách (Amber)',
    hex: '#F59E0B',
    rgb: 'rgb(245, 158, 11)',
    token: '--color-amber',
    usage: 'Màu nhấn nổi bật, tia chớp trên logo đảo ngược, huy hiệu hạng nhất',
    contrast: 'Nổi bật trên nền Midnight #0F172A',
    darkText: true,
  },
  {
    id: 'amber-ink',
    group: 'accent',
    name: 'Chữ Hổ Phách (Amber Ink)',
    hex: '#B45309',
    rgb: 'rgb(180, 83, 9)',
    token: '--color-amber-ink',
    usage: 'Chữ điểm Elo, trạng thái phòng chờ trên nền #FFFBEB (viền #FDE68A)',
    contrast: '5.02:1 trên #FFFFFF (AA)',
    darkText: false,
  },
  {
    id: 'jade',
    group: 'accent',
    name: 'Ngọc Bích (Jade)',
    hex: '#0D9488',
    rgb: 'rgb(13, 148, 136)',
    token: '--color-jade',
    usage: 'Trạng thái trực tuyến, micro đang nói, kết nối thành công',
    contrast: '3.75:1 cho biểu tượng & chấm live',
    darkText: false,
  },
  {
    id: 'jade-ink',
    group: 'accent',
    name: 'Chữ Ngọc (Jade Ink)',
    hex: '#0F766E',
    rgb: 'rgb(15, 118, 110)',
    token: '--color-jade-ink',
    usage: 'Chữ trạng thái thắng / đang chơi trên nền #F0FDFA (viền #99F6E4)',
    contrast: '5.47:1 trên #FFFFFF (AA)',
    darkText: false,
  },

  // Neutral (Slate scale)
  {
    id: 'ink-soft',
    group: 'neutral',
    name: 'Mực Thứ Cấp (Slate 600)',
    hex: '#475569',
    rgb: 'rgb(71, 85, 105)',
    token: '--color-ink-soft',
    usage: 'Đoạn mô tả nội dung và văn bản đọc dài',
    contrast: '7.58:1 trên #FFFFFF (AAA)',
    darkText: false,
  },
  {
    id: 'muted',
    group: 'neutral',
    name: 'Mực Chú Thích (Slate 500)',
    hex: '#64748B',
    rgb: 'rgb(100, 116, 139)',
    token: '--color-muted-foreground',
    usage: 'Chú thích phụ, nhãn trường nhập liệu, thời gian',
    contrast: '4.76:1 trên #FFFFFF (AA)',
    darkText: false,
  },
  {
    id: 'line',
    group: 'neutral',
    name: 'Đường Viền (Slate 200)',
    hex: '#E2E8F0',
    rgb: 'rgb(226, 232, 240)',
    token: '--color-border',
    usage: 'Đường viền thẻ Card, ngăn cách bảng và thanh điều hướng',
    contrast: 'Đường nét tách bạch trên nền Trắng',
    darkText: true,
    bordered: true,
  },
  {
    id: 'surface',
    group: 'neutral',
    name: 'Bề Mặt Phụ (Slate 100)',
    hex: '#F1F5F9',
    rgb: 'rgb(241, 245, 249)',
    token: '--color-muted',
    usage: 'Nút phụ, khung TabsList, ô trạng thái trung tính',
    contrast: '16.2:1 với chữ #0F172A',
    darkText: true,
    bordered: true,
  },
  {
    id: 'canvas',
    group: 'neutral',
    name: 'Nền Hệ Thống (Slate 50)',
    hex: '#F8FAFC',
    rgb: 'rgb(248, 250, 252)',
    token: '--color-background',
    usage: 'Nền tổng thể giúp tách bạch các khối thẻ Trắng #FFFFFF',
    contrast: '17.1:1 với chữ #0F172A',
    darkText: true,
    bordered: true,
  },
  {
    id: 'white',
    group: 'neutral',
    name: 'Trắng Tinh Khiết (White)',
    hex: '#FFFFFF',
    rgb: 'rgb(255, 255, 255)',
    token: '--color-card',
    usage: 'Bề mặt thẻ, hộp thoại, biểu tượng xúc xắc và chữ trên nền Midnight',
    contrast: '17.8:1 với #0F172A (AAA)',
    darkText: true,
    bordered: true,
  },
] as const;

export const MASTER_TILE = {
  base: { x: 4, y: 7, width: 56, height: 54, rx: 15 },
  face: { x: 4, y: 3, width: 56, height: 54, rx: 15 },
  glyphOffsetY: -2,
} as const;

export const MASTER_DIE = {
  x: 15,
  y: 15,
  width: 34,
  height: 34,
  rx: 8,
} as const;

export const MASTER_PIPS = [
  { cx: 22.5, cy: 22.5, r: 3.2 },
  { cx: 41.5, cy: 41.5, r: 3.2 },
] as const;

export const MASTER_BOLT_POINTS = '35,12 22,34.5 30,34.5 27.5,52 42,29 34,29 38.5,12';

/**
 * Die with both corner pips punched out (fill-rule="evenodd"), used in single-color symbol variants.
 */
export const MASTER_DIE_PATH =
  'M23 15 H41 A8 8 0 0 1 49 23 V41 A8 8 0 0 1 41 49 H23 A8 8 0 0 1 15 41 V23 A8 8 0 0 1 23 15 Z M22.5 19.3 A3.2 3.2 0 1 0 22.5 25.7 A3.2 3.2 0 1 0 22.5 19.3 Z M41.5 38.3 A3.2 3.2 0 1 0 41.5 44.7 A3.2 3.2 0 1 0 41.5 38.3 Z';

export function renderMasterMarkInnerSvg(
  variant: BrandMarkVariant,
  idPrefix = 'fg'
): string {
  const { base, face, glyphOffsetY } = MASTER_TILE;

  if (variant === 'primary') {
    return [
      `  <rect x="${base.x}" y="${base.y}" width="${base.width}" height="${base.height}" rx="${base.rx}" fill="#991B1B" />`,
      `  <rect x="${face.x}" y="${face.y}" width="${face.width}" height="${face.height}" rx="${face.rx}" fill="#DC2626" />`,
      `  <g transform="translate(0 ${glyphOffsetY})">`,
      `    <rect x="${MASTER_DIE.x}" y="${MASTER_DIE.y}" width="${MASTER_DIE.width}" height="${MASTER_DIE.height}" rx="${MASTER_DIE.rx}" fill="#FFFFFF" />`,
      ...MASTER_PIPS.map(
        (p) => `    <circle cx="${p.cx}" cy="${p.cy}" r="${p.r}" fill="#991B1B" />`
      ),
      `    <polygon points="${MASTER_BOLT_POINTS}" fill="#FBBF24" stroke="#DC2626" stroke-width="2.5" stroke-linejoin="round" />`,
      '  </g>',
    ].join('\n');
  }

  if (variant === 'inverted') {
    return [
      `  <rect x="${base.x}" y="${base.y}" width="${base.width}" height="${base.height}" rx="${base.rx}" fill="#CBD5E1" />`,
      `  <rect x="${face.x}" y="${face.y}" width="${face.width}" height="${face.height}" rx="${face.rx}" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="1.5" />`,
      `  <g transform="translate(0 ${glyphOffsetY})">`,
      `    <rect x="${MASTER_DIE.x}" y="${MASTER_DIE.y}" width="${MASTER_DIE.width}" height="${MASTER_DIE.height}" rx="${MASTER_DIE.rx}" fill="#DC2626" />`,
      ...MASTER_PIPS.map(
        (p) => `    <circle cx="${p.cx}" cy="${p.cy}" r="${p.r}" fill="#FFFFFF" />`
      ),
      `    <polygon points="${MASTER_BOLT_POINTS}" fill="#F59E0B" stroke="#FFFFFF" stroke-width="2.5" stroke-linejoin="round" />`,
      '  </g>',
    ].join('\n');
  }

  const c = variant === 'symbol-red' ? '#DC2626' : '#FFFFFF';
  const maskId = `${idPrefix}-bolt-gap`;

  return [
    '  <defs>',
    `    <mask id="${maskId}" maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64">`,
    '      <rect x="0" y="0" width="64" height="64" fill="#FFFFFF" />',
    `      <polygon points="${MASTER_BOLT_POINTS}" fill="#000000" stroke="#000000" stroke-width="5" stroke-linejoin="round" />`,
    '    </mask>',
    '  </defs>',
    `  <path d="${MASTER_DIE_PATH}" fill-rule="evenodd" clip-rule="evenodd" fill="${c}" mask="url(#${maskId})" />`,
    `  <polygon points="${MASTER_BOLT_POINTS}" fill="${c}" />`,
  ].join('\n');
}

export function renderMasterMarkSvg(
  variant: BrandMarkVariant,
  size = 512,
  idPrefix = 'fg'
): string {
  const inner = renderMasterMarkInnerSvg(variant, idPrefix);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}" fill="none">\n${inner}\n</svg>\n`;
}
