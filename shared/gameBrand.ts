import { ALL_GAME_TYPES, type GameType } from './types';

export type ShapeTone = 'glyph' | 'soft' | 'detail';

export type SvgShapeSpec =
  | {
      kind: 'rect';
      x: number;
      y: number;
      width: number;
      height: number;
      rx?: number;
      tone: ShapeTone;
      transform?: string;
    }
  | {
      kind: 'circle';
      cx: number;
      cy: number;
      r: number;
      tone: ShapeTone;
      transform?: string;
    }
  | {
      kind: 'polygon';
      points: string;
      tone: ShapeTone;
      transform?: string;
    }
  | {
      kind: 'path';
      d: string;
      tone: ShapeTone;
      fillRule?: 'nonzero' | 'evenodd';
      transform?: string;
    };

export type GameHue =
  | 'crimson'
  | 'amber'
  | 'emerald'
  | 'teal'
  | 'blue'
  | 'violet'
  | 'rose'
  | 'midnight';

export interface GameBrandPalette {
  badgeBg: string;
  primary: string;
  secondary: string;
  deep: string;
  soft: string;
  surface: string;
  border: string;
  ink: string;
}

export interface GameHueSpec {
  label: string;
  palette: GameBrandPalette;
}

export const GAME_HUES: Record<GameHue, GameHueSpec> = {
  crimson: {
    label: 'Đỏ Son',
    palette: {
      badgeBg: '#DC2626',
      primary: '#DC2626',
      secondary: '#991B1B',
      deep: '#991B1B',
      soft: '#FECACA',
      surface: '#FEF2F2',
      border: '#FECACA',
      ink: '#991B1B',
    },
  },
  amber: {
    label: 'Hổ Phách',
    palette: {
      badgeBg: '#D97706',
      primary: '#D97706',
      secondary: '#92400E',
      deep: '#92400E',
      soft: '#FDE68A',
      surface: '#FFFBEB',
      border: '#FDE68A',
      ink: '#92400E',
    },
  },
  emerald: {
    label: 'Lục Bảo',
    palette: {
      badgeBg: '#059669',
      primary: '#059669',
      secondary: '#065F46',
      deep: '#065F46',
      soft: '#A7F3D0',
      surface: '#ECFDF5',
      border: '#A7F3D0',
      ink: '#065F46',
    },
  },
  teal: {
    label: 'Ngọc Bích',
    palette: {
      badgeBg: '#0D9488',
      primary: '#0D9488',
      secondary: '#115E59',
      deep: '#115E59',
      soft: '#99F6E4',
      surface: '#F0FDFA',
      border: '#99F6E4',
      ink: '#115E59',
    },
  },
  blue: {
    label: 'Lam Đại Dương',
    palette: {
      badgeBg: '#2563EB',
      primary: '#2563EB',
      secondary: '#1E40AF',
      deep: '#1E40AF',
      soft: '#BFDBFE',
      surface: '#EFF6FF',
      border: '#BFDBFE',
      ink: '#1E40AF',
    },
  },
  violet: {
    label: 'Tím Hoàng Gia',
    palette: {
      badgeBg: '#7C3AED',
      primary: '#7C3AED',
      secondary: '#5B21B6',
      deep: '#5B21B6',
      soft: '#DDD6FE',
      surface: '#F5F3FF',
      border: '#DDD6FE',
      ink: '#5B21B6',
    },
  },
  rose: {
    label: 'Hồng Ngọc',
    palette: {
      badgeBg: '#DB2777',
      primary: '#DB2777',
      secondary: '#9D174D',
      deep: '#9D174D',
      soft: '#FBCFE8',
      surface: '#FDF2F8',
      border: '#FBCFE8',
      ink: '#9D174D',
    },
  },
  midnight: {
    label: 'Than Chì',
    palette: {
      badgeBg: '#334155',
      primary: '#334155',
      secondary: '#0F172A',
      deep: '#0F172A',
      soft: '#CBD5E1',
      surface: '#F1F5F9',
      border: '#CBD5E1',
      ink: '#1E293B',
    },
  },
};

export const ALL_GAME_HUES: readonly GameHue[] = [
  'crimson',
  'amber',
  'emerald',
  'teal',
  'blue',
  'violet',
  'rose',
  'midnight',
] as const;

export interface GameBrandSpec {
  id: GameType;
  hue: GameHue;
  editionTag: string;
  emblemTitle: string;
  motifLabel: string;
  svgFile: string;
  palette: GameBrandPalette;
  shapes: SvgShapeSpec[];
  monochromePath: string;
}

export function resolveShapeFill(tone: ShapeTone, palette: GameBrandPalette): string {
  switch (tone) {
    case 'glyph':
      return '#FFFFFF';
    case 'soft':
      return palette.soft;
    case 'detail':
      return palette.deep;
  }
}

function fmt(n: number): string {
  return Number(n.toFixed(2)).toString();
}

function circleToPath(cx: number, cy: number, r: number): string {
  return `M${fmt(cx)} ${fmt(cy - r)} A${fmt(r)} ${fmt(r)} 0 1 0 ${fmt(cx)} ${fmt(cy + r)} A${fmt(r)} ${fmt(r)} 0 1 0 ${fmt(cx)} ${fmt(cy - r)} Z`;
}

function annulusPath(cx: number, cy: number, outerR: number, innerR: number): string {
  return `${circleToPath(cx, cy, outerR)} ${circleToPath(cx, cy, innerR)}`;
}

function hexPoints(cx: number, cy: number, r: number): string {
  const dx = Number((r * Math.cos(Math.PI / 6)).toFixed(2));
  const dy = Number((r * 0.5).toFixed(2));
  return [
    `${fmt(cx)},${fmt(cy - r)}`,
    `${fmt(cx + dx)},${fmt(cy - dy)}`,
    `${fmt(cx + dx)},${fmt(cy + dy)}`,
    `${fmt(cx)},${fmt(cy + r)}`,
    `${fmt(cx - dx)},${fmt(cy + dy)}`,
    `${fmt(cx - dx)},${fmt(cy - dy)}`,
  ].join(' ');
}

function shapeToPath(shape: SvgShapeSpec): string {
  switch (shape.kind) {
    case 'rect': {
      const { x, y, width: w, height: h } = shape;
      const r = Math.min(shape.rx ?? 0, w / 2, h / 2);
      if (r <= 0) {
        return `M${fmt(x)} ${fmt(y)} H${fmt(x + w)} V${fmt(y + h)} H${fmt(x)} Z`;
      }
      return [
        `M${fmt(x + r)} ${fmt(y)}`,
        `H${fmt(x + w - r)}`,
        `A${fmt(r)} ${fmt(r)} 0 0 1 ${fmt(x + w)} ${fmt(y + r)}`,
        `V${fmt(y + h - r)}`,
        `A${fmt(r)} ${fmt(r)} 0 0 1 ${fmt(x + w - r)} ${fmt(y + h)}`,
        `H${fmt(x + r)}`,
        `A${fmt(r)} ${fmt(r)} 0 0 1 ${fmt(x)} ${fmt(y + h - r)}`,
        `V${fmt(y + r)}`,
        `A${fmt(r)} ${fmt(r)} 0 0 1 ${fmt(x + r)} ${fmt(y)}`,
        'Z',
      ].join(' ');
    }
    case 'circle':
      return circleToPath(shape.cx, shape.cy, shape.r);
    case 'polygon': {
      const coords = shape.points
        .trim()
        .split(/\s+/)
        .map((pair) => pair.replace(',', ' '));
      return `M${coords[0]} ${coords
        .slice(1)
        .map((p) => `L${p}`)
        .join(' ')} Z`;
    }
    case 'path':
      return shape.d;
  }
}

function buildGameSpec(
  id: GameType,
  hue: GameHue,
  editionTag: string,
  emblemTitle: string,
  motifLabel: string,
  shapes: SvgShapeSpec[]
): GameBrandSpec {
  return {
    id,
    hue,
    editionTag,
    emblemTitle,
    motifLabel,
    svgFile: `/brand/games/${id}.svg`,
    palette: GAME_HUES[hue].palette,
    shapes,
    monochromePath: shapes.map(shapeToPath).join(' '),
  };
}

export const GAME_BRAND_REGISTRY: Record<GameType, GameBrandSpec> = {
  tictactoe: buildGameSpec(
    'tictactoe',
    'teal',
    'Đối Kháng Lưới Giao Điểm',
    'Lưới 3×3 Đường Chéo Thắng',
    'Ma trận 9 ô vuông cân xứng với ba ô chéo nổi bật cùng vòng tròn âm bản tạo đường chiến thắng.',
    [
      { kind: 'rect', x: 13, y: 13, width: 11, height: 11, rx: 2.5, tone: 'glyph' },
      { kind: 'rect', x: 26.5, y: 13, width: 11, height: 11, rx: 2.5, tone: 'soft' },
      { kind: 'rect', x: 40, y: 13, width: 11, height: 11, rx: 2.5, tone: 'soft' },
      { kind: 'rect', x: 13, y: 26.5, width: 11, height: 11, rx: 2.5, tone: 'soft' },
      { kind: 'rect', x: 26.5, y: 26.5, width: 11, height: 11, rx: 2.5, tone: 'glyph' },
      { kind: 'rect', x: 40, y: 26.5, width: 11, height: 11, rx: 2.5, tone: 'soft' },
      { kind: 'rect', x: 13, y: 40, width: 11, height: 11, rx: 2.5, tone: 'soft' },
      { kind: 'rect', x: 26.5, y: 40, width: 11, height: 11, rx: 2.5, tone: 'soft' },
      { kind: 'rect', x: 40, y: 40, width: 11, height: 11, rx: 2.5, tone: 'glyph' },
      { kind: 'path', d: annulusPath(18.5, 18.5, 4.1, 1.5), tone: 'detail', fillRule: 'evenodd' },
      { kind: 'path', d: annulusPath(32, 32, 4.1, 1.5), tone: 'detail', fillRule: 'evenodd' },
      { kind: 'path', d: annulusPath(45.5, 45.5, 4.1, 1.5), tone: 'detail', fillRule: 'evenodd' },
    ]
  ),

  chess: buildGameSpec(
    'chess',
    'midnight',
    'Chiến Thuật Quân Vương',
    'Chiến Mã Hoàng Gia Tối Giản',
    'Bóng đầu quân Mã sắc nét đặt trên thanh đế phẳng hai tông màu cùng điểm mắt khắc sâu.',
    [
      {
        kind: 'path',
        d: 'M21 43 C21 35 24 31 27 28 L20 29.5 L17.5 26 L24 19 L25 13 L30.5 16.5 C36.5 15.5 43.5 19.5 45 27.5 C46 33.5 43.5 39 44 43 Z',
        tone: 'glyph',
      },
      { kind: 'rect', x: 17, y: 45, width: 30, height: 6, rx: 3, tone: 'soft' },
      { kind: 'circle', cx: 28, cy: 21.5, r: 1.8, tone: 'detail' },
    ]
  ),

  xiangqi: buildGameSpec(
    'xiangqi',
    'crimson',
    'Cửu Cung Sông Sở Hán',
    'Ấn Quân Cờ Tướng Đồng Tâm',
    'Đĩa quân cờ lớn khắc vòng viền đôi và hình thoi trung tâm đại diện cho Cửu Cung không dùng chữ.',
    [
      { kind: 'circle', cx: 32, cy: 32, r: 18, tone: 'glyph' },
      { kind: 'path', d: annulusPath(32, 32, 14.5, 11.5), tone: 'detail', fillRule: 'evenodd' },
      { kind: 'polygon', points: '32,24 40,32 32,40 24,32', tone: 'detail' },
    ]
  ),

  go: buildGameSpec(
    'go',
    'amber',
    'Trận Đồ Vây Bắt Cổ Điển',
    'Ngũ Điểm Giao Lộ Cờ Vây',
    'Năm quân cờ xếp chữ thập chéo gồm ba quân đặc trắng và hai vòng rỗng nhạt màu tương phản hai phe.',
    [
      { kind: 'circle', cx: 32, cy: 32, r: 6, tone: 'glyph' },
      { kind: 'circle', cx: 19, cy: 19, r: 6, tone: 'glyph' },
      { kind: 'circle', cx: 45, cy: 45, r: 6, tone: 'glyph' },
      { kind: 'path', d: annulusPath(45, 19, 6, 3.2), tone: 'soft', fillRule: 'evenodd' },
      { kind: 'path', d: annulusPath(19, 45, 6, 3.2), tone: 'soft', fillRule: 'evenodd' },
    ]
  ),

  othello: buildGameSpec(
    'othello',
    'emerald',
    'Lật Thế Đảo Chiều',
    'Đĩa Song Cực Đảo Mặt',
    'Đĩa tròn chia đôi bởi khe hở trục đứng: nửa trái đặc nguyên khối, nửa phải bán khuyên nhạt màu đối lập.',
    [
      { kind: 'path', d: 'M31 14 A18 18 0 0 0 31 50 Z', tone: 'glyph' },
      {
        kind: 'path',
        d: 'M33 14 A18 18 0 0 1 33 50 V45.5 A13.5 13.5 0 0 0 33 18.5 Z',
        tone: 'soft',
      },
    ]
  ),

  connectfour: buildGameSpec(
    'connectfour',
    'blue',
    'Thả Quân Nối Bốn',
    'Khung Lưới Quân Thả Rơi',
    'Khung bảng đứng đục 6 lỗ tròn đều hai hàng cùng một quân đĩa đang rơi phía trên.',
    [
      { kind: 'circle', cx: 32, cy: 18, r: 5, tone: 'glyph' },
      { kind: 'rect', x: 14, y: 26, width: 36, height: 25, rx: 4, tone: 'glyph' },
      { kind: 'circle', cx: 22, cy: 33.5, r: 3.5, tone: 'detail' },
      { kind: 'circle', cx: 32, cy: 33.5, r: 3.5, tone: 'detail' },
      { kind: 'circle', cx: 42, cy: 33.5, r: 3.5, tone: 'detail' },
      { kind: 'circle', cx: 22, cy: 43.5, r: 3.5, tone: 'detail' },
      { kind: 'circle', cx: 32, cy: 43.5, r: 3.5, tone: 'detail' },
      { kind: 'circle', cx: 42, cy: 43.5, r: 3.5, tone: 'detail' },
    ]
  ),

  battleship: buildGameSpec(
    'battleship',
    'blue',
    'Hải Chiến Tọa Độ',
    'Chiến Hạm Rẽ Sóng',
    'Thân tàu hình thang kết hợp đài chỉ huy rời phía trên và hai thanh sóng nhạt màu bên dưới.',
    [
      { kind: 'rect', x: 24, y: 15, width: 16, height: 10, rx: 2.5, tone: 'glyph' },
      { kind: 'polygon', points: '13,27.5 51,27.5 45,38 19,38', tone: 'glyph' },
      { kind: 'rect', x: 14, y: 41, width: 36, height: 3.5, rx: 1.75, tone: 'soft' },
      { kind: 'rect', x: 19, y: 47, width: 26, height: 3.5, rx: 1.75, tone: 'soft' },
    ]
  ),

  oanquan: buildGameSpec(
    'oanquan',
    'amber',
    'Dân Gian Việt Nam',
    'Bàn Ô Ăn Quan & Hạt Sỏi',
    'Bàn gỗ thuôn dài bo tròn hai đầu Quan với 5 hố nhỏ đều nhau và 3 viên sỏi nhạt màu phía trên.',
    [
      { kind: 'circle', cx: 22, cy: 21.5, r: 3.3, tone: 'soft' },
      { kind: 'circle', cx: 32, cy: 19, r: 3.3, tone: 'soft' },
      { kind: 'circle', cx: 42, cy: 21.5, r: 3.3, tone: 'soft' },
      { kind: 'rect', x: 12, y: 28, width: 40, height: 14, rx: 7, tone: 'glyph' },
      { kind: 'circle', cx: 18, cy: 35, r: 2.5, tone: 'detail' },
      { kind: 'circle', cx: 25, cy: 35, r: 2.5, tone: 'detail' },
      { kind: 'circle', cx: 32, cy: 35, r: 2.5, tone: 'detail' },
      { kind: 'circle', cx: 39, cy: 35, r: 2.5, tone: 'detail' },
      { kind: 'circle', cx: 46, cy: 35, r: 2.5, tone: 'detail' },
    ]
  ),

  cangua: buildGameSpec(
    'cangua',
    'rose',
    'Đường Đua Tứ Phương',
    'Bàn Chữ Thập Tứ Chuồng',
    'Đường đua chữ thập trung tâm điểm tâm hình thoi cùng bốn ô chuồng vuông nhạt màu ở bốn góc.',
    [
      { kind: 'path', d: 'M26 13 H38 V26 H51 V38 H38 V51 H26 V38 H13 V26 H26 Z', tone: 'glyph' },
      { kind: 'polygon', points: '32,27.5 36.5,32 32,36.5 27.5,32', tone: 'detail' },
      { kind: 'rect', x: 13, y: 13, width: 9.5, height: 9.5, rx: 2.5, tone: 'soft' },
      { kind: 'rect', x: 41.5, y: 13, width: 9.5, height: 9.5, rx: 2.5, tone: 'soft' },
      { kind: 'rect', x: 13, y: 41.5, width: 9.5, height: 9.5, rx: 2.5, tone: 'soft' },
      { kind: 'rect', x: 41.5, y: 41.5, width: 9.5, height: 9.5, rx: 2.5, tone: 'soft' },
    ]
  ),

  monopoly: buildGameSpec(
    'monopoly',
    'emerald',
    'Đế Chế Bất Động Sản',
    'Ngôi Nhà Địa Ốc Phẳng',
    'Biểu tượng nhà năm cạnh mang cửa âm bản vững chãi trên nền mặt đất hai sắc độ.',
    [
      { kind: 'polygon', points: '32,13 49,26 49,42 15,42 15,26', tone: 'glyph' },
      { kind: 'rect', x: 27.5, y: 30, width: 9, height: 9.5, rx: 2, tone: 'detail' },
      { kind: 'rect', x: 13, y: 45, width: 38, height: 5, rx: 2.5, tone: 'soft' },
    ]
  ),

  catan: buildGameSpec(
    'catan',
    'crimson',
    'Khai Phá Đảo Lục Giác',
    'Tam Giác Địa Hình Lục Giác',
    'Ba mảnh đảo lục giác xếp thành cụm tam giác tách khe với đĩa điểm tài nguyên ở mảnh đỉnh.',
    [
      { kind: 'polygon', points: hexPoints(32, 22.5, 9.5), tone: 'glyph' },
      { kind: 'polygon', points: hexPoints(22, 40.5, 9.5), tone: 'soft' },
      { kind: 'polygon', points: hexPoints(42, 40.5, 9.5), tone: 'soft' },
      { kind: 'circle', cx: 32, cy: 22.5, r: 4, tone: 'detail' },
    ]
  ),

  dominoes: buildGameSpec(
    'dominoes',
    'midnight',
    'Nối Điểm Kinh Điển',
    'Quân Đô-mi-nô Đứng 2–3',
    'Thẻ quân đứng bo góc chia đôi bằng thanh ngang cùng hai chấm trên và ba chấm chéo bên dưới.',
    [
      { kind: 'rect', x: 20, y: 12, width: 24, height: 40, rx: 4.5, tone: 'glyph' },
      { kind: 'rect', x: 23, y: 30.75, width: 18, height: 2.5, rx: 1.25, tone: 'detail' },
      { kind: 'circle', cx: 27, cy: 19, r: 2.4, tone: 'detail' },
      { kind: 'circle', cx: 37, cy: 25, r: 2.4, tone: 'detail' },
      { kind: 'circle', cx: 26.5, cy: 37.5, r: 2.3, tone: 'detail' },
      { kind: 'circle', cx: 32, cy: 42, r: 2.3, tone: 'detail' },
      { kind: 'circle', cx: 37.5, cy: 46.5, r: 2.3, tone: 'detail' },
    ]
  ),

  uno: buildGameSpec(
    'uno',
    'crimson',
    'Thẻ Bài Phản Đòn',
    'Lá Bài Bầu Dục Nghiêng',
    'Lá bài bo tròn khắc hình bầu dục nghiêng 30° đi kèm mép bài phụ nhạt màu tách lớp phía sau.',
    [
      { kind: 'rect', x: 14, y: 15, width: 5, height: 34, rx: 2.5, tone: 'soft' },
      { kind: 'rect', x: 21.5, y: 13, width: 28, height: 38, rx: 5, tone: 'glyph' },
      {
        kind: 'path',
        d: 'M25.5 37.8 A11.5 6.5 -30 1 0 45.5 26.2 A11.5 6.5 -30 1 0 25.5 37.8 Z',
        tone: 'detail',
      },
    ]
  ),

  explodingkittens: buildGameSpec(
    'explodingkittens',
    'rose',
    'Rút Bài Sinh Tử',
    'Bom Tai Mèo Châm Ngòi',
    'Khối bom tròn mang đôi tai mèo và hai mắt âm bản, ngòi nổ dựng thẳng cùng tia lửa bốn cánh.',
    [
      {
        kind: 'path',
        d: 'M17 29 L17 18 L23.5 24.6 A13.5 13.5 0 0 1 31.5 24.6 L38 18 L38 29 A13.5 13.5 0 1 1 17 29 Z',
        tone: 'glyph',
      },
      { kind: 'circle', cx: 22.5, cy: 36.5, r: 2.5, tone: 'detail' },
      { kind: 'circle', cx: 32.5, cy: 36.5, r: 2.5, tone: 'detail' },
      { kind: 'rect', x: 26, y: 13, width: 3, height: 8.5, rx: 1.5, tone: 'soft' },
      {
        kind: 'polygon',
        points: '46.5,13 48,16.5 51.5,18 48,19.5 46.5,23 45,19.5 41.5,18 45,16.5',
        tone: 'glyph',
      },
    ]
  ),

  codenames: buildGameSpec(
    'codenames',
    'teal',
    'Mật Danh Điệp Viên',
    'Lưới Thẻ Khóa Mật Mã',
    'Bốn thẻ điệp viên chia lưới 2×2 với thẻ trọng tâm góc trên phải khắc ổ khóa bí mật.',
    [
      { kind: 'rect', x: 13, y: 13, width: 17, height: 17, rx: 3, tone: 'soft' },
      { kind: 'rect', x: 34, y: 13, width: 17, height: 17, rx: 3, tone: 'glyph' },
      { kind: 'rect', x: 13, y: 34, width: 17, height: 17, rx: 3, tone: 'soft' },
      { kind: 'rect', x: 34, y: 34, width: 17, height: 17, rx: 3, tone: 'soft' },
      {
        kind: 'path',
        d: 'M40.7 21.7 A3.1 3.1 0 1 1 44.3 21.7 L45.4 26.8 H39.6 Z',
        tone: 'detail',
      },
    ]
  ),

  spyfall: buildGameSpec(
    'spyfall',
    'violet',
    'Truy Tìm Gián Điệp',
    'Kính Lúp Điều Tra',
    'Vòng kính lúp tròn rỗng sắc nét kết hợp tay cầm chéo nhạt màu tách nhịp góc 45°.',
    [
      { kind: 'path', d: annulusPath(27, 27, 14, 9.5), tone: 'glyph', fillRule: 'evenodd' },
      { kind: 'polygon', points: '41,37 51,47 47,51 37,41', tone: 'soft' },
    ]
  ),

  avalon: buildGameSpec(
    'avalon',
    'violet',
    'Hiệp Sĩ Bàn Tròn',
    'Thánh Kiếm Trên Khối Đá',
    'Thanh kiếm đối xứng đứng thẳng phía trên phiến đá hình thang nhạt màu tượng trưng cho lời thề hiệp sĩ.',
    [
      {
        kind: 'path',
        d: 'M29.5 13 H34.5 V16.5 H33.5 V21.5 H42 V25 H34.5 V35.5 L32 39 L29.5 35.5 V25 H22 V21.5 H30.5 V16.5 H29.5 Z',
        tone: 'glyph',
      },
      { kind: 'polygon', points: '17,41 47,41 51,51 13,51', tone: 'soft' },
    ]
  ),

  werewolf: buildGameSpec(
    'werewolf',
    'midnight',
    'Suy Luận Đêm Trăng',
    'Trăng Khuyết & Ba Vết Cào',
    'Vầng trăng lưỡi liềm trắng đi cùng ba vết móng vuốt chéo song song nhạt màu bên phải.',
    [
      { kind: 'path', d: 'M30 15 A17 17 0 1 0 30 49 A22 22 0 0 1 30 15 Z', tone: 'glyph' },
      { kind: 'polygon', points: '39,17 42,17 36,41 33,41', tone: 'soft' },
      { kind: 'polygon', points: '44.5,19 47.5,19 41.5,45 38.5,45', tone: 'soft' },
      { kind: 'polygon', points: '49.5,24 52,24 47,47 44.5,47', tone: 'soft' },
    ]
  ),

  splendor: buildGameSpec(
    'splendor',
    'violet',
    'Thương Nhân Đá Quý',
    'Viên Kim Cương Đa Giác',
    'Viên ngọc giác cắt cân xứng với ba mặt phản chiếu tam giác âm bản sắc cạnh.',
    [
      { kind: 'polygon', points: '22,15 42,15 51,26 32,50 13,26', tone: 'glyph' },
      { kind: 'polygon', points: '26,18.5 38,18.5 32,26', tone: 'detail' },
      { kind: 'polygon', points: '18,28.5 29,28.5 29,42', tone: 'detail' },
      { kind: 'polygon', points: '35,28.5 46,28.5 35,42', tone: 'detail' },
    ]
  ),
};

function serializeShape(shape: SvgShapeSpec, palette: GameBrandPalette): string {
  const fill = resolveShapeFill(shape.tone, palette);
  const tf = shape.transform ? ` transform="${shape.transform}"` : '';
  switch (shape.kind) {
    case 'rect': {
      const rx = shape.rx !== undefined ? ` rx="${shape.rx}"` : '';
      return `<rect x="${shape.x}" y="${shape.y}" width="${shape.width}" height="${shape.height}"${rx} fill="${fill}"${tf} />`;
    }
    case 'circle':
      return `<circle cx="${shape.cx}" cy="${shape.cy}" r="${shape.r}" fill="${fill}"${tf} />`;
    case 'polygon':
      return `<polygon points="${shape.points}" fill="${fill}"${tf} />`;
    case 'path': {
      const fr = shape.fillRule
        ? ` fill-rule="${shape.fillRule}" clip-rule="${shape.fillRule}"`
        : '';
      return `<path d="${shape.d}" fill="${fill}"${fr}${tf} />`;
    }
  }
}

/**
 * Returns the inner 64x64 tactile Game Tile SVG markup (base + face + translated glyph)
 * for reuse in both standalone 512x512 emblems and the 1200x630 OpenGraph banner.
 */
export function buildGameTileInnerSvg(gameType: GameType, indent = '    '): string {
  const spec = GAME_BRAND_REGISTRY[gameType];
  const lines = [
    `${indent}<rect x="4" y="7" width="56" height="54" rx="15" fill="${spec.palette.deep}" />`,
    `${indent}<rect x="4" y="3" width="56" height="54" rx="15" fill="${spec.palette.badgeBg}" />`,
    `${indent}<g transform="translate(0 -2)">`,
    ...spec.shapes.map((s) => `${indent}  ${serializeShape(s, spec.palette)}`),
    `${indent}</g>`,
  ];
  return lines.join('\n');
}

/**
 * Builds a standalone 512x512 flat geometric SVG logo matching Fast Games v4.0 brand rules
 * (tactile Game Tile frame, 8-hue curated palette, zero <text>, zero gradients).
 */
export function buildStandaloneGameLogoSvg(gameType: GameType): string {
  const inner = buildGameTileInnerSvg(gameType, '    ');
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" fill="none">',
    '  <g transform="scale(8)">',
    inner,
    '  </g>',
    '</svg>',
    '',
  ].join('\n');
}

export function getAllGameBrandSpecs(): GameBrandSpec[] {
  return ALL_GAME_TYPES.map((id) => GAME_BRAND_REGISTRY[id]);
}
