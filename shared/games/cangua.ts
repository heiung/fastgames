import type { AIDifficulty } from '../types';

export type CaNguaColor = 'red' | 'blue' | 'green' | 'yellow';

export const CANGUA_COLORS: CaNguaColor[] = ['red', 'blue', 'green', 'yellow'];
export const CANGUA_COLOR_HEX: Record<CaNguaColor, string> = {
  red: '#EF4444',
  blue: '#3B82F6',
  green: '#22C55E',
  yellow: '#EAB308',
};

export interface GridCoord {
  gx: number;
  gz: number;
}

// Base South->East quadrant (14 perimeter tiles)
const BASE_QUADRANT: GridCoord[] = [
  { gx: 1, gz: 7 }, // Start Red (0)
  { gx: 1, gz: 6 },
  { gx: 1, gz: 5 },
  { gx: 1, gz: 4 },
  { gx: 1, gz: 3 },
  { gx: 1, gz: 2 },
  { gx: 1, gz: 1 },
  { gx: 2, gz: 1 },
  { gx: 3, gz: 1 },
  { gx: 4, gz: 1 },
  { gx: 5, gz: 1 },
  { gx: 6, gz: 1 },
  { gx: 7, gz: 1 },
  { gx: 7, gz: 0 }, // Home gate of Blue (13)
];

function rotateCCW(coord: GridCoord): GridCoord {
  return { gx: coord.gz, gz: -coord.gx };
}

export const TRACK_COORDS: GridCoord[] = (() => {
  const result: GridCoord[] = [];
  let current = BASE_QUADRANT;
  for (let q = 0; q < 4; q++) {
    result.push(...current);
    current = current.map(rotateCCW);
  }
  return result; // Length 56
})();

export function getHomeStepCoords(colorIndex: number): GridCoord[] {
  // Base Red home steps 1..6 along gx=0, gz=6..1
  const base: GridCoord[] = [1, 2, 3, 4, 5, 6].map((step) => ({ gx: 0, gz: 7 - step }));
  let coords = base;
  for (let i = 0; i < colorIndex; i++) {
    coords = coords.map(rotateCCW);
  }
  return coords;
}

export function getStableCoords(colorIndex: number): GridCoord[] {
  // Base Red stable in bottom-right corner (gx in 3..6, gz in 3..6)
  const base: GridCoord[] = [
    { gx: 3.5, gz: 3.5 },
    { gx: 5.5, gz: 3.5 },
    { gx: 3.5, gz: 5.5 },
    { gx: 5.5, gz: 5.5 },
  ];
  let coords = base;
  for (let i = 0; i < colorIndex; i++) {
    coords = coords.map(rotateCCW);
  }
  return coords;
}

export interface CaNguaHorse {
  id: number; // 0..3
  relPos: number; // -1 = stable, 0..55 = outer track, 56..61 = home steps 1..6
}

export interface CaNguaPlayer {
  seatIndex: number;
  colorIndex: number;
  color: CaNguaColor;
  name: string;
  horses: CaNguaHorse[];
}

export interface CaNguaMoveOption {
  id: string;
  horseId: number;
  kind: 'DEPLOY' | 'TRACK' | 'HOME_ENTER' | 'HOME_CLIMB';
  steps: number;
  targetRelPos: number;
  diceUsed: 'D1' | 'D2' | 'BOTH';
  kicksEnemy: boolean;
  label: string;
}

export interface CaNguaGameState {
  players: CaNguaPlayer[];
  currentSeat: number;
  turnPhase: 'WAIT_ROLL' | 'SELECT_MOVE' | 'GAME_OVER';
  dice: [number, number];
  diceAvailable: [boolean, boolean]; // Whether d1 and d2 are still unused this roll
  consecutiveBonusRolls: number;
  hasExtraTurn: boolean;
  legalMoves: CaNguaMoveOption[];
  lastActionText: string;
  logs: string[];
  winnerSeat: number | null;
  rollCount: number;
  moveCount: number;
}

export function createCaNguaState(
  seats: { seatIndex: number; name: string }[]
): CaNguaGameState {
  // Spread 2 players across opposite corners (Red vs Green), 3-4 players sequentially
  const colorMap =
    seats.length === 2
      ? [0, 2]
      : seats.map((_, idx) => idx % 4);

  const players: CaNguaPlayer[] = seats.map((s, idx) => {
    const colorIndex = colorMap[idx];
    return {
      seatIndex: s.seatIndex,
      colorIndex,
      color: CANGUA_COLORS[colorIndex],
      name: s.name,
      horses: [0, 1, 2, 3].map((id) => ({ id, relPos: -1 })),
    };
  });

  return {
    players,
    currentSeat: players[0]?.seatIndex ?? 0,
    turnPhase: 'WAIT_ROLL',
    dice: [1, 1],
    diceAvailable: [false, false],
    consecutiveBonusRolls: 0,
    hasExtraTurn: false,
    legalMoves: [],
    lastActionText: `${players[0]?.name ?? 'Người chơi'} tung xúc xắc để bắt đầu!`,
    logs: ['Ván Cờ Cá Ngựa 3D bắt đầu. Tung Đôi hoặc 1-6 để xuất quân!'],
    winnerSeat: null,
    rollCount: 0,
    moveCount: 0,
  };
}

export function getGlobalTrackIndex(colorIndex: number, relPos: number): number {
  return (colorIndex * 14 + relPos) % 56;
}

function findOccupantAtGlobal(
  players: CaNguaPlayer[],
  globalIdx: number
): { seatIndex: number; horseId: number } | null {
  for (const p of players) {
    for (const h of p.horses) {
      if (h.relPos >= 0 && h.relPos <= 55) {
        if (getGlobalTrackIndex(p.colorIndex, h.relPos) === globalIdx) {
          return { seatIndex: p.seatIndex, horseId: h.id };
        }
      }
    }
  }
  return null;
}

export function computeCaNguaLegalMoves(
  state: CaNguaGameState,
  seatIndex: number
): CaNguaMoveOption[] {
  const player = state.players.find((p) => p.seatIndex === seatIndex);
  if (!player) return [];

  const [d1, d2] = state.dice;
  const [avail1, avail2] = state.diceAvailable;
  const bothAvailable = avail1 && avail2;
  const options: CaNguaMoveOption[] = [];

  const isDeployRoll = bothAvailable && (d1 === d2 || (d1 === 1 && d2 === 6) || (d1 === 6 && d2 === 1));

  for (const horse of player.horses) {
    // 1. Deploy from stable
    if (horse.relPos === -1 && isDeployRoll) {
      const startGlobal = getGlobalTrackIndex(player.colorIndex, 0);
      const occ = findOccupantAtGlobal(state.players, startGlobal);
      if (!occ || occ.seatIndex !== seatIndex) {
        options.push({
          id: `deploy-${horse.id}`,
          horseId: horse.id,
          kind: 'DEPLOY',
          steps: 0,
          targetRelPos: 0,
          diceUsed: 'BOTH',
          kicksEnemy: Boolean(occ && occ.seatIndex !== seatIndex),
          label: `Xuất Ngựa #${horse.id + 1} ra vạch xuất phát${occ ? ' (Đá quân!)' : ''}`,
        });
      }
      continue;
    }

    if (horse.relPos < 0) continue;

    // Candidate die combinations
    const combos: { steps: number; diceUsed: 'D1' | 'D2' | 'BOTH' }[] = [];
    if (avail1) combos.push({ steps: d1, diceUsed: 'D1' });
    if (avail2 && (!avail1 || d2 !== d1)) combos.push({ steps: d2, diceUsed: 'D2' });
    if (bothAvailable) combos.push({ steps: d1 + d2, diceUsed: 'BOTH' });

    // 2. Outer track movement (0..54 -> <= 55)
    if (horse.relPos < 55) {
      for (const combo of combos) {
        const target = horse.relPos + combo.steps;
        if (target > 55) continue;

        let blocked = false;
        for (let step = 1; step < combo.steps; step++) {
          const midGlobal = getGlobalTrackIndex(player.colorIndex, horse.relPos + step);
          if (findOccupantAtGlobal(state.players, midGlobal)) {
            blocked = true;
            break;
          }
        }
        if (blocked) continue;

        const destGlobal = getGlobalTrackIndex(player.colorIndex, target);
        const destOcc = findOccupantAtGlobal(state.players, destGlobal);
        if (destOcc && destOcc.seatIndex === seatIndex) continue;

        const kicks = Boolean(destOcc && destOcc.seatIndex !== seatIndex);
        options.push({
          id: `track-${horse.id}-${combo.diceUsed}`,
          horseId: horse.id,
          kind: 'TRACK',
          steps: combo.steps,
          targetRelPos: target,
          diceUsed: combo.diceUsed,
          kicksEnemy: kicks,
          label: `Ngựa #${horse.id + 1} tiến ${combo.steps} ô${target === 55 ? ' (về Cửa Chuồng)' : ''}${kicks ? ' (Đá ngựa!)' : ''}`,
        });
      }
      continue;
    }

    // 3. Entering Home Steps from Home Gate (relPos === 55)
    if (horse.relPos === 55) {
      for (const combo of combos) {
        if (combo.steps < 1 || combo.steps > 6) continue;
        const targetRel = 55 + combo.steps;
        // Must not jump over or land on own horse in steps 1..combo.steps
        let blocked = false;
        for (let s = 1; s <= combo.steps; s++) {
          if (player.horses.some((h) => h.relPos === 55 + s)) {
            blocked = true;
            break;
          }
        }
        if (blocked) continue;
        options.push({
          id: `enter-${horse.id}-${combo.diceUsed}`,
          horseId: horse.id,
          kind: 'HOME_ENTER',
          steps: combo.steps,
          targetRelPos: targetRel,
          diceUsed: combo.diceUsed,
          kicksEnemy: false,
          label: `Ngựa #${horse.id + 1} vào chuồng Bậc ${combo.steps}`,
        });
      }
      continue;
    }

    // 4. Climbing Home Steps (relPos 56..60 -> up to 61)
    const currentStep = horse.relPos - 55; // 1..5
    if (currentStep >= 1 && currentStep < 6) {
      for (const combo of combos) {
        // Traditional Vietnamese rule: roll exact next step number (s+1) OR roll 1 step to advance 1, or unobstructed climb if matching target step
        const canStepMatch = combo.steps === currentStep + 1;
        const canAdvanceBySteps = currentStep + combo.steps <= 6;

        if (canStepMatch) {
          const targetRel = 55 + currentStep + 1;
          if (!player.horses.some((h) => h.relPos === targetRel)) {
            options.push({
              id: `climb-exact-${horse.id}-${combo.diceUsed}`,
              horseId: horse.id,
              kind: 'HOME_CLIMB',
              steps: 1,
              targetRelPos: targetRel,
              diceUsed: combo.diceUsed,
              kicksEnemy: false,
              label: `Ngựa #${horse.id + 1} thăng cấp lên Bậc ${currentStep + 1}`,
            });
          }
        } else if (canAdvanceBySteps && combo.diceUsed !== 'BOTH') {
          const targetStep = currentStep + combo.steps;
          let blocked = false;
          for (let s = currentStep + 1; s <= targetStep; s++) {
            if (player.horses.some((h) => h.relPos === 55 + s)) {
              blocked = true;
              break;
            }
          }
          if (!blocked) {
            options.push({
              id: `climb-delta-${horse.id}-${combo.diceUsed}`,
              horseId: horse.id,
              kind: 'HOME_CLIMB',
              steps: combo.steps,
              targetRelPos: 55 + targetStep,
              diceUsed: combo.diceUsed,
              kicksEnemy: false,
              label: `Ngựa #${horse.id + 1} leo lên Bậc ${targetStep}`,
            });
          }
        }
      }
    }
  }

  return options;
}

function hasPlayerWonCaNgua(player: CaNguaPlayer): boolean {
  const occupied = new Set(player.horses.map((h) => h.relPos));
  return occupied.has(58) && occupied.has(59) && occupied.has(60) && occupied.has(61);
}

function getNextSeat(players: CaNguaPlayer[], seatIndex: number): number {
  const idx = players.findIndex((p) => p.seatIndex === seatIndex);
  return players[(idx + 1) % players.length].seatIndex;
}

export function rollCaNguaDice(
  state: CaNguaGameState,
  seatIndex: number,
  forcedDice?: [number, number]
): { state: CaNguaGameState; error?: string } {
  if (state.turnPhase !== 'WAIT_ROLL') {
    return { state, error: 'Chưa đến lúc tung xúc xắc.' };
  }
  if (state.currentSeat !== seatIndex) {
    return { state, error: 'Chưa đến lượt của bạn.' };
  }

  const d1 = forcedDice?.[0] ?? Math.floor(Math.random() * 6) + 1;
  const d2 = forcedDice?.[1] ?? Math.floor(Math.random() * 6) + 1;
  const isDouble = d1 === d2;
  const canBonus = isDouble && state.consecutiveBonusRolls < 2;
  const player = state.players.find((p) => p.seatIndex === seatIndex)!;

  const rolledState: CaNguaGameState = {
    ...state,
    dice: [d1, d2],
    diceAvailable: [true, true],
    hasExtraTurn: canBonus,
    consecutiveBonusRolls: isDouble ? state.consecutiveBonusRolls + 1 : 0,
    rollCount: (state.rollCount ?? 0) + 1,
  };

  const legalMoves = computeCaNguaLegalMoves(rolledState, seatIndex);
  if (legalMoves.length === 0) {
    if (canBonus) {
      return {
        state: {
          ...rolledState,
          turnPhase: 'WAIT_ROLL',
          diceAvailable: [false, false],
          legalMoves: [],
          lastActionText: `${player.name} tung đôi [${d1}-${d2}] nhưng không đi được — Được tung thêm lượt!`,
          logs: [`${player.name} tung [${d1}-${d2}], không có nước đi nhưng được thưởng lượt.`, ...state.logs].slice(0, 30),
        },
      };
    }

    const nextSeat = getNextSeat(state.players, seatIndex);
    const nextPlayer = state.players.find((p) => p.seatIndex === nextSeat)!;
    return {
      state: {
        ...rolledState,
        currentSeat: nextSeat,
        turnPhase: 'WAIT_ROLL',
        diceAvailable: [false, false],
        consecutiveBonusRolls: 0,
        hasExtraTurn: false,
        legalMoves: [],
        lastActionText: `${player.name} tung [${d1}-${d2}] không có nước đi hợp lệ. Đến lượt ${nextPlayer.name}.`,
        logs: [`${player.name} tung [${d1}-${d2}] — hết nước đi.`, ...state.logs].slice(0, 30),
      },
    };
  }

  return {
    state: {
      ...rolledState,
      turnPhase: 'SELECT_MOVE',
      legalMoves,
      lastActionText: `${player.name} tung [${d1}-${d2}]! Chọn nước đi bên dưới.`,
      logs: [`${player.name} tung được [${d1}-${d2}].`, ...state.logs].slice(0, 30),
    },
  };
}

export function applyCaNguaMove(
  state: CaNguaGameState,
  seatIndex: number,
  moveId: string
): { state: CaNguaGameState; error?: string } {
  if (state.turnPhase !== 'SELECT_MOVE' || state.currentSeat !== seatIndex) {
    return { state, error: 'Không thể chọn nước đi lúc này.' };
  }

  const move = state.legalMoves.find((m) => m.id === moveId);
  if (!move) {
    return { state, error: 'Nước đi không hợp lệ.' };
  }

  const mover = state.players.find((p) => p.seatIndex === seatIndex)!;
  let kickedName: string | null = null;

  // Clone players and execute move + possible kick
  let nextPlayers = state.players.map((p) => ({
    ...p,
    horses: p.horses.map((h) => ({ ...h })),
  }));

  if (move.targetRelPos >= 0 && move.targetRelPos <= 55) {
    const destGlobal = getGlobalTrackIndex(mover.colorIndex, move.targetRelPos);
    for (const p of nextPlayers) {
      if (p.seatIndex === seatIndex) continue;
      for (const h of p.horses) {
        if (h.relPos >= 0 && h.relPos <= 55 && getGlobalTrackIndex(p.colorIndex, h.relPos) === destGlobal) {
          h.relPos = -1;
          kickedName = p.name;
        }
      }
    }
  }

  nextPlayers = nextPlayers.map((p) => {
    if (p.seatIndex !== seatIndex) return p;
    return {
      ...p,
      horses: p.horses.map((h) =>
        h.id === move.horseId ? { ...h, relPos: move.targetRelPos } : h
      ),
    };
  });

  const updatedMover = nextPlayers.find((p) => p.seatIndex === seatIndex)!;
  const logEntry = `${mover.name}: ${move.label}${kickedName ? ` (Đá ngựa của ${kickedName} về chuồng!)` : ''}`;

  const nextMoveCount = (state.moveCount ?? 0) + 1;

  if (hasPlayerWonCaNgua(updatedMover)) {
    return {
      state: {
        ...state,
        players: nextPlayers,
        turnPhase: 'GAME_OVER',
        diceAvailable: [false, false],
        legalMoves: [],
        winnerSeat: seatIndex,
        moveCount: nextMoveCount,
        lastActionText: `${mover.name} đã đưa cả 4 ngựa về bậc 3-4-5-6 và CHIẾN THẮNG!`,
        logs: [logEntry, `${mover.name} chiến thắng Cờ Cá Ngựa!`, ...state.logs].slice(0, 30),
      },
    };
  }

  let nextAvail: [boolean, boolean] = [...state.diceAvailable] as [boolean, boolean];
  if (move.diceUsed === 'BOTH') nextAvail = [false, false];
  else if (move.diceUsed === 'D1') nextAvail[0] = false;
  else if (move.diceUsed === 'D2') nextAvail[1] = false;

  const partialState: CaNguaGameState = {
    ...state,
    players: nextPlayers,
    diceAvailable: nextAvail,
    moveCount: nextMoveCount,
    logs: [logEntry, ...state.logs].slice(0, 30),
  };

  if (nextAvail[0] || nextAvail[1]) {
    const remainingMoves = computeCaNguaLegalMoves(partialState, seatIndex);
    if (remainingMoves.length > 0) {
      return {
        state: {
          ...partialState,
          turnPhase: 'SELECT_MOVE',
          legalMoves: remainingMoves,
          lastActionText: `${mover.name} dùng tiếp viên xúc xắc còn lại.`,
        },
      };
    }
  }

  if (state.hasExtraTurn) {
    return {
      state: {
        ...partialState,
        turnPhase: 'WAIT_ROLL',
        diceAvailable: [false, false],
        hasExtraTurn: false,
        legalMoves: [],
        lastActionText: `${mover.name} được thưởng thêm 1 lượt tung xúc xắc!`,
      },
    };
  }

  const nextSeat = getNextSeat(nextPlayers, seatIndex);
  const nextPlayer = nextPlayers.find((p) => p.seatIndex === nextSeat)!;
  return {
    state: {
      ...partialState,
      currentSeat: nextSeat,
      turnPhase: 'WAIT_ROLL',
      diceAvailable: [false, false],
      consecutiveBonusRolls: 0,
      hasExtraTurn: false,
      legalMoves: [],
      lastActionText: `${logEntry} → Lượt của ${nextPlayer.name}.`,
    },
  };
}

export function pickCaNguaAIMove(
  state: CaNguaGameState,
  aiSeatIndex: number,
  difficulty: AIDifficulty
): { type: 'ROLL' } | { type: 'MOVE'; moveId: string } | null {
  if (state.currentSeat !== aiSeatIndex || state.turnPhase === 'GAME_OVER') return null;
  if (state.turnPhase === 'WAIT_ROLL') return { type: 'ROLL' };
  if (state.turnPhase === 'SELECT_MOVE' && state.legalMoves.length > 0) {
    if (difficulty === 'easy') {
      const m = state.legalMoves[Math.floor(Math.random() * state.legalMoves.length)];
      return { type: 'MOVE', moveId: m.id };
    }
    const sorted = [...state.legalMoves].sort((a, b) => {
      const score = (m: CaNguaMoveOption) =>
        (m.kicksEnemy ? 200 : 0) +
        (m.kind === 'HOME_CLIMB' ? 120 : 0) +
        (m.kind === 'HOME_ENTER' ? 100 : 0) +
        (m.kind === 'DEPLOY' ? 80 : 0) +
        m.targetRelPos;
      return score(b) - score(a);
    });
    return { type: 'MOVE', moveId: sorted[0].id };
  }
  return null;
}
