import type { EngineSeat, RoomSettings } from '../types';

export type AvalonRole =
  | 'MERLIN'
  | 'PERCIVAL'
  | 'LOYAL_SERVANT'
  | 'ASSASSIN'
  | 'MORGANA'
  | 'MORDRED'
  | 'OBERON'
  | 'MINION';

export interface AvalonPlayer {
  seatIndex: number;
  playerId: string;
  name: string;
  color: string;
  role: AvalonRole;
  team: 'GOOD' | 'EVIL';
}

export interface AvalonQuestRecord {
  questNumber: number;
  size: number;
  requiredFails: number;
  teamIds: string[];
  status: 'PENDING' | 'SUCCESS' | 'FAIL';
  failCount: number;
}

export interface AvalonVoteResult {
  seq: number;
  approved: boolean;
  votes: Record<string, 'APPROVE' | 'REJECT'>;
}

export interface AvalonQuestReveal {
  seq: number;
  questNumber: number;
  size: number;
  failCount: number;
  status: 'SUCCESS' | 'FAIL';
}

export interface AvalonState {
  phase:
    | 'TEAM_PROPOSAL'
    | 'TEAM_VOTE'
    | 'QUEST_EXECUTION'
    | 'ASSASSINATE_MERLIN'
    | 'GAME_OVER';
  players: AvalonPlayer[];
  leaderSeat: number;
  currentQuestIdx: number;
  quests: AvalonQuestRecord[];
  rejectedCount: number;
  proposedTeamIds: string[];
  teamVotes: Record<string, 'APPROVE' | 'REJECT'>;
  lastVoteResult: AvalonVoteResult | null;
  lastQuestReveal: AvalonQuestReveal | null;
  questCards: Record<string, 'SUCCESS' | 'FAIL'>;
  roundNumber: number;
  logs: string[];
  winnerTeam: 'GOOD' | 'EVIL' | null;
  winningPlayerIds: string[];
  winReason: string | null;
}

export interface AvalonViewState {
  phase: AvalonState['phase'];
  players: Array<{
    seatIndex: number;
    playerId: string;
    name: string;
    color: string;
    revealedRole: AvalonRole | null;
    revealedTeam: 'GOOD' | 'EVIL' | null;
  }>;
  myInfo: {
    role: AvalonRole;
    team: 'GOOD' | 'EVIL';
    knownEvilIds: string[];
    mysticCandidateIds: string[];
  } | null;
  leaderSeat: number;
  currentQuestIdx: number;
  quests: AvalonQuestRecord[];
  rejectedCount: number;
  proposedTeamIds: string[];
  myTeamVote: 'APPROVE' | 'REJECT' | null;
  teamVoteCount: number;
  lastVoteResult: AvalonVoteResult | null;
  lastQuestReveal: AvalonQuestReveal | null;
  myQuestCardSubmitted: boolean;
  questCardCount: number;
  roundNumber: number;
  logs: string[];
  winnerTeam: 'GOOD' | 'EVIL' | null;
  winningPlayerIds: string[];
  winReason: string | null;
}

export const AVALON_ROLE_META: Record<
  AvalonRole,
  { name: string; team: 'GOOD' | 'EVIL'; desc: string }
> = {
  MERLIN: {
    name: 'Merlin',
    team: 'GOOD',
    desc: 'Thấy toàn bộ Phe Ác (trừ Mordred). Phải ẩn mình khéo léo để tránh bị Sát Thủ ám sát cuối ván.',
  },
  PERCIVAL: {
    name: 'Percival',
    team: 'GOOD',
    desc: 'Nhìn thấy 2 nhân vật bí ẩn là Merlin và Morgana (không rõ ai thật, ai giả). Hãy bảo vệ Merlin.',
  },
  LOYAL_SERVANT: {
    name: 'Hiệp Sĩ Trung Thành',
    team: 'GOOD',
    desc: 'Trung thành với Vua Arthur. Phân tích phiếu bầu và nhiệm vụ để tìm ra Phe Ác.',
  },
  ASSASSIN: {
    name: 'Sát Thủ',
    team: 'EVIL',
    desc: 'Biết đồng đội Phe Ác (trừ Oberon). Nếu Phe Thiện thắng 3 nhiệm vụ, bạn có 1 phát ám sát Merlin để cướp chiến thắng!',
  },
  MORGANA: {
    name: 'Morgana',
    team: 'EVIL',
    desc: 'Giả dạng Merlin trước mắt Percival và biết đồng đội Phe Ác (trừ Oberon).',
  },
  MORDRED: {
    name: 'Mordred',
    team: 'EVIL',
    desc: 'Thủ lĩnh hắc ám — ẩn hình hoàn toàn trước tầm nhìn của Merlin.',
  },
  OBERON: {
    name: 'Oberon',
    team: 'EVIL',
    desc: 'Kẻ ác đơn độc: không biết đồng đội Phe Ác và đồng đội cũng không biết bạn (Merlin vẫn thấy bạn).',
  },
  MINION: {
    name: 'Thuộc Hạ Mordred',
    team: 'EVIL',
    desc: 'Biết đồng đội Phe Ác (trừ Oberon) và phối hợp phá hoại 3 nhiệm vụ.',
  },
};

function shuffleArray<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildRoleDeck(playerCount: number): AvalonRole[] {
  const count = Math.max(5, Math.min(10, playerCount));
  // Official Don Eskridge counts: 5(3G/2E), 6(4G/2E), 7(4G/3E), 8(5G/3E), 9(6G/3E), 10(6G/4E)
  const evilCounts: Record<number, number> = {
    5: 2,
    6: 2,
    7: 3,
    8: 3,
    9: 3,
    10: 4,
  };
  const evilTarget = evilCounts[count] ?? 2;
  const goodTarget = count - evilTarget;

  const evilRoles: AvalonRole[] = ['ASSASSIN', 'MORGANA'];
  if (evilTarget >= 3) evilRoles.push('MORDRED');
  if (evilTarget >= 4) evilRoles.push('OBERON');
  while (evilRoles.length < evilTarget) evilRoles.push('MINION');

  const goodRoles: AvalonRole[] = ['MERLIN', 'PERCIVAL'];
  while (goodRoles.length < goodTarget) goodRoles.push('LOYAL_SERVANT');

  return shuffleArray([...goodRoles, ...evilRoles]).slice(0, playerCount);
}

function buildQuestTrack(playerCount: number): AvalonQuestRecord[] {
  let sizes: number[];
  let requiredFails: number[];

  if (playerCount <= 5) {
    sizes = [2, 3, 2, 3, 3];
    requiredFails = [1, 1, 1, 1, 1];
  } else if (playerCount === 6) {
    sizes = [2, 3, 4, 3, 4];
    requiredFails = [1, 1, 1, 1, 1];
  } else if (playerCount === 7) {
    sizes = [2, 3, 3, 4, 4];
    requiredFails = [1, 1, 1, 2, 1];
  } else {
    sizes = [3, 4, 4, 5, 5];
    requiredFails = [1, 1, 1, 2, 1];
  }

  return sizes.map((size, idx) => ({
    questNumber: idx + 1,
    size,
    requiredFails: requiredFails[idx],
    teamIds: [],
    status: 'PENDING',
    failCount: 0,
  }));
}

function teamOf(role: AvalonRole): 'GOOD' | 'EVIL' {
  return role === 'MERLIN' || role === 'PERCIVAL' || role === 'LOYAL_SERVANT'
    ? 'GOOD'
    : 'EVIL';
}

function nextLeaderSeat(players: AvalonPlayer[], currentLeaderSeat: number): number {
  const idx = players.findIndex((p) => p.seatIndex === currentLeaderSeat);
  if (idx === -1) return players[0]?.seatIndex ?? 0;
  return players[(idx + 1) % players.length].seatIndex;
}

function teamPlayerIds(players: AvalonPlayer[], team: 'GOOD' | 'EVIL'): string[] {
  return players.filter((p) => p.team === team).map((p) => p.playerId);
}

export function createAvalonState(
  seats: EngineSeat[],
  _settings?: Partial<RoomSettings>,
  _now?: number
): AvalonState {
  const orderedSeats = [...seats].sort((a, b) => a.seatIndex - b.seatIndex);
  const roles = buildRoleDeck(orderedSeats.length);

  const players: AvalonPlayer[] = orderedSeats.map((s, idx) => {
    const role = roles[idx] ?? 'LOYAL_SERVANT';
    return {
      seatIndex: s.seatIndex,
      playerId: s.playerId,
      name: s.name,
      color: s.color,
      role,
      team: teamOf(role),
    };
  });

  const starter = players[Math.floor(Math.random() * players.length)];
  const quests = buildQuestTrack(players.length);

  return {
    phase: 'TEAM_PROPOSAL',
    players,
    leaderSeat: starter.seatIndex,
    currentQuestIdx: 0,
    quests,
    rejectedCount: 0,
    proposedTeamIds: [],
    teamVotes: {},
    lastVoteResult: null,
    lastQuestReveal: null,
    questCards: {},
    roundNumber: 1,
    logs: [
      `Hội nghị Bàn Tròn Avalon khai mở! ${starter.name} giữ Vương Miện Thủ Lĩnh cho Nhiệm Vụ 1 (cần ${quests[0].size} hiệp sĩ).`,
    ],
    winnerTeam: null,
    winningPlayerIds: [],
    winReason: null,
  };
}

export function applyAvalonAction(
  state: AvalonState,
  _seatIndex: number,
  actorId: string,
  action: Record<string, unknown>,
  _now?: number
): { state: AvalonState; error?: string } {
  if (state.phase === 'GAME_OVER') {
    return { state, error: 'Ván đấu Avalon đã kết thúc.' };
  }

  const actor = state.players.find((p) => p.playerId === actorId);
  if (!actor) {
    return { state, error: 'Bạn không thuộc bàn chơi Avalon này.' };
  }

  const type = typeof action.type === 'string' ? action.type : '';
  const currentQuest = state.quests[state.currentQuestIdx];

  if (type === 'TOGGLE_MEMBER') {
    if (state.phase !== 'TEAM_PROPOSAL') {
      return { state, error: 'Hiện không trong pha Thủ lĩnh đề cử đội.' };
    }
    if (actor.seatIndex !== state.leaderSeat) {
      return { state, error: 'Chỉ Thủ Lĩnh hiện tại mới có quyền đề cử hiệp sĩ.' };
    }
    const targetId = typeof action.targetId === 'string' ? action.targetId : '';
    if (!state.players.some((p) => p.playerId === targetId)) {
      return { state, error: 'Hiệp sĩ được chọn không tồn tại.' };
    }

    const exists = state.proposedTeamIds.includes(targetId);
    if (exists) {
      return {
        state: {
          ...state,
          proposedTeamIds: state.proposedTeamIds.filter((id) => id !== targetId),
        },
      };
    }

    if (state.proposedTeamIds.length >= currentQuest.size) {
      return {
        state,
        error: `Nhiệm Vụ ${currentQuest.questNumber} chỉ cần đúng ${currentQuest.size} hiệp sĩ.`,
      };
    }

    return {
      state: {
        ...state,
        proposedTeamIds: [...state.proposedTeamIds, targetId],
      },
    };
  }

  if (type === 'SUBMIT_TEAM') {
    if (state.phase !== 'TEAM_PROPOSAL') {
      return { state, error: 'Hiện không trong pha đề cử đội.' };
    }
    if (actor.seatIndex !== state.leaderSeat) {
      return { state, error: 'Chỉ Thủ Lĩnh mới có thể chốt danh sách đề cử.' };
    }
    if (state.proposedTeamIds.length !== currentQuest.size) {
      return {
        state,
        error: `Cần chọn đủ ${currentQuest.size} hiệp sĩ cho Nhiệm Vụ ${currentQuest.questNumber}.`,
      };
    }

    const names = state.proposedTeamIds
      .map((id) => state.players.find((p) => p.playerId === id)?.name ?? '')
      .filter(Boolean)
      .join(', ');

    return {
      state: {
        ...state,
        phase: 'TEAM_VOTE',
        teamVotes: {},
        logs: [
          ...state.logs,
          `Thủ Lĩnh ${actor.name} đề cử đội hình Nhiệm Vụ ${currentQuest.questNumber}: ${names}. Mời cả bàn bỏ phiếu!`,
        ].slice(-30),
      },
    };
  }

  if (type === 'VOTE_TEAM') {
    if (state.phase !== 'TEAM_VOTE') {
      return { state, error: 'Hiện không trong pha bỏ phiếu duyệt đội.' };
    }
    const approve = Boolean(action.approve);
    const nextVotes: Record<string, 'APPROVE' | 'REJECT'> = {
      ...state.teamVotes,
      [actorId]: approve ? 'APPROVE' : 'REJECT',
    };

    if (Object.keys(nextVotes).length < state.players.length) {
      return {
        state: {
          ...state,
          teamVotes: nextVotes,
        },
      };
    }

    const approveCount = Object.values(nextVotes).filter((v) => v === 'APPROVE').length;
    const isApproved = approveCount > state.players.length / 2;
    const nextVoteSeq = (state.lastVoteResult?.seq ?? 0) + 1;

    if (isApproved) {
      return {
        state: {
          ...state,
          phase: 'QUEST_EXECUTION',
          rejectedCount: 0,
          teamVotes: {},
          lastVoteResult: { seq: nextVoteSeq, approved: true, votes: nextVotes },
          questCards: {},
          logs: [
            ...state.logs,
            `Đội hình được THÔNG QUA (${approveCount}/${state.players.length} tán thành)! Các hiệp sĩ bắt đầu thực hiện Nhiệm Vụ ${currentQuest.questNumber}.`,
          ].slice(-30),
        },
      };
    }

    // Team rejected!
    const nextRejected = state.rejectedCount + 1;
    const nextLeader = nextLeaderSeat(state.players, state.leaderSeat);
    const nextLeaderName =
      state.players.find((p) => p.seatIndex === nextLeader)?.name ?? 'Thủ lĩnh mới';

    if (nextRejected >= 5) {
      return {
        state: {
          ...state,
          phase: 'GAME_OVER',
          rejectedCount: nextRejected,
          teamVotes: {},
          lastVoteResult: { seq: nextVoteSeq, approved: false, votes: nextVotes },
          winnerTeam: 'EVIL',
          winningPlayerIds: teamPlayerIds(state.players, 'EVIL'),
          winReason:
            'Đề cử bị bác bỏ 5 lần liên tiếp! Vương quốc rơi vào hỗn loạn — Phe Ác chiến thắng ngay lập tức.',
          logs: [
            ...state.logs,
            `Đề cử bị bác bỏ lần thứ 5 liên tiếp (${approveCount}/${state.players.length})! Phe Ác giành chiến thắng!`,
          ].slice(-30),
        },
      };
    }

    return {
      state: {
        ...state,
        phase: 'TEAM_PROPOSAL',
        leaderSeat: nextLeader,
        rejectedCount: nextRejected,
        proposedTeamIds: [],
        teamVotes: {},
        lastVoteResult: { seq: nextVoteSeq, approved: false, votes: nextVotes },
        roundNumber: state.roundNumber + 1,
        logs: [
          ...state.logs,
          `Đội hình bị BÁC BỎ (${approveCount}/${state.players.length} tán thành, lần ${nextRejected}/5). Vương Miện chuyển sang ${nextLeaderName}.`,
        ].slice(-30),
      },
    };
  }

  if (type === 'PLAY_QUEST_CARD') {
    if (state.phase !== 'QUEST_EXECUTION') {
      return { state, error: 'Hiện không trong pha thực thi Nhiệm Vụ.' };
    }
    if (!state.proposedTeamIds.includes(actorId)) {
      return { state, error: 'Chỉ hiệp sĩ được cử đi Nhiệm Vụ mới được bỏ thẻ.' };
    }
    if (state.questCards[actorId]) {
      return { state, error: 'Bạn đã bỏ thẻ nhiệm vụ rồi.' };
    }

    // Official rule: Good players are strictly forced to play SUCCESS
    const effectiveCard: 'SUCCESS' | 'FAIL' =
      actor.team === 'GOOD' ? 'SUCCESS' : action.success ? 'SUCCESS' : 'FAIL';

    const nextQuestCards: Record<string, 'SUCCESS' | 'FAIL'> = {
      ...state.questCards,
      [actorId]: effectiveCard,
    };

    if (Object.keys(nextQuestCards).length < state.proposedTeamIds.length) {
      return {
        state: {
          ...state,
          questCards: nextQuestCards,
        },
      };
    }

    // Resolve Quest!
    const failCount = Object.values(nextQuestCards).filter((c) => c === 'FAIL').length;
    const isFailed = failCount >= currentQuest.requiredFails;
    const nextQuestReveal: AvalonQuestReveal = {
      seq: (state.lastQuestReveal?.seq ?? 0) + 1,
      questNumber: currentQuest.questNumber,
      size: state.proposedTeamIds.length,
      failCount,
      status: isFailed ? 'FAIL' : 'SUCCESS',
    };

    const nextQuests = state.quests.map((q, idx) =>
      idx === state.currentQuestIdx
        ? {
            ...q,
            teamIds: [...state.proposedTeamIds],
            status: isFailed ? ('FAIL' as const) : ('SUCCESS' as const),
            failCount,
          }
        : q
    );

    const totalFails = nextQuests.filter((q) => q.status === 'FAIL').length;
    const totalSuccesses = nextQuests.filter((q) => q.status === 'SUCCESS').length;

    const resultLog = isFailed
      ? `Nhiệm Vụ ${currentQuest.questNumber} THẤT BẠI với ${failCount} thẻ Phá Hoại!`
      : `Nhiệm Vụ ${currentQuest.questNumber} THÀNH CÔNG (${failCount} thẻ Phá Hoại)!`;

    if (totalFails >= 3) {
      return {
        state: {
          ...state,
          phase: 'GAME_OVER',
          quests: nextQuests,
          lastQuestReveal: nextQuestReveal,
          questCards: {},
          proposedTeamIds: [],
          winnerTeam: 'EVIL',
          winningPlayerIds: teamPlayerIds(state.players, 'EVIL'),
          winReason: 'Phe Ác đã phá hoại thành công 3/5 Nhiệm Vụ! Bóng tối bao trùm Avalon.',
          logs: [...state.logs, resultLog, 'Phe Ác đạt 3 Nhiệm Vụ phá hoại và chiến thắng!'].slice(-30),
        },
      };
    }

    if (totalSuccesses >= 3) {
      const assassin = state.players.find((p) => p.role === 'ASSASSIN');
      return {
        state: {
          ...state,
          phase: 'ASSASSINATE_MERLIN',
          quests: nextQuests,
          lastQuestReveal: nextQuestReveal,
          questCards: {},
          proposedTeamIds: [],
          logs: [
            ...state.logs,
            resultLog,
            `Phe Thiện đã hoàn thành 3 Nhiệm Vụ! Cơ hội cuối: Sát Thủ (${assassin?.name ?? 'Phe Ác'}) hãy chọn mục tiêu ám sát Merlin!`,
          ].slice(-30),
        },
      };
    }

    const nextLeader = nextLeaderSeat(state.players, state.leaderSeat);
    const nextLeaderName =
      state.players.find((p) => p.seatIndex === nextLeader)?.name ?? 'Thủ lĩnh mới';

    return {
      state: {
        ...state,
        phase: 'TEAM_PROPOSAL',
        leaderSeat: nextLeader,
        currentQuestIdx: state.currentQuestIdx + 1,
        quests: nextQuests,
        lastQuestReveal: nextQuestReveal,
        rejectedCount: 0,
        proposedTeamIds: [],
        questCards: {},
        roundNumber: state.roundNumber + 1,
        logs: [
          ...state.logs,
          resultLog,
          `Bước sang Nhiệm Vụ ${state.currentQuestIdx + 2}. Vương Miện chuyển sang ${nextLeaderName}.`,
        ].slice(-30),
      },
    };
  }

  if (type === 'ASSASSINATE') {
    if (state.phase !== 'ASSASSINATE_MERLIN') {
      return { state, error: 'Hiện chưa đến pha Sát Thủ ám sát Merlin.' };
    }
    if (actor.role !== 'ASSASSIN') {
      return { state, error: 'Chỉ Sát Thủ (Assassin) mới có quyền thực hiện phát ám sát.' };
    }
    const targetId = typeof action.targetId === 'string' ? action.targetId : '';
    const target = state.players.find((p) => p.playerId === targetId);
    if (!target || target.playerId === actorId) {
      return { state, error: 'Vui lòng chọn một hiệp sĩ khác làm mục tiêu ám sát.' };
    }

    if (target.role === 'MERLIN') {
      return {
        state: {
          ...state,
          phase: 'GAME_OVER',
          winnerTeam: 'EVIL',
          winningPlayerIds: teamPlayerIds(state.players, 'EVIL'),
          winReason: `Sát Thủ ${actor.name} đã ám sát chính xác Merlin (${target.name})! Phe Ác lật ngược thế cờ giành chiến thắng!`,
          logs: [
            ...state.logs,
            `Ám sát thành công! ${target.name} chính là Merlin. Phe Ác cướp chiến thắng!`,
          ].slice(-30),
        },
      };
    }

    const merlin = state.players.find((p) => p.role === 'MERLIN');
    return {
      state: {
        ...state,
        phase: 'GAME_OVER',
        winnerTeam: 'GOOD',
        winningPlayerIds: teamPlayerIds(state.players, 'GOOD'),
        winReason: `Sát Thủ ${actor.name} ám sát trượt vào ${target.name} (${AVALON_ROLE_META[target.role].name}). Merlin thật là ${merlin?.name ?? 'ẩn danh'} — Phe Thiện đại thắng!`,
        logs: [
          ...state.logs,
          `Sát Thủ bắn trượt vào ${target.name}! Merlin an toàn — Phe Thiện chiến thắng!`,
        ].slice(-30),
      },
    };
  }

  return { state, error: 'Hành động không được hỗ trợ.' };
}

export function sanitizeAvalonState(
  state: AvalonState,
  viewerId: string | null
): AvalonViewState {
  const isOver = state.phase === 'GAME_OVER';
  const viewer = viewerId
    ? state.players.find((p) => p.playerId === viewerId) ?? null
    : null;

  let myInfo: AvalonViewState['myInfo'] = null;
  if (viewer) {
    let knownEvilIds: string[] = [];
    let mysticCandidateIds: string[] = [];

    if (viewer.role === 'MERLIN') {
      // Merlin sees all Evil EXCEPT Mordred
      knownEvilIds = state.players
        .filter((p) => p.team === 'EVIL' && p.role !== 'MORDRED')
        .sort((a, b) => a.seatIndex - b.seatIndex)
        .map((p) => p.playerId);
    } else if (viewer.role === 'PERCIVAL') {
      // Percival sees [MERLIN, MORGANA] ambiguously sorted by seatIndex
      mysticCandidateIds = state.players
        .filter((p) => p.role === 'MERLIN' || p.role === 'MORGANA')
        .sort((a, b) => a.seatIndex - b.seatIndex)
        .map((p) => p.playerId);
    } else if (viewer.team === 'EVIL' && viewer.role !== 'OBERON') {
      // Evil (except Oberon) see all Evil EXCEPT Oberon
      knownEvilIds = state.players
        .filter((p) => p.team === 'EVIL' && p.role !== 'OBERON')
        .sort((a, b) => a.seatIndex - b.seatIndex)
        .map((p) => p.playerId);
    }

    myInfo = {
      role: viewer.role,
      team: viewer.team,
      knownEvilIds,
      mysticCandidateIds,
    };
  }

  return {
    phase: state.phase,
    players: state.players.map((p) => ({
      seatIndex: p.seatIndex,
      playerId: p.playerId,
      name: p.name,
      color: p.color,
      revealedRole: isOver ? p.role : null,
      revealedTeam: isOver ? p.team : null,
    })),
    myInfo,
    leaderSeat: state.leaderSeat,
    currentQuestIdx: state.currentQuestIdx,
    quests: state.quests,
    rejectedCount: state.rejectedCount,
    proposedTeamIds: state.proposedTeamIds,
    myTeamVote: viewerId ? state.teamVotes[viewerId] ?? null : null,
    teamVoteCount: Object.keys(state.teamVotes).length,
    lastVoteResult: state.lastVoteResult
      ? {
          ...state.lastVoteResult,
          votes: { ...state.lastVoteResult.votes },
        }
      : null,
    lastQuestReveal: state.lastQuestReveal ? { ...state.lastQuestReveal } : null,
    myQuestCardSubmitted: viewerId ? Boolean(state.questCards[viewerId]) : false,
    questCardCount: Object.keys(state.questCards).length,
    roundNumber: state.roundNumber,
    logs: state.logs,
    winnerTeam: state.winnerTeam,
    winningPlayerIds: state.winningPlayerIds,
    winReason: state.winReason,
  };
}
