import type { AIDifficulty, EngineSeat, RoomSettings } from '../types';

export interface BattleshipShip {
  id: string;
  name: string;
  length: number;
  r: number;
  c: number;
  horizontal: boolean;
  sunk: boolean;
}

export type ShotCell = 'EMPTY' | 'MISS' | 'HIT';

export interface BattleshipState {
  phase: 'SETUP' | 'BATTLE' | 'GAME_OVER';
  turnSeat: 0 | 1;
  ready: [boolean, boolean];
  fleets: [BattleshipShip[], BattleshipShip[]];
  shots: [ShotCell[], ShotCell[]]; // shots[0] = shots fired BY seat 0 onto seat 1's board
  lastShot: {
    shooter: 0 | 1;
    r: number;
    c: number;
    hit: boolean;
    sunkShipName: string | null;
  } | null;
  moveCount: number;
  winnerSeat: number | null;
  winReason: string | null;
  playerIds: [string, string];
}

export interface BattleshipViewState {
  phase: 'SETUP' | 'BATTLE' | 'GAME_OVER';
  turnSeat: 0 | 1;
  ready: [boolean, boolean];
  mySeat: number;
  myFleet: BattleshipShip[];
  enemyVisibleShips: BattleshipShip[]; // ONLY sunk ships during BATTLE, all ships at GAME_OVER
  enemyRemainingShips: number;
  myRemainingShips: number;
  myShotsOnEnemy: ShotCell[];
  enemyShotsOnMe: ShotCell[];
  lastShot: BattleshipState['lastShot'];
  moveCount: number;
  winnerSeat: number | null;
  winReason: string | null;
}

const BOARD_DIM = 10;
const BOARD_CELLS = BOARD_DIM * BOARD_DIM;

const FLEET_BLUEPRINT: ReadonlyArray<{ id: string; name: string; length: number }> = [
  { id: 'carrier', name: 'Tàu Sân Bay', length: 5 },
  { id: 'battleship', name: 'Thiết Giáp Hạm', length: 4 },
  { id: 'cruiser', name: 'Tàu Tuần Dương', length: 3 },
  { id: 'submarine', name: 'Tàu Ngầm', length: 3 },
  { id: 'destroyer', name: 'Tàu Khu Trục', length: 2 },
];

function cloneShip(ship: BattleshipShip): BattleshipShip {
  return {
    id: ship.id,
    name: ship.name,
    length: ship.length,
    r: ship.r,
    c: ship.c,
    horizontal: ship.horizontal,
    sunk: ship.sunk,
  };
}

function cloneFleet(fleet: BattleshipShip[]): BattleshipShip[] {
  return fleet.map(cloneShip);
}

function getShipCells(ship: Pick<BattleshipShip, 'r' | 'c' | 'length' | 'horizontal'>): Array<[number, number]> {
  const cells: Array<[number, number]> = [];
  for (let i = 0; i < ship.length; i++) {
    cells.push([ship.horizontal ? ship.r : ship.r + i, ship.horizontal ? ship.c + i : ship.c]);
  }
  return cells;
}

function isPlacementValid(
  r: number,
  c: number,
  length: number,
  horizontal: boolean,
  otherShips: BattleshipShip[]
): boolean {
  if (!Number.isInteger(r) || !Number.isInteger(c)) return false;
  if (r < 0 || c < 0) return false;
  if (horizontal) {
    if (r >= BOARD_DIM || c + length > BOARD_DIM) return false;
  } else {
    if (c >= BOARD_DIM || r + length > BOARD_DIM) return false;
  }

  const occupied = new Uint8Array(BOARD_CELLS);
  for (const s of otherShips) {
    for (const [sr, sc] of getShipCells(s)) {
      if (sr >= 0 && sr < BOARD_DIM && sc >= 0 && sc < BOARD_DIM) {
        occupied[sr * BOARD_DIM + sc] = 1;
      }
    }
  }

  for (let i = 0; i < length; i++) {
    const cr = horizontal ? r : r + i;
    const cc = horizontal ? c + i : c;
    if (occupied[cr * BOARD_DIM + cc]) return false;
  }

  return true;
}

function isFleetValid(fleet: BattleshipShip[]): boolean {
  if (fleet.length !== FLEET_BLUEPRINT.length) return false;
  const occupied = new Uint8Array(BOARD_CELLS);
  for (const ship of fleet) {
    const cells = getShipCells(ship);
    for (const [r, c] of cells) {
      if (r < 0 || r >= BOARD_DIM || c < 0 || c >= BOARD_DIM) return false;
      const idx = r * BOARD_DIM + c;
      if (occupied[idx]) return false;
      occupied[idx] = 1;
    }
  }
  return true;
}

function generateRandomFleet(): BattleshipShip[] {
  for (let attempt = 0; attempt < 40; attempt++) {
    const placed: BattleshipShip[] = [];
    let ok = true;

    for (const spec of FLEET_BLUEPRINT) {
      let shipPlaced = false;
      for (let tries = 0; tries < 120; tries++) {
        const horizontal = Math.random() < 0.5;
        const maxR = horizontal ? BOARD_DIM - 1 : BOARD_DIM - spec.length;
        const maxC = horizontal ? BOARD_DIM - spec.length : BOARD_DIM - 1;
        const r = Math.floor(Math.random() * (maxR + 1));
        const c = Math.floor(Math.random() * (maxC + 1));

        if (isPlacementValid(r, c, spec.length, horizontal, placed)) {
          placed.push({
            id: spec.id,
            name: spec.name,
            length: spec.length,
            r,
            c,
            horizontal,
            sunk: false,
          });
          shipPlaced = true;
          break;
        }
      }
      if (!shipPlaced) {
        ok = false;
        break;
      }
    }

    if (ok && placed.length === FLEET_BLUEPRINT.length) {
      return placed;
    }
  }

  // Guaranteed deterministic fallback
  return FLEET_BLUEPRINT.map((spec, idx) => ({
    id: spec.id,
    name: spec.name,
    length: spec.length,
    r: idx * 2,
    c: 1,
    horizontal: true,
    sunk: false,
  }));
}

export function createBattleshipState(
  seats: EngineSeat[],
  _settings?: Partial<RoomSettings>,
  _now?: number
): BattleshipState {
  const p0 = seats[0]?.playerId ?? 'seat-0';
  const p1 = seats[1]?.playerId ?? 'seat-1';
  const bot0 = Boolean(seats[0]?.isBot);
  const bot1 = Boolean(seats[1]?.isBot);
  const ready: [boolean, boolean] = [bot0, bot1];
  const phase: BattleshipState['phase'] = ready[0] && ready[1] ? 'BATTLE' : 'SETUP';

  return {
    phase,
    turnSeat: 0,
    ready,
    fleets: [generateRandomFleet(), generateRandomFleet()],
    shots: [
      Array<ShotCell>(BOARD_CELLS).fill('EMPTY'),
      Array<ShotCell>(BOARD_CELLS).fill('EMPTY'),
    ],
    lastShot: null,
    moveCount: 0,
    winnerSeat: null,
    winReason: null,
    playerIds: [p0, p1],
  };
}

export function getBattleshipActiveSeat(state: BattleshipState): number | null {
  if (state.phase === 'GAME_OVER' || state.winnerSeat !== null) return null;
  if (state.phase === 'SETUP') {
    if (!state.ready[0]) return 0;
    if (!state.ready[1]) return 1;
    return state.turnSeat;
  }
  return state.turnSeat;
}

export function applyBattleshipAction(
  state: BattleshipState,
  seatIndex: number,
  _actorId: string,
  action: Record<string, unknown>,
  _now?: number
): { state: BattleshipState; error?: string } {
  if (seatIndex !== 0 && seatIndex !== 1) {
    return { state, error: 'Bạn không phải chỉ huy trong trận này!' };
  }

  const type = typeof action.type === 'string' ? action.type : '';

  if (state.phase === 'GAME_OVER' || state.winnerSeat !== null) {
    return { state, error: 'Trận hải chiến đã kết thúc!' };
  }

  if (type === 'RESIGN') {
    const winnerSeat = seatIndex === 0 ? 1 : 0;
    return {
      state: {
        ...state,
        phase: 'GAME_OVER',
        winnerSeat,
        winReason:
          seatIndex === 0
            ? 'Chỉ huy 1 đã rút lui · Chỉ huy 2 giành chiến thắng!'
            : 'Chỉ huy 2 đã rút lui · Chỉ huy 1 giành chiến thắng!',
      },
    };
  }

  if (state.phase === 'SETUP') {
    if (type === 'RANDOMIZE_FLEET') {
      if (state.ready[seatIndex]) {
        return { state, error: 'Hạm đội đã sẵn sàng, không thể xáo trộn thêm!' };
      }
      const nextFleets: [BattleshipShip[], BattleshipShip[]] = [
        seatIndex === 0 ? generateRandomFleet() : cloneFleet(state.fleets[0]),
        seatIndex === 1 ? generateRandomFleet() : cloneFleet(state.fleets[1]),
      ];
      return {
        state: {
          ...state,
          fleets: nextFleets,
        },
      };
    }

    if (type === 'PLACE_SHIP') {
      if (state.ready[seatIndex]) {
        return { state, error: 'Hạm đội đã khóa đội hình, không thể di chuyển tàu!' };
      }
      const shipId = typeof action.shipId === 'string' ? action.shipId : '';
      const r = typeof action.r === 'number' ? action.r : -1;
      const c = typeof action.c === 'number' ? action.c : -1;
      const horizontal = Boolean(action.horizontal);

      const myFleet = cloneFleet(state.fleets[seatIndex]);
      const targetIdx = myFleet.findIndex((s) => s.id === shipId);
      if (targetIdx === -1) {
        return { state, error: 'Không tìm thấy chiến hạm cần di chuyển!' };
      }

      const targetShip = myFleet[targetIdx];
      const others = myFleet.filter((_, idx) => idx !== targetIdx);
      if (!isPlacementValid(r, c, targetShip.length, horizontal, others)) {
        return { state, error: 'Vị trí đặt tàu ra ngoài biển hoặc bị chồng lên tàu khác!' };
      }

      myFleet[targetIdx] = {
        ...targetShip,
        r,
        c,
        horizontal,
      };

      const nextFleets: [BattleshipShip[], BattleshipShip[]] = [
        seatIndex === 0 ? myFleet : cloneFleet(state.fleets[0]),
        seatIndex === 1 ? myFleet : cloneFleet(state.fleets[1]),
      ];

      return {
        state: {
          ...state,
          fleets: nextFleets,
        },
      };
    }

    if (type === 'READY_FLEET') {
      if (!isFleetValid(state.fleets[seatIndex])) {
        return { state, error: 'Đội hình 5 chiến hạm chưa hợp lệ!' };
      }
      const nextReady: [boolean, boolean] = [state.ready[0], state.ready[1]];
      nextReady[seatIndex] = true;
      const bothReady = nextReady[0] && nextReady[1];

      return {
        state: {
          ...state,
          ready: nextReady,
          phase: bothReady ? 'BATTLE' : 'SETUP',
          turnSeat: 0,
        },
      };
    }

    return { state, error: 'Hãy hoàn tất dàn trận và nhấn Sẵn sàng trước khi khai hỏa!' };
  }

  // BATTLE phase
  if (type === 'FIRE') {
    if (seatIndex !== state.turnSeat) {
      return { state, error: 'Chưa đến lượt khai hỏa của bạn!' };
    }

    const r = typeof action.r === 'number' ? action.r : -1;
    const c = typeof action.c === 'number' ? action.c : -1;
    if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || r >= BOARD_DIM || c < 0 || c >= BOARD_DIM) {
      return { state, error: 'Tọa độ khai hỏa không hợp lệ!' };
    }

    const idx = r * BOARD_DIM + c;
    const myShots = state.shots[seatIndex].slice();
    if (myShots[idx] !== 'EMPTY') {
      return { state, error: 'Tọa độ này đã được bắn trước đó!' };
    }

    const enemySeat: 0 | 1 = seatIndex === 0 ? 1 : 0;
    const enemyFleet = cloneFleet(state.fleets[enemySeat]);

    let hitShip: BattleshipShip | null = null;
    for (const ship of enemyFleet) {
      const cells = getShipCells(ship);
      if (cells.some(([sr, sc]) => sr === r && sc === c)) {
        hitShip = ship;
        break;
      }
    }

    myShots[idx] = hitShip ? 'HIT' : 'MISS';

    let sunkShipName: string | null = null;
    if (hitShip) {
      const shipCells = getShipCells(hitShip);
      const allHit = shipCells.every(([sr, sc]) => myShots[sr * BOARD_DIM + sc] === 'HIT');
      if (allHit) {
        hitShip.sunk = true;
        sunkShipName = hitShip.name;
      }
    }

    const allEnemySunk = enemyFleet.every((s) => s.sunk);
    const nextShots: [ShotCell[], ShotCell[]] = [
      seatIndex === 0 ? myShots : state.shots[0].slice(),
      seatIndex === 1 ? myShots : state.shots[1].slice(),
    ];
    const nextFleets: [BattleshipShip[], BattleshipShip[]] = [
      enemySeat === 0 ? enemyFleet : cloneFleet(state.fleets[0]),
      enemySeat === 1 ? enemyFleet : cloneFleet(state.fleets[1]),
    ];

    const nextMoveCount = state.moveCount + 1;

    return {
      state: {
        ...state,
        phase: allEnemySunk ? 'GAME_OVER' : 'BATTLE',
        turnSeat: allEnemySunk ? state.turnSeat : enemySeat,
        fleets: nextFleets,
        shots: nextShots,
        lastShot: {
          shooter: seatIndex,
          r,
          c,
          hit: Boolean(hitShip),
          sunkShipName,
        },
        moveCount: nextMoveCount,
        winnerSeat: allEnemySunk ? seatIndex : null,
        winReason: allEnemySunk
          ? `Đánh chìm toàn bộ 5 chiến hạm đối phương sau ${nextMoveCount} loạt đạn!`
          : null,
      },
    };
  }

  return { state, error: 'Hành động không hợp lệ!' };
}

export function sanitizeBattleshipState(
  state: BattleshipState,
  viewerId: string | null
): BattleshipViewState {
  let mySeat = -1;
  if (viewerId) {
    if (state.playerIds[0] === viewerId) mySeat = 0;
    else if (state.playerIds[1] === viewerId) mySeat = 1;
  }

  const isGameOver = state.phase === 'GAME_OVER';

  if (mySeat === 0 || mySeat === 1) {
    const enemySeat: 0 | 1 = mySeat === 0 ? 1 : 0;
    const myFleet = cloneFleet(state.fleets[mySeat]);
    const enemyFleet = state.fleets[enemySeat];
    const enemyVisibleShips = isGameOver
      ? cloneFleet(enemyFleet)
      : enemyFleet.filter((s) => s.sunk).map(cloneShip);

    return {
      phase: state.phase,
      turnSeat: state.turnSeat,
      ready: [state.ready[0], state.ready[1]],
      mySeat,
      myFleet,
      enemyVisibleShips,
      enemyRemainingShips: enemyFleet.filter((s) => !s.sunk).length,
      myRemainingShips: myFleet.filter((s) => !s.sunk).length,
      myShotsOnEnemy: state.shots[mySeat].slice(),
      enemyShotsOnMe: state.shots[enemySeat].slice(),
      lastShot: state.lastShot ? { ...state.lastShot } : null,
      moveCount: state.moveCount,
      winnerSeat: state.winnerSeat,
      winReason: state.winReason,
    };
  }

  // Spectator view: strictly hide unsunk ships on both sides until GAME_OVER
  const fleet0 = state.fleets[0];
  const fleet1 = state.fleets[1];
  return {
    phase: state.phase,
    turnSeat: state.turnSeat,
    ready: [state.ready[0], state.ready[1]],
    mySeat: -1,
    myFleet: isGameOver ? cloneFleet(fleet0) : fleet0.filter((s) => s.sunk).map(cloneShip),
    enemyVisibleShips: isGameOver ? cloneFleet(fleet1) : fleet1.filter((s) => s.sunk).map(cloneShip),
    enemyRemainingShips: fleet1.filter((s) => !s.sunk).length,
    myRemainingShips: fleet0.filter((s) => !s.sunk).length,
    myShotsOnEnemy: state.shots[0].slice(),
    enemyShotsOnMe: state.shots[1].slice(),
    lastShot: state.lastShot ? { ...state.lastShot } : null,
    moveCount: state.moveCount,
    winnerSeat: state.winnerSeat,
    winReason: state.winReason,
  };
}

export function pickBattleshipAIAction(
  state: BattleshipState,
  seatIndex: number,
  difficulty: AIDifficulty
): Record<string, unknown> | null {
  if (state.phase === 'GAME_OVER' || state.winnerSeat !== null) return null;
  if (seatIndex !== 0 && seatIndex !== 1) return null;

  if (state.phase === 'SETUP') {
    if (!state.ready[seatIndex]) {
      return { type: 'READY_FLEET' };
    }
    return null;
  }

  if (state.turnSeat !== seatIndex) return null;

  const myShots = state.shots[seatIndex];
  const enemySeat: 0 | 1 = seatIndex === 0 ? 1 : 0;
  // AI only inspects PUBLIC info: its own shot radar and ALREADY SUNK enemy ships
  const sunkEnemyShips = state.fleets[enemySeat].filter((s) => s.sunk);
  const unsunkLengths = FLEET_BLUEPRINT.filter(
    (spec) => !sunkEnemyShips.some((s) => s.id === spec.id)
  ).map((spec) => spec.length);

  const sunkCellMask = new Uint8Array(BOARD_CELLS);
  for (const s of sunkEnemyShips) {
    for (const [sr, sc] of getShipCells(s)) {
      sunkCellMask[sr * BOARD_DIM + sc] = 1;
    }
  }

  const emptyCells: Array<[number, number]> = [];
  const activeHits: Array<[number, number]> = [];

  for (let r = 0; r < BOARD_DIM; r++) {
    for (let c = 0; c < BOARD_DIM; c++) {
      const idx = r * BOARD_DIM + c;
      if (myShots[idx] === 'EMPTY') {
        emptyCells.push([r, c]);
      } else if (myShots[idx] === 'HIT' && !sunkCellMask[idx]) {
        activeHits.push([r, c]);
      }
    }
  }

  if (emptyCells.length === 0) return null;

  // TARGET MODE: follow up on unsunk HIT cells (orthogonal neighbors + collinear extension)
  const useTargetMode =
    activeHits.length > 0 && (difficulty !== 'easy' || Math.random() < 0.55);

  if (useTargetMode) {
    const activeSet = new Set(activeHits.map(([r, c]) => r * BOARD_DIM + c));
    const lineTargets: Array<[number, number]> = [];
    const orthoTargets: Array<[number, number]> = [];
    const seenLine = new Set<number>();
    const seenOrtho = new Set<number>();

    // Check collinear adjacent hits first (horizontal or vertical line extension)
    for (const [r, c] of activeHits) {
      const hasLeft = c > 0 && activeSet.has(r * BOARD_DIM + (c - 1));
      const hasRight = c < BOARD_DIM - 1 && activeSet.has(r * BOARD_DIM + (c + 1));
      if (hasLeft || hasRight) {
        if (c > 0 && myShots[r * BOARD_DIM + (c - 1)] === 'EMPTY') {
          const k = r * BOARD_DIM + (c - 1);
          if (!seenLine.has(k)) {
            seenLine.add(k);
            lineTargets.push([r, c - 1]);
          }
        }
        if (c < BOARD_DIM - 1 && myShots[r * BOARD_DIM + (c + 1)] === 'EMPTY') {
          const k = r * BOARD_DIM + (c + 1);
          if (!seenLine.has(k)) {
            seenLine.add(k);
            lineTargets.push([r, c + 1]);
          }
        }
      }

      const hasUp = r > 0 && activeSet.has((r - 1) * BOARD_DIM + c);
      const hasDown = r < BOARD_DIM - 1 && activeSet.has((r + 1) * BOARD_DIM + c);
      if (hasUp || hasDown) {
        if (r > 0 && myShots[(r - 1) * BOARD_DIM + c] === 'EMPTY') {
          const k = (r - 1) * BOARD_DIM + c;
          if (!seenLine.has(k)) {
            seenLine.add(k);
            lineTargets.push([r - 1, c]);
          }
        }
        if (r < BOARD_DIM - 1 && myShots[(r + 1) * BOARD_DIM + c] === 'EMPTY') {
          const k = (r + 1) * BOARD_DIM + c;
          if (!seenLine.has(k)) {
            seenLine.add(k);
            lineTargets.push([r + 1, c]);
          }
        }
      }

      // General 4 orthogonal neighbors
      for (const [dr, dc] of [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ]) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < BOARD_DIM && nc >= 0 && nc < BOARD_DIM) {
          const k = nr * BOARD_DIM + nc;
          if (myShots[k] === 'EMPTY' && !seenOrtho.has(k)) {
            seenOrtho.add(k);
            orthoTargets.push([nr, nc]);
          }
        }
      }
    }

    const pool = lineTargets.length > 0 ? lineTargets : orthoTargets;
    if (pool.length > 0) {
      if (difficulty === 'hard') {
        // Score target cells by open space along attack axis
        let bestCell = pool[0];
        let bestScore = -1;
        for (const [tr, tc] of pool) {
          let openCount = 0;
          for (const [dr, dc] of [
            [-1, 0],
            [1, 0],
            [0, -1],
            [0, 1],
          ]) {
            const nr = tr + dr;
            const nc = tc + dc;
            if (nr >= 0 && nr < BOARD_DIM && nc >= 0 && nc < BOARD_DIM) {
              const s = myShots[nr * BOARD_DIM + nc];
              if (s === 'EMPTY') openCount += 1;
              else if (s === 'HIT' && !sunkCellMask[nr * BOARD_DIM + nc]) openCount += 3;
            }
          }
          const score = openCount + Math.random() * 0.4;
          if (score > bestScore) {
            bestScore = score;
            bestCell = [tr, tc];
          }
        }
        return { type: 'FIRE', r: bestCell[0], c: bestCell[1] };
      }

      const pick = pool[Math.floor(Math.random() * pool.length)];
      return { type: 'FIRE', r: pick[0], c: pick[1] };
    }
  }

  // HUNT MODE
  if (difficulty === 'easy') {
    const pick = emptyCells[Math.floor(Math.random() * emptyCells.length)];
    return { type: 'FIRE', r: pick[0], c: pick[1] };
  }

  const minLen = unsunkLengths.length > 0 ? Math.min(...unsunkLengths) : 2;

  if (difficulty === 'hard') {
    // Probability density heatmap over all valid placements of remaining unsunk ships
    const density = new Float64Array(BOARD_CELLS);
    const lengthsToCheck = unsunkLengths.length > 0 ? unsunkLengths : [2];

    for (const len of lengthsToCheck) {
      // Horizontal placements
      for (let r = 0; r < BOARD_DIM; r++) {
        for (let c = 0; c <= BOARD_DIM - len; c++) {
          let valid = true;
          for (let i = 0; i < len; i++) {
            const idx = r * BOARD_DIM + (c + i);
            if (myShots[idx] === 'MISS' || sunkCellMask[idx]) {
              valid = false;
              break;
            }
          }
          if (valid) {
            for (let i = 0; i < len; i++) {
              const idx = r * BOARD_DIM + (c + i);
              if (myShots[idx] === 'EMPTY') density[idx] += 1;
            }
          }
        }
      }
      // Vertical placements
      for (let c = 0; c < BOARD_DIM; c++) {
        for (let r = 0; r <= BOARD_DIM - len; r++) {
          let valid = true;
          for (let i = 0; i < len; i++) {
            const idx = (r + i) * BOARD_DIM + c;
            if (myShots[idx] === 'MISS' || sunkCellMask[idx]) {
              valid = false;
              break;
            }
          }
          if (valid) {
            for (let i = 0; i < len; i++) {
              const idx = (r + i) * BOARD_DIM + c;
              if (myShots[idx] === 'EMPTY') density[idx] += 1;
            }
          }
        }
      }
    }

    let bestScore = -1;
    let bestCell = emptyCells[0];
    for (const [r, c] of emptyCells) {
      const idx = r * BOARD_DIM + c;
      const parityBonus = (r + c) % minLen === 0 ? 1.25 : 0;
      const score = density[idx] + parityBonus + Math.random() * 0.45;
      if (score > bestScore) {
        bestScore = score;
        bestCell = [r, c];
      }
    }
    return { type: 'FIRE', r: bestCell[0], c: bestCell[1] };
  }

  // Medium: checkerboard parity hunt
  const parityCells = emptyCells.filter(([r, c]) => (r + c) % 2 === 0);
  const huntPool = parityCells.length > 0 ? parityCells : emptyCells;
  const pick = huntPool[Math.floor(Math.random() * huntPool.length)];
  return { type: 'FIRE', r: pick[0], c: pick[1] };
}
