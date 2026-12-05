import type { AIDifficulty, EngineSeat, RoomSettings } from '../types';

export type CatanResource = 'wood' | 'brick' | 'wool' | 'grain' | 'ore';
export type CatanTerrain = CatanResource | 'desert';
export type CatanDevType = 'KNIGHT' | 'VP' | 'ROAD_BUILDING' | 'YEAR_OF_PLENTY' | 'MONOPOLY';

export interface CatanHex {
  id: number;
  q: number;
  r: number;
  terrain: CatanTerrain;
  numberToken: number | null;
  x: number;
  z: number;
}

export interface CatanVertex {
  id: number;
  x: number;
  z: number;
  hexIds: number[];
  adjVertices: number[];
  adjEdges: number[];
  port: 'ANY' | CatanResource | null;
  ownerSeat: number | null;
  building: 'SETTLEMENT' | 'CITY' | null;
}

export interface CatanEdge {
  id: number;
  v1: number;
  v2: number;
  x: number;
  z: number;
  rotY: number;
  ownerSeat: number | null;
}

export interface CatanPlayer {
  seatIndex: number;
  playerId: string;
  name: string;
  color: string;
  resources: Record<CatanResource, number>;
  devCards: CatanDevType[];
  newDevCards: CatanDevType[];
  knightsPlayed: number;
  settlementsLeft: number;
  citiesLeft: number;
  roadsLeft: number;
  vp: number;
}

export interface CatanState {
  phase: 'SETUP_SETTLEMENT' | 'SETUP_ROAD' | 'ROLL' | 'MOVE_ROBBER' | 'MAIN' | 'GAME_OVER';
  setupStep: number;
  setupOrder: number[];
  lastSetupVertex: number | null;
  hexes: CatanHex[];
  vertices: CatanVertex[];
  edges: CatanEdge[];
  robberHexId: number;
  devDeck: CatanDevType[];
  players: CatanPlayer[];
  currentSeat: number;
  dice: [number, number];
  playedDevThisTurn: boolean;
  freeRoadsLeft: number;
  longestRoadSeat: number | null;
  largestArmySeat: number | null;
  pendingTrade: {
    fromSeat: number;
    give: Partial<Record<CatanResource, number>>;
    want: Partial<Record<CatanResource, number>>;
  } | null;
  logs: string[];
  moveCount: number;
  winnerSeat: number | null;
  winReason: string | null;
}

export interface CatanViewState extends Omit<CatanState, 'devDeck' | 'players'> {
  devDeckCount: number;
  mySeat: number;
  players: Array<{
    seatIndex: number;
    playerId: string;
    name: string;
    color: string;
    resourceCount: number;
    myResources?: Record<CatanResource, number>;
    devCardCount: number;
    myDevCards?: CatanDevType[];
    myNewDevCards?: CatanDevType[];
    knightsPlayed: number;
    settlementsLeft: number;
    citiesLeft: number;
    roadsLeft: number;
    publicVp: number;
    myTotalVp?: number;
  }>;
}

export const CATAN_RESOURCES: CatanResource[] = ['wood', 'brick', 'wool', 'grain', 'ore'];

export const CATAN_RESOURCE_LABELS: Record<CatanResource, string> = {
  wood: 'Gỗ',
  brick: 'Gạch',
  wool: 'Cừu',
  grain: 'Lúa',
  ore: 'Quặng',
};

export const CATAN_DEV_LABELS: Record<CatanDevType, string> = {
  KNIGHT: 'Hiệp Sĩ',
  VP: 'Điểm Chiến Thắng (+1 VP)',
  ROAD_BUILDING: 'Mở Đường (+2 Đường)',
  YEAR_OF_PLENTY: 'Năm Bội Thu (+2 TN)',
  MONOPOLY: 'Độc Quyền',
};

export const CATAN_HEX_RADIUS = 1.45;

const TOKEN_PIPS: Record<number, number> = {
  2: 1,
  3: 2,
  4: 3,
  5: 4,
  6: 5,
  8: 5,
  9: 4,
  10: 3,
  11: 2,
  12: 1,
};

function emptyResources(): Record<CatanResource, number> {
  return { wood: 0, brick: 0, wool: 0, grain: 0, ore: 0 };
}

function isResource(val: unknown): val is CatanResource {
  return typeof val === 'string' && (CATAN_RESOURCES as string[]).includes(val);
}

function createRng(seed: number): () => number {
  let s = ((Math.floor(seed) % 2147483647) + 2147483647) % 2147483647;
  if (s === 0) s = 48271;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function shuffleWithRng<T>(arr: T[], rand: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function totalResources(res: Record<CatanResource, number>): number {
  return res.wood + res.brick + res.wool + res.grain + res.ore;
}

function pushLog(state: CatanState, line: string): void {
  state.logs.push(line);
  if (state.logs.length > 40) {
    state.logs.splice(0, state.logs.length - 40);
  }
}

function areHexesAdjacent(a: CatanHex, b: CatanHex): boolean {
  const dq = a.q - b.q;
  const dr = a.r - b.r;
  const ds = -(a.q + a.r) - -(b.q + b.r);
  return Math.max(Math.abs(dq), Math.abs(dr), Math.abs(ds)) === 1;
}

function buildIslandGeometry(rand: () => number): {
  hexes: CatanHex[];
  vertices: CatanVertex[];
  edges: CatanEdge[];
  robberHexId: number;
} {
  // 19-hex axial coordinates (|q|<=2, |r|<=2, |q+r|<=2)
  const coords: Array<{ q: number; r: number }> = [];
  for (let r = -2; r <= 2; r++) {
    for (let q = -2; q <= 2; q++) {
      if (Math.abs(q + r) <= 2) {
        coords.push({ q, r });
      }
    }
  }

  const terrains: CatanTerrain[] = shuffleWithRng(
    [
      'wood',
      'wood',
      'wood',
      'wood',
      'wool',
      'wool',
      'wool',
      'wool',
      'grain',
      'grain',
      'grain',
      'grain',
      'brick',
      'brick',
      'brick',
      'ore',
      'ore',
      'ore',
      'desert',
    ],
    rand
  );

  const rawTokens = [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12];

  const hexes: CatanHex[] = coords.map((c, id) => {
    const x = Number((CATAN_HEX_RADIUS * Math.sqrt(3) * (c.q + c.r / 2)).toFixed(4));
    const z = Number((CATAN_HEX_RADIUS * 1.5 * c.r).toFixed(4));
    return {
      id,
      q: c.q,
      r: c.r,
      terrain: terrains[id],
      numberToken: null,
      x,
      z,
    };
  });

  // Assign 18 number tokens avoiding adjacent red numbers (6 & 8) when possible
  const nonDesertIndices = hexes
    .map((h, idx) => (h.terrain === 'desert' ? -1 : idx))
    .filter((idx) => idx >= 0);

  let bestTokens = shuffleWithRng(rawTokens, rand);
  for (let attempt = 0; attempt < 60; attempt++) {
    const candidate = shuffleWithRng(rawTokens, rand);
    const redHexes: CatanHex[] = [];
    nonDesertIndices.forEach((hexIdx, tIdx) => {
      if (candidate[tIdx] === 6 || candidate[tIdx] === 8) {
        redHexes.push(hexes[hexIdx]);
      }
    });
    let conflict = false;
    for (let i = 0; i < redHexes.length && !conflict; i++) {
      for (let j = i + 1; j < redHexes.length; j++) {
        if (areHexesAdjacent(redHexes[i], redHexes[j])) {
          conflict = true;
          break;
        }
      }
    }
    bestTokens = candidate;
    if (!conflict) break;
  }

  nonDesertIndices.forEach((hexIdx, tIdx) => {
    hexes[hexIdx].numberToken = bestTokens[tIdx];
  });

  const robberHexId = hexes.find((h) => h.terrain === 'desert')?.id ?? 0;

  // Derive exact 54 vertices & 72 edges mathematically from pointy-top hex corners
  const vertices: CatanVertex[] = [];
  const edges: CatanEdge[] = [];
  const edgeLookup: Record<string, number> = {};

  const getOrCreateVertex = (cx: number, cz: number, hexId: number): number => {
    for (let i = 0; i < vertices.length; i++) {
      if (Math.hypot(vertices[i].x - cx, vertices[i].z - cz) < 0.01) {
        if (!vertices[i].hexIds.includes(hexId)) {
          vertices[i].hexIds.push(hexId);
        }
        return i;
      }
    }
    const id = vertices.length;
    vertices.push({
      id,
      x: Number(cx.toFixed(4)),
      z: Number(cz.toFixed(4)),
      hexIds: [hexId],
      adjVertices: [],
      adjEdges: [],
      port: null,
      ownerSeat: null,
      building: null,
    });
    return id;
  };

  for (const hex of hexes) {
    const cornerVertexIds: number[] = [];
    for (let k = 0; k < 6; k++) {
      const angle = (Math.PI / 180) * (60 * k - 30);
      const cx = hex.x + CATAN_HEX_RADIUS * Math.cos(angle);
      const cz = hex.z + CATAN_HEX_RADIUS * Math.sin(angle);
      cornerVertexIds.push(getOrCreateVertex(cx, cz, hex.id));
    }

    for (let k = 0; k < 6; k++) {
      const a = cornerVertexIds[k];
      const b = cornerVertexIds[(k + 1) % 6];
      const v1 = Math.min(a, b);
      const v2 = Math.max(a, b);
      const key = `${v1}_${v2}`;
      if (edgeLookup[key] === undefined) {
        const va = vertices[v1];
        const vb = vertices[v2];
        const id = edges.length;
        edgeLookup[key] = id;
        edges.push({
          id,
          v1,
          v2,
          x: Number(((va.x + vb.x) / 2).toFixed(4)),
          z: Number(((va.z + vb.z) / 2).toFixed(4)),
          rotY: Number(Math.atan2(-(vb.z - va.z), vb.x - va.x).toFixed(4)),
          ownerSeat: null,
        });
        if (!va.adjVertices.includes(v2)) va.adjVertices.push(v2);
        if (!vb.adjVertices.includes(v1)) vb.adjVertices.push(v1);
        va.adjEdges.push(id);
        vb.adjEdges.push(id);
      }
    }
  }

  // Place 9 coastal ports (4 ANY 3:1 + 5 specialty 2:1) evenly spaced on the 30 coastal edges
  const coastalEdges = edges.filter((e) => {
    const h1 = vertices[e.v1].hexIds;
    const h2 = vertices[e.v2].hexIds;
    const shared = h1.filter((id) => h2.includes(id));
    return shared.length === 1;
  });
  coastalEdges.sort((a, b) => Math.atan2(a.z, a.x) - Math.atan2(b.z, b.x));

  const portTypes: Array<'ANY' | CatanResource> = shuffleWithRng(
    ['ANY', 'ANY', 'ANY', 'ANY', 'wood', 'brick', 'wool', 'grain', 'ore'],
    rand
  );
  const portEdgeIndices = [0, 3, 7, 10, 13, 17, 20, 23, 27];
  portEdgeIndices.forEach((edgePos, pIdx) => {
    const edge = coastalEdges[edgePos % coastalEdges.length];
    if (edge && portTypes[pIdx]) {
      vertices[edge.v1].port = portTypes[pIdx];
      vertices[edge.v2].port = portTypes[pIdx];
    }
  });

  return { hexes, vertices, edges, robberHexId };
}

function buildOfficialDevDeck(rand: () => number): CatanDevType[] {
  const deck: CatanDevType[] = [
    ...Array<CatanDevType>(14).fill('KNIGHT'),
    ...Array<CatanDevType>(5).fill('VP'),
    ...Array<CatanDevType>(2).fill('ROAD_BUILDING'),
    ...Array<CatanDevType>(2).fill('YEAR_OF_PLENTY'),
    ...Array<CatanDevType>(2).fill('MONOPOLY'),
  ];
  return shuffleWithRng(deck, rand);
}

function cloneCatanState(state: CatanState): CatanState {
  return {
    phase: state.phase,
    setupStep: state.setupStep,
    setupOrder: [...state.setupOrder],
    lastSetupVertex: state.lastSetupVertex,
    hexes: state.hexes.map((h) => ({ ...h })),
    vertices: state.vertices.map((v) => ({
      ...v,
      hexIds: [...v.hexIds],
      adjVertices: [...v.adjVertices],
      adjEdges: [...v.adjEdges],
    })),
    edges: state.edges.map((e) => ({ ...e })),
    robberHexId: state.robberHexId,
    devDeck: [...state.devDeck],
    players: state.players.map((p) => ({
      ...p,
      resources: { ...p.resources },
      devCards: [...p.devCards],
      newDevCards: [...p.newDevCards],
    })),
    currentSeat: state.currentSeat,
    dice: [state.dice[0], state.dice[1]],
    playedDevThisTurn: state.playedDevThisTurn,
    freeRoadsLeft: state.freeRoadsLeft,
    longestRoadSeat: state.longestRoadSeat,
    largestArmySeat: state.largestArmySeat,
    pendingTrade: state.pendingTrade
      ? {
          fromSeat: state.pendingTrade.fromSeat,
          give: { ...state.pendingTrade.give },
          want: { ...state.pendingTrade.want },
        }
      : null,
    logs: [...state.logs],
    moveCount: state.moveCount,
    winnerSeat: state.winnerSeat,
    winReason: state.winReason,
  };
}

export function computePlayerLongestRoad(state: Pick<CatanState, 'vertices' | 'edges'>, seatIndex: number): number {
  const ownedEdges = state.edges.filter((e) => e.ownerSeat === seatIndex);
  if (ownedEdges.length === 0) return 0;

  const adjOwnedByVertex: Record<number, CatanEdge[]> = {};
  for (const e of ownedEdges) {
    if (!adjOwnedByVertex[e.v1]) adjOwnedByVertex[e.v1] = [];
    if (!adjOwnedByVertex[e.v2]) adjOwnedByVertex[e.v2] = [];
    adjOwnedByVertex[e.v1].push(e);
    adjOwnedByVertex[e.v2].push(e);
  }

  let best = 0;
  const visitedEdge: Record<number, boolean> = {};

  const dfs = (vertexId: number, length: number) => {
    if (length > best) best = length;
    const incident = adjOwnedByVertex[vertexId];
    if (!incident) return;

    for (const edge of incident) {
      if (visitedEdge[edge.id]) continue;
      const nextVertexId = edge.v1 === vertexId ? edge.v2 : edge.v1;
      visitedEdge[edge.id] = true;
      const nextVertex = state.vertices[nextVertexId];
      // Cannot traverse THROUGH an opponent's building
      const blockedByOpponent =
        nextVertex.ownerSeat !== null && nextVertex.ownerSeat !== seatIndex;
      if (blockedByOpponent) {
        if (length + 1 > best) best = length + 1;
      } else {
        dfs(nextVertexId, length + 1);
      }
      visitedEdge[edge.id] = false;
    }
  };

  for (const vKey of Object.keys(adjOwnedByVertex)) {
    dfs(Number(vKey), 0);
  }
  return best;
}

function updateLongestRoad(state: CatanState): void {
  const lengths = state.players.map((p) => computePlayerLongestRoad(state, p.seatIndex));
  const currentHolder = state.longestRoadSeat;
  const currentHolderLen = currentHolder !== null ? lengths[currentHolder] : 0;

  let maxLen = 0;
  for (const len of lengths) {
    if (len > maxLen) maxLen = len;
  }

  if (maxLen < 5) {
    state.longestRoadSeat = null;
    return;
  }

  // Official rule: current holder keeps Longest Road while >= 5 unless strictly surpassed
  if (currentHolder !== null && currentHolderLen >= 5 && maxLen === currentHolderLen) {
    return;
  }

  const leaders = state.players
    .map((p) => p.seatIndex)
    .filter((seat) => lengths[seat] === maxLen);

  if (leaders.length === 1) {
    if (state.longestRoadSeat !== leaders[0]) {
      state.longestRoadSeat = leaders[0];
      pushLog(
        state,
        `${state.players[leaders[0]].name} giành Đường Dài Nhất (${maxLen} đoạn, +2 VP)!`
      );
    }
  } else {
    // Broken road tie with no single leader -> nobody holds it
    state.longestRoadSeat = null;
  }
}

function updateLargestArmy(state: CatanState, seatIndex: number): void {
  const player = state.players[seatIndex];
  if (player.knightsPlayed < 3) return;
  const holder = state.largestArmySeat;
  if (holder === null) {
    state.largestArmySeat = seatIndex;
    pushLog(state, `${player.name} giành Đội Quân Mạnh Nhất (${player.knightsPlayed} Hiệp sĩ, +2 VP)!`);
  } else if (holder !== seatIndex && player.knightsPlayed > state.players[holder].knightsPlayed) {
    state.largestArmySeat = seatIndex;
    pushLog(state, `${player.name} chiếm Đội Quân Mạnh Nhất (${player.knightsPlayed} Hiệp sĩ, +2 VP)!`);
  }
}

function computePublicVp(state: Pick<CatanState, 'vertices' | 'longestRoadSeat' | 'largestArmySeat'>, seatIndex: number): number {
  let vp = 0;
  for (const v of state.vertices) {
    if (v.ownerSeat === seatIndex) {
      vp += v.building === 'CITY' ? 2 : 1;
    }
  }
  if (state.longestRoadSeat === seatIndex) vp += 2;
  if (state.largestArmySeat === seatIndex) vp += 2;
  return vp;
}

function recomputeAllVpAndCheckWin(state: CatanState, activeSeat: number): void {
  for (const p of state.players) {
    const pub = computePublicVp(state, p.seatIndex);
    const hiddenVp =
      p.devCards.filter((c) => c === 'VP').length +
      p.newDevCards.filter((c) => c === 'VP').length;
    p.vp = pub + hiddenVp;
  }

  const active = state.players[activeSeat];
  if (active && active.vp >= 10) {
    state.phase = 'GAME_OVER';
    state.winnerSeat = active.seatIndex;
    state.winReason = `${active.name} đạt ${active.vp} Điểm Chiến Thắng (VP) và làm chủ đảo Catan!`;
    pushLog(state, state.winReason);
  }
}

export function getPlayerBankTradeRatio(
  state: Pick<CatanState, 'vertices'>,
  seatIndex: number,
  give: CatanResource
): number {
  let ratio = 4;
  for (const v of state.vertices) {
    if (v.ownerSeat !== seatIndex || !v.port) continue;
    if (v.port === give) return 2;
    if (v.port === 'ANY') ratio = Math.min(ratio, 3);
  }
  return ratio;
}

export function getValidSettlementVertices(
  state: Pick<CatanState, 'vertices' | 'edges' | 'phase'>,
  seatIndex: number
): number[] {
  const valid: number[] = [];
  const isSetup = state.phase === 'SETUP_SETTLEMENT';
  for (const v of state.vertices) {
    if (v.ownerSeat !== null) continue;
    // Distance rule: no adjacent vertex can be occupied
    if (v.adjVertices.some((adjId) => state.vertices[adjId].ownerSeat !== null)) continue;
    if (!isSetup) {
      // Must connect to at least one owned road during main phase
      const touchesOwnRoad = v.adjEdges.some((eId) => state.edges[eId].ownerSeat === seatIndex);
      if (!touchesOwnRoad) continue;
    }
    valid.push(v.id);
  }
  return valid;
}

export function getValidRoadEdges(
  state: Pick<CatanState, 'vertices' | 'edges' | 'phase' | 'lastSetupVertex'>,
  seatIndex: number
): number[] {
  const valid: number[] = [];
  const isSetup = state.phase === 'SETUP_ROAD';

  for (const e of state.edges) {
    if (e.ownerSeat !== null) continue;
    if (isSetup) {
      if (state.lastSetupVertex !== null && (e.v1 === state.lastSetupVertex || e.v2 === state.lastSetupVertex)) {
        valid.push(e.id);
      }
      continue;
    }

    // Main phase: connects to own building OR to an owned road at a vertex NOT blocked by an opponent's building
    const endpoints = [state.vertices[e.v1], state.vertices[e.v2]];
    let connected = false;
    for (const v of endpoints) {
      if (v.ownerSeat === seatIndex) {
        connected = true;
        break;
      }
      if (v.ownerSeat === null) {
        if (v.adjEdges.some((adjEId) => state.edges[adjEId].ownerSeat === seatIndex)) {
          connected = true;
          break;
        }
      }
    }
    if (connected) valid.push(e.id);
  }
  return valid;
}

export function getValidCityVertices(
  state: Pick<CatanState, 'vertices'>,
  seatIndex: number
): number[] {
  return state.vertices
    .filter((v) => v.ownerSeat === seatIndex && v.building === 'SETTLEMENT')
    .map((v) => v.id);
}

export function getRobberStealCandidates(
  state: Pick<CatanState, 'vertices'>,
  hexId: number,
  moverSeat: number,
  playerResourceCounts: number[]
): number[] {
  const victims: number[] = [];
  for (const v of state.vertices) {
    if (
      v.hexIds.includes(hexId) &&
      v.ownerSeat !== null &&
      v.ownerSeat !== moverSeat &&
      (playerResourceCounts[v.ownerSeat] ?? 0) > 0 &&
      !victims.includes(v.ownerSeat)
    ) {
      victims.push(v.ownerSeat);
    }
  }
  return victims;
}

function executeRobberMove(
  next: CatanState,
  seatIndex: number,
  hexId: number,
  stealSeat: unknown,
  rand: () => number
): string | null {
  if (!Number.isInteger(hexId) || hexId < 0 || hexId >= next.hexes.length) {
    return 'Ô lục giác không hợp lệ.';
  }
  if (hexId === next.robberHexId) {
    return 'Phải di chuyển Tướng cướp sang một ô lục giác khác vị trí hiện tại.';
  }

  next.robberHexId = hexId;
  const mover = next.players[seatIndex];
  const counts = next.players.map((p) => totalResources(p.resources));
  const candidates = getRobberStealCandidates(next, hexId, seatIndex, counts);

  let stolenNote = '';
  if (candidates.length > 0) {
    let targetSeat = candidates[0];
    if (typeof stealSeat === 'number' && candidates.includes(stealSeat)) {
      targetSeat = stealSeat;
    } else {
      // Default to highest-VP candidate
      targetSeat = candidates
        .slice()
        .sort((a, b) => next.players[b].vp - next.players[a].vp)[0];
    }
    const victim = next.players[targetSeat];
    const bag: CatanResource[] = [];
    for (const r of CATAN_RESOURCES) {
      for (let i = 0; i < victim.resources[r]; i++) bag.push(r);
    }
    if (bag.length > 0) {
      const picked = bag[Math.floor(rand() * bag.length)];
      victim.resources[picked] -= 1;
      mover.resources[picked] += 1;
      stolenNote = ` và cướp 1 tài nguyên từ ${victim.name}`;
    }
  }

  pushLog(next, `${mover.name} đặt Tướng cướp lên ô #${hexId + 1}${stolenNote}.`);
  return null;
}

export function createCatanState(
  seats: EngineSeat[],
  _settings?: Partial<RoomSettings>,
  now = Date.now()
): CatanState {
  const playerCount = Math.max(2, Math.min(4, seats.length));
  const rand = createRng(now + playerCount * 1337);
  const { hexes, vertices, edges, robberHexId } = buildIslandGeometry(rand);
  const devDeck = buildOfficialDevDeck(rand);

  const forward = Array.from({ length: playerCount }, (_, i) => i);
  const setupOrder = [...forward, ...forward.slice().reverse()];

  const players: CatanPlayer[] = seats.slice(0, playerCount).map((seat) => ({
    seatIndex: seat.seatIndex,
    playerId: seat.playerId,
    name: seat.name,
    color: seat.color,
    resources: emptyResources(),
    devCards: [],
    newDevCards: [],
    knightsPlayed: 0,
    settlementsLeft: 5,
    citiesLeft: 4,
    roadsLeft: 15,
    vp: 0,
  }));

  return {
    phase: 'SETUP_SETTLEMENT',
    setupStep: 0,
    setupOrder,
    lastSetupVertex: null,
    hexes,
    vertices,
    edges,
    robberHexId,
    devDeck,
    players,
    currentSeat: setupOrder[0],
    dice: [0, 0],
    playedDevThisTurn: false,
    freeRoadsLeft: 0,
    longestRoadSeat: null,
    largestArmySeat: null,
    pendingTrade: null,
    logs: [
      `Khởi tạo đảo Catan (${playerCount} người chơi). ${players[0]?.name ?? 'Người chơi 1'} dựng Làng đầu tiên.`,
    ],
    moveCount: 0,
    winnerSeat: null,
    winReason: null,
  };
}

export function applyCatanAction(
  state: CatanState,
  seatIndex: number,
  _actorId: string,
  action: Record<string, unknown>,
  now = Date.now()
): { state: CatanState; error?: string } {
  if (state.phase === 'GAME_OVER' || state.winnerSeat !== null) {
    return { state, error: 'Ván Catan đã kết thúc.' };
  }

  const type = typeof action.type === 'string' ? action.type : '';
  const next = cloneCatanState(state);
  const rand = createRng(now + state.moveCount * 97 + seatIndex * 13);

  // Special case: another player accepting a pending player trade
  if (type === 'ACCEPT_TRADE') {
    if (!next.pendingTrade) {
      return { state, error: 'Không có đề nghị giao dịch nào đang mở.' };
    }
    if (seatIndex === next.pendingTrade.fromSeat) {
      return { state, error: 'Bạn không thể tự chấp nhận giao dịch của chính mình.' };
    }
    const offerer = next.players[next.pendingTrade.fromSeat];
    const accepter = next.players[seatIndex];
    if (!offerer || !accepter) {
      return { state, error: 'Người chơi giao dịch không hợp lệ.' };
    }
    for (const r of CATAN_RESOURCES) {
      const giveQty = next.pendingTrade.give[r] ?? 0;
      const wantQty = next.pendingTrade.want[r] ?? 0;
      if (offerer.resources[r] < giveQty) {
        return { state, error: `${offerer.name} không còn đủ ${CATAN_RESOURCE_LABELS[r]}.` };
      }
      if (accepter.resources[r] < wantQty) {
        return { state, error: `Bạn không đủ ${CATAN_RESOURCE_LABELS[r]} để chấp nhận giao dịch.` };
      }
    }
    for (const r of CATAN_RESOURCES) {
      const giveQty = next.pendingTrade.give[r] ?? 0;
      const wantQty = next.pendingTrade.want[r] ?? 0;
      offerer.resources[r] = offerer.resources[r] - giveQty + wantQty;
      accepter.resources[r] = accepter.resources[r] - wantQty + giveQty;
    }
    next.pendingTrade = null;
    next.moveCount += 1;
    pushLog(next, `${accepter.name} đã chấp nhận giao dịch với ${offerer.name}.`);
    return { state: next };
  }

  if (seatIndex !== state.currentSeat) {
    return { state, error: 'Chưa tới lượt của bạn.' };
  }

  const player = next.players[seatIndex];
  if (!player) {
    return { state, error: 'Không tìm thấy người chơi.' };
  }

  // PHASE 1: Snake Setup - Place Settlement
  if (next.phase === 'SETUP_SETTLEMENT') {
    if (type !== 'PLACE_SETTLEMENT') {
      return { state, error: 'Hãy chọn 1 giao điểm hợp lệ để đặt Làng khởi đầu.' };
    }
    const vertexId = Number(action.vertexId);
    const validVerts = getValidSettlementVertices(next, seatIndex);
    if (!validVerts.includes(vertexId)) {
      return { state, error: 'Giao điểm này vi phạm Quy tắc Khoảng cách hoặc đã có nhà.' };
    }

    const v = next.vertices[vertexId];
    v.ownerSeat = seatIndex;
    v.building = 'SETTLEMENT';
    player.settlementsLeft -= 1;
    next.lastSetupVertex = vertexId;

    // Second setup settlement grants 1 starting resource from each adjacent non-desert hex
    let gainedNote = '';
    if (next.setupStep >= next.players.length) {
      const gained: string[] = [];
      for (const hId of v.hexIds) {
        const hex = next.hexes[hId];
        if (hex && hex.terrain !== 'desert') {
          player.resources[hex.terrain] += 1;
          gained.push(CATAN_RESOURCE_LABELS[hex.terrain]);
        }
      }
      if (gained.length > 0) {
        gainedNote = ` (nhận ${gained.join(', ')})`;
      }
    }

    next.phase = 'SETUP_ROAD';
    next.moveCount += 1;
    recomputeAllVpAndCheckWin(next, seatIndex);
    pushLog(next, `${player.name} dựng Làng khởi đầu${gainedNote}. Hãy đặt 1 Đường nối liền.`);
    return { state: next };
  }

  // PHASE 2: Snake Setup - Place Road
  if (next.phase === 'SETUP_ROAD') {
    if (type !== 'PLACE_ROAD') {
      return { state, error: 'Hãy đặt 1 Đường nối trực tiếp với Làng vừa dựng.' };
    }
    const edgeId = Number(action.edgeId);
    const validEdges = getValidRoadEdges(next, seatIndex);
    if (!validEdges.includes(edgeId)) {
      return { state, error: 'Đoạn đường phải nối liền với Làng vừa dựng.' };
    }

    next.edges[edgeId].ownerSeat = seatIndex;
    player.roadsLeft -= 1;
    next.lastSetupVertex = null;
    next.setupStep += 1;
    next.moveCount += 1;

    if (next.setupStep >= next.setupOrder.length) {
      next.phase = 'ROLL';
      next.currentSeat = 0;
      pushLog(
        next,
        `Hoàn tất dàn trận! ${next.players[0].name} tung xúc xắc mở màn.`
      );
    } else {
      next.currentSeat = next.setupOrder[next.setupStep];
      next.phase = 'SETUP_SETTLEMENT';
      pushLog(next, `${next.players[next.currentSeat].name} chọn vị trí dựng Làng tiếp theo.`);
    }
    return { state: next };
  }

  // PHASE 3: ROLL (can roll dice OR play Knight before rolling)
  if (next.phase === 'ROLL') {
    if (type === 'PLAY_KNIGHT' || (type === 'PLAY_DEV_CARD' && action.cardType === 'KNIGHT')) {
      if (next.playedDevThisTurn) {
        return { state, error: 'Mỗi lượt chỉ được chơi tối đa 1 thẻ Phát triển.' };
      }
      const kIdx = player.devCards.indexOf('KNIGHT');
      if (kIdx < 0) {
        return { state, error: 'Bạn chưa có thẻ Hiệp Sĩ sẵn sàng chơi (thẻ mới mua chờ lượt sau).' };
      }
      player.devCards.splice(kIdx, 1);
      player.knightsPlayed += 1;
      next.playedDevThisTurn = true;
      updateLargestArmy(next, seatIndex);
      recomputeAllVpAndCheckWin(next, seatIndex);
      next.moveCount += 1;

      if (next.winnerSeat !== null) return { state: next };

      if (typeof action.hexId === 'number') {
        const err = executeRobberMove(next, seatIndex, action.hexId, action.stealSeat, rand);
        if (err) return { state, error: err };
        return { state: next };
      }

      next.phase = 'MOVE_ROBBER';
      pushLog(next, `${player.name} kích hoạt Hiệp Sĩ trước khi tung xúc xắc — hãy di chuyển Tướng cướp.`);
      return { state: next };
    }

    if (type !== 'ROLL_DICE') {
      return { state, error: 'Hãy tung xúc xắc (hoặc chơi Hiệp Sĩ) để bắt đầu lượt.' };
    }

    const d1 = 1 + Math.floor(rand() * 6);
    const d2 = 1 + Math.floor(rand() * 6);
    const sum = d1 + d2;
    next.dice = [d1, d2];
    next.moveCount += 1;

    if (sum === 7) {
      // Official 7-roll discard: anyone with > 7 cards discards floor(total / 2) balanced resources
      const discardNotes: string[] = [];
      for (const p of next.players) {
        const tot = totalResources(p.resources);
        if (tot > 7) {
          let toDrop = Math.floor(tot / 2);
          let dropped = 0;
          while (toDrop > 0) {
            const richest = CATAN_RESOURCES.slice().sort((a, b) => p.resources[b] - p.resources[a])[0];
            if (p.resources[richest] <= 0) break;
            p.resources[richest] -= 1;
            toDrop -= 1;
            dropped += 1;
          }
          discardNotes.push(`${p.name} (-${dropped} lá)`);
        }
      }
      const note = discardNotes.length > 0 ? ` · Xả bài: ${discardNotes.join(', ')}` : '';
      next.phase = 'MOVE_ROBBER';
      pushLog(next, `${player.name} tung ra 7 (${d1}+${d2})${note}. Hãy di chuyển Tướng cướp!`);
      return { state: next };
    }

    // Produce resources on matching non-robbed hexes
    const gainsBySeat: Record<number, number> = {};
    for (const hex of next.hexes) {
      if (hex.numberToken !== sum || hex.id === next.robberHexId || hex.terrain === 'desert') {
        continue;
      }
      for (const v of next.vertices) {
        if (v.ownerSeat !== null && v.hexIds.includes(hex.id)) {
          const amount = v.building === 'CITY' ? 2 : 1;
          next.players[v.ownerSeat].resources[hex.terrain] += amount;
          gainsBySeat[v.ownerSeat] = (gainsBySeat[v.ownerSeat] ?? 0) + amount;
        }
      }
    }

    const gainSummary = Object.keys(gainsBySeat)
      .map((s) => `${next.players[Number(s)].name} +${gainsBySeat[Number(s)]}`)
      .join(', ');
    next.phase = 'MAIN';
    pushLog(
      next,
      `${player.name} tung ra ${sum} (${d1}+${d2})${gainSummary ? ` · Thu hoạch: ${gainSummary}` : ' · Không ai thu hoạch'}.`
    );
    return { state: next };
  }

  // PHASE 4: MOVE_ROBBER
  if (next.phase === 'MOVE_ROBBER') {
    if (type !== 'MOVE_ROBBER') {
      return { state, error: 'Hãy chọn một ô lục giác khác để đặt Tướng cướp.' };
    }
    const hexId = Number(action.hexId);
    const err = executeRobberMove(next, seatIndex, hexId, action.stealSeat, rand);
    if (err) return { state, error: err };
    next.moveCount += 1;
    // Return to ROLL if Knight was played before rolling dice, else MAIN
    next.phase = next.dice[0] === 0 ? 'ROLL' : 'MAIN';
    return { state: next };
  }

  // PHASE 5: MAIN
  if (next.phase === 'MAIN') {
    if (type === 'BUILD_ROAD') {
      if (player.roadsLeft <= 0) {
        return { state, error: 'Bạn đã dùng hết 15 đoạn Đường.' };
      }
      const edgeId = Number(action.edgeId);
      const validEdges = getValidRoadEdges(next, seatIndex);
      if (!validEdges.includes(edgeId)) {
        return { state, error: 'Vị trí đặt Đường không hợp lệ hoặc không nối liền mạng lưới của bạn.' };
      }
      const isFree = next.freeRoadsLeft > 0;
      if (!isFree && (player.resources.wood < 1 || player.resources.brick < 1)) {
        return { state, error: 'Cần 1 Gỗ + 1 Gạch để xây Đường.' };
      }
      if (isFree) {
        next.freeRoadsLeft -= 1;
      } else {
        player.resources.wood -= 1;
        player.resources.brick -= 1;
      }
      next.edges[edgeId].ownerSeat = seatIndex;
      player.roadsLeft -= 1;
      next.moveCount += 1;
      pushLog(next, `${player.name} xây 1 Đường${isFree ? ' (miễn phí)' : ''}.`);
      updateLongestRoad(next);
      recomputeAllVpAndCheckWin(next, seatIndex);
      return { state: next };
    }

    if (type === 'BUILD_SETTLEMENT') {
      if (player.settlementsLeft <= 0) {
        return { state, error: 'Bạn đã xây hết 5 Làng (hãy nâng cấp Thành phố để hoàn lại Làng).' };
      }
      if (
        player.resources.wood < 1 ||
        player.resources.brick < 1 ||
        player.resources.wool < 1 ||
        player.resources.grain < 1
      ) {
        return { state, error: 'Cần 1 Gỗ + 1 Gạch + 1 Cừu + 1 Lúa để xây Làng.' };
      }
      const vertexId = Number(action.vertexId);
      const validVerts = getValidSettlementVertices(next, seatIndex);
      if (!validVerts.includes(vertexId)) {
        return { state, error: 'Làng phải nối đường của bạn và tuân thủ Quy tắc Khoảng cách.' };
      }

      player.resources.wood -= 1;
      player.resources.brick -= 1;
      player.resources.wool -= 1;
      player.resources.grain -= 1;
      next.vertices[vertexId].ownerSeat = seatIndex;
      next.vertices[vertexId].building = 'SETTLEMENT';
      player.settlementsLeft -= 1;
      next.moveCount += 1;
      pushLog(next, `${player.name} xây thêm 1 Làng (+1 VP).`);
      // Building a settlement can split an opponent's longest road
      updateLongestRoad(next);
      recomputeAllVpAndCheckWin(next, seatIndex);
      return { state: next };
    }

    if (type === 'BUILD_CITY') {
      if (player.citiesLeft <= 0) {
        return { state, error: 'Bạn đã xây tối đa 4 Thành phố.' };
      }
      if (player.resources.grain < 2 || player.resources.ore < 3) {
        return { state, error: 'Cần 2 Lúa + 3 Quặng để nâng cấp Thành phố.' };
      }
      const vertexId = Number(action.vertexId);
      const validCities = getValidCityVertices(next, seatIndex);
      if (!validCities.includes(vertexId)) {
        return { state, error: 'Chỉ có thể nâng cấp Làng của chính bạn thành Thành phố.' };
      }

      player.resources.grain -= 2;
      player.resources.ore -= 3;
      next.vertices[vertexId].building = 'CITY';
      player.citiesLeft -= 1;
      player.settlementsLeft += 1;
      next.moveCount += 1;
      pushLog(next, `${player.name} nâng cấp 1 Thành phố (+1 VP, thu hoạch x2).`);
      recomputeAllVpAndCheckWin(next, seatIndex);
      return { state: next };
    }

    if (type === 'BUY_DEV_CARD') {
      if (next.devDeck.length <= 0) {
        return { state, error: 'Cọc thẻ Phát triển đã hết.' };
      }
      if (player.resources.wool < 1 || player.resources.grain < 1 || player.resources.ore < 1) {
        return { state, error: 'Cần 1 Cừu + 1 Lúa + 1 Quặng để mua thẻ Phát triển.' };
      }

      player.resources.wool -= 1;
      player.resources.grain -= 1;
      player.resources.ore -= 1;
      const drawn = next.devDeck.pop()!;
      player.newDevCards.push(drawn);
      next.moveCount += 1;
      pushLog(next, `${player.name} mua 1 thẻ Phát triển.`);
      recomputeAllVpAndCheckWin(next, seatIndex);
      return { state: next };
    }

    if (type === 'PLAY_DEV_CARD' || type === 'PLAY_KNIGHT') {
      const cardType = (type === 'PLAY_KNIGHT' ? 'KNIGHT' : action.cardType) as CatanDevType;
      if (cardType === 'VP') {
        return { state, error: 'Thẻ Điểm Chiến Thắng (VP) được tự động cộng vào tổng điểm.' };
      }
      if (next.playedDevThisTurn) {
        return { state, error: 'Mỗi lượt chỉ được chơi tối đa 1 thẻ Phát triển.' };
      }
      const idx = player.devCards.indexOf(cardType);
      if (idx < 0) {
        return { state, error: 'Bạn không có thẻ này sẵn sàng chơi trong lượt hiện tại.' };
      }

      player.devCards.splice(idx, 1);
      next.playedDevThisTurn = true;
      next.moveCount += 1;

      if (cardType === 'KNIGHT') {
        player.knightsPlayed += 1;
        updateLargestArmy(next, seatIndex);
        recomputeAllVpAndCheckWin(next, seatIndex);
        if (next.winnerSeat !== null) return { state: next };

        if (typeof action.hexId === 'number') {
          const err = executeRobberMove(next, seatIndex, action.hexId, action.stealSeat, rand);
          if (err) return { state, error: err };
          return { state: next };
        }
        next.phase = 'MOVE_ROBBER';
        pushLog(next, `${player.name} chơi Hiệp Sĩ — hãy di chuyển Tướng cướp.`);
        return { state: next };
      }

      if (cardType === 'ROAD_BUILDING') {
        const grant = Math.min(2, player.roadsLeft);
        next.freeRoadsLeft += grant;
        pushLog(next, `${player.name} chơi Mở Đường (+${grant} Đường miễn phí).`);
        return { state: next };
      }

      if (cardType === 'YEAR_OF_PLENTY') {
        const r1 = action.resource;
        const r2 = action.resource2 ?? action.resource;
        if (!isResource(r1) || !isResource(r2)) {
          return { state, error: 'Vui lòng chọn 2 tài nguyên cho thẻ Năm Bội Thu.' };
        }
        player.resources[r1] += 1;
        player.resources[r2] += 1;
        pushLog(
          next,
          `${player.name} chơi Năm Bội Thu, nhận ${CATAN_RESOURCE_LABELS[r1]} & ${CATAN_RESOURCE_LABELS[r2]}.`
        );
        return { state: next };
      }

      if (cardType === 'MONOPOLY') {
        const res = action.resource;
        if (!isResource(res)) {
          return { state, error: 'Vui lòng chọn 1 loại tài nguyên cho thẻ Độc Quyền.' };
        }
        let seized = 0;
        for (const other of next.players) {
          if (other.seatIndex === seatIndex) continue;
          seized += other.resources[res];
          other.resources[res] = 0;
        }
        player.resources[res] += seized;
        pushLog(
          next,
          `${player.name} chơi Độc Quyền ${CATAN_RESOURCE_LABELS[res]} và thu toàn bộ ${seized} lá từ đối thủ!`
        );
        return { state: next };
      }

      return { state, error: 'Loại thẻ Phát triển không hợp lệ.' };
    }

    if (type === 'BANK_TRADE') {
      const give = action.give;
      const want = action.want;
      if (!isResource(give) || !isResource(want) || give === want) {
        return { state, error: 'Hãy chọn 2 loại tài nguyên khác nhau để đổi với Ngân hàng/Cảng.' };
      }
      const ratio = getPlayerBankTradeRatio(next, seatIndex, give);
      if (player.resources[give] < ratio) {
        return {
          state,
          error: `Cần ${ratio} ${CATAN_RESOURCE_LABELS[give]} để đổi lấy 1 ${CATAN_RESOURCE_LABELS[want]}.`,
        };
      }
      player.resources[give] -= ratio;
      player.resources[want] += 1;
      next.moveCount += 1;
      pushLog(
        next,
        `${player.name} đổi ${ratio} ${CATAN_RESOURCE_LABELS[give]} lấy 1 ${CATAN_RESOURCE_LABELS[want]} (${ratio}:1).`
      );
      return { state: next };
    }

    if (type === 'OFFER_TRADE') {
      const rawGive = (action.give ?? {}) as Record<string, unknown>;
      const rawWant = (action.want ?? {}) as Record<string, unknown>;
      const give: Partial<Record<CatanResource, number>> = {};
      const want: Partial<Record<CatanResource, number>> = {};
      let giveSum = 0;
      let wantSum = 0;

      for (const r of CATAN_RESOURCES) {
        const g = Math.max(0, Math.floor(Number(rawGive[r] ?? 0)));
        const w = Math.max(0, Math.floor(Number(rawWant[r] ?? 0)));
        if (g > player.resources[r]) {
          return { state, error: `Bạn không đủ ${CATAN_RESOURCE_LABELS[r]} để chào đổi.` };
        }
        if (g > 0) {
          give[r] = g;
          giveSum += g;
        }
        if (w > 0) {
          want[r] = w;
          wantSum += w;
        }
      }
      if (giveSum === 0 || wantSum === 0) {
        return { state, error: 'Giao dịch cần có ít nhất 1 tài nguyên đưa ra và 1 tài nguyên cần nhận.' };
      }
      next.pendingTrade = { fromSeat: seatIndex, give, want };
      next.moveCount += 1;
      pushLog(next, `${player.name} mở đề nghị giao dịch với cả bàn.`);
      return { state: next };
    }

    if (type === 'CANCEL_TRADE') {
      next.pendingTrade = null;
      return { state: next };
    }

    if (type === 'END_TURN') {
      // Promote newly bought dev cards to playable next turn
      if (player.newDevCards.length > 0) {
        player.devCards.push(...player.newDevCards);
        player.newDevCards = [];
      }
      next.playedDevThisTurn = false;
      next.freeRoadsLeft = 0;
      next.pendingTrade = null;
      next.dice = [0, 0];
      next.currentSeat = (next.currentSeat + 1) % next.players.length;
      next.phase = 'ROLL';
      next.moveCount += 1;
      pushLog(next, `Kết thúc lượt. Tới lượt ${next.players[next.currentSeat].name} tung xúc xắc.`);
      return { state: next };
    }
  }

  return { state, error: `Hành động không hợp lệ ở pha ${state.phase}: ${type}` };
}

export function getCatanActiveSeat(state: CatanState): number | null {
  if (state.phase === 'GAME_OVER' || state.winnerSeat !== null) return null;
  return state.currentSeat;
}

function scoreVertexForAI(state: CatanState, vertexId: number): number {
  const v = state.vertices[vertexId];
  let score = 0;
  const seenTerrains: CatanTerrain[] = [];
  for (const hId of v.hexIds) {
    const h = state.hexes[hId];
    if (!h || h.terrain === 'desert' || !h.numberToken) continue;
    const pips = TOKEN_PIPS[h.numberToken] ?? 0;
    score += pips * 2.2;
    if (!seenTerrains.includes(h.terrain)) {
      seenTerrains.push(h.terrain);
      score += 1.4; // Resource diversity bonus
    }
    if (h.terrain === 'grain' || h.terrain === 'ore') score += 0.5;
  }
  if (v.port === 'ANY') score += 1.5;
  else if (v.port) score += 2.0;
  return score;
}

export function pickCatanAIAction(
  state: CatanState,
  seatIndex: number,
  difficulty: AIDifficulty
): Record<string, unknown> | null {
  if (state.phase === 'GAME_OVER' || state.winnerSeat !== null) return null;
  if (state.currentSeat !== seatIndex) return null;
  const player = state.players[seatIndex];
  if (!player) return null;

  // 1. Setup settlement
  if (state.phase === 'SETUP_SETTLEMENT') {
    const valid = getValidSettlementVertices(state, seatIndex);
    if (valid.length === 0) return null;
    valid.sort((a, b) => scoreVertexForAI(state, b) - scoreVertexForAI(state, a));
    const pickIdx = difficulty === 'easy' && valid.length > 2 ? Math.floor(Math.random() * 3) : 0;
    return { type: 'PLACE_SETTLEMENT', vertexId: valid[pickIdx] };
  }

  // 2. Setup road
  if (state.phase === 'SETUP_ROAD') {
    const valid = getValidRoadEdges(state, seatIndex);
    if (valid.length === 0) return null;
    // Point road toward best adjacent future settlement spot
    valid.sort((a, b) => {
      const ea = state.edges[a];
      const eb = state.edges[b];
      const otherA = ea.v1 === state.lastSetupVertex ? ea.v2 : ea.v1;
      const otherB = eb.v1 === state.lastSetupVertex ? eb.v2 : eb.v1;
      return scoreVertexForAI(state, otherB) - scoreVertexForAI(state, otherA);
    });
    return { type: 'PLACE_ROAD', edgeId: valid[0] };
  }

  // 3. Roll phase (optionally play Knight if robber is blocking own high-pip hex)
  if (state.phase === 'ROLL') {
    if (
      difficulty !== 'easy' &&
      !state.playedDevThisTurn &&
      player.devCards.includes('KNIGHT')
    ) {
      const robberBlocksMe = state.vertices.some(
        (v) => v.ownerSeat === seatIndex && v.hexIds.includes(state.robberHexId)
      );
      if (robberBlocksMe) {
        return { type: 'PLAY_DEV_CARD', cardType: 'KNIGHT' };
      }
    }
    return { type: 'ROLL_DICE' };
  }

  // 4. Move Robber
  if (state.phase === 'MOVE_ROBBER') {
    let bestHexId = state.hexes.find((h) => h.id !== state.robberHexId)?.id ?? 0;
    let bestScore = -999;
    for (const h of state.hexes) {
      if (h.id === state.robberHexId) continue;
      let s = 0;
      const pips = h.numberToken ? TOKEN_PIPS[h.numberToken] ?? 0 : 0;
      for (const v of state.vertices) {
        if (!v.hexIds.includes(h.id) || v.ownerSeat === null) continue;
        const mult = v.building === 'CITY' ? 2 : 1;
        if (v.ownerSeat === seatIndex) {
          s -= 20 * mult;
        } else {
          const opp = state.players[v.ownerSeat];
          s += (pips + opp.vp) * mult;
        }
      }
      if (s > bestScore) {
        bestScore = s;
        bestHexId = h.id;
      }
    }
    const counts = state.players.map((p) => totalResources(p.resources));
    const victims = getRobberStealCandidates(state, bestHexId, seatIndex, counts);
    const stealSeat =
      victims.length > 0
        ? victims.slice().sort((a, b) => state.players[b].vp - state.players[a].vp)[0]
        : undefined;
    return { type: 'MOVE_ROBBER', hexId: bestHexId, stealSeat };
  }

  // 5. MAIN phase
  if (state.phase === 'MAIN') {
    // Use free roads from Road Building first
    if (state.freeRoadsLeft > 0 && player.roadsLeft > 0) {
      const freeEdges = getValidRoadEdges(state, seatIndex);
      if (freeEdges.length > 0) {
        return { type: 'BUILD_ROAD', edgeId: freeEdges[0] };
      }
    }

    // Build City if affordable
    if (player.citiesLeft > 0 && player.resources.grain >= 2 && player.resources.ore >= 3) {
      const cityVerts = getValidCityVertices(state, seatIndex);
      if (cityVerts.length > 0) {
        cityVerts.sort((a, b) => scoreVertexForAI(state, b) - scoreVertexForAI(state, a));
        return { type: 'BUILD_CITY', vertexId: cityVerts[0] };
      }
    }

    // Build Settlement if affordable
    if (
      player.settlementsLeft > 0 &&
      player.resources.wood >= 1 &&
      player.resources.brick >= 1 &&
      player.resources.wool >= 1 &&
      player.resources.grain >= 1
    ) {
      const settVerts = getValidSettlementVertices(state, seatIndex);
      if (settVerts.length > 0) {
        settVerts.sort((a, b) => scoreVertexForAI(state, b) - scoreVertexForAI(state, a));
        return { type: 'BUILD_SETTLEMENT', vertexId: settVerts[0] };
      }
    }

    // Play strategic Dev Cards
    if (!state.playedDevThisTurn) {
      if (player.devCards.includes('ROAD_BUILDING') && player.roadsLeft > 0) {
        const edges = getValidRoadEdges(state, seatIndex);
        if (edges.length > 0) {
          return { type: 'PLAY_DEV_CARD', cardType: 'ROAD_BUILDING' };
        }
      }
      if (player.devCards.includes('YEAR_OF_PLENTY')) {
        const scarcest = CATAN_RESOURCES.slice().sort(
          (a, b) => player.resources[a] - player.resources[b]
        );
        return {
          type: 'PLAY_DEV_CARD',
          cardType: 'YEAR_OF_PLENTY',
          resource: scarcest[0],
          resource2: scarcest[1],
        };
      }
      if (player.devCards.includes('MONOPOLY')) {
        const bestRes = CATAN_RESOURCES.slice().sort((a, b) => {
          const sumB = state.players.reduce((acc, p) => (p.seatIndex === seatIndex ? acc : acc + p.resources[b]), 0);
          const sumA = state.players.reduce((acc, p) => (p.seatIndex === seatIndex ? acc : acc + p.resources[a]), 0);
          return sumB - sumA;
        })[0];
        return { type: 'PLAY_DEV_CARD', cardType: 'MONOPOLY', resource: bestRes };
      }
      if (player.devCards.includes('KNIGHT') && difficulty !== 'easy') {
        return { type: 'PLAY_DEV_CARD', cardType: 'KNIGHT' };
      }
    }

    // Build Road to expand toward open settlement spots or Longest Road
    if (player.roadsLeft > 0 && player.resources.wood >= 1 && player.resources.brick >= 1) {
      const validEdges = getValidRoadEdges(state, seatIndex);
      const hasOpenSettlementSpot = getValidSettlementVertices(state, seatIndex).length > 0;
      if (validEdges.length > 0 && (!hasOpenSettlementSpot || player.roadsLeft > 7 || difficulty === 'hard')) {
        validEdges.sort((a, b) => {
          const ea = state.edges[a];
          const eb = state.edges[b];
          const sa = Math.max(scoreVertexForAI(state, ea.v1), scoreVertexForAI(state, ea.v2));
          const sb = Math.max(scoreVertexForAI(state, eb.v1), scoreVertexForAI(state, eb.v2));
          return sb - sa;
        });
        return { type: 'BUILD_ROAD', edgeId: validEdges[0] };
      }
    }

    // Buy Dev Card if affordable
    if (
      state.devDeck.length > 0 &&
      player.resources.wool >= 1 &&
      player.resources.grain >= 1 &&
      player.resources.ore >= 1
    ) {
      return { type: 'BUY_DEV_CARD' };
    }

    // Bank/Port trade when holding excess of one resource
    for (const give of CATAN_RESOURCES) {
      const ratio = getPlayerBankTradeRatio(state, seatIndex, give);
      if (player.resources[give] >= ratio + 1 || (totalResources(player.resources) >= 7 && player.resources[give] >= ratio)) {
        const want = CATAN_RESOURCES.filter((r) => r !== give).sort(
          (a, b) => player.resources[a] - player.resources[b]
        )[0];
        if (want) {
          return { type: 'BANK_TRADE', give, want };
        }
      }
    }

    return { type: 'END_TURN' };
  }

  return null;
}

export function sanitizeCatanState(
  state: CatanState,
  viewerId: string | null
): CatanViewState {
  const { devDeck, players, ...rest } = state;
  const mySeat = viewerId ? players.findIndex((p) => p.playerId === viewerId) : -1;

  return {
    ...rest,
    devDeckCount: devDeck.length,
    mySeat,
    players: players.map((p) => {
      const isViewer = viewerId !== null && p.playerId === viewerId;
      const publicVp = computePublicVp(state, p.seatIndex);
      return {
        seatIndex: p.seatIndex,
        playerId: p.playerId,
        name: p.name,
        color: p.color,
        resourceCount: totalResources(p.resources),
        ...(isViewer ? { myResources: { ...p.resources } } : {}),
        devCardCount: p.devCards.length + p.newDevCards.length,
        ...(isViewer
          ? {
              myDevCards: [...p.devCards],
              myNewDevCards: [...p.newDevCards],
              myTotalVp: p.vp,
            }
          : {}),
        knightsPlayed: p.knightsPlayed,
        settlementsLeft: p.settlementsLeft,
        citiesLeft: p.citiesLeft,
        roadsLeft: p.roadsLeft,
        publicVp,
      };
    }),
  };
}
