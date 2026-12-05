import { ALL_GAME_TYPES, type GameType } from './types';

export type SvgShapeSpec =
  | {
      kind: 'rect';
      x: number;
      y: number;
      width: number;
      height: number;
      rx?: number;
      fill: string;
      transform?: string;
    }
  | {
      kind: 'circle';
      cx: number;
      cy: number;
      r: number;
      fill: string;
      transform?: string;
    }
  | {
      kind: 'polygon';
      points: string;
      fill: string;
      transform?: string;
    }
  | {
      kind: 'path';
      d: string;
      fill: string;
      fillRule?: 'nonzero' | 'evenodd';
      transform?: string;
    };

export interface GameBrandPalette {
  badgeBg: string;
  primary: string;
  secondary: string;
  surface: string;
  border: string;
  ink: string;
}

export interface GameBrandSpec {
  id: GameType;
  editionTag: string;
  emblemTitle: string;
  motifLabel: string;
  svgFile: string;
  palette: GameBrandPalette;
  shapes: SvgShapeSpec[];
  monochromePath: string;
}

export const GAME_BRAND_REGISTRY: Record<GameType, GameBrandSpec> = {
  tictactoe: {
    id: 'tictactoe',
    editionTag: 'Đối Kháng Lưới Giao Điểm',
    emblemTitle: 'Ma Trận Chéo Tròn Cân Xứng',
    motifLabel:
      'Lưới bàn cờ phẳng kết hợp cặp dấu chéo hình học, vòng tròn đồng tâm và đường gạch chiến thắng chéo góc.',
    svgFile: '/brand/games/tictactoe.svg',
    palette: {
      badgeBg: '#065F46',
      primary: '#059669',
      secondary: '#FACC15',
      surface: '#ECFDF5',
      border: '#A7F3D0',
      ink: '#065F46',
    },
    shapes: [
      { kind: 'rect', x: 9, y: 9, width: 46, height: 46, rx: 10, fill: '#059669' },
      { kind: 'rect', x: 30.75, y: 13, width: 2.5, height: 38, rx: 1.25, fill: '#6EE7B7' },
      { kind: 'rect', x: 13, y: 30.75, width: 38, height: 2.5, rx: 1.25, fill: '#6EE7B7' },
      {
        kind: 'path',
        d: 'M17.8 16.2 L22 20.4 L26.2 16.2 L27.8 17.8 L23.6 22 L27.8 26.2 L26.2 27.8 L22 23.6 L17.8 27.8 L16.2 26.2 L20.4 22 L16.2 17.8 Z',
        fill: '#FFFFFF',
      },
      {
        kind: 'path',
        d: 'M37.8 36.2 L42 40.4 L46.2 36.2 L47.8 37.8 L43.6 42 L47.8 46.2 L46.2 47.8 L42 43.6 L37.8 47.8 L36.2 46.2 L40.4 42 L36.2 37.8 Z',
        fill: '#FFFFFF',
      },
      { kind: 'circle', cx: 42, cy: 22, r: 6, fill: '#FDE047' },
      { kind: 'circle', cx: 42, cy: 22, r: 3.3, fill: '#059669' },
      { kind: 'circle', cx: 22, cy: 42, r: 6, fill: '#FDE047' },
      { kind: 'circle', cx: 22, cy: 42, r: 3.3, fill: '#059669' },
      { kind: 'polygon', points: '14.5,16.5 16.5,14.5 49.5,47.5 47.5,49.5', fill: '#FACC15' },
    ],
    monochromePath:
      'M30.5 11 H33.5 V53 H30.5 Z M11 30.5 H53 V33.5 H11 Z M15.2 13 L21 18.8 L26.8 13 L29 15.2 L23.2 21 L29 26.8 L26.8 29 L21 23.2 L15.2 29 L13 26.8 L18.8 21 L13 15.2 Z M37.2 35 L43 40.8 L48.8 35 L51 37.2 L45.2 43 L51 48.8 L48.8 51 L43 45.2 L37.2 51 L35 48.8 L40.8 43 L35 37.2 Z M43 13 A8 8 0 1 0 43 29 A8 8 0 1 0 43 13 Z M43 16.6 A4.4 4.4 0 1 1 43 25.4 A4.4 4.4 0 1 1 43 16.6 Z M21 35 A8 8 0 1 0 21 51 A8 8 0 1 0 21 35 Z M21 38.6 A4.4 4.4 0 1 1 21 47.4 A4.4 4.4 0 1 1 21 38.6 Z',
  },

  chess: {
    id: 'chess',
    editionTag: 'Chiến Thuật Quân Vương Quốc Tế',
    emblemTitle: 'Chiến Mã Vương Miện Hoàng Gia',
    motifLabel:
      'Quân Mã điêu khắc góc cạnh trên nền ô bàn cờ đối xứng cùng đai đế vàng danh dự.',
    svgFile: '/brand/games/chess.svg',
    palette: {
      badgeBg: '#1E3A8A',
      primary: '#1D4ED8',
      secondary: '#FACC15',
      surface: '#EFF6FF',
      border: '#BFDBFE',
      ink: '#1E40AF',
    },
    shapes: [
      { kind: 'rect', x: 10, y: 10, width: 22, height: 22, rx: 4, fill: '#1D4ED8' },
      { kind: 'rect', x: 32, y: 32, width: 22, height: 22, rx: 4, fill: '#1D4ED8' },
      { kind: 'rect', x: 18, y: 47, width: 28, height: 4.5, rx: 2.2, fill: '#FFFFFF' },
      { kind: 'rect', x: 20.5, y: 43.5, width: 23, height: 3, rx: 1.5, fill: '#FACC15' },
      {
        kind: 'path',
        d: 'M22 43.5 C22 36 25 32.5 27.5 29 L21 30.5 L18.5 27.5 L24 20.5 L24.5 14 L29 17.5 C34.5 16.5 41 20 42.5 27.5 C43.5 33 41.5 39 42 43.5 Z',
        fill: '#FFFFFF',
      },
      { kind: 'circle', cx: 27.5, cy: 22, r: 1.6, fill: '#1E3A8A' },
      { kind: 'path', d: 'M35.5 21.5 L39 26.5 L36 27.8 Z', fill: '#93C5FD' },
      {
        kind: 'polygon',
        points: '45.5,13 47,16 50,17.5 47,19 45.5,22 44,19 41,17.5 44,16',
        fill: '#FACC15',
      },
    ],
    monochromePath:
      'M16 48 H48 V53 H16 Z M19.5 43.5 H44.5 V46.5 H19.5 Z M21.5 42 C21.5 34.5 24.5 31 27 27.5 L19.5 29.5 L16.5 26 L23 18.5 L23.5 11.5 L28.5 15.5 C35 14.5 42 18.5 43.8 26.5 C45 32.5 42.8 38 43.2 42 Z M27 19.2 A1.8 1.8 0 1 0 27 22.8 A1.8 1.8 0 1 0 27 19.2 Z',
  },

  xiangqi: {
    id: 'xiangqi',
    editionTag: 'Cửu Cung Sông Sở Hán',
    emblemTitle: 'Ấn Tướng Cửu Cung Sơn Mài',
    motifLabel:
      'Quân cờ ngà chạm vành đôi đặt trên đường chéo Cửu Cung, tâm khắc hình ấn thành trì Đông Á không dùng chữ.',
    svgFile: '/brand/games/xiangqi.svg',
    palette: {
      badgeBg: '#991B1B',
      primary: '#DC2626',
      secondary: '#FBBF24',
      surface: '#FEF2F2',
      border: '#FECACA',
      ink: '#991B1B',
    },
    shapes: [
      { kind: 'rect', x: 11, y: 11, width: 42, height: 42, rx: 6, fill: '#7F1D1D' },
      { kind: 'polygon', points: '13,15 15,13 51,49 49,51', fill: '#B91C1C' },
      { kind: 'polygon', points: '49,13 51,15 15,51 13,49', fill: '#B91C1C' },
      { kind: 'circle', cx: 32, cy: 32, r: 19, fill: '#FEF3C7' },
      { kind: 'circle', cx: 32, cy: 32, r: 16, fill: '#DC2626' },
      { kind: 'circle', cx: 32, cy: 32, r: 14, fill: '#FEF3C7' },
      { kind: 'polygon', points: '21.5,26 32,20 42.5,26 39.5,28.2 24.5,28.2', fill: '#991B1B' },
      { kind: 'rect', x: 30.5, y: 27, width: 3, height: 13.5, fill: '#991B1B' },
      { kind: 'rect', x: 24, y: 31.5, width: 16, height: 2.6, rx: 1, fill: '#DC2626' },
      { kind: 'rect', x: 23, y: 39.2, width: 18, height: 3.3, rx: 1, fill: '#991B1B' },
      { kind: 'circle', cx: 32, cy: 42.5, r: 2.2, fill: '#FEF3C7' },
      { kind: 'circle', cx: 26, cy: 36, r: 1.5, fill: '#D97706' },
      { kind: 'circle', cx: 38, cy: 36, r: 1.5, fill: '#D97706' },
    ],
    monochromePath:
      'M32 10 A22 22 0 1 0 32 54 A22 22 0 1 0 32 10 Z M32 14.5 A17.5 17.5 0 1 1 32 49.5 A17.5 17.5 0 1 1 32 14.5 Z M20.5 25.5 L32 18.8 L43.5 25.5 L40 28 H24 Z M30.2 27.5 H33.8 V39.5 H30.2 Z M23 31.5 H41 V34.5 H23 Z M21.5 39.5 H42.5 V43 H21.5 Z',
  },

  othello: {
    id: 'othello',
    editionTag: 'Kẹp Chuỗi Quân Tám Hướng',
    emblemTitle: 'Tứ Quân Đảo Sắc Đen Trắng',
    motifLabel:
      'Bốn quân cờ tâm bàn 8×8 với khoảnh khắc quân cờ nghiêng lật chuyển màu giữa Đen và Trắng.',
    svgFile: '/brand/games/othello.svg',
    palette: {
      badgeBg: '#064E3B',
      primary: '#047857',
      secondary: '#18181B',
      surface: '#ECFDF5',
      border: '#6EE7B7',
      ink: '#065F46',
    },
    shapes: [
      { kind: 'rect', x: 10, y: 10, width: 44, height: 44, rx: 9, fill: '#047857' },
      { kind: 'rect', x: 31.2, y: 12, width: 1.6, height: 40, fill: '#065F46' },
      { kind: 'rect', x: 12, y: 31.2, width: 40, height: 1.6, fill: '#065F46' },
      { kind: 'circle', cx: 21.5, cy: 21.5, r: 7.5, fill: '#FFFFFF' },
      { kind: 'circle', cx: 21.5, cy: 21.5, r: 5.2, fill: '#E4E4E7' },
      { kind: 'circle', cx: 21.5, cy: 21.5, r: 4.1, fill: '#FFFFFF' },
      { kind: 'circle', cx: 42.5, cy: 42.5, r: 7.5, fill: '#FFFFFF' },
      { kind: 'circle', cx: 21.5, cy: 42.5, r: 7.5, fill: '#18181B' },
      { kind: 'circle', cx: 19.3, cy: 40.3, r: 2, fill: '#3F3F46' },
      {
        kind: 'path',
        d: 'M37.5 26.5 A7.5 7.5 0 0 1 47.5 16.5 Z',
        fill: '#18181B',
      },
      {
        kind: 'path',
        d: 'M37.5 26.5 A7.5 7.5 0 0 0 47.5 16.5 Z',
        fill: '#FFFFFF',
      },
      {
        kind: 'polygon',
        points: '46.5,11.5 52,13.5 48.5,18.2',
        fill: '#FACC15',
      },
      {
        kind: 'path',
        d: 'M35.5 14.5 C38 11.5 43 11 47.5 13 L46.3 15.2 C42.8 13.8 39 14.2 37.2 16.3 Z',
        fill: '#FACC15',
      },
    ],
    monochromePath:
      'M21 13 A8 8 0 1 0 21 29 A8 8 0 1 0 21 13 Z M21 16.5 A4.5 4.5 0 1 1 21 25.5 A4.5 4.5 0 1 1 21 16.5 Z M43 35 A8 8 0 1 0 43 51 A8 8 0 1 0 43 35 Z M43 38.5 A4.5 4.5 0 1 1 43 47.5 A4.5 4.5 0 1 1 43 38.5 Z M21 35 A8 8 0 1 0 21 51 A8 8 0 1 0 21 35 Z M43 13 A8 8 0 1 0 43 29 A8 8 0 1 0 43 13 Z M43 15.5 A5.5 5.5 0 0 1 43 26.5 Z',
  },

  oanquan: {
    id: 'oanquan',
    editionTag: 'Di Sản Dân Gian Việt Nam',
    emblemTitle: 'Sân Gạch Bán Nguyệt Rải Sỏi',
    motifLabel:
      'Khung sân gạch hai đầu cung Quan bán nguyệt ôm trọn viên đá Quan vàng rực và các cụm sỏi Dân trắng ngà.',
    svgFile: '/brand/games/oanquan.svg',
    palette: {
      badgeBg: '#78350F',
      primary: '#B45309',
      secondary: '#FBBF24',
      surface: '#FFFBEB',
      border: '#FDE68A',
      ink: '#92400E',
    },
    shapes: [
      { kind: 'rect', x: 8, y: 15, width: 48, height: 34, rx: 17, fill: '#FDE68A' },
      { kind: 'rect', x: 10.5, y: 17.5, width: 43, height: 29, rx: 14.5, fill: '#92400E' },
      { kind: 'rect', x: 21, y: 17.5, width: 2, height: 29, fill: '#FDE68A' },
      { kind: 'rect', x: 41, y: 17.5, width: 2, height: 29, fill: '#FDE68A' },
      { kind: 'rect', x: 23, y: 31, width: 18, height: 2, fill: '#FDE68A' },
      { kind: 'rect', x: 31, y: 17.5, width: 2, height: 29, fill: '#D97706' },
      { kind: 'circle', cx: 15.8, cy: 32, r: 4.2, fill: '#FBBF24' },
      { kind: 'circle', cx: 48.2, cy: 32, r: 4.2, fill: '#FBBF24' },
      { kind: 'circle', cx: 26, cy: 23.2, r: 1.9, fill: '#FFFFFF' },
      { kind: 'circle', cx: 28.6, cy: 26.8, r: 1.7, fill: '#FEF3C7' },
      { kind: 'circle', cx: 36.2, cy: 24.4, r: 1.9, fill: '#FFFFFF' },
      { kind: 'circle', cx: 27, cy: 38.2, r: 1.9, fill: '#FFFFFF' },
      { kind: 'circle', cx: 35.4, cy: 37, r: 1.7, fill: '#FEF3C7' },
      { kind: 'circle', cx: 38, cy: 40.8, r: 1.9, fill: '#FFFFFF' },
    ],
    monochromePath:
      'M24 16 H40 A16 16 0 0 1 40 48 H24 A16 16 0 0 1 24 16 Z M24 19.5 A12.5 12.5 0 0 0 24 44.5 H40 A12.5 12.5 0 0 0 40 19.5 Z M21 19 H23.5 V45 H21 Z M40.5 19 H43 V45 H40.5 Z M23.5 30.8 H40.5 V33.2 H23.5 Z M30.8 19 H33.2 V45 H30.8 Z M16.2 28.2 A3.8 3.8 0 1 0 16.2 35.8 A3.8 3.8 0 1 0 16.2 28.2 Z M47.8 28.2 A3.8 3.8 0 1 0 47.8 35.8 A3.8 3.8 0 1 0 47.8 28.2 Z M27 23 A2 2 0 1 0 27 27 A2 2 0 1 0 27 23 Z M37 37 A2 2 0 1 0 37 41 A2 2 0 1 0 37 37 Z',
  },

  connectfour: {
    id: 'connectfour',
    editionTag: 'Khung Trọng Lực Bảy Cột',
    emblemTitle: 'Khung Đứng Bốn Đĩa Liên Hoàn',
    motifLabel:
      'Khung xanh có chân đế với chuỗi đĩa Vàng – Đỏ rơi theo trọng lực tạo đường thắng chéo rực sáng.',
    svgFile: '/brand/games/connectfour.svg',
    palette: {
      badgeBg: '#1E3A8A',
      primary: '#2563EB',
      secondary: '#EAB308',
      surface: '#FEFCE8',
      border: '#FDE047',
      ink: '#854D0E',
    },
    shapes: [
      { kind: 'circle', cx: 43, cy: 11.5, r: 4.2, fill: '#FACC15' },
      { kind: 'rect', x: 11, y: 15, width: 42, height: 34, rx: 5, fill: '#2563EB' },
      { kind: 'rect', x: 9, y: 47, width: 8, height: 6, rx: 2, fill: '#60A5FA' },
      { kind: 'rect', x: 47, y: 47, width: 8, height: 6, rx: 2, fill: '#60A5FA' },
      { kind: 'circle', cx: 21, cy: 22, r: 4.1, fill: '#0F172A' },
      { kind: 'circle', cx: 32, cy: 22, r: 4.1, fill: '#0F172A' },
      { kind: 'circle', cx: 43, cy: 22, r: 4.1, fill: '#FACC15' },
      { kind: 'circle', cx: 21, cy: 32, r: 4.1, fill: '#EF4444' },
      { kind: 'circle', cx: 32, cy: 32, r: 4.1, fill: '#FACC15' },
      { kind: 'circle', cx: 43, cy: 32, r: 4.1, fill: '#EF4444' },
      { kind: 'circle', cx: 21, cy: 42, r: 4.1, fill: '#FACC15' },
      { kind: 'circle', cx: 32, cy: 42, r: 4.1, fill: '#EF4444' },
      { kind: 'circle', cx: 43, cy: 42, r: 4.1, fill: '#EF4444' },
    ],
    monochromePath:
      'M14 14 H50 A4 4 0 0 1 54 18 V47 A4 4 0 0 1 50 51 H49 V54 H42 V51 H22 V54 H15 V51 H14 A4 4 0 0 1 10 47 V18 A4 4 0 0 1 14 14 Z M21 19 A4 4 0 1 0 21 27 A4 4 0 1 0 21 19 Z M32 19 A4 4 0 1 0 32 27 A4 4 0 1 0 32 19 Z M43 19 A4 4 0 1 0 43 27 A4 4 0 1 0 43 19 Z M21 29 A4 4 0 1 0 21 37 A4 4 0 1 0 21 29 Z M32 29 A4 4 0 1 0 32 37 A4 4 0 1 0 32 29 Z M43 29 A4 4 0 1 0 43 37 A4 4 0 1 0 43 29 Z M21 39 A4 4 0 1 0 21 47 A4 4 0 1 0 21 39 Z M32 39 A4 4 0 1 0 32 47 A4 4 0 1 0 32 39 Z M43 39 A4 4 0 1 0 43 47 A4 4 0 1 0 43 39 Z',
  },

  go: {
    id: 'go',
    editionTag: 'Lãnh Thổ Giao Điểm Đen Trắng',
    emblemTitle: 'Bàn Gỗ Vàng Đá Đen Trắng',
    motifLabel:
      'Mặt bàn gỗ vàng ấm với các quân đá Đen và quân Trắng đặt chuẩn xác ngay trên giao điểm đường kẻ.',
    svgFile: '/brand/games/go.svg',
    palette: {
      badgeBg: '#1E293B',
      primary: '#0F172A',
      secondary: '#D97706',
      surface: '#F1F5F9',
      border: '#CBD5E1',
      ink: '#0F172A',
    },
    shapes: [
      { kind: 'rect', x: 10, y: 10, width: 44, height: 44, rx: 9, fill: '#E5A93C' },
      { kind: 'rect', x: 19.1, y: 12, width: 1.8, height: 40, fill: '#78350F' },
      { kind: 'rect', x: 31.1, y: 12, width: 1.8, height: 40, fill: '#78350F' },
      { kind: 'rect', x: 43.1, y: 12, width: 1.8, height: 40, fill: '#78350F' },
      { kind: 'rect', x: 12, y: 19.1, width: 40, height: 1.8, fill: '#78350F' },
      { kind: 'rect', x: 12, y: 31.1, width: 40, height: 1.8, fill: '#78350F' },
      { kind: 'rect', x: 12, y: 43.1, width: 40, height: 1.8, fill: '#78350F' },
      { kind: 'circle', cx: 32, cy: 32, r: 2.3, fill: '#78350F' },
      { kind: 'circle', cx: 20, cy: 20, r: 5.2, fill: '#0F172A' },
      { kind: 'circle', cx: 32, cy: 20, r: 5.2, fill: '#0F172A' },
      { kind: 'circle', cx: 20, cy: 32, r: 5.2, fill: '#0F172A' },
      { kind: 'circle', cx: 44, cy: 44, r: 5.2, fill: '#0F172A' },
      { kind: 'circle', cx: 44, cy: 20, r: 5.2, fill: '#CBD5E1' },
      { kind: 'circle', cx: 44, cy: 20, r: 4.3, fill: '#FFFFFF' },
      { kind: 'circle', cx: 44, cy: 32, r: 5.2, fill: '#CBD5E1' },
      { kind: 'circle', cx: 44, cy: 32, r: 4.3, fill: '#FFFFFF' },
      { kind: 'circle', cx: 32, cy: 44, r: 5.2, fill: '#CBD5E1' },
      { kind: 'circle', cx: 32, cy: 44, r: 4.3, fill: '#FFFFFF' },
    ],
    monochromePath:
      'M18.8 11 H21.2 V53 H18.8 Z M30.8 11 H33.2 V53 H30.8 Z M42.8 11 H45.2 V53 H42.8 Z M11 18.8 H53 V21.2 H11 Z M11 30.8 H53 V33.2 H11 Z M11 42.8 H53 V45.2 H11 Z M20 14 A6 6 0 1 0 20 26 A6 6 0 1 0 20 14 Z M32 14 A6 6 0 1 0 32 26 A6 6 0 1 0 32 14 Z M44 26 A6 6 0 1 0 44 38 A6 6 0 1 0 44 26 Z M44 28.8 A3.2 3.2 0 1 1 44 35.2 A3.2 3.2 0 1 1 44 28.8 Z M32 38 A6 6 0 1 0 32 50 A6 6 0 1 0 32 38 Z M32 40.8 A3.2 3.2 0 1 1 32 47.2 A3.2 3.2 0 1 1 32 40.8 Z',
  },

  battleship: {
    id: 'battleship',
    editionTag: 'Hạm Đội Tác Chiến Hải Quân',
    emblemTitle: 'Màn Quét Chiến Hạm Khóa Đích',
    motifLabel:
      'Vòng sóng định vị hải quân đồng tâm quét qua bóng chiến hạm thép cùng tâm ngắm đỏ khóa mục tiêu.',
    svgFile: '/brand/games/battleship.svg',
    palette: {
      badgeBg: '#0C4A6E',
      primary: '#0284C7',
      secondary: '#EF4444',
      surface: '#F0F9FF',
      border: '#BAE6FD',
      ink: '#075985',
    },
    shapes: [
      { kind: 'circle', cx: 32, cy: 32, r: 22, fill: '#075985' },
      { kind: 'path', d: 'M32 32 L32 10 A22 22 0 0 1 51.5 21.5 Z', fill: '#0369A1' },
      { kind: 'circle', cx: 32, cy: 32, r: 15.5, fill: '#38BDF8' },
      { kind: 'circle', cx: 32, cy: 32, r: 14, fill: '#075985' },
      { kind: 'path', d: 'M32 32 L32 18 A14 14 0 0 1 44.4 25.3 Z', fill: '#0369A1' },
      { kind: 'rect', x: 31.2, y: 10, width: 1.6, height: 44, fill: '#38BDF8' },
      { kind: 'rect', x: 10, y: 31.2, width: 44, height: 1.6, fill: '#38BDF8' },
      {
        kind: 'path',
        d: 'M13 38 L18 33 H25 V28 H31 V31 H36 V33 H47 L51 38 L46 43 H18 Z',
        fill: '#FFFFFF',
      },
      { kind: 'circle', cx: 41.5, cy: 21, r: 4.5, fill: '#EF4444' },
      { kind: 'circle', cx: 41.5, cy: 21, r: 1.8, fill: '#FACC15' },
    ],
    monochromePath:
      'M32 10 A22 22 0 1 0 32 54 A22 22 0 1 0 32 10 Z M32 14 A18 18 0 1 1 32 50 A18 18 0 1 1 32 14 Z M15 38 L20 33.5 H26 V28 H32 V31 H37 V33.5 H45 L49 38 L44.5 42.5 H19.5 Z M41 18 A3.8 3.8 0 1 0 41 25.6 A3.8 3.8 0 1 0 41 18 Z',
  },

  monopoly: {
    id: 'monopoly',
    editionTag: 'Đế Chế Bất Động Sản',
    emblemTitle: 'Khách Sạn Đỏ & Khế Ước Đất',
    motifLabel:
      'Thẻ khế ước quyền sở hữu đất đai kết hợp tòa Khách sạn mái đỏ đặc trưng và ngôi nhà xanh thịnh vượng.',
    svgFile: '/brand/games/monopoly.svg',
    palette: {
      badgeBg: '#B45309',
      primary: '#D97706',
      secondary: '#DC2626',
      surface: '#FFFBEB',
      border: '#FDE68A',
      ink: '#92400E',
    },
    shapes: [
      { kind: 'rect', x: 9, y: 9, width: 46, height: 46, rx: 10, fill: '#D97706' },
      { kind: 'rect', x: 13, y: 12, width: 38, height: 40, rx: 5, fill: '#FFFFFF' },
      { kind: 'rect', x: 16, y: 15, width: 32, height: 7, rx: 2, fill: '#DC2626' },
      { kind: 'polygon', points: '18.5,34 29,25.5 39.5,34', fill: '#DC2626' },
      { kind: 'rect', x: 21, y: 34, width: 16, height: 13, rx: 1, fill: '#B91C1C' },
      { kind: 'rect', x: 23.5, y: 36.5, width: 3, height: 3, fill: '#FFFFFF' },
      { kind: 'rect', x: 31.5, y: 36.5, width: 3, height: 3, fill: '#FFFFFF' },
      { kind: 'rect', x: 27.3, y: 41.2, width: 3.4, height: 5.8, fill: '#FDE68A' },
      { kind: 'polygon', points: '37.5,39.5 43,35 48.5,39.5', fill: '#16A34A' },
      { kind: 'rect', x: 39, y: 39.5, width: 8, height: 7.5, fill: '#15803D' },
    ],
    monochromePath:
      'M13 11 H51 A4 4 0 0 1 55 15 V49 A4 4 0 0 1 51 53 H13 A4 4 0 0 1 9 49 V15 A4 4 0 0 1 13 11 Z M13 15 V49 H51 V15 Z M16 18 H48 V23 H16 Z M20 35 L32 25.5 L44 35 H41 V46 H23 V35 Z M29.5 39 H34.5 V46 H29.5 Z',
  },

  cangua: {
    id: 'cangua',
    editionTag: 'Đua Ngựa Xuất Chuồng Tứ Sắc',
    emblemTitle: 'Chiến Mã Cá Ngựa Bờm Vàng',
    motifLabel:
      'Quân Cá Ngựa bờm vàng đứng trên bệ tròn cùng bốn chấm màu đại diện cho bốn chuồng Đỏ – Lam – Lục – Vàng.',
    svgFile: '/brand/games/cangua.svg',
    palette: {
      badgeBg: '#5B21B6',
      primary: '#7C3AED',
      secondary: '#FACC15',
      surface: '#F5F3FF',
      border: '#DDD6FE',
      ink: '#5B21B6',
    },
    shapes: [
      { kind: 'circle', cx: 13.5, cy: 13.5, r: 3.1, fill: '#EF4444' },
      { kind: 'circle', cx: 50.5, cy: 13.5, r: 3.1, fill: '#3B82F6' },
      { kind: 'circle', cx: 13.5, cy: 50.5, r: 3.1, fill: '#22C55E' },
      { kind: 'circle', cx: 50.5, cy: 50.5, r: 3.1, fill: '#FACC15' },
      {
        kind: 'polygon',
        points: '35,15.5 42.5,19 38,23.5 43.5,27.5 37.5,31 41.5,36 35,38.5',
        fill: '#FACC15',
      },
      {
        kind: 'path',
        d: 'M23 44 C23 36 27 33 28 28 L20.5 28 L19 24.5 L25.5 19 L26.5 13.5 L31.5 16.5 C36.5 16.5 39.5 21 38.5 28 C37.5 34 39 39 39.5 44 Z',
        fill: '#FFFFFF',
      },
      { kind: 'circle', cx: 28.5, cy: 21, r: 1.6, fill: '#5B21B6' },
      { kind: 'rect', x: 19, y: 44, width: 24, height: 3.5, rx: 1.75, fill: '#FACC15' },
      { kind: 'rect', x: 16.5, y: 47.5, width: 29, height: 4, rx: 2, fill: '#FFFFFF' },
    ],
    monochromePath:
      'M13.5 10.5 A3 3 0 1 0 13.5 16.5 A3 3 0 1 0 13.5 10.5 Z M50.5 10.5 A3 3 0 1 0 50.5 16.5 A3 3 0 1 0 50.5 10.5 Z M13.5 47.5 A3 3 0 1 0 13.5 53.5 A3 3 0 1 0 13.5 47.5 Z M50.5 47.5 A3 3 0 1 0 50.5 53.5 A3 3 0 1 0 50.5 47.5 Z M16.5 47.5 H45.5 V52 H16.5 Z M22.5 45 C22.5 36.5 26.8 33 27.8 28 L20 28 L18.5 24 L25.5 18.5 L26.5 12.5 L31.5 15.8 L36 15.2 L42.5 19 L38.5 23.5 L43 27.5 L38 31.5 L40.5 45 Z M28.2 19.3 A1.7 1.7 0 1 0 28.2 22.7 A1.7 1.7 0 1 0 28.2 19.3 Z',
  },

  uno: {
    id: 'uno',
    editionTag: 'Đấu Bài Đổi Sắc Trăm Lá',
    emblemTitle: 'Xấp Bài Tứ Sắc Xoáy Đảo Chiều',
    motifLabel:
      'Xấp bài xòe ba lá nổi bật tâm bầu dục bốn màu Đỏ – Lam – Vàng – Lục cùng vòng xoáy đảo chiều đối xứng.',
    svgFile: '/brand/games/uno.svg',
    palette: {
      badgeBg: '#18181B',
      primary: '#E11D48',
      secondary: '#FACC15',
      surface: '#FFF1F2',
      border: '#FECDD3',
      ink: '#9F1239',
    },
    shapes: [
      { kind: 'rect', x: 8, y: 8, width: 48, height: 48, rx: 11, fill: '#27272A' },
      {
        kind: 'rect',
        x: 16,
        y: 14,
        width: 24,
        height: 36,
        rx: 4.5,
        fill: '#2563EB',
        transform: 'rotate(-16 28 32)',
      },
      {
        kind: 'rect',
        x: 24,
        y: 14,
        width: 24,
        height: 36,
        rx: 4.5,
        fill: '#16A34A',
        transform: 'rotate(16 36 32)',
      },
      { kind: 'rect', x: 18, y: 12, width: 28, height: 40, rx: 5, fill: '#FFFFFF' },
      { kind: 'rect', x: 20.3, y: 14.3, width: 23.4, height: 35.4, rx: 3.5, fill: '#18181B' },
      { kind: 'path', d: 'M32 32 L32 22.2 A9.8 9.8 0 0 0 22.2 32 Z', fill: '#DC2626' },
      { kind: 'path', d: 'M32 32 L32 22.2 A9.8 9.8 0 0 1 41.8 32 Z', fill: '#2563EB' },
      { kind: 'path', d: 'M32 32 L41.8 32 A9.8 9.8 0 0 1 32 41.8 Z', fill: '#16A34A' },
      { kind: 'path', d: 'M32 32 L22.2 32 A9.8 9.8 0 0 0 32 41.8 Z', fill: '#FACC15' },
      { kind: 'polygon', points: '32,26.8 36.2,32 32,37.2 27.8,32', fill: '#FFFFFF' },
    ],
    monochromePath:
      'M19 10 H45 A5 5 0 0 1 50 15 V49 A5 5 0 0 1 45 54 H19 A5 5 0 0 1 14 49 V15 A5 5 0 0 1 19 10 Z M19 14 V50 H45 V14 Z M32 21 A11 11 0 1 0 32 43 A11 11 0 1 0 32 21 Z M32 26.2 L36.8 32 L32 37.8 L27.2 32 Z',
  },

  explodingkittens: {
    id: 'explodingkittens',
    editionTag: 'Rút Bài Gỡ Bom Sinh Tồn',
    emblemTitle: 'Mèo Bom Ngòi Lửa Chớp Nổ',
    motifLabel:
      'Bóng mèo đen tai nhọn hóa thân quả bom tròn giữa quầng tia nổ vàng cam cùng ngòi pháo tóe tia lửa.',
    svgFile: '/brand/games/explodingkittens.svg',
    palette: {
      badgeBg: '#C2410C',
      primary: '#EA580C',
      secondary: '#FACC15',
      surface: '#FFF7ED',
      border: '#FED7AA',
      ink: '#9A3412',
    },
    shapes: [
      {
        kind: 'polygon',
        points:
          '32,8 37,16 47,12 45,22 55,26 48,34 54,44 43,45 40,55 31,49 21,54 20,44 10,42 15,33 9,23 19,21 21,11 29,16',
        fill: '#F97316',
      },
      {
        kind: 'polygon',
        points: '32,13 36,20 45,18 42,26 50,30 43,36 46,45 37,43 32,51 27,43 18,45 21,36 14,30 22,26 19,18 28,20',
        fill: '#FACC15',
      },
      {
        kind: 'path',
        d: 'M36.5 23.5 C39.5 18 43 15 47.5 14.5 L47.8 17 C44.5 17.5 41.5 19.8 39 24.8 Z',
        fill: '#52525B',
      },
      {
        kind: 'polygon',
        points: '48,9 49.8,13.2 54,15 49.8,16.8 48,21 46.2,16.8 42,15 46.2,13.2',
        fill: '#FFFFFF',
      },
      { kind: 'polygon', points: '18,31 19.5,18 28.5,25', fill: '#18181B' },
      { kind: 'polygon', points: '42,31 40.5,18 31.5,25', fill: '#18181B' },
      { kind: 'circle', cx: 30, cy: 36, r: 13.5, fill: '#18181B' },
      { kind: 'polygon', points: '21.5,33 28,35 23,37.8', fill: '#FACC15' },
      { kind: 'polygon', points: '38.5,33 32,35 37,37.8', fill: '#FACC15' },
      { kind: 'polygon', points: '28.4,38.8 31.6,38.8 30,41', fill: '#FB923C' },
    ],
    monochromePath:
      'M48 9 L50 13.5 L54.5 15.5 L50 17.5 L48 22 L46 17.5 L41.5 15.5 L46 13.5 Z M30 22.5 C31.4 22.5 32.8 22.7 34 23.1 L41.2 17.5 L42.8 30.8 C43.6 32.4 44 34.1 44 36 A14 14 0 1 1 16 36 C16 34.1 16.4 32.4 17.2 30.8 L18.8 17.5 L26 23.1 C27.2 22.7 28.6 22.5 30 22.5 Z M21.5 33 L28 35 L23 38 Z M38.5 33 L32 35 L37 38 Z',
  },

  dominoes: {
    id: 'dominoes',
    editionTag: 'Nối Chuỗi Hai Tám Quân Ngà',
    emblemTitle: 'Song Quân Ngà Nút Đỏ Đen',
    motifLabel:
      'Cặp thẻ ngà trắng xếp chéo giao nhau với thanh đồng ngăn đôi và hệ nút chấm truyền thống.',
    svgFile: '/brand/games/dominoes.svg',
    palette: {
      badgeBg: '#1E293B',
      primary: '#334155',
      secondary: '#DC2626',
      surface: '#F1F5F9',
      border: '#CBD5E1',
      ink: '#1E293B',
    },
    shapes: [
      {
        kind: 'rect',
        x: 13,
        y: 16,
        width: 20,
        height: 34,
        rx: 4,
        fill: '#CBD5E1',
        transform: 'rotate(-18 23 33)',
      },
      {
        kind: 'rect',
        x: 15,
        y: 32.2,
        width: 16,
        height: 1.6,
        fill: '#64748B',
        transform: 'rotate(-18 23 33)',
      },
      {
        kind: 'circle',
        cx: 20,
        cy: 23,
        r: 1.8,
        fill: '#334155',
        transform: 'rotate(-18 23 33)',
      },
      {
        kind: 'circle',
        cx: 26,
        cy: 28,
        r: 1.8,
        fill: '#334155',
        transform: 'rotate(-18 23 33)',
      },
      {
        kind: 'rect',
        x: 26,
        y: 13,
        width: 22,
        height: 38,
        rx: 4.5,
        fill: '#FFFFFF',
        transform: 'rotate(12 37 32)',
      },
      {
        kind: 'rect',
        x: 28.5,
        y: 31.1,
        width: 17,
        height: 1.8,
        rx: 0.9,
        fill: '#D97706',
        transform: 'rotate(12 37 32)',
      },
      { kind: 'circle', cx: 31.5, cy: 18.5, r: 1.8, fill: '#DC2626', transform: 'rotate(12 37 32)' },
      { kind: 'circle', cx: 42.5, cy: 18.5, r: 1.8, fill: '#DC2626', transform: 'rotate(12 37 32)' },
      { kind: 'circle', cx: 37, cy: 22.5, r: 1.8, fill: '#DC2626', transform: 'rotate(12 37 32)' },
      { kind: 'circle', cx: 31.5, cy: 26.5, r: 1.8, fill: '#DC2626', transform: 'rotate(12 37 32)' },
      { kind: 'circle', cx: 42.5, cy: 26.5, r: 1.8, fill: '#DC2626', transform: 'rotate(12 37 32)' },
      { kind: 'circle', cx: 31.5, cy: 36.8, r: 1.8, fill: '#0F172A', transform: 'rotate(12 37 32)' },
      { kind: 'circle', cx: 37, cy: 41.2, r: 1.8, fill: '#0F172A', transform: 'rotate(12 37 32)' },
      { kind: 'circle', cx: 42.5, cy: 45.6, r: 1.8, fill: '#0F172A', transform: 'rotate(12 37 32)' },
    ],
    monochromePath:
      'M20 10 H44 A4 4 0 0 1 48 14 V50 A4 4 0 0 1 44 54 H20 A4 4 0 0 1 16 50 V14 A4 4 0 0 1 20 10 Z M19 30.8 H45 V33.2 H19 Z M25.5 16 A2.4 2.4 0 1 0 25.5 20.8 A2.4 2.4 0 1 0 25.5 16 Z M38.5 16 A2.4 2.4 0 1 0 38.5 20.8 A2.4 2.4 0 1 0 38.5 16 Z M32 21.6 A2.4 2.4 0 1 0 32 26.4 A2.4 2.4 0 1 0 32 21.6 Z M25.5 37 A2.4 2.4 0 1 0 25.5 41.8 A2.4 2.4 0 1 0 25.5 37 Z M38.5 43.2 A2.4 2.4 0 1 0 38.5 48 A2.4 2.4 0 1 0 38.5 43.2 Z',
  },

  splendor: {
    id: 'splendor',
    editionTag: 'Thương Gia Đá Quý Phục Hưng',
    emblemTitle: 'Viên Ngọc Giác Cắt Vương Miện',
    motifLabel:
      'Viên ngọc đa diện cắt giác hình học đặt dưới vương miện vàng danh giá của giới Quý tộc.',
    svgFile: '/brand/games/splendor.svg',
    palette: {
      badgeBg: '#581C87',
      primary: '#7E22CE',
      secondary: '#FACC15',
      surface: '#FAF5FF',
      border: '#E9D5FF',
      ink: '#6B21A8',
    },
    shapes: [
      {
        kind: 'polygon',
        points: '23,9 41,9 55,23 55,41 41,55 23,55 9,41 9,23',
        fill: '#7E22CE',
      },
      { kind: 'polygon', points: '22,21 25,13.5 32,18 39,13.5 42,21', fill: '#FACC15' },
      { kind: 'polygon', points: '21,24 27,24 25,31.5 15.5,31.5', fill: '#E9D5FF' },
      { kind: 'polygon', points: '27,24 37,24 39,31.5 25,31.5', fill: '#FFFFFF' },
      { kind: 'polygon', points: '37,24 43,24 48.5,31.5 39,31.5', fill: '#C084FC' },
      { kind: 'polygon', points: '15.5,31.5 25,31.5 32,50.5', fill: '#DDD6FE' },
      { kind: 'polygon', points: '25,31.5 39,31.5 32,50.5', fill: '#F5F3FF' },
      { kind: 'polygon', points: '39,31.5 48.5,31.5 32,50.5', fill: '#A855F7' },
    ],
    monochromePath:
      'M22 20 L25 12 L32 17 L39 12 L42 20 Z M20.5 23.5 H43.5 L51 32 L32 52.5 L13 32 Z M26 26.5 L24 31 H40 L38 26.5 Z M25.5 33.5 L32 47.5 L38.5 33.5 Z',
  },

  catan: {
    id: 'catan',
    editionTag: 'Khai Phá Đảo Mười Chín Lục Giác',
    emblemTitle: 'Tam Lục Giác & Ngôi Làng Đảo',
    motifLabel:
      'Cụm ba ô lục giác Lúa – Rừng – Gạch giữa biển xanh hội tụ tại ngã ba ngôi làng định cư trắng.',
    svgFile: '/brand/games/catan.svg',
    palette: {
      badgeBg: '#0369A1',
      primary: '#15803D',
      secondary: '#EAB308',
      surface: '#F7FEE7',
      border: '#BEF264',
      ink: '#3F6212',
    },
    shapes: [
      {
        kind: 'polygon',
        points: '32,9.5 42.5,15.5 42.5,27 52,32.5 52,44 41.5,50 32,44.5 22.5,50 12,44 12,32.5 21.5,27 21.5,15.5',
        fill: '#FEF3C7',
      },
      {
        kind: 'polygon',
        points: '32,11.5 40.6,16.5 40.6,26.5 32,31.5 23.4,26.5 23.4,16.5',
        fill: '#EAB308',
      },
      {
        kind: 'polygon',
        points: '22.5,28 31.1,33 31.1,43 22.5,48 13.9,43 13.9,33',
        fill: '#16A34A',
      },
      {
        kind: 'polygon',
        points: '41.5,28 50.1,33 50.1,43 41.5,48 32.9,43 32.9,33',
        fill: '#EA580C',
      },
      {
        kind: 'polygon',
        points: '32,24.2 38.8,29.5 38.8,37.8 25.2,37.8 25.2,29.5',
        fill: '#FFFFFF',
      },
      { kind: 'rect', x: 30.2, y: 32.2, width: 3.6, height: 5.6, fill: '#0369A1' },
    ],
    monochromePath:
      'M32 10 L42 15.8 V27.2 L52 33 V44.5 L42 50.3 L32 44.5 L22 50.3 L12 44.5 V33 L22 27.2 V15.8 Z M32 23.5 L24.5 29.5 V38.5 H39.5 V29.5 Z',
  },

  werewolf: {
    id: 'werewolf',
    editionTag: 'Ẩn Vai Lửa Trại Đêm Trăng',
    emblemTitle: 'Sói Hú Trăng Tròn Đêm Thẳm',
    motifLabel:
      'Bóng đầu Sói góc cạnh ngửa cổ dưới vầng trăng tròn vàng rực cùng ánh mắt đỏ ẩn danh trong đêm.',
    svgFile: '/brand/games/werewolf.svg',
    palette: {
      badgeBg: '#1E1B4B',
      primary: '#4338CA',
      secondary: '#FACC15',
      surface: '#EEF2FF',
      border: '#C7D2FE',
      ink: '#3730A3',
    },
    shapes: [
      { kind: 'polygon', points: '15,15 16.5,18 19.5,19.5 16.5,21 15,24 13.5,21 10.5,19.5 13.5,18', fill: '#A5B4FC' },
      { kind: 'polygon', points: '50,39 51.2,41.5 53.7,42.7 51.2,43.9 50,46.4 48.8,43.9 46.3,42.7 48.8,41.5', fill: '#A5B4FC' },
      { kind: 'circle', cx: 36, cy: 25, r: 14.5, fill: '#FDE047' },
      {
        kind: 'path',
        d: 'M13 53 L17 36 L15 25 L22 29 L26 21 L30 27 L41 22 L43 25.5 L36 30.5 L40 32.5 L34 36.5 L37 53 Z',
        fill: '#0F172A',
      },
      { kind: 'polygon', points: '25.8,30 30.8,29 28.6,32.2', fill: '#EF4444' },
    ],
    monochromePath:
      'M36 10.5 A14.5 14.5 0 1 0 36 39.5 A14.5 14.5 0 1 0 36 10.5 Z M13 53 L17 36 L15 25 L22 29 L26 21 L30 27 L41 22 L43 25.5 L36 30.5 L40 32.5 L34 36.5 L37 53 Z',
  },

  codenames: {
    id: 'codenames',
    editionTag: 'Giải Mã Mạng Lưới Điệp Viên',
    emblemTitle: 'Bản Đồ Mật Mã Đỏ Lam',
    motifLabel:
      'Thẻ khóa Đội trưởng chia lưới ô Điệp viên Đỏ, Điệp viên Lam, Dân thường và ô Sát thủ đen định mệnh.',
    svgFile: '/brand/games/codenames.svg',
    palette: {
      badgeBg: '#18181B',
      primary: '#DC2626',
      secondary: '#2563EB',
      surface: '#FEF2F2',
      border: '#FECACA',
      ink: '#991B1B',
    },
    shapes: [
      { kind: 'rect', x: 10, y: 10, width: 44, height: 44, rx: 8, fill: '#27272A' },
      { kind: 'rect', x: 26, y: 10, width: 12, height: 2, rx: 1, fill: '#DC2626' },
      { kind: 'rect', x: 26, y: 52, width: 12, height: 2, rx: 1, fill: '#DC2626' },
      { kind: 'rect', x: 10, y: 26, width: 2, height: 12, rx: 1, fill: '#2563EB' },
      { kind: 'rect', x: 52, y: 26, width: 2, height: 12, rx: 1, fill: '#2563EB' },
      { kind: 'rect', x: 14, y: 14, width: 10, height: 10, rx: 2.5, fill: '#DC2626' },
      { kind: 'rect', x: 27, y: 14, width: 10, height: 10, rx: 2.5, fill: '#2563EB' },
      { kind: 'rect', x: 40, y: 14, width: 10, height: 10, rx: 2.5, fill: '#DC2626' },
      { kind: 'rect', x: 14, y: 27, width: 10, height: 10, rx: 2.5, fill: '#2563EB' },
      { kind: 'rect', x: 27, y: 27, width: 10, height: 10, rx: 2.5, fill: '#DC2626' },
      { kind: 'rect', x: 40, y: 27, width: 10, height: 10, rx: 2.5, fill: '#2563EB' },
      { kind: 'rect', x: 14, y: 40, width: 10, height: 10, rx: 2.5, fill: '#DC2626' },
      { kind: 'rect', x: 27, y: 40, width: 10, height: 10, rx: 2.5, fill: '#E7E5E4' },
      { kind: 'rect', x: 40, y: 40, width: 10, height: 10, rx: 2.5, fill: '#09090B' },
      {
        kind: 'polygon',
        points: '42.4,41.3 45,43.9 47.6,41.3 48.7,42.4 46.1,45 48.7,47.6 47.6,48.7 45,46.1 42.4,48.7 41.3,47.6 43.9,45 41.3,42.4',
        fill: '#FFFFFF',
      },
    ],
    monochromePath:
      'M16 10 H48 A6 6 0 0 1 54 16 V48 A6 6 0 0 1 48 54 H16 A6 6 0 0 1 10 48 V16 A6 6 0 0 1 16 10 Z M15 15 H24 V24 H15 Z M27.5 15 H36.5 V24 H27.5 Z M40 15 H49 V24 H40 Z M15 27.5 H24 V36.5 H15 Z M27.5 27.5 H36.5 V36.5 H27.5 Z M40 27.5 H49 V36.5 H40 Z M15 40 H24 V49 H15 Z M27.5 40 H36.5 V49 H27.5 Z M42 40.8 L44.5 43.3 L47 40.8 L48.2 42 L45.7 44.5 L48.2 47 L47 48.2 L44.5 45.7 L42 48.2 L40.8 47 L43.3 44.5 L40.8 42 Z',
  },

  spyfall: {
    id: 'spyfall',
    editionTag: 'Vấn Đáp Truy Tìm Địa Điểm Mật',
    emblemTitle: 'Điệp Viên Ẩn Danh & Ghim Mật',
    motifLabel:
      'Bóng mũ phớt và kính râm điệp viên ẩn danh nổi bật dưới chùm đèn rọi cùng ghim tọa độ địa điểm bí mật.',
    svgFile: '/brand/games/spyfall.svg',
    palette: {
      badgeBg: '#0F172A',
      primary: '#0891B2',
      secondary: '#38BDF8',
      surface: '#ECFEFF',
      border: '#A5F3FC',
      ink: '#155E75',
    },
    shapes: [
      { kind: 'circle', cx: 32, cy: 33, r: 20, fill: '#164E63' },
      { kind: 'path', d: 'M21 25 L24 15 L32 17 L40 15 L43 25 Z', fill: '#FFFFFF' },
      { kind: 'rect', x: 20.5, y: 23.2, width: 23, height: 2.6, fill: '#06B6D4' },
      { kind: 'rect', x: 13, y: 25.5, width: 38, height: 3.5, rx: 1.75, fill: '#FFFFFF' },
      { kind: 'polygon', points: '18,31.5 30,31.5 28.5,37.8 19.5,37.8', fill: '#38BDF8' },
      { kind: 'polygon', points: '34,31.5 46,31.5 44.5,37.8 35.5,37.8', fill: '#38BDF8' },
      { kind: 'rect', x: 29.5, y: 32.2, width: 5, height: 2, fill: '#FFFFFF' },
      { kind: 'polygon', points: '17.5,41 27,43 32,51.5 37,43 46.5,41 42,52.5 22,52.5', fill: '#FFFFFF' },
      { kind: 'circle', cx: 32, cy: 44.2, r: 2.3, fill: '#FACC15' },
    ],
    monochromePath:
      'M20.5 24 L24 13.5 L32 16 L40 13.5 L43.5 24 Z M12 25.5 H52 A1.8 1.8 0 0 1 52 29 H12 A1.8 1.8 0 0 1 12 25.5 Z M17.5 31.5 H46.5 L44.8 38.5 H35.2 L33.5 34.5 H30.5 L28.8 38.5 H19.2 Z M17 41.5 L27.5 43.5 L32 52 L36.5 43.5 L47 41.5 L42.5 53 H21.5 Z',
  },

  avalon: {
    id: 'avalon',
    editionTag: 'Hiệp Sĩ Trung Thành & Năm Nhiệm Vụ',
    emblemTitle: 'Khiên Bàn Tròn & Thanh Thánh Kiếm',
    motifLabel:
      'Khiên hiệp sĩ Hoàng gia mang vòng tròn danh dự và thanh thánh kiếm xuyên tâm phân định Thiện – Ác.',
    svgFile: '/brand/games/avalon.svg',
    palette: {
      badgeBg: '#312E81',
      primary: '#4F46E5',
      secondary: '#FACC15',
      surface: '#EEF2FF',
      border: '#C7D2FE',
      ink: '#3730A3',
    },
    shapes: [
      {
        kind: 'path',
        d: 'M16 13 H48 V31 C48 42.5 39.5 49.5 32 53.5 C24.5 49.5 16 42.5 16 31 Z',
        fill: '#FACC15',
      },
      {
        kind: 'path',
        d: 'M18.5 15.5 H45.5 V30.8 C45.5 40.8 38.2 47 32 50.6 C25.8 47 18.5 40.8 18.5 30.8 Z',
        fill: '#4338CA',
      },
      {
        kind: 'path',
        d: 'M32 15.5 H45.5 V30.8 C45.5 40.8 38.2 47 32 50.6 Z',
        fill: '#3730A3',
      },
      { kind: 'circle', cx: 32, cy: 32, r: 9.5, fill: '#FACC15' },
      { kind: 'circle', cx: 32, cy: 32, r: 6.8, fill: '#4338CA' },
      { kind: 'circle', cx: 32, cy: 11.5, r: 2.3, fill: '#FACC15' },
      { kind: 'rect', x: 30.8, y: 13, width: 2.4, height: 6, fill: '#FDE047' },
      { kind: 'rect', x: 23.5, y: 18.5, width: 17, height: 2.8, rx: 1.2, fill: '#FACC15' },
      { kind: 'polygon', points: '30.2,21.3 33.8,21.3 33.2,44 32,48 30.8,44', fill: '#FFFFFF' },
    ],
    monochromePath:
      'M15 12.5 H49 V31 C49 43 40 50.2 32 54.5 C24 50.2 15 43 15 31 Z M30 15.5 H34 V19 H40.5 V22.2 H34 V44 L32 48.5 L30 44 V22.2 H23.5 V19 H30 Z M32 23.5 A9 9 0 1 0 32 41.5 A9 9 0 1 0 32 23.5 Z M32 26.5 A6 6 0 1 1 32 38.5 A6 6 0 1 1 32 26.5 Z',
  },
};

function serializeShape(shape: SvgShapeSpec): string {
  const tf = shape.transform ? ` transform="${shape.transform}"` : '';
  switch (shape.kind) {
    case 'rect': {
      const rx = shape.rx !== undefined ? ` rx="${shape.rx}"` : '';
      return `<rect x="${shape.x}" y="${shape.y}" width="${shape.width}" height="${shape.height}"${rx} fill="${shape.fill}"${tf} />`;
    }
    case 'circle':
      return `<circle cx="${shape.cx}" cy="${shape.cy}" r="${shape.r}" fill="${shape.fill}"${tf} />`;
    case 'polygon':
      return `<polygon points="${shape.points}" fill="${shape.fill}"${tf} />`;
    case 'path': {
      const fr = shape.fillRule ? ` fill-rule="${shape.fillRule}" clip-rule="${shape.fillRule}"` : '';
      return `<path d="${shape.d}" fill="${shape.fill}"${fr}${tf} />`;
    }
  }
}

/**
 * Builds a standalone 512x512 flat geometric SVG logo matching Fast Games brand rules
 * (zero <text>, zero gradients, scale(8) over the canonical 64x64 grid).
 */
export function buildStandaloneGameLogoSvg(gameType: GameType): string {
  const spec = GAME_BRAND_REGISTRY[gameType];
  const inner = [
    `    <rect x="4" y="4" width="56" height="56" rx="14" fill="${spec.palette.badgeBg}" />`,
    ...spec.shapes.map((s) => `    ${serializeShape(s)}`),
  ].join('\n');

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
