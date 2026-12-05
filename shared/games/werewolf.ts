export type WerewolfRole =
  | 'WEREWOLF'
  | 'SEER'
  | 'BODYGUARD'
  | 'WITCH'
  | 'HUNTER'
  | 'VILLAGER';

export type WerewolfPhase =
  | 'ROLE_REVEAL'
  | 'NIGHT_BODYGUARD'
  | 'NIGHT_WOLVES'
  | 'NIGHT_SEER'
  | 'NIGHT_WITCH'
  | 'DAWN_ANNOUNCEMENT'
  | 'HUNTER_SHOT'
  | 'DAY_DISCUSSION'
  | 'DAY_VOTE'
  | 'GAME_OVER';

export interface WerewolfPlayer {
  seatIndex: number;
  playerId: string;
  name: string;
  color: string;
  alive: boolean;
  role: WerewolfRole;
  isRevealedDead: boolean;
}

export interface WerewolfPublicPlayer {
  seatIndex: number;
  playerId: string;
  name: string;
  color: string;
  alive: boolean;
  role: WerewolfRole | null; // null if hidden to this viewer
  isRevealedDead: boolean;
}

export interface WerewolfPrivateInfo {
  myRole: WerewolfRole;
  wolfVotes: Record<string, string>;
  seerResult: { targetId: string; targetName: string; isWolf: boolean; night: number } | null;
  witchHealAvailable: boolean;
  witchPoisonAvailable: boolean;
  nightBittenPlayerId: string | null; // only revealed to witch during NIGHT_WITCH
}

export interface WerewolfExecutionResult {
  seq: number;
  dayNumber: number;
  executedId: string | null;
  votes: Record<string, string>;
}

export interface WerewolfFullState {
  dayNumber: number;
  phase: WerewolfPhase;
  phaseDeadline: number;
  players: WerewolfPlayer[];
  // Night tracking
  lastProtectedId: string | null;
  currentProtectedId: string | null;
  wolfVotes: Record<string, string>; // wolfId -> targetId
  bittenTargetId: string | null;
  witchHealUsed: boolean;
  witchPoisonUsed: boolean;
  witchSavedTonight: boolean;
  witchPoisonTargetId: string | null;
  seerChecks: Record<string, { targetId: string; targetName: string; isWolf: boolean; night: number }>;
  // Day voting
  dayVotes: Record<string, string>; // voterId -> targetId ('SKIP' allowed)
  pendingHunterId: string | null;
  pendingHunterReturnPhase: 'DAY_DISCUSSION' | 'NEXT_NIGHT' | null;
  dawnDeaths: string[];
  lastExecution: WerewolfExecutionResult | null;
  announcement: string;
  logs: string[];
  winnerTeam: 'VILLAGERS' | 'WEREWOLVES' | null;
  discussionSeconds: number;
}

export interface WerewolfViewState {
  dayNumber: number;
  phase: WerewolfPhase;
  phaseDeadline: number;
  players: WerewolfPublicPlayer[];
  myInfo: WerewolfPrivateInfo | null;
  dayVotes: Record<string, string>;
  pendingHunterId: string | null;
  dawnDeaths: string[];
  lastExecution: WerewolfExecutionResult | null;
  announcement: string;
  logs: string[];
  winnerTeam: 'VILLAGERS' | 'WEREWOLVES' | null;
}

export const ROLE_META: Record<
  WerewolfRole,
  { name: string; team: 'WEREWOLVES' | 'VILLAGERS'; description: string }
> = {
  WEREWOLF: {
    name: 'Ma Sói',
    team: 'WEREWOLVES',
    description: 'Ban đêm hội ý cùng đồng bọn chọn 1 nạn nhân để cắn. Ban ngày ngụy trang thành Dân Làng.',
  },
  SEER: {
    name: 'Tiên Tri',
    team: 'VILLAGERS',
    description: 'Mỗi đêm soi 1 người chơi để biết người đó thuộc phe Ma Sói hay phe Dân Làng.',
  },
  BODYGUARD: {
    name: 'Bảo Vệ',
    team: 'VILLAGERS',
    description: 'Mỗi đêm bảo vệ 1 người khỏi nanh vuốt Ma Sói (không được bảo vệ cùng 1 người 2 đêm liên tiếp).',
  },
  WITCH: {
    name: 'Phù Thủy',
    team: 'VILLAGERS',
    description: 'Sở hữu 1 Bình Cứu (hồi sinh người bị Sói cắn trong đêm) và 1 Bình Độc (loại bỏ 1 người nghi ngờ).',
  },
  HUNTER: {
    name: 'Thợ Săn',
    team: 'VILLAGERS',
    description: 'Khi bị Sói cắn hoặc bị làng treo cổ, có quyền bắn kéo theo 1 người chơi khác cùng xuống mồ.',
  },
  VILLAGER: {
    name: 'Dân Làng',
    team: 'VILLAGERS',
    description: 'Không có năng lực ban đêm. Dùng khả năng quan sát và lập luận ban ngày để tìm Ma Sói.',
  },
};

export function buildRoleDeck(count: number): WerewolfRole[] {
  const roles: WerewolfRole[] = [];
  if (count <= 5) {
    roles.push('WEREWOLF', 'SEER', 'BODYGUARD');
  } else if (count <= 9) {
    roles.push('WEREWOLF', 'WEREWOLF', 'SEER', 'BODYGUARD', 'WITCH');
  } else {
    roles.push('WEREWOLF', 'WEREWOLF', 'WEREWOLF', 'SEER', 'BODYGUARD', 'WITCH', 'HUNTER');
  }
  while (roles.length < count) {
    roles.push('VILLAGER');
  }
  // Fisher-Yates shuffle
  for (let i = roles.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [roles[i], roles[j]] = [roles[j], roles[i]];
  }
  return roles;
}

export function createWerewolfState(
  seats: { seatIndex: number; playerId: string; name: string; color: string }[],
  discussionSeconds = 90,
  now = Date.now()
): WerewolfFullState {
  const deck = buildRoleDeck(seats.length);
  const players: WerewolfPlayer[] = seats.map((s, idx) => ({
    seatIndex: s.seatIndex,
    playerId: s.playerId,
    name: s.name,
    color: s.color,
    alive: true,
    role: deck[idx],
    isRevealedDead: false,
  }));

  return {
    dayNumber: 1,
    phase: 'ROLE_REVEAL',
    phaseDeadline: now + 8000,
    players,
    lastProtectedId: null,
    currentProtectedId: null,
    wolfVotes: {},
    bittenTargetId: null,
    witchHealUsed: false,
    witchPoisonUsed: false,
    witchSavedTonight: false,
    witchPoisonTargetId: null,
    seerChecks: {},
    dayVotes: {},
    pendingHunterId: null,
    pendingHunterReturnPhase: null,
    dawnDeaths: [],
    lastExecution: null,
    announcement: 'Hãy xem kỹ thẻ vai trò bí mật của bạn trước khi đêm đầu tiên buông xuống!',
    logs: ['Quản trò đã chia xong bài. Trò chơi Ma Sói 3D bắt đầu!'],
    winnerTeam: null,
    discussionSeconds,
  };
}

export function checkWerewolfWinner(players: WerewolfPlayer[]): 'VILLAGERS' | 'WEREWOLVES' | null {
  const aliveWolves = players.filter((p) => p.alive && p.role === 'WEREWOLF').length;
  const aliveVillagers = players.filter((p) => p.alive && p.role !== 'WEREWOLF').length;
  if (aliveWolves === 0) return 'VILLAGERS';
  if (aliveWolves >= aliveVillagers) return 'WEREWOLVES';
  return null;
}

function hasAliveRole(players: WerewolfPlayer[], role: WerewolfRole): boolean {
  return players.some((p) => p.alive && p.role === role);
}

function phaseDurationMs(phase: WerewolfPhase, discussionSeconds: number): number {
  switch (phase) {
    case 'ROLE_REVEAL':
      return 8000;
    case 'NIGHT_BODYGUARD':
      return 18000;
    case 'NIGHT_WOLVES':
      return 25000;
    case 'NIGHT_SEER':
      return 18000;
    case 'NIGHT_WITCH':
      return 20000;
    case 'DAWN_ANNOUNCEMENT':
      return 6000;
    case 'HUNTER_SHOT':
      return 20000;
    case 'DAY_DISCUSSION':
      return discussionSeconds * 1000;
    case 'DAY_VOTE':
      return 30000;
    case 'GAME_OVER':
      return 0;
  }
}

function resolveWolfTarget(state: WerewolfFullState): string | null {
  const counts: Record<string, number> = {};
  for (const targetId of Object.values(state.wolfVotes)) {
    if (targetId && targetId !== 'SKIP') {
      counts[targetId] = (counts[targetId] ?? 0) + 1;
    }
  }
  const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  return entries[0]?.[0] ?? null;
}

function beginNight(state: WerewolfFullState, now: number, dayNum: number): WerewolfFullState {
  const hasBgInGame = state.players.some((p) => p.role === 'BODYGUARD');
  const firstPhase: WerewolfPhase = hasBgInGame ? 'NIGHT_BODYGUARD' : 'NIGHT_WOLVES';
  const duration =
    firstPhase === 'NIGHT_BODYGUARD' && !hasAliveRole(state.players, 'BODYGUARD')
      ? 2500 // short beat so dead role is not leaked by instant skip
      : phaseDurationMs(firstPhase, state.discussionSeconds);

  return {
    ...state,
    dayNumber: dayNum,
    phase: firstPhase,
    phaseDeadline: now + duration,
    currentProtectedId: null,
    wolfVotes: {},
    bittenTargetId: null,
    witchSavedTonight: false,
    witchPoisonTargetId: null,
    dayVotes: {},
    dawnDeaths: [],
    announcement:
      firstPhase === 'NIGHT_BODYGUARD'
        ? `Đêm thứ ${dayNum}: Cả làng nhắm mắt. Bảo Vệ đang chọn người che chở...`
        : `Đêm thứ ${dayNum}: Cả làng nhắm mắt. Bầy Ma Sói đang thức dậy...`,
  };
}

function resolveDawn(state: WerewolfFullState, now: number): WerewolfFullState {
  const deaths: string[] = [];
  if (
    state.bittenTargetId &&
    state.bittenTargetId !== state.currentProtectedId &&
    !state.witchSavedTonight
  ) {
    deaths.push(state.bittenTargetId);
  }
  if (state.witchPoisonTargetId && !deaths.includes(state.witchPoisonTargetId)) {
    deaths.push(state.witchPoisonTargetId);
  }

  let deadHunterId: string | null = null;
  const players = state.players.map((p) => {
    if (deaths.includes(p.playerId) && p.alive) {
      if (p.role === 'HUNTER') deadHunterId = p.playerId;
      return { ...p, alive: false, isRevealedDead: true };
    }
    return p;
  });

  const deadNames = players.filter((p) => deaths.includes(p.playerId)).map((p) => p.name);
  const msg =
    deadNames.length === 0
      ? `Bình minh ngày ${state.dayNumber}: Đêm qua là một đêm bình yên, không ai thiệt mạng!`
      : `Bình minh ngày ${state.dayNumber}: Đêm qua ${deadNames.join(', ')} đã bị loại khỏi ngôi làng.`;

  const preWinner = checkWerewolfWinner(players);
  if (preWinner === 'VILLAGERS') {
    return {
      ...state,
      players,
      lastProtectedId: state.currentProtectedId,
      dawnDeaths: deaths,
      phase: 'GAME_OVER',
      phaseDeadline: 0,
      winnerTeam: 'VILLAGERS',
      announcement: 'Phe Dân Làng chiến thắng! Toàn bộ Ma Sói đã bị tiêu diệt.',
      logs: [msg, ...state.logs].slice(0, 40),
    };
  }

  if (deadHunterId && players.some((p) => p.alive)) {
    return {
      ...state,
      players,
      lastProtectedId: state.currentProtectedId,
      dawnDeaths: deaths,
      phase: 'HUNTER_SHOT',
      pendingHunterId: deadHunterId,
      pendingHunterReturnPhase: 'DAY_DISCUSSION',
      phaseDeadline: now + phaseDurationMs('HUNTER_SHOT', state.discussionSeconds),
      announcement: `${msg} Thợ Săn hãy chọn 1 người để bắn kéo theo!`,
      logs: [msg, ...state.logs].slice(0, 40),
    };
  }

  if (preWinner === 'WEREWOLVES') {
    return {
      ...state,
      players,
      lastProtectedId: state.currentProtectedId,
      dawnDeaths: deaths,
      phase: 'GAME_OVER',
      phaseDeadline: 0,
      winnerTeam: 'WEREWOLVES',
      announcement: 'Phe Ma Sói chiến thắng! Số lượng Sói đã áp đảo ngôi làng.',
      logs: [msg, ...state.logs].slice(0, 40),
    };
  }

  return {
    ...state,
    players,
    lastProtectedId: state.currentProtectedId,
    dawnDeaths: deaths,
    phase: 'DAWN_ANNOUNCEMENT',
    phaseDeadline: now + phaseDurationMs('DAWN_ANNOUNCEMENT', state.discussionSeconds),
    announcement: msg,
    logs: [msg, ...state.logs].slice(0, 40),
  };
}

function resolveDayVote(state: WerewolfFullState, now: number): WerewolfFullState {
  const tally: Record<string, number> = {};
  let skipCount = 0;
  for (const target of Object.values(state.dayVotes)) {
    if (target === 'SKIP') {
      skipCount += 1;
    } else if (target) {
      tally[target] = (tally[target] ?? 0) + 1;
    }
  }
  const sorted = Object.entries(tally).sort((a, b) => b[1] - a[1]);
  const topVotes = sorted[0]?.[1] ?? 0;
  const isTie = sorted.length >= 2 && sorted[0][1] === sorted[1][1];
  const skipPrevails = skipCount > 0 && skipCount >= topVotes;
  const executedId = sorted.length > 0 && !isTie && !skipPrevails ? sorted[0][0] : null;
  const nextExecution: WerewolfExecutionResult = {
    seq: (state.lastExecution?.seq ?? 0) + 1,
    dayNumber: state.dayNumber,
    executedId,
    votes: { ...state.dayVotes },
  };

  if (!executedId) {
    const note = skipPrevails
      ? `Ngày ${state.dayNumber}: Phiếu trắng chiếm ưu thế hoặc cân bằng (${skipCount} phiếu) — Không ai bị treo cổ.`
      : isTie
        ? `Ngày ${state.dayNumber}: Phiếu bầu hòa nhau — Không ai bị treo cổ.`
        : `Ngày ${state.dayNumber}: Làng quyết định không treo cổ ai.`;
    return beginNight(
      { ...state, lastExecution: nextExecution, logs: [note, ...state.logs].slice(0, 40) },
      now,
      state.dayNumber + 1
    );
  }

  let deadHunterId: string | null = null;
  let executedName = '';
  const players = state.players.map((p) => {
    if (p.playerId === executedId) {
      executedName = p.name;
      if (p.role === 'HUNTER') deadHunterId = p.playerId;
      return { ...p, alive: false, isRevealedDead: true };
    }
    return p;
  });

  const voteLog = `Ngày ${state.dayNumber}: ${executedName} đã bị làng bỏ phiếu treo cổ.`;
  const preWinner = checkWerewolfWinner(players);
  if (preWinner === 'VILLAGERS') {
    return {
      ...state,
      players,
      lastExecution: nextExecution,
      phase: 'GAME_OVER',
      phaseDeadline: 0,
      winnerTeam: 'VILLAGERS',
      announcement: `Sau khi treo cổ ${executedName}, Phe Dân Làng đã CHIẾN THẮNG!`,
      logs: [voteLog, ...state.logs].slice(0, 40),
    };
  }

  if (deadHunterId && players.some((p) => p.alive)) {
    return {
      ...state,
      players,
      lastExecution: nextExecution,
      phase: 'HUNTER_SHOT',
      pendingHunterId: deadHunterId,
      pendingHunterReturnPhase: 'NEXT_NIGHT',
      phaseDeadline: now + phaseDurationMs('HUNTER_SHOT', state.discussionSeconds),
      announcement: `${executedName} là Thợ Săn! Hãy chọn 1 người để bắn trước khi gục ngã!`,
      logs: [voteLog, ...state.logs].slice(0, 40),
    };
  }

  if (preWinner === 'WEREWOLVES') {
    return {
      ...state,
      players,
      lastExecution: nextExecution,
      phase: 'GAME_OVER',
      phaseDeadline: 0,
      winnerTeam: 'WEREWOLVES',
      announcement: 'Phe Ma Sói đã áp đảo và giành CHIẾN THẮNG!',
      logs: [voteLog, ...state.logs].slice(0, 40),
    };
  }

  return beginNight(
    { ...state, players, lastExecution: nextExecution, logs: [voteLog, ...state.logs].slice(0, 40) },
    now,
    state.dayNumber + 1
  );
}

export function advanceWerewolfPhase(state: WerewolfFullState, now = Date.now()): WerewolfFullState {
  if (state.phase === 'GAME_OVER') return state;

  if (state.phase === 'ROLE_REVEAL') {
    return beginNight(state, now, 1);
  }

  if (state.phase === 'NIGHT_BODYGUARD') {
    return {
      ...state,
      phase: 'NIGHT_WOLVES',
      phaseDeadline: now + phaseDurationMs('NIGHT_WOLVES', state.discussionSeconds),
      announcement: `Đêm thứ ${state.dayNumber}: Ma Sói thức dậy và chọn nạn nhân...`,
    };
  }

  if (state.phase === 'NIGHT_WOLVES') {
    const bittenTargetId = resolveWolfTarget(state);
    const hasSeerInGame = state.players.some((p) => p.role === 'SEER');
    const hasWitchInGame = state.players.some((p) => p.role === 'WITCH');
    const nextState: WerewolfFullState = { ...state, bittenTargetId };

    if (hasSeerInGame) {
      const dur = hasAliveRole(state.players, 'SEER')
        ? phaseDurationMs('NIGHT_SEER', state.discussionSeconds)
        : 2500;
      return {
        ...nextState,
        phase: 'NIGHT_SEER',
        phaseDeadline: now + dur,
        announcement: `Đêm thứ ${state.dayNumber}: Tiên Tri thức dậy để soi một người chơi...`,
      };
    }
    if (hasWitchInGame) {
      const dur = hasAliveRole(state.players, 'WITCH')
        ? phaseDurationMs('NIGHT_WITCH', state.discussionSeconds)
        : 2500;
      return {
        ...nextState,
        phase: 'NIGHT_WITCH',
        phaseDeadline: now + dur,
        announcement: `Đêm thứ ${state.dayNumber}: Phù Thủy thức dậy kiểm tra bình thuốc...`,
      };
    }
    return resolveDawn(nextState, now);
  }

  if (state.phase === 'NIGHT_SEER') {
    const hasWitchInGame = state.players.some((p) => p.role === 'WITCH');
    if (hasWitchInGame) {
      const dur = hasAliveRole(state.players, 'WITCH')
        ? phaseDurationMs('NIGHT_WITCH', state.discussionSeconds)
        : 2500;
      return {
        ...state,
        phase: 'NIGHT_WITCH',
        phaseDeadline: now + dur,
        announcement: `Đêm thứ ${state.dayNumber}: Phù Thủy thức dậy kiểm tra bình thuốc...`,
      };
    }
    return resolveDawn(state, now);
  }

  if (state.phase === 'NIGHT_WITCH') {
    return resolveDawn(state, now);
  }

  if (state.phase === 'DAWN_ANNOUNCEMENT') {
    return {
      ...state,
      phase: 'DAY_DISCUSSION',
      phaseDeadline: now + phaseDurationMs('DAY_DISCUSSION', state.discussionSeconds),
      announcement: `Ngày ${state.dayNumber}: Cả làng thảo luận tìm Ma Sói qua Chat & Đàm thoại!`,
    };
  }

  if (state.phase === 'HUNTER_SHOT') {
    // Hunter timed out without shooting
    const returnPhase = state.pendingHunterReturnPhase;
    const cleared: WerewolfFullState = {
      ...state,
      pendingHunterId: null,
      pendingHunterReturnPhase: null,
    };
    const timeoutWinner = checkWerewolfWinner(cleared.players);
    if (timeoutWinner) {
      return {
        ...cleared,
        phase: 'GAME_OVER',
        phaseDeadline: 0,
        winnerTeam: timeoutWinner,
        announcement:
          timeoutWinner === 'VILLAGERS'
            ? 'Phe Dân Làng chiến thắng!'
            : 'Phe Ma Sói đã áp đảo và giành CHIẾN THẮNG!',
      };
    }
    if (returnPhase === 'DAY_DISCUSSION') {
      return {
        ...cleared,
        phase: 'DAY_DISCUSSION',
        phaseDeadline: now + phaseDurationMs('DAY_DISCUSSION', state.discussionSeconds),
        announcement: `Ngày ${state.dayNumber}: Cả làng bắt đầu thảo luận!`,
      };
    }
    return beginNight(cleared, now, state.dayNumber + 1);
  }

  if (state.phase === 'DAY_DISCUSSION') {
    return {
      ...state,
      phase: 'DAY_VOTE',
      dayVotes: {},
      phaseDeadline: now + phaseDurationMs('DAY_VOTE', state.discussionSeconds),
      announcement: `Ngày ${state.dayNumber}: Giờ bỏ phiếu treo cổ! Hãy chọn kẻ tình nghi.`,
    };
  }

  if (state.phase === 'DAY_VOTE') {
    return resolveDayVote(state, now);
  }

  return state;
}

export type WerewolfAction =
  | { type: 'BODYGUARD_PROTECT'; targetId: string }
  | { type: 'WOLF_VOTE'; targetId: string }
  | { type: 'SEER_INSPECT'; targetId: string }
  | { type: 'WITCH_DECIDE'; heal: boolean; poisonTargetId: string | null }
  | { type: 'HUNTER_SHOOT'; targetId: string }
  | { type: 'DAY_VOTE'; targetId: string }
  | { type: 'SKIP_DISCUSSION' };

export function applyWerewolfAction(
  state: WerewolfFullState,
  actorId: string,
  action: WerewolfAction,
  now = Date.now()
): { state: WerewolfFullState; error?: string } {
  const actor = state.players.find((p) => p.playerId === actorId);
  if (!actor) return { state, error: 'Người chơi không tồn tại.' };

  if (action.type === 'HUNTER_SHOOT') {
    if (state.phase !== 'HUNTER_SHOT' || state.pendingHunterId !== actorId) {
      return { state, error: 'Không phải lượt bắn của Thợ Săn.' };
    }
    const target = state.players.find((p) => p.playerId === action.targetId && p.alive);
    if (!target) return { state, error: 'Mục tiêu không hợp lệ.' };

    const players = state.players.map((p) =>
      p.playerId === target.playerId ? { ...p, alive: false, isRevealedDead: true } : p
    );
    const shotLog = `Thợ Săn ${actor.name} đã bắn hạ ${target.name} trước khi ngã xuống!`;
    const winner = checkWerewolfWinner(players);
    if (winner) {
      return {
        state: {
          ...state,
          players,
          pendingHunterId: null,
          pendingHunterReturnPhase: null,
          phase: 'GAME_OVER',
          phaseDeadline: 0,
          winnerTeam: winner,
          announcement:
            winner === 'VILLAGERS'
              ? 'Phát súng quyết định của Thợ Săn giúp Dân Làng chiến thắng!'
              : 'Phe Ma Sói đã giành chiến thắng!',
          logs: [shotLog, ...state.logs].slice(0, 40),
        },
      };
    }

    const returnPhase = state.pendingHunterReturnPhase;
    const baseNext: WerewolfFullState = {
      ...state,
      players,
      pendingHunterId: null,
      pendingHunterReturnPhase: null,
      logs: [shotLog, ...state.logs].slice(0, 40),
    };
    if (returnPhase === 'DAY_DISCUSSION') {
      return {
        state: {
          ...baseNext,
          phase: 'DAY_DISCUSSION',
          phaseDeadline: now + phaseDurationMs('DAY_DISCUSSION', state.discussionSeconds),
          announcement: `${shotLog} Cả làng bắt đầu thảo luận!`,
        },
      };
    }
    return { state: beginNight(baseNext, now, state.dayNumber + 1) };
  }

  if (!actor.alive) {
    return { state, error: 'Bạn đã bị loại và chỉ có thể theo dõi.' };
  }

  if (action.type === 'BODYGUARD_PROTECT') {
    if (state.phase !== 'NIGHT_BODYGUARD' || actor.role !== 'BODYGUARD') {
      return { state, error: 'Không phải lượt của Bảo Vệ.' };
    }
    if (action.targetId === state.lastProtectedId) {
      return { state, error: 'Không được bảo vệ cùng 1 người trong 2 đêm liên tiếp.' };
    }
    const target = state.players.find((p) => p.playerId === action.targetId && p.alive);
    if (!target) return { state, error: 'Mục tiêu bảo vệ không hợp lệ.' };

    return {
      state: advanceWerewolfPhase({ ...state, currentProtectedId: target.playerId }, now),
    };
  }

  if (action.type === 'WOLF_VOTE') {
    if (state.phase !== 'NIGHT_WOLVES' || actor.role !== 'WEREWOLF') {
      return { state, error: 'Không phải lượt của Ma Sói.' };
    }
    const target = state.players.find((p) => p.playerId === action.targetId && p.alive);
    if (!target) return { state, error: 'Mục tiêu không hợp lệ.' };

    const nextVotes = { ...state.wolfVotes, [actorId]: target.playerId };
    const nextState = { ...state, wolfVotes: nextVotes };
    const aliveWolves = state.players.filter((p) => p.alive && p.role === 'WEREWOLF');
    const allVoted = aliveWolves.every((w) => Boolean(nextVotes[w.playerId]));
    const sameChoice = new Set(aliveWolves.map((w) => nextVotes[w.playerId])).size === 1;

    if (allVoted && sameChoice) {
      return { state: advanceWerewolfPhase(nextState, now) };
    }
    return { state: nextState };
  }

  if (action.type === 'SEER_INSPECT') {
    if (state.phase !== 'NIGHT_SEER' || actor.role !== 'SEER') {
      return { state, error: 'Không phải lượt của Tiên Tri.' };
    }
    const target = state.players.find((p) => p.playerId === action.targetId && p.alive);
    if (!target || target.playerId === actorId) {
      return { state, error: 'Hãy chọn 1 người chơi khác còn sống để soi.' };
    }
    const nextChecks = {
      ...state.seerChecks,
      [actorId]: {
        targetId: target.playerId,
        targetName: target.name,
        isWolf: target.role === 'WEREWOLF',
        night: state.dayNumber,
      },
    };
    return {
      state: advanceWerewolfPhase({ ...state, seerChecks: nextChecks }, now),
    };
  }

  if (action.type === 'WITCH_DECIDE') {
    if (state.phase !== 'NIGHT_WITCH' || actor.role !== 'WITCH') {
      return { state, error: 'Không phải lượt của Phù Thủy.' };
    }
    let nextHealUsed = state.witchHealUsed;
    let nextPoisonUsed = state.witchPoisonUsed;
    let saved = false;
    let poisonId: string | null = null;

    if (action.heal) {
      if (state.witchHealUsed) return { state, error: 'Bạn đã dùng Bình Cứu rồi.' };
      if (!state.bittenTargetId) return { state, error: 'Đêm nay không có ai bị cắn để cứu.' };
      nextHealUsed = true;
      saved = true;
    }

    if (action.poisonTargetId) {
      if (state.witchPoisonUsed) return { state, error: 'Bạn đã dùng Bình Độc rồi.' };
      const target = state.players.find((p) => p.playerId === action.poisonTargetId && p.alive);
      if (!target) return { state, error: 'Mục tiêu dùng độc không hợp lệ.' };
      nextPoisonUsed = true;
      poisonId = target.playerId;
    }

    return {
      state: advanceWerewolfPhase(
        {
          ...state,
          witchHealUsed: nextHealUsed,
          witchPoisonUsed: nextPoisonUsed,
          witchSavedTonight: saved,
          witchPoisonTargetId: poisonId,
        },
        now
      ),
    };
  }

  if (action.type === 'SKIP_DISCUSSION') {
    if (state.phase !== 'DAY_DISCUSSION') return { state, error: 'Không ở pha thảo luận.' };
    return { state: advanceWerewolfPhase(state, now) };
  }

  if (action.type === 'DAY_VOTE') {
    if (state.phase !== 'DAY_VOTE') {
      return { state, error: 'Chưa đến pha bỏ phiếu.' };
    }
    if (action.targetId !== 'SKIP') {
      const target = state.players.find((p) => p.playerId === action.targetId && p.alive);
      if (!target) return { state, error: 'Người được bỏ phiếu không hợp lệ.' };
    }
    const nextVotes = { ...state.dayVotes, [actorId]: action.targetId };
    const nextState = { ...state, dayVotes: nextVotes };
    const alivePlayers = state.players.filter((p) => p.alive);
    if (alivePlayers.every((p) => Boolean(nextVotes[p.playerId]))) {
      return { state: resolveDayVote(nextState, now) };
    }
    return { state: nextState };
  }

  return { state, error: 'Hành động không hỗ trợ.' };
}

export function sanitizeWerewolfStateForPlayer(
  full: WerewolfFullState,
  viewerId: string | null
): WerewolfViewState {
  const viewer = full.players.find((p) => p.playerId === viewerId) ?? null;

  const players: WerewolfPublicPlayer[] = full.players.map((p) => {
    const canSeeRole =
      full.phase === 'GAME_OVER' ||
      p.isRevealedDead ||
      p.playerId === viewerId ||
      (viewer?.role === 'WEREWOLF' && p.role === 'WEREWOLF');

    return {
      seatIndex: p.seatIndex,
      playerId: p.playerId,
      name: p.name,
      color: p.color,
      alive: p.alive,
      role: canSeeRole ? p.role : null,
      isRevealedDead: p.isRevealedDead,
    };
  });

  let myInfo: WerewolfPrivateInfo | null = null;
  if (viewer) {
    myInfo = {
      myRole: viewer.role,
      wolfVotes: viewer.role === 'WEREWOLF' ? full.wolfVotes : {},
      seerResult: viewer.role === 'SEER' ? full.seerChecks[viewer.playerId] ?? null : null,
      witchHealAvailable: viewer.role === 'WITCH' ? !full.witchHealUsed : false,
      witchPoisonAvailable: viewer.role === 'WITCH' ? !full.witchPoisonUsed : false,
      nightBittenPlayerId:
        viewer.role === 'WITCH' && full.phase === 'NIGHT_WITCH' ? full.bittenTargetId : null,
    };
  }

  return {
    dayNumber: full.dayNumber,
    phase: full.phase,
    phaseDeadline: full.phaseDeadline,
    players,
    myInfo,
    dayVotes: full.dayVotes,
    pendingHunterId: full.pendingHunterId,
    dawnDeaths: [...(full.dawnDeaths ?? [])],
    lastExecution: full.lastExecution
      ? {
          ...full.lastExecution,
          votes: { ...full.lastExecution.votes },
        }
      : null,
    announcement: full.announcement,
    logs: full.logs,
    winnerTeam: full.winnerTeam,
  };
}
