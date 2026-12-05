import type { AIDifficulty } from '../types';

export type MonopolySpaceType =
  | 'GO'
  | 'PROPERTY'
  | 'CHEST'
  | 'TAX'
  | 'RAILROAD'
  | 'CHANCE'
  | 'JAIL'
  | 'UTILITY'
  | 'FREE_PARKING'
  | 'GO_TO_JAIL';

export type ColorGroup =
  | 'brown'
  | 'lightblue'
  | 'pink'
  | 'orange'
  | 'red'
  | 'yellow'
  | 'green'
  | 'darkblue';

export const GROUP_HEX: Record<ColorGroup, string> = {
  brown: '#78350F',
  lightblue: '#38BDF8',
  pink: '#EC4899',
  orange: '#F97316',
  red: '#EF4444',
  yellow: '#EAB308',
  green: '#22C55E',
  darkblue: '#2563EB',
};

export interface MonopolySpace {
  index: number;
  name: string;
  type: MonopolySpaceType;
  group?: ColorGroup;
  price?: number;
  houseCost?: number;
  rents?: [number, number, number, number, number, number]; // base, 1h, 2h, 3h, 4h, hotel
  taxAmount?: number;
}

export const MONOPOLY_SPACES: MonopolySpace[] = [
  { index: 0, name: 'Bắt Đầu (GO)', type: 'GO' },
  { index: 1, name: 'Chợ Bến Thành', type: 'PROPERTY', group: 'brown', price: 60, houseCost: 50, rents: [2, 10, 30, 90, 160, 250] },
  { index: 2, name: 'Khí Vận', type: 'CHEST' },
  { index: 3, name: 'Phố Cổ Hội An', type: 'PROPERTY', group: 'brown', price: 60, houseCost: 50, rents: [4, 20, 60, 180, 320, 450] },
  { index: 4, name: 'Thuế Thu Nhập', type: 'TAX', taxAmount: 200 },
  { index: 5, name: 'Ga Hà Nội', type: 'RAILROAD', price: 200 },
  { index: 6, name: 'Vịnh Hạ Long', type: 'PROPERTY', group: 'lightblue', price: 100, houseCost: 50, rents: [6, 30, 90, 270, 400, 550] },
  { index: 7, name: 'Cơ Hội', type: 'CHANCE' },
  { index: 8, name: 'Đảo Phú Quốc', type: 'PROPERTY', group: 'lightblue', price: 100, houseCost: 50, rents: [6, 30, 90, 270, 400, 550] },
  { index: 9, name: 'Cầu Rồng Đà Nẵng', type: 'PROPERTY', group: 'lightblue', price: 120, houseCost: 50, rents: [8, 40, 100, 300, 450, 600] },
  { index: 10, name: 'Nhà Tù / Thăm Tù', type: 'JAIL' },
  { index: 11, name: 'Đà Lạt Mộng Mơ', type: 'PROPERTY', group: 'pink', price: 140, houseCost: 100, rents: [10, 50, 150, 450, 625, 750] },
  { index: 12, name: 'Nhà Máy Điện', type: 'UTILITY', price: 150 },
  { index: 13, name: 'Nha Trang Biển Gọi', type: 'PROPERTY', group: 'pink', price: 140, houseCost: 100, rents: [10, 50, 150, 450, 625, 750] },
  { index: 14, name: 'Sa Pa Mờ Sương', type: 'PROPERTY', group: 'pink', price: 160, houseCost: 100, rents: [12, 60, 180, 500, 700, 900] },
  { index: 15, name: 'Ga Đà Nẵng', type: 'RAILROAD', price: 200 },
  { index: 16, name: 'Cố Đô Huế', type: 'PROPERTY', group: 'orange', price: 180, houseCost: 100, rents: [14, 70, 200, 550, 750, 950] },
  { index: 17, name: 'Khí Vận', type: 'CHEST' },
  { index: 18, name: 'Bà Nà Hills', type: 'PROPERTY', group: 'orange', price: 180, houseCost: 100, rents: [14, 70, 200, 550, 750, 950] },
  { index: 19, name: 'Mũi Né Đồi Cát', type: 'PROPERTY', group: 'orange', price: 200, houseCost: 100, rents: [16, 80, 220, 600, 800, 1000] },
  { index: 20, name: 'Bãi Đỗ Xe Miễn Phí', type: 'FREE_PARKING' },
  { index: 21, name: 'Hồ Hoàn Kiếm', type: 'PROPERTY', group: 'red', price: 220, houseCost: 150, rents: [18, 90, 250, 700, 875, 1050] },
  { index: 22, name: 'Cơ Hội', type: 'CHANCE' },
  { index: 23, name: 'Tràng An Ninh Bình', type: 'PROPERTY', group: 'red', price: 220, houseCost: 150, rents: [18, 90, 250, 700, 875, 1050] },
  { index: 24, name: 'Phong Nha Kẻ Bàng', type: 'PROPERTY', group: 'red', price: 240, houseCost: 150, rents: [20, 100, 300, 750, 925, 1100] },
  { index: 25, name: 'Ga Sài Gòn', type: 'RAILROAD', price: 200 },
  { index: 26, name: 'Phố Đi Bộ Nguyễn Huệ', type: 'PROPERTY', group: 'yellow', price: 260, houseCost: 150, rents: [22, 110, 330, 800, 975, 1150] },
  { index: 27, name: 'Nhà Hát Lớn', type: 'PROPERTY', group: 'yellow', price: 260, houseCost: 150, rents: [22, 110, 330, 800, 975, 1150] },
  { index: 28, name: 'Công Ty Cấp Nước', type: 'UTILITY', price: 150 },
  { index: 29, name: 'Hồ Tây Hà Nội', type: 'PROPERTY', group: 'yellow', price: 280, houseCost: 150, rents: [24, 120, 360, 850, 1025, 1200] },
  { index: 30, name: 'Vào Tù!', type: 'GO_TO_JAIL' },
  { index: 31, name: 'Cầu Vàng', type: 'PROPERTY', group: 'green', price: 300, houseCost: 200, rents: [26, 130, 390, 900, 1100, 1275] },
  { index: 32, name: 'Côn Đảo', type: 'PROPERTY', group: 'green', price: 300, houseCost: 200, rents: [26, 130, 390, 900, 1100, 1275] },
  { index: 33, name: 'Khí Vận', type: 'CHEST' },
  { index: 34, name: 'Bán Đảo Sơn Trà', type: 'PROPERTY', group: 'green', price: 320, houseCost: 200, rents: [28, 150, 450, 1000, 1200, 1400] },
  { index: 35, name: 'Ga Sân Bay Tân Sơn Nhất', type: 'RAILROAD', price: 200 },
  { index: 36, name: 'Cơ Hội', type: 'CHANCE' },
  { index: 37, name: 'Landmark 81', type: 'PROPERTY', group: 'darkblue', price: 350, houseCost: 200, rents: [35, 175, 500, 1100, 1300, 1500] },
  { index: 38, name: 'Thuế Xa Xỉ', type: 'TAX', taxAmount: 100 },
  { index: 39, name: 'Quảng Trường Ba Đình', type: 'PROPERTY', group: 'darkblue', price: 400, houseCost: 200, rents: [50, 200, 600, 1400, 1700, 2000] },
];

export interface MonopolyCard {
  id: string;
  deck: 'CHANCE' | 'CHEST';
  title: string;
  description: string;
  effect:
    | { kind: 'CASH'; amount: number }
    | { kind: 'MOVE_TO'; target: number; passGoBonus: boolean }
    | { kind: 'GO_TO_JAIL' }
    | { kind: 'JAIL_FREE' }
    | { kind: 'MOVE_BACK'; steps: number }
    | { kind: 'REPAIRS'; perHouse: number; perHotel: number }
    | { kind: 'COLLECT_FROM_ALL'; amount: number };
}

const CHANCE_CARDS: MonopolyCard[] = [
  { id: 'c1', deck: 'CHANCE', title: 'Tiến về Bắt Đầu', description: 'Di chuyển thẳng đến ô GO và nhận $200.', effect: { kind: 'MOVE_TO', target: 0, passGoBonus: true } },
  { id: 'c2', deck: 'CHANCE', title: 'Đầu tư Landmark 81', description: 'Di chuyển đến Landmark 81.', effect: { kind: 'MOVE_TO', target: 37, passGoBonus: true } },
  { id: 'c3', deck: 'CHANCE', title: 'Du lịch Cố Đô Huế', description: 'Tiến đến Cố Đô Huế (nhận $200 nếu đi qua GO).', effect: { kind: 'MOVE_TO', target: 16, passGoBonus: true } },
  { id: 'c4', deck: 'CHANCE', title: 'Cổ tức ngân hàng', description: 'Ngân hàng trả cổ tức cho bạn $50.', effect: { kind: 'CASH', amount: 50 } },
  { id: 'c5', deck: 'CHANCE', title: 'Thẻ Ra Tù Miễn Phí', description: 'Giữ thẻ này để thoát tù miễn phí khi cần.', effect: { kind: 'JAIL_FREE' } },
  { id: 'c6', deck: 'CHANCE', title: 'Lùi 3 bước', description: 'Đường tắc, lùi lại 3 ô.', effect: { kind: 'MOVE_BACK', steps: 3 } },
  { id: 'c7', deck: 'CHANCE', title: 'Vi phạm giao thông', description: 'Đi thẳng vào Tù, không qua ô GO.', effect: { kind: 'GO_TO_JAIL' } },
  { id: 'c8', deck: 'CHANCE', title: 'Bảo trì bất động sản', description: 'Trả $25 mỗi Nhà và $100 mỗi Khách sạn.', effect: { kind: 'REPAIRS', perHouse: 25, perHotel: 100 } },
  { id: 'c9', deck: 'CHANCE', title: 'Trúng giải thưởng', description: 'Nhận $150 tiền thưởng sáng tạo.', effect: { kind: 'CASH', amount: 150 } },
  { id: 'c10', deck: 'CHANCE', title: 'Phí cầu đường', description: 'Nộp $15 phí đường bộ.', effect: { kind: 'CASH', amount: -15 } },
];

const CHEST_CARDS: MonopolyCard[] = [
  { id: 'k1', deck: 'CHEST', title: 'Về ô Bắt Đầu', description: 'Tiến thẳng đến GO, nhận $200.', effect: { kind: 'MOVE_TO', target: 0, passGoBonus: true } },
  { id: 'k2', deck: 'CHEST', title: 'Lỗi hệ thống ngân hàng', description: 'Có lợi cho bạn — Nhận $200.', effect: { kind: 'CASH', amount: 200 } },
  { id: 'k3', deck: 'CHEST', title: 'Viện phí', description: 'Thanh toán $50 phí khám sức khỏe.', effect: { kind: 'CASH', amount: -50 } },
  { id: 'k4', deck: 'CHEST', title: 'Bán cổ phiếu thành công', description: 'Thu lời $50.', effect: { kind: 'CASH', amount: 50 } },
  { id: 'k5', deck: 'CHEST', title: 'Thẻ Ra Tù Miễn Phí', description: 'Có thể dùng để ra tù ngay lập tức.', effect: { kind: 'JAIL_FREE' } },
  { id: 'k6', deck: 'CHEST', title: 'Lệnh triệu tập', description: 'Vào Tù ngay lập tức, không nhận $200.', effect: { kind: 'GO_TO_JAIL' } },
  { id: 'k7', deck: 'CHEST', title: 'Quà sinh nhật', description: 'Mỗi người chơi khác tặng bạn $20.', effect: { kind: 'COLLECT_FROM_ALL', amount: 20 } },
  { id: 'k8', deck: 'CHEST', title: 'Hoàn thuế thu nhập', description: 'Nhận lại $100 tiền hoàn thuế.', effect: { kind: 'CASH', amount: 100 } },
  { id: 'k9', deck: 'CHEST', title: 'Bảo hiểm nhân thọ đáo hạn', description: 'Nhận $100.', effect: { kind: 'CASH', amount: 100 } },
  { id: 'k10', deck: 'CHEST', title: 'Tu sửa đường phố', description: 'Đóng $40 mỗi Nhà và $115 mỗi Khách sạn.', effect: { kind: 'REPAIRS', perHouse: 40, perHotel: 115 } },
];

export interface MonopolyPlayer {
  seatIndex: number;
  name: string;
  color: string;
  cash: number;
  position: number;
  inJail: boolean;
  jailTurns: number;
  jailFreeCards: number;
  bankrupt: boolean;
}

export interface PropertyState {
  ownerSeat: number | null;
  houses: number; // 0..4 houses, 5 = hotel
  mortgaged: boolean;
}

export type MonopolyTurnPhase =
  | 'PRE_ROLL'
  | 'BUY_DECISION'
  | 'DEBT_RESOLUTION'
  | 'END_TURN_READY'
  | 'GAME_OVER';

export interface MonopolyGameState {
  players: MonopolyPlayer[];
  properties: Record<number, PropertyState>;
  currentSeat: number;
  turnPhase: MonopolyTurnPhase;
  dice: [number, number];
  consecutiveDoubles: number;
  hasExtraTurn: boolean;
  pendingDebt: {
    amount: number;
    creditorSeat: number | null;
    creditorAmount?: number;
    reason: string;
  } | null;
  lastCard: MonopolyCard | null;
  lastActionText: string;
  logs: string[];
  winnerSeat: number | null;
  chanceIndex: number;
  chestIndex: number;
  rollCount: number;
  actionCount: number;
}

export const MONOPOLY_PLAYER_COLORS = ['#EF4444', '#3B82F6', '#22C55E', '#F59E0B'];

export function createMonopolyState(
  seats: { seatIndex: number; name: string; color?: string }[]
): MonopolyGameState {
  const players: MonopolyPlayer[] = seats.map((s, idx) => ({
    seatIndex: s.seatIndex,
    name: s.name,
    color: s.color ?? MONOPOLY_PLAYER_COLORS[idx % 4],
    cash: 1500,
    position: 0,
    inJail: false,
    jailTurns: 0,
    jailFreeCards: 0,
    bankrupt: false,
  }));

  const properties: Record<number, PropertyState> = {};
  for (const sp of MONOPOLY_SPACES) {
    if (sp.type === 'PROPERTY' || sp.type === 'RAILROAD' || sp.type === 'UTILITY') {
      properties[sp.index] = { ownerSeat: null, houses: 0, mortgaged: false };
    }
  }

  return {
    players,
    properties,
    currentSeat: players[0]?.seatIndex ?? 0,
    turnPhase: 'PRE_ROLL',
    dice: [1, 1],
    consecutiveDoubles: 0,
    hasExtraTurn: false,
    pendingDebt: null,
    lastCard: null,
    lastActionText: 'Bắt đầu ván Cờ Tỷ Phú! Mỗi người chơi nhận $1,500.',
    logs: ['Ván Cờ Tỷ Phú 3D đã bắt đầu. Mỗi người khởi đầu với $1,500.'],
    winnerSeat: null,
    chanceIndex: 0,
    chestIndex: 0,
    rollCount: 0,
    actionCount: 0,
  };
}

function pushLog(logs: string[], entry: string): string[] {
  return [entry, ...logs].slice(0, 30);
}

export function ownsFullColorGroup(
  properties: Record<number, PropertyState>,
  seatIndex: number,
  group: ColorGroup
): boolean {
  const groupSpaces = MONOPOLY_SPACES.filter((s) => s.group === group);
  return groupSpaces.every(
    (s) => properties[s.index]?.ownerSeat === seatIndex && !properties[s.index]?.mortgaged
  );
}

export function getGroupSpaces(group: ColorGroup): MonopolySpace[] {
  return MONOPOLY_SPACES.filter((s) => s.group === group);
}

export function canBuildHouseOn(
  state: MonopolyGameState,
  seatIndex: number,
  spaceIndex: number
): boolean {
  const space = MONOPOLY_SPACES[spaceIndex];
  const prop = state.properties[spaceIndex];
  const player = state.players.find((p) => p.seatIndex === seatIndex);
  if (!space || !prop || !player || player.bankrupt) return false;
  if (space.type !== 'PROPERTY' || !space.group || !space.houseCost) return false;
  if (prop.ownerSeat !== seatIndex || prop.mortgaged) return false;
  if (prop.houses >= 5) return false;
  if (player.cash < space.houseCost) return false;

  const groupSpaces = getGroupSpaces(space.group);
  if (!groupSpaces.every((s) => state.properties[s.index]?.ownerSeat === seatIndex && !state.properties[s.index]?.mortgaged)) {
    return false;
  }
  const minHouses = Math.min(...groupSpaces.map((s) => state.properties[s.index].houses));
  return prop.houses === minHouses;
}

export function canSellHouseOn(
  state: MonopolyGameState,
  seatIndex: number,
  spaceIndex: number
): boolean {
  const space = MONOPOLY_SPACES[spaceIndex];
  const prop = state.properties[spaceIndex];
  if (!space || !prop || space.type !== 'PROPERTY' || !space.group) return false;
  if (prop.ownerSeat !== seatIndex || prop.houses <= 0) return false;
  const groupSpaces = getGroupSpaces(space.group);
  const maxHouses = Math.max(...groupSpaces.map((s) => state.properties[s.index].houses));
  return prop.houses === maxHouses;
}

export function calculateRent(
  state: MonopolyGameState,
  spaceIndex: number,
  diceSum: number
): number {
  const space = MONOPOLY_SPACES[spaceIndex];
  const prop = state.properties[spaceIndex];
  if (!space || !prop || prop.ownerSeat === null || prop.mortgaged) return 0;

  if (space.type === 'PROPERTY' && space.rents && space.group) {
    if (prop.houses === 0) {
      const base = space.rents[0];
      return ownsFullColorGroup(state.properties, prop.ownerSeat, space.group) ? base * 2 : base;
    }
    return space.rents[prop.houses] ?? space.rents[0];
  }

  if (space.type === 'RAILROAD') {
    const ownedCount = MONOPOLY_SPACES.filter(
      (s) => s.type === 'RAILROAD' && state.properties[s.index]?.ownerSeat === prop.ownerSeat && !state.properties[s.index]?.mortgaged
    ).length;
    return 25 * Math.pow(2, Math.max(0, ownedCount - 1));
  }

  if (space.type === 'UTILITY') {
    const ownedCount = MONOPOLY_SPACES.filter(
      (s) => s.type === 'UTILITY' && state.properties[s.index]?.ownerSeat === prop.ownerSeat && !state.properties[s.index]?.mortgaged
    ).length;
    return diceSum * (ownedCount >= 2 ? 10 : 4);
  }

  return 0;
}

function getNextActiveSeat(players: MonopolyPlayer[], currentSeat: number): number {
  const idx = players.findIndex((p) => p.seatIndex === currentSeat);
  for (let offset = 1; offset <= players.length; offset++) {
    const candidate = players[(idx + offset) % players.length];
    if (!candidate.bankrupt) return candidate.seatIndex;
  }
  return currentSeat;
}

function checkWinner(state: MonopolyGameState): MonopolyGameState {
  const alive = state.players.filter((p) => !p.bankrupt);
  if (alive.length === 1) {
    return {
      ...state,
      turnPhase: 'GAME_OVER',
      winnerSeat: alive[0].seatIndex,
      lastActionText: `${alive[0].name} chiến thắng chung cuộc!`,
      logs: pushLog(state.logs, `${alive[0].name} là tỷ phú cuối cùng và giành chiến thắng!`),
    };
  }
  return state;
}

function chargeOrDebt(
  state: MonopolyGameState,
  debtorSeat: number,
  amount: number,
  creditorSeat: number | null,
  reason: string,
  creditorAmount?: number
): MonopolyGameState {
  const players = state.players.map((p) => ({ ...p }));
  const debtor = players.find((p) => p.seatIndex === debtorSeat)!;

  if (debtor.cash >= amount) {
    debtor.cash -= amount;
    if (creditorSeat !== null) {
      const creditor = players.find((p) => p.seatIndex === creditorSeat);
      if (creditor && !creditor.bankrupt) {
        creditor.cash += creditorAmount ?? amount;
      }
    }
    return {
      ...state,
      players,
      pendingDebt: null,
      turnPhase: 'END_TURN_READY',
      lastActionText: `${debtor.name} thanh toán $${amount} (${reason}).`,
      logs: pushLog(state.logs, `${debtor.name} trả $${amount} — ${reason}.`),
    };
  }

  const pendingDebt =
    creditorAmount !== undefined
      ? { amount, creditorSeat, creditorAmount, reason }
      : { amount, creditorSeat, reason };

  return {
    ...state,
    players,
    pendingDebt,
    turnPhase: 'DEBT_RESOLUTION',
    lastActionText: `${debtor.name} thiếu tiền ($${debtor.cash} < $${amount})! Cần bán nhà/thế chấp hoặc phá sản.`,
    logs: pushLog(state.logs, `${debtor.name} nợ $${amount} (${reason}) và cần xoay vốn.`),
  };
}

function sendPlayerToJail(state: MonopolyGameState, seatIndex: number, reason: string): MonopolyGameState {
  const players = state.players.map((p) =>
    p.seatIndex === seatIndex ? { ...p, position: 10, inJail: true, jailTurns: 0 } : { ...p }
  );
  const p = players.find((pl) => pl.seatIndex === seatIndex)!;
  return {
    ...state,
    players,
    hasExtraTurn: false,
    consecutiveDoubles: 0,
    turnPhase: 'END_TURN_READY',
    lastActionText: `${p.name} bị đưa vào Tù (${reason})!`,
    logs: pushLog(state.logs, `${p.name} vào Tù: ${reason}.`),
  };
}

function resolveLanding(
  state: MonopolyGameState,
  seatIndex: number,
  diceSum: number
): MonopolyGameState {
  const player = state.players.find((p) => p.seatIndex === seatIndex)!;
  const space = MONOPOLY_SPACES[player.position];

  if (space.type === 'GO' || space.type === 'JAIL' || space.type === 'FREE_PARKING') {
    return {
      ...state,
      turnPhase: 'END_TURN_READY',
      lastActionText: `${player.name} dừng tại ${space.name}.`,
      logs: pushLog(state.logs, `${player.name} đến ${space.name}.`),
    };
  }

  if (space.type === 'GO_TO_JAIL') {
    return sendPlayerToJail(state, seatIndex, 'đáp vào ô Vào Tù');
  }

  if (space.type === 'TAX') {
    const tax = space.taxAmount ?? 100;
    return chargeOrDebt(state, seatIndex, tax, null, space.name);
  }

  if (space.type === 'CHANCE' || space.type === 'CHEST') {
    const isChance = space.type === 'CHANCE';
    const deck = isChance ? CHANCE_CARDS : CHEST_CARDS;
    const idx = isChance ? state.chanceIndex : state.chestIndex;
    const card = deck[idx % deck.length];

    let next: MonopolyGameState = {
      ...state,
      lastCard: card,
      chanceIndex: isChance ? idx + 1 : state.chanceIndex,
      chestIndex: !isChance ? idx + 1 : state.chestIndex,
      logs: pushLog(state.logs, `${player.name} rút thẻ ${isChance ? 'Cơ Hội' : 'Khí Vận'}: "${card.title}".`),
    };

    const eff = card.effect;
    if (eff.kind === 'CASH') {
      if (eff.amount >= 0) {
        next = {
          ...next,
          players: next.players.map((p) =>
            p.seatIndex === seatIndex ? { ...p, cash: p.cash + eff.amount } : p
          ),
          turnPhase: 'END_TURN_READY',
          lastActionText: `${card.title}: +$${eff.amount}`,
        };
      } else {
        next = chargeOrDebt(next, seatIndex, Math.abs(eff.amount), null, card.title);
      }
      return next;
    }

    if (eff.kind === 'JAIL_FREE') {
      return {
        ...next,
        players: next.players.map((p) =>
          p.seatIndex === seatIndex ? { ...p, jailFreeCards: p.jailFreeCards + 1 } : p
        ),
        turnPhase: 'END_TURN_READY',
        lastActionText: `${player.name} nhận 1 Thẻ Ra Tù Miễn Phí!`,
      };
    }

    if (eff.kind === 'GO_TO_JAIL') {
      return sendPlayerToJail(next, seatIndex, card.title);
    }

    if (eff.kind === 'COLLECT_FROM_ALL') {
      let total = 0;
      const updated = next.players.map((p) => {
        if (p.seatIndex === seatIndex || p.bankrupt) return { ...p };
        const paid = Math.min(p.cash, eff.amount);
        total += paid;
        return { ...p, cash: p.cash - paid };
      });
      const finalPlayers = updated.map((p) =>
        p.seatIndex === seatIndex ? { ...p, cash: p.cash + total } : p
      );
      return {
        ...next,
        players: finalPlayers,
        turnPhase: 'END_TURN_READY',
        lastActionText: `${player.name} thu $${total} từ mọi người (${card.title}).`,
      };
    }

    if (eff.kind === 'REPAIRS') {
      let totalCost = 0;
      for (const prop of Object.values(next.properties)) {
        if (prop.ownerSeat === seatIndex && prop.houses > 0) {
          if (prop.houses === 5) totalCost += eff.perHotel;
          else totalCost += prop.houses * eff.perHouse;
        }
      }
      if (totalCost === 0) {
        return {
          ...next,
          turnPhase: 'END_TURN_READY',
          lastActionText: `${card.title}: Không có nhà nên không mất phí.`,
        };
      }
      return chargeOrDebt(next, seatIndex, totalCost, null, card.title);
    }

    if (eff.kind === 'MOVE_TO') {
      const oldPos = player.position;
      const passedGo = eff.passGoBonus && eff.target <= oldPos && eff.target !== oldPos;
      next = {
        ...next,
        players: next.players.map((p) =>
          p.seatIndex === seatIndex
            ? { ...p, position: eff.target, cash: p.cash + (passedGo ? 200 : 0) }
            : p
        ),
      };
      return resolveLanding(next, seatIndex, diceSum);
    }

    if (eff.kind === 'MOVE_BACK') {
      const newPos = (player.position - eff.steps + 40) % 40;
      next = {
        ...next,
        players: next.players.map((p) =>
          p.seatIndex === seatIndex ? { ...p, position: newPos } : p
        ),
      };
      return resolveLanding(next, seatIndex, diceSum);
    }
  }

  // Buyable space: PROPERTY, RAILROAD, UTILITY
  const prop = state.properties[space.index];
  if (!prop) {
    return { ...state, turnPhase: 'END_TURN_READY' };
  }

  if (prop.ownerSeat === null) {
    return {
      ...state,
      turnPhase: 'BUY_DECISION',
      lastActionText: `${player.name} đáp vào ${space.name} (Giá $${space.price}). Có thể Mua hoặc Bỏ qua.`,
      logs: pushLog(state.logs, `${player.name} đến đất trống ${space.name} ($${space.price}).`),
    };
  }

  if (prop.ownerSeat === seatIndex) {
    return {
      ...state,
      turnPhase: 'END_TURN_READY',
      lastActionText: `${player.name} ghé thăm tài sản của mình (${space.name}).`,
    };
  }

  if (prop.mortgaged) {
    return {
      ...state,
      turnPhase: 'END_TURN_READY',
      lastActionText: `${space.name} đang thế chấp — miễn tiền thuê.`,
    };
  }

  const rent = calculateRent(state, space.index, diceSum);
  const owner = state.players.find((p) => p.seatIndex === prop.ownerSeat);
  return chargeOrDebt(
    state,
    seatIndex,
    rent,
    prop.ownerSeat,
    `tiền thuê ${space.name} của ${owner?.name ?? 'đối thủ'}`
  );
}

export type MonopolyAction =
  | { type: 'ROLL_DICE'; forcedDice?: [number, number] }
  | { type: 'PAY_JAIL_FINE' }
  | { type: 'USE_JAIL_CARD' }
  | { type: 'BUY_PROPERTY' }
  | { type: 'SKIP_BUY' }
  | { type: 'BUILD_HOUSE'; spaceIndex: number }
  | { type: 'SELL_HOUSE'; spaceIndex: number }
  | { type: 'MORTGAGE'; spaceIndex: number }
  | { type: 'UNMORTGAGE'; spaceIndex: number }
  | { type: 'PAY_DEBT' }
  | { type: 'DECLARE_BANKRUPTCY' }
  | { type: 'END_TURN' };

export function applyMonopolyAction(
  state: MonopolyGameState,
  seatIndex: number,
  action: MonopolyAction
): { state: MonopolyGameState; error?: string } {
  const result = applyMonopolyActionInner(state, seatIndex, action);
  if (result.error) return result;
  return {
    state: {
      ...result.state,
      rollCount:
        action.type === 'ROLL_DICE'
          ? (state.rollCount ?? 0) + 1
          : (state.rollCount ?? 0),
      actionCount: (state.actionCount ?? 0) + 1,
    },
  };
}

function applyMonopolyActionInner(
  state: MonopolyGameState,
  seatIndex: number,
  action: MonopolyAction
): { state: MonopolyGameState; error?: string } {
  if (state.turnPhase === 'GAME_OVER') {
    return { state, error: 'Ván đấu đã kết thúc.' };
  }
  if (state.currentSeat !== seatIndex) {
    return { state, error: 'Chưa đến lượt của bạn.' };
  }

  const player = state.players.find((p) => p.seatIndex === seatIndex);
  if (!player || player.bankrupt) {
    return { state, error: 'Người chơi không hợp lệ.' };
  }

  if (action.type === 'PAY_JAIL_FINE') {
    if (state.turnPhase !== 'PRE_ROLL' || !player.inJail) {
      return { state, error: 'Không ở trạng thái nộp phạt ra tù.' };
    }
    if (player.cash < 50) return { state, error: 'Không đủ $50 để nộp phạt.' };
    const players = state.players.map((p) =>
      p.seatIndex === seatIndex ? { ...p, cash: p.cash - 50, inJail: false, jailTurns: 0 } : p
    );
    return {
      state: {
        ...state,
        players,
        lastActionText: `${player.name} trả $50 để ra Tù. Hãy tung xúc xắc!`,
        logs: pushLog(state.logs, `${player.name} nộp $50 ra Tù.`),
      },
    };
  }

  if (action.type === 'USE_JAIL_CARD') {
    if (state.turnPhase !== 'PRE_ROLL' || !player.inJail || player.jailFreeCards <= 0) {
      return { state, error: 'Không có Thẻ Ra Tù Miễn Phí.' };
    }
    const players = state.players.map((p) =>
      p.seatIndex === seatIndex
        ? { ...p, inJail: false, jailTurns: 0, jailFreeCards: p.jailFreeCards - 1 }
        : p
    );
    return {
      state: {
        ...state,
        players,
        lastActionText: `${player.name} dùng Thẻ Ra Tù Miễn Phí!`,
        logs: pushLog(state.logs, `${player.name} dùng Thẻ Ra Tù Miễn Phí.`),
      },
    };
  }

  if (action.type === 'ROLL_DICE') {
    if (state.turnPhase !== 'PRE_ROLL') {
      return { state, error: 'Không thể tung xúc xắc lúc này.' };
    }
    const d1 = action.forcedDice?.[0] ?? Math.floor(Math.random() * 6) + 1;
    const d2 = action.forcedDice?.[1] ?? Math.floor(Math.random() * 6) + 1;
    const isDouble = d1 === d2;
    const sum = d1 + d2;

    if (player.inJail) {
      if (isDouble) {
        const newPos = (player.position + sum) % 40;
        const players = state.players.map((p) =>
          p.seatIndex === seatIndex
            ? { ...p, inJail: false, jailTurns: 0, position: newPos }
            : p
        );
        const movedState: MonopolyGameState = {
          ...state,
          players,
          dice: [d1, d2],
          hasExtraTurn: false,
          consecutiveDoubles: 0,
          lastCard: null,
          logs: pushLog(state.logs, `${player.name} tung đôi [${d1}-${d2}] thoát Tù và tiến ${sum} bước!`),
        };
        return { state: resolveLanding(movedState, seatIndex, sum) };
      }

      const nextJailTurns = player.jailTurns + 1;
      if (nextJailTurns >= 3) {
        // Official Hasbro 3rd turn in Jail rule: mandatory $50 fine to Bank + move by rolled dice
        const newPos = (player.position + sum) % 40;
        if (player.cash >= 50) {
          const players = state.players.map((p) =>
            p.seatIndex === seatIndex
              ? { ...p, inJail: false, jailTurns: 0, cash: p.cash - 50, position: newPos }
              : p
          );
          const movedState: MonopolyGameState = {
            ...state,
            players,
            dice: [d1, d2],
            hasExtraTurn: false,
            lastCard: null,
            logs: pushLog(state.logs, `${player.name} hết 3 lượt tù, đóng $50 và đi ${sum} bước.`),
          };
          return { state: resolveLanding(movedState, seatIndex, sum) };
        }

        // Cash < $50: move out of Jail, resolve space, and enforce full $50 fine (never discounted)
        const players = state.players.map((p) =>
          p.seatIndex === seatIndex
            ? { ...p, inJail: false, jailTurns: 0, position: newPos }
            : p
        );
        const movedState: MonopolyGameState = {
          ...state,
          players,
          dice: [d1, d2],
          hasExtraTurn: false,
          lastCard: null,
          logs: pushLog(
            state.logs,
            `${player.name} hết 3 lượt tù, đi ${sum} bước và cần thanh toán $50 tiền phạt ra Tù.`
          ),
        };
        const landed = resolveLanding(movedState, seatIndex, sum);
        const landedPlayer = landed.players.find((p) => p.seatIndex === seatIndex)!;

        if (landed.turnPhase === 'DEBT_RESOLUTION' && landed.pendingDebt) {
          const prevDebt = landed.pendingDebt;
          const mergedDebt =
            prevDebt.creditorSeat !== null
              ? {
                  amount: prevDebt.amount + 50,
                  creditorSeat: prevDebt.creditorSeat,
                  creditorAmount: prevDebt.creditorAmount ?? prevDebt.amount,
                  reason: `${prevDebt.reason} + $50 phạt ra Tù lượt 3`,
                }
              : {
                  amount: prevDebt.amount + 50,
                  creditorSeat: null,
                  reason: `${prevDebt.reason} + $50 phạt ra Tù lượt 3`,
                };
          return {
            state: {
              ...landed,
              pendingDebt: mergedDebt,
              lastActionText: `${landedPlayer.name} thiếu tiền ($${landedPlayer.cash} < $${mergedDebt.amount})! Cần bán nhà/thế chấp hoặc phá sản.`,
            },
          };
        }

        if (landedPlayer.cash >= 50) {
          return {
            state: {
              ...landed,
              players: landed.players.map((p) =>
                p.seatIndex === seatIndex ? { ...p, cash: p.cash - 50 } : p
              ),
              logs: pushLog(landed.logs, `${landedPlayer.name} đóng đủ $50 tiền phạt ra Tù lượt 3.`),
            },
          };
        }

        return {
          state: chargeOrDebt(
            landed,
            seatIndex,
            50,
            null,
            'tiền phạt bắt buộc ra Tù lượt thứ 3'
          ),
        };
      }

      const players = state.players.map((p) =>
        p.seatIndex === seatIndex ? { ...p, jailTurns: nextJailTurns } : p
      );
      return {
        state: {
          ...state,
          players,
          dice: [d1, d2],
          hasExtraTurn: false,
          turnPhase: 'END_TURN_READY',
          lastCard: null,
          lastActionText: `${player.name} tung [${d1}-${d2}], chưa ra Tù (lượt ${nextJailTurns}/3).`,
          logs: pushLog(state.logs, `${player.name} tung [${d1}-${d2}], tiếp tục ở Tù (${nextJailTurns}/3).`),
        },
      };
    }

    const nextDoubles = isDouble ? state.consecutiveDoubles + 1 : 0;
    if (nextDoubles >= 3) {
      return {
        state: sendPlayerToJail(
          { ...state, dice: [d1, d2], lastCard: null },
          seatIndex,
          'tung đôi 3 lần liên tiếp'
        ),
      };
    }

    const rawPos = player.position + sum;
    const passedGo = rawPos >= 40;
    const newPos = rawPos % 40;
    const players = state.players.map((p) =>
      p.seatIndex === seatIndex
        ? { ...p, position: newPos, cash: p.cash + (passedGo ? 200 : 0) }
        : p
    );

    const movedState: MonopolyGameState = {
      ...state,
      players,
      dice: [d1, d2],
      consecutiveDoubles: nextDoubles,
      hasExtraTurn: isDouble,
      lastCard: null,
      logs: pushLog(
        state.logs,
        `${player.name} tung [${d1}-${d2}] (${sum} bước)${passedGo ? ' +$200 qua GO' : ''}.`
      ),
    };

    return { state: resolveLanding(movedState, seatIndex, sum) };
  }

  if (action.type === 'BUY_PROPERTY') {
    if (state.turnPhase !== 'BUY_DECISION') {
      return { state, error: 'Không có ô đất chờ mua.' };
    }
    const space = MONOPOLY_SPACES[player.position];
    const prop = state.properties[space.index];
    const price = space.price ?? 0;
    if (!prop || prop.ownerSeat !== null) return { state, error: 'Ô đất đã có chủ.' };
    if (player.cash < price) return { state, error: `Không đủ tiền ($${price}).` };

    return {
      state: {
        ...state,
        players: state.players.map((p) =>
          p.seatIndex === seatIndex ? { ...p, cash: p.cash - price } : p
        ),
        properties: {
          ...state.properties,
          [space.index]: { ownerSeat: seatIndex, houses: 0, mortgaged: false },
        },
        turnPhase: 'END_TURN_READY',
        lastActionText: `${player.name} đã mua ${space.name} với giá $${price}!`,
        logs: pushLog(state.logs, `${player.name} mua ${space.name} ($${price}).`),
      },
    };
  }

  if (action.type === 'SKIP_BUY') {
    if (state.turnPhase !== 'BUY_DECISION') {
      return { state, error: 'Không ở bước quyết định mua.' };
    }
    const space = MONOPOLY_SPACES[player.position];
    return {
      state: {
        ...state,
        turnPhase: 'END_TURN_READY',
        lastActionText: `${player.name} bỏ qua không mua ${space.name}.`,
        logs: pushLog(state.logs, `${player.name} bỏ qua ${space.name}.`),
      },
    };
  }

  if (action.type === 'BUILD_HOUSE') {
    if (!canBuildHouseOn(state, seatIndex, action.spaceIndex)) {
      return { state, error: 'Không đủ điều kiện xây nhà đều màu hoặc thiếu tiền.' };
    }
    const space = MONOPOLY_SPACES[action.spaceIndex];
    const cost = space.houseCost!;
    const nextHouses = state.properties[action.spaceIndex].houses + 1;
    return {
      state: {
        ...state,
        players: state.players.map((p) =>
          p.seatIndex === seatIndex ? { ...p, cash: p.cash - cost } : p
        ),
        properties: {
          ...state.properties,
          [action.spaceIndex]: { ...state.properties[action.spaceIndex], houses: nextHouses },
        },
        lastActionText: `${player.name} xây ${nextHouses === 5 ? 'Khách sạn' : `Nhà #${nextHouses}`} tại ${space.name}.`,
        logs: pushLog(state.logs, `${player.name} xây dựng tại ${space.name} (-$${cost}).`),
      },
    };
  }

  if (action.type === 'SELL_HOUSE') {
    if (!canSellHouseOn(state, seatIndex, action.spaceIndex)) {
      return { state, error: 'Không thể bán nhà tại ô này (phải bán đều từ cao nhất).' };
    }
    const space = MONOPOLY_SPACES[action.spaceIndex];
    const refund = Math.floor((space.houseCost ?? 50) / 2);
    const nextHouses = state.properties[action.spaceIndex].houses - 1;
    return {
      state: {
        ...state,
        players: state.players.map((p) =>
          p.seatIndex === seatIndex ? { ...p, cash: p.cash + refund } : p
        ),
        properties: {
          ...state.properties,
          [action.spaceIndex]: { ...state.properties[action.spaceIndex], houses: nextHouses },
        },
        lastActionText: `${player.name} bán bớt công trình ở ${space.name} (+$${refund}).`,
        logs: pushLog(state.logs, `${player.name} bán nhà ở ${space.name} (+$${refund}).`),
      },
    };
  }

  if (action.type === 'MORTGAGE') {
    const space = MONOPOLY_SPACES[action.spaceIndex];
    const prop = state.properties[action.spaceIndex];
    if (!space || !prop || prop.ownerSeat !== seatIndex || prop.mortgaged) {
      return { state, error: 'Không thể thế chấp tài sản này.' };
    }
    if (space.group) {
      const hasBuildings = getGroupSpaces(space.group).some(
        (s) => state.properties[s.index].houses > 0
      );
      if (hasBuildings) {
        return { state, error: 'Phải bán hết nhà/khách sạn trong bộ màu trước khi thế chấp.' };
      }
    }
    const credit = Math.floor((space.price ?? 0) / 2);
    return {
      state: {
        ...state,
        players: state.players.map((p) =>
          p.seatIndex === seatIndex ? { ...p, cash: p.cash + credit } : p
        ),
        properties: {
          ...state.properties,
          [action.spaceIndex]: { ...prop, mortgaged: true },
        },
        lastActionText: `${player.name} thế chấp ${space.name} nhận $${credit}.`,
        logs: pushLog(state.logs, `${player.name} thế chấp ${space.name} (+$${credit}).`),
      },
    };
  }

  if (action.type === 'UNMORTGAGE') {
    const space = MONOPOLY_SPACES[action.spaceIndex];
    const prop = state.properties[action.spaceIndex];
    if (!space || !prop || prop.ownerSeat !== seatIndex || !prop.mortgaged) {
      return { state, error: 'Tài sản không đang thế chấp.' };
    }
    const cost = Math.ceil(((space.price ?? 0) / 2) * 1.1);
    if (player.cash < cost) return { state, error: `Cần $${cost} (gồm 10% lãi) để chuộc lại.` };
    return {
      state: {
        ...state,
        players: state.players.map((p) =>
          p.seatIndex === seatIndex ? { ...p, cash: p.cash - cost } : p
        ),
        properties: {
          ...state.properties,
          [action.spaceIndex]: { ...prop, mortgaged: false },
        },
        lastActionText: `${player.name} chuộc lại ${space.name} (-$${cost}).`,
        logs: pushLog(state.logs, `${player.name} giải chấp ${space.name} (-$${cost}).`),
      },
    };
  }

  if (action.type === 'PAY_DEBT') {
    if (state.turnPhase !== 'DEBT_RESOLUTION' || !state.pendingDebt) {
      return { state, error: 'Không có khoản nợ chờ thanh toán.' };
    }
    if (player.cash < state.pendingDebt.amount) {
      return { state, error: `Vẫn thiếu $${state.pendingDebt.amount - player.cash}.` };
    }
    return {
      state: chargeOrDebt(
        state,
        seatIndex,
        state.pendingDebt.amount,
        state.pendingDebt.creditorSeat,
        state.pendingDebt.reason,
        state.pendingDebt.creditorAmount
      ),
    };
  }

  if (action.type === 'DECLARE_BANKRUPTCY') {
    if (state.turnPhase !== 'DEBT_RESOLUTION' || !state.pendingDebt) {
      return { state, error: 'Chỉ tuyên bố phá sản khi không thể trả nợ.' };
    }
    const creditor = state.pendingDebt.creditorSeat;
    const nextProps: Record<number, PropertyState> = { ...state.properties };
    let liquidatedHouseCash = 0;

    for (const [key, prop] of Object.entries(nextProps)) {
      const idx = Number(key);
      if (prop.ownerSeat === seatIndex) {
        if (prop.houses > 0) {
          const sp = MONOPOLY_SPACES[idx];
          liquidatedHouseCash += prop.houses * Math.floor((sp?.houseCost ?? 50) / 2);
        }
        nextProps[idx] = {
          ownerSeat: creditor,
          houses: 0,
          mortgaged: creditor !== null ? prop.mortgaged : false,
        };
      }
    }
    const totalTransferCash = player.cash + liquidatedHouseCash;
    const transferJailCards = player.jailFreeCards;
    const players = state.players.map((p) => {
      if (p.seatIndex === seatIndex) {
        return { ...p, cash: 0, jailFreeCards: 0, bankrupt: true };
      }
      if (creditor !== null && p.seatIndex === creditor) {
        return {
          ...p,
          cash: p.cash + totalTransferCash,
          jailFreeCards: p.jailFreeCards + transferJailCards,
        };
      }
      return p;
    });

    const nextSeat = getNextActiveSeat(players, seatIndex);
    const updated: MonopolyGameState = {
      ...state,
      players,
      properties: nextProps,
      pendingDebt: null,
      currentSeat: nextSeat,
      turnPhase: 'PRE_ROLL',
      hasExtraTurn: false,
      consecutiveDoubles: 0,
      lastActionText: `${player.name} đã PHÁ SẢN!`,
      logs: pushLog(state.logs, `${player.name} tuyên bố phá sản và rời cuộc chơi.`),
    };
    return { state: checkWinner(updated) };
  }

  if (action.type === 'END_TURN') {
    if (state.turnPhase !== 'END_TURN_READY') {
      return { state, error: 'Chưa thể kết thúc lượt lúc này.' };
    }
    if (state.hasExtraTurn && !player.inJail) {
      return {
        state: {
          ...state,
          turnPhase: 'PRE_ROLL',
          hasExtraTurn: false,
          lastActionText: `${player.name} được tung thêm lượt do đổ đôi!`,
        },
      };
    }
    const nextSeat = getNextActiveSeat(state.players, seatIndex);
    const nextPlayer = state.players.find((p) => p.seatIndex === nextSeat)!;
    return {
      state: {
        ...state,
        currentSeat: nextSeat,
        turnPhase: 'PRE_ROLL',
        hasExtraTurn: false,
        consecutiveDoubles: 0,
        lastActionText: `Đến lượt của ${nextPlayer.name}.`,
      },
    };
  }

  return { state, error: 'Hành động không hỗ trợ.' };
}

export function pickMonopolyAIAction(
  state: MonopolyGameState,
  aiSeatIndex: number,
  difficulty: AIDifficulty
): MonopolyAction | null {
  if (state.currentSeat !== aiSeatIndex || state.turnPhase === 'GAME_OVER') return null;
  const ai = state.players.find((p) => p.seatIndex === aiSeatIndex);
  if (!ai || ai.bankrupt) return null;

  if (state.turnPhase === 'PRE_ROLL') {
    if (ai.inJail) {
      if (ai.jailFreeCards > 0) return { type: 'USE_JAIL_CARD' };
      if (ai.cash >= 250 && difficulty !== 'easy') return { type: 'PAY_JAIL_FINE' };
    }
    // Consider building if rich
    const reserve = difficulty === 'hard' ? 250 : 400;
    if (ai.cash > reserve) {
      for (const sp of MONOPOLY_SPACES) {
        if (canBuildHouseOn(state, aiSeatIndex, sp.index) && ai.cash - (sp.houseCost ?? 0) >= reserve) {
          return { type: 'BUILD_HOUSE', spaceIndex: sp.index };
        }
      }
    }
    return { type: 'ROLL_DICE' };
  }

  if (state.turnPhase === 'BUY_DECISION') {
    const space = MONOPOLY_SPACES[ai.position];
    const price = space.price ?? 0;
    const minReserve = difficulty === 'easy' ? 200 : 80;
    if (ai.cash - price >= minReserve) {
      return { type: 'BUY_PROPERTY' };
    }
    return { type: 'SKIP_BUY' };
  }

  if (state.turnPhase === 'DEBT_RESOLUTION' && state.pendingDebt) {
    if (ai.cash >= state.pendingDebt.amount) return { type: 'PAY_DEBT' };
    for (const sp of MONOPOLY_SPACES) {
      if (canSellHouseOn(state, aiSeatIndex, sp.index)) {
        return { type: 'SELL_HOUSE', spaceIndex: sp.index };
      }
    }
    for (const sp of MONOPOLY_SPACES) {
      const prop = state.properties[sp.index];
      if (prop?.ownerSeat === aiSeatIndex && !prop.mortgaged) {
        return { type: 'MORTGAGE', spaceIndex: sp.index };
      }
    }
    return { type: 'DECLARE_BANKRUPTCY' };
  }

  if (state.turnPhase === 'END_TURN_READY') {
    return { type: 'END_TURN' };
  }

  return null;
}
