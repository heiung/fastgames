import type { GameType } from './types';

export const ROOM_ID_REGEX = /^[A-Z]{2}\d{6}$/;

export const GAME_ROOM_PREFIX: Record<GameType, string> = {
  tictactoe: 'TT',
  chess: 'CH',
  xiangqi: 'XQ',
  othello: 'OT',
  oanquan: 'OA',
  connectfour: 'CF',
  go: 'GO',
  battleship: 'BS',
  monopoly: 'MP',
  cangua: 'CN',
  uno: 'UN',
  explodingkittens: 'EK',
  dominoes: 'DM',
  splendor: 'SP',
  catan: 'CT',
  werewolf: 'WW',
  codenames: 'CD',
  spyfall: 'SF',
  avalon: 'AV',
};

export const PREFIX_TO_GAME: Record<string, GameType> = {
  TT: 'tictactoe',
  CH: 'chess',
  XQ: 'xiangqi',
  OT: 'othello',
  OA: 'oanquan',
  CF: 'connectfour',
  GO: 'go',
  BS: 'battleship',
  MP: 'monopoly',
  CN: 'cangua',
  UN: 'uno',
  EK: 'explodingkittens',
  DM: 'dominoes',
  SP: 'splendor',
  CT: 'catan',
  WW: 'werewolf',
  CD: 'codenames',
  SF: 'spyfall',
  AV: 'avalon',
};

export const ALL_ROOM_PREFIXES = Object.keys(PREFIX_TO_GAME);

export function normalizeRoomId(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function isValidRoomId(raw: string): boolean {
  return ROOM_ID_REGEX.test(raw.trim().toUpperCase());
}

export function getGameByRoomId(raw: string): GameType | null {
  const cleaned = normalizeRoomId(raw);
  if (cleaned.length < 2) return null;
  return PREFIX_TO_GAME[cleaned.slice(0, 2)] ?? null;
}

export function isValidRoomIdForGame(raw: string, gameType: GameType): boolean {
  const cleaned = normalizeRoomId(raw);
  return isValidRoomId(cleaned) && cleaned.startsWith(GAME_ROOM_PREFIX[gameType]);
}

export function generateRoomId(gameType?: GameType, existingIds?: Set<string>): string {
  const prefix = gameType ? GAME_ROOM_PREFIX[gameType] : 'TT';
  for (let attempt = 0; attempt < 100; attempt++) {
    const num = Math.floor(Math.random() * 1_000_000)
      .toString()
      .padStart(6, '0');
    const candidate = `${prefix}${num}`;
    if (!existingIds || !existingIds.has(candidate)) {
      return candidate;
    }
  }
  const fallbackNum = (Date.now() % 1_000_000).toString().padStart(6, '0');
  return `${prefix}${fallbackNum}`;
}

export function formatRoomIdHint(raw: string, gameType?: GameType): string {
  const cleaned = normalizeRoomId(raw);
  if (gameType) {
    const prefix = GAME_ROOM_PREFIX[gameType];
    if (!cleaned) return `Định dạng: ${prefix} + 6 chữ số (VD: ${prefix}123456)`;
    if (isValidRoomIdForGame(cleaned, gameType)) return 'Mã phòng hợp lệ';
    return `Mã phòng trò này gồm tiền tố ${prefix} + 6 chữ số (VD: ${prefix}123456)`;
  }
  if (!cleaned) return 'Định dạng: mã trò chơi (2 chữ cái) + 6 chữ số (VD: CH123456, UN123456)';
  if (isValidRoomId(cleaned) && getGameByRoomId(cleaned)) return 'Mã phòng hợp lệ';
  return 'Mã phòng không khớp trò chơi nào — cần 2 chữ mã game + 6 chữ số (VD: CH123456, UN123456)';
}
