import type { EngineSeat, RoomSettings } from '../types';

export type CodenamesTeam = 'RED' | 'BLUE';
export type CodenamesCardColor = 'RED' | 'BLUE' | 'CIVILIAN' | 'ASSASSIN';

export interface CodenamesPlayer {
  seatIndex: number;
  playerId: string;
  name: string;
  team: CodenamesTeam;
  role: 'SPYMASTER' | 'OPERATIVE';
}

export interface CodenamesCard {
  index: number;
  word: string;
  color: CodenamesCardColor;
  revealed: boolean;
  revealedByTeam: CodenamesTeam | null;
}

export interface CodenamesState {
  phase: 'SPYMASTER_CLUE' | 'OPERATIVE_GUESS' | 'GAME_OVER';
  startingTeam: CodenamesTeam;
  currentTeam: CodenamesTeam;
  players: CodenamesPlayer[];
  cards: CodenamesCard[];
  currentClue: { word: string; count: number; team: CodenamesTeam } | null;
  guessesMadeThisTurn: number;
  maxGuessesThisTurn: number;
  remaining: { RED: number; BLUE: number };
  clueHistory: Array<{ team: CodenamesTeam; word: string; count: number }>;
  roundNumber: number;
  winnerTeam: CodenamesTeam | null;
  winningPlayerIds: string[];
  winReason: string | null;
}

export interface CodenamesViewState extends Omit<CodenamesState, 'cards'> {
  myRole: 'SPYMASTER' | 'OPERATIVE' | null;
  myTeam: CodenamesTeam | null;
  cards: Array<{
    index: number;
    word: string;
    color: CodenamesCardColor | null;
    revealed: boolean;
    revealedByTeam: CodenamesTeam | null;
  }>;
}

/**
 * Curated bank of 180 unique Vietnamese nouns and evocative compound words
 * tailored for rich multi-meaning associations in Codenames.
 */
export const CODENAMES_VI_WORDS: readonly string[] = [
  'ÁNH SÁNG',
  'BÃO TỐ',
  'BẢN ĐỒ',
  'BẠCH TUỘC',
  'BÀN CỜ',
  'BÁNH CHƯNG',
  'BÁO THỨC',
  'BẮP NGÔ',
  'BẾN CẢNG',
  'BỆNH VIỆN',
  'BIỂN ĐẢO',
  'BÓNG ĐÁ',
  'BÓNG TỐI',
  'BỘ XƯƠNG',
  'BÙA CHÚ',
  'BÚP BÊ',
  'BƯU ĐIỆN',
  'CÁ MẬP',
  'CÁ VOI',
  'CÀ PHÊ',
  'CẦU VỒNG',
  'CÂY CẦU',
  'CÂY ĐÀN',
  'CHÌA KHÓA',
  'CHIẾN HẠM',
  'CHIM ƯNG',
  'CHỢ NỔI',
  'CHUÔNG GIÓ',
  'CHUỘT TÚI',
  'CỔ TÍCH',
  'CÔNG VIÊN',
  'CƠN MƯA',
  'CỬA SỔ',
  'CỰC QUANG',
  'DAO GĂM',
  'DÂY CHUYỀN',
  'DÒNG SÔNG',
  'DÙ LƯỢN',
  'ĐẠI BÀNG',
  'ĐẠI DƯƠNG',
  'ĐÁM MÂY',
  'ĐÈN LỒNG',
  'ĐÈN PIN',
  'ĐỊA ĐẠO',
  'ĐIỆN THOẠI',
  'ĐỈNH NÚI',
  'ĐỒNG HỒ',
  'ĐỒNG XU',
  'ĐƯỜNG RAY',
  'ĐUỐC LỬA',
  'GẠCH ĐỎ',
  'GĂNG TAY',
  'GHẾ ĐẨU',
  'GIẤC MƠ',
  'GIÁO SƯ',
  'GIẤY BẠC',
  'GIÓ BẤC',
  'GƯƠNG SOI',
  'HẢI ĐĂNG',
  'HÀNH TINH',
  'HẠT DẺ',
  'HẦM MỎ',
  'HỔ PHÁCH',
  'HỒ GƯƠM',
  'HOA SEN',
  'HOA HỒNG',
  'HOÀNG HÔN',
  'HỘP ĐEN',
  'HỎA TIỄN',
  'KÉO CẮT',
  'KHO BÁU',
  'KHỦNG LONG',
  'KHÍ CẦU',
  'KÍNH LÚP',
  'KÍNH RÂM',
  'KIM CƯƠNG',
  'KIM TỰ THÁP',
  'KỊCH SĨ',
  'LA BÀN',
  'LÂU ĐÀI',
  'LĂNG TẨM',
  'LÁ THƯ',
  'LỬA TRẠI',
  'LƯỚI ĐÁNH CÁ',
  'MÁY BAY',
  'MÁY ẢNH',
  'MÁY TÍNH',
  'MẶT NẠ',
  'MẶT TRĂNG',
  'MẶT TRỜI',
  'MẬT MÃ',
  'MẬT ONG',
  'MỎ NEO',
  'MŨ BẢO HIỂM',
  'MŨI TÊN',
  'MÙA ĐÔNG',
  'MÙA THU',
  'NẾN SÁP',
  'NGỌC TRAI',
  'NGỌN ĐỒI',
  'NGÔI SAO',
  'NGƯỜI MÁY',
  'NHÀ HÁT',
  'NHÀ TÙ',
  'NHẪN CƯỚI',
  'NHẬT THỰC',
  'NÚI LỬA',
  'NƯỚC ĐÁ',
  'ỐNG NHÒM',
  'ỐNG NGHIỆM',
  'PHÁO HOA',
  'PHÁO ĐÀI',
  'PHÙ THỦY',
  'PHI HÀNH GIA',
  'PHỞ BÒ',
  'PHÒNG THÍ NGHIỆM',
  'QUẠT GIẤY',
  'QUẢ CẦU',
  'QUẢ BOM',
  'QUÂN BÀI',
  'QUÁN TRÀ',
  'RẠP XIẾC',
  'RẮN HỔ MANG',
  'RỒNG LỬA',
  'RỪNG GIÀ',
  'SA MẠC',
  'SÂN BAY',
  'SÂN KHẤU',
  'SẤM SÉT',
  'SÓNG THẦN',
  'SỔ TAY',
  'SƯ TỬ',
  'SƯƠNG MÙ',
  'TÀU NGẦM',
  'TÀU HỎA',
  'TÀU VŨ TRỤ',
  'TÁO ĐỎ',
  'TÊN LỬA',
  'THÁC NƯỚC',
  'THẢM BAY',
  'THÁP CHUÔNG',
  'THÁP NGÀ',
  'THẺ BÀI',
  'THIÊN NGA',
  'THIÊN THẠCH',
  'THỢ LẶN',
  'THỢ RÈN',
  'THƯ VIỆN',
  'THUYỀN BUỒM',
  'THUỐC ĐỘC',
  'TIÊN CÁ',
  'TIẾNG VANG',
  'TOÀN CẦU',
  'TÒA ÁN',
  'TRÀ ĐẠO',
  'TRẠM KHÔNG GIAN',
  'TRĂNG TRÒN',
  'TRỐNG ĐỒNG',
  'TRƯỜNG HỌC',
  'TỦ LẠNH',
  'TƯỢNG ĐÀI',
  'TƯỚNG QUÂN',
  'VÁY CƯỚI',
  'VỆ TINH',
  'VÉ SỐ',
  'VÒNG QUAY',
  'VÔ LĂNG',
  'VƯƠNG MIỆN',
  'VƯỜN BÁCH THÚ',
  'XE ĐẠP',
  'XE TĂNG',
  'XE CỨU THƯƠNG',
  'XÍCH ĐU',
  'XÚC XẮC',
  'Y TÁ',
  'ÁO GIÁP',
  'ÁO CHOÀNG',
  'CỔNG TRỜI',
  'ĐÀN BẦU',
  'NGỰA VẰN',
];

function shuffleArray<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function enemyOf(team: CodenamesTeam): CodenamesTeam {
  return team === 'RED' ? 'BLUE' : 'RED';
}

function teamPlayerIds(players: CodenamesPlayer[], team: CodenamesTeam): string[] {
  return players.filter((p) => p.team === team).map((p) => p.playerId);
}

function normalizeWord(w: string): string {
  return w.trim().replace(/\s+/g, ' ').toLocaleLowerCase('vi-VN');
}

function ensureTeamSpymasters(players: CodenamesPlayer[]): CodenamesPlayer[] {
  const next = players.map((p) => ({ ...p }));
  for (const team of ['RED', 'BLUE'] as const) {
    const teamMembers = next.filter((p) => p.team === team);
    if (teamMembers.length === 0) continue;
    const spymasters = teamMembers.filter((p) => p.role === 'SPYMASTER');
    if (spymasters.length === 0) {
      teamMembers[0].role = 'SPYMASTER';
    } else if (spymasters.length > 1) {
      for (let i = 1; i < spymasters.length; i++) {
        spymasters[i].role = 'OPERATIVE';
      }
    }
  }
  return next;
}

export function createCodenamesState(
  seats: EngineSeat[],
  _settings?: Partial<RoomSettings>,
  _now?: number
): CodenamesState {
  const orderedSeats = [...seats].sort((a, b) => a.seatIndex - b.seatIndex);
  const players: CodenamesPlayer[] = orderedSeats.map((s, idx) => {
    const team: CodenamesTeam = idx % 2 === 0 ? 'RED' : 'BLUE';
    const role: 'SPYMASTER' | 'OPERATIVE' = idx < 2 ? 'SPYMASTER' : 'OPERATIVE';
    return {
      seatIndex: s.seatIndex,
      playerId: s.playerId,
      name: s.name,
      team,
      role,
    };
  });

  const startingTeam: CodenamesTeam = Math.random() < 0.5 ? 'RED' : 'BLUE';
  const secondTeam: CodenamesTeam = enemyOf(startingTeam);

  // Deduplicate defensively and pick 25 unique Vietnamese words
  const uniqueBank = Array.from(new Set(CODENAMES_VI_WORDS));
  const pickedWords = shuffleArray(uniqueBank).slice(0, 25);

  const colorDeck: CodenamesCardColor[] = [
    ...Array<CodenamesCardColor>(9).fill(startingTeam),
    ...Array<CodenamesCardColor>(8).fill(secondTeam),
    ...Array<CodenamesCardColor>(7).fill('CIVILIAN'),
    'ASSASSIN',
  ];
  const shuffledColors = shuffleArray(colorDeck);

  const cards: CodenamesCard[] = pickedWords.map((word, index) => ({
    index,
    word,
    color: shuffledColors[index],
    revealed: false,
    revealedByTeam: null,
  }));

  return {
    phase: 'SPYMASTER_CLUE',
    startingTeam,
    currentTeam: startingTeam,
    players: ensureTeamSpymasters(players),
    cards,
    currentClue: null,
    guessesMadeThisTurn: 0,
    maxGuessesThisTurn: 0,
    remaining: {
      RED: startingTeam === 'RED' ? 9 : 8,
      BLUE: startingTeam === 'BLUE' ? 9 : 8,
    },
    clueHistory: [],
    roundNumber: 1,
    winnerTeam: null,
    winningPlayerIds: [],
    winReason: null,
  };
}

export function applyCodenamesAction(
  state: CodenamesState,
  _seatIndex: number,
  actorId: string,
  action: Record<string, unknown>,
  _now?: number
): { state: CodenamesState; error?: string } {
  if (state.phase === 'GAME_OVER') {
    return { state, error: 'Ván đấu đã kết thúc.' };
  }

  const actor = state.players.find((p) => p.playerId === actorId);
  if (!actor) {
    return { state, error: 'Bạn không thuộc danh sách người chơi của ván này.' };
  }

  const type = typeof action.type === 'string' ? action.type : '';

  if (type === 'SWITCH_ROLE') {
    if (state.clueHistory.length > 0 || state.phase !== 'SPYMASTER_CLUE' || state.currentClue) {
      return { state, error: 'Chỉ có thể đổi vai trò trước khi gợi ý đầu tiên được gửi.' };
    }
    const teamMembers = state.players.filter((p) => p.team === actor.team);
    if (teamMembers.length < 2) {
      return { state, error: 'Đội của bạn cần ít nhất 2 người để hoán đổi vai trò.' };
    }
    const nextPlayers = state.players.map((p) => ({ ...p }));
    const me = nextPlayers.find((p) => p.playerId === actorId)!;
    if (me.role === 'OPERATIVE') {
      for (const p of nextPlayers) {
        if (p.team === me.team) {
          p.role = p.playerId === actorId ? 'SPYMASTER' : 'OPERATIVE';
        }
      }
    } else {
      const replacement = nextPlayers.find(
        (p) => p.team === me.team && p.playerId !== actorId
      );
      if (replacement) {
        me.role = 'OPERATIVE';
        replacement.role = 'SPYMASTER';
      }
    }
    return {
      state: {
        ...state,
        players: ensureTeamSpymasters(nextPlayers),
      },
    };
  }

  if (type === 'SWITCH_TEAM') {
    if (state.clueHistory.length > 0 || state.phase !== 'SPYMASTER_CLUE' || state.currentClue) {
      return { state, error: 'Chỉ có thể đổi đội trước khi gợi ý đầu tiên được gửi.' };
    }
    const myTeamCount = state.players.filter((p) => p.team === actor.team).length;
    if (myTeamCount <= 1) {
      return { state, error: 'Mỗi đội phải có ít nhất 1 thành viên.' };
    }
    const targetTeam = enemyOf(actor.team);
    const targetHasSpymaster = state.players.some(
      (p) => p.team === targetTeam && p.role === 'SPYMASTER'
    );
    const nextPlayers = state.players.map((p) => {
      if (p.playerId !== actorId) return { ...p };
      return {
        ...p,
        team: targetTeam,
        role: targetHasSpymaster ? ('OPERATIVE' as const) : ('SPYMASTER' as const),
      };
    });
    return {
      state: {
        ...state,
        players: ensureTeamSpymasters(nextPlayers),
      },
    };
  }

  if (type === 'GIVE_CLUE') {
    if (state.phase !== 'SPYMASTER_CLUE') {
      return { state, error: 'Hiện đang trong lượt Điệp viên đoán mật danh.' };
    }
    if (actor.team !== state.currentTeam) {
      return { state, error: 'Chưa đến lượt đội của bạn.' };
    }
    if (actor.role !== 'SPYMASTER') {
      return { state, error: 'Chỉ Đội trưởng (Spymaster) mới được gửi gợi ý.' };
    }

    const rawWord = typeof action.word === 'string' ? action.word : '';
    const trimmedWord = rawWord.trim().replace(/\s+/g, ' ');
    if (!trimmedWord) {
      return { state, error: 'Vui lòng nhập từ gợi ý hợp lệ.' };
    }
    if (trimmedWord.length > 32) {
      return { state, error: 'Từ gợi ý quá dài (tối đa 32 ký tự).' };
    }

    const normClue = normalizeWord(trimmedWord);
    const collidesWithBoard = state.cards.some(
      (c) => !c.revealed && normalizeWord(c.word) === normClue
    );
    if (collidesWithBoard) {
      return { state, error: 'Từ gợi ý không được trùng với mật danh chưa lật trên bàn.' };
    }

    const rawCount = Number(action.count);
    if (!Number.isInteger(rawCount) || rawCount < 0 || rawCount > 9) {
      return { state, error: 'Số lượng gợi ý phải là số nguyên từ 0 đến 9.' };
    }

    const clueObj = {
      word: trimmedWord.toLocaleUpperCase('vi-VN'),
      count: rawCount,
      team: state.currentTeam,
    };

    return {
      state: {
        ...state,
        phase: 'OPERATIVE_GUESS',
        currentClue: clueObj,
        guessesMadeThisTurn: 0,
        maxGuessesThisTurn: rawCount === 0 ? 25 : rawCount + 1,
        clueHistory: [...state.clueHistory, { team: state.currentTeam, word: clueObj.word, count: rawCount }],
      },
    };
  }

  if (type === 'GUESS_CARD') {
    if (state.phase !== 'OPERATIVE_GUESS') {
      return { state, error: 'Đang chờ Đội trưởng gửi từ gợi ý.' };
    }
    if (actor.team !== state.currentTeam) {
      return { state, error: 'Chưa đến lượt đội của bạn đoán.' };
    }
    const teamHasOperative = state.players.some(
      (p) => p.team === state.currentTeam && p.role === 'OPERATIVE'
    );
    if (teamHasOperative && actor.role !== 'OPERATIVE') {
      return { state, error: 'Chỉ Điệp viên (Operative) mới được lật thẻ mật danh.' };
    }

    const index = Number(action.index);
    if (!Number.isInteger(index) || index < 0 || index >= state.cards.length) {
      return { state, error: 'Vị trí thẻ không hợp lệ.' };
    }
    const targetCard = state.cards[index];
    if (!targetCard || targetCard.revealed) {
      return { state, error: 'Thẻ mật danh này đã được lật.' };
    }

    const nextCards = state.cards.map((c, i) =>
      i === index ? { ...c, revealed: true, revealedByTeam: state.currentTeam } : c
    );
    const enemy = enemyOf(state.currentTeam);
    const nextRemaining = { ...state.remaining };

    // 1. Assassin -> immediate defeat for active team
    if (targetCard.color === 'ASSASSIN') {
      const activeLabel = state.currentTeam === 'RED' ? 'Đội Đỏ' : 'Đội Xanh';
      const enemyLabel = enemy === 'RED' ? 'Đội Đỏ' : 'Đội Xanh';
      return {
        state: {
          ...state,
          phase: 'GAME_OVER',
          cards: nextCards,
          winnerTeam: enemy,
          winningPlayerIds: teamPlayerIds(state.players, enemy),
          winReason: `${activeLabel} lật trúng thẻ Sát Thủ (${targetCard.word})! ${enemyLabel} thắng ngay lập tức.`,
        },
      };
    }

    // 2. Own team card
    if (targetCard.color === state.currentTeam) {
      nextRemaining[state.currentTeam] = Math.max(0, nextRemaining[state.currentTeam] - 1);
      if (nextRemaining[state.currentTeam] === 0) {
        const winnerLabel = state.currentTeam === 'RED' ? 'Đội Đỏ' : 'Đội Xanh';
        return {
          state: {
            ...state,
            phase: 'GAME_OVER',
            cards: nextCards,
            remaining: nextRemaining,
            guessesMadeThisTurn: state.guessesMadeThisTurn + 1,
            winnerTeam: state.currentTeam,
            winningPlayerIds: teamPlayerIds(state.players, state.currentTeam),
            winReason: `${winnerLabel} đã giải mã toàn bộ mật danh của đội mình!`,
          },
        };
      }

      const nextGuesses = state.guessesMadeThisTurn + 1;
      if (nextGuesses >= state.maxGuessesThisTurn) {
        return {
          state: {
            ...state,
            phase: 'SPYMASTER_CLUE',
            currentTeam: enemy,
            cards: nextCards,
            remaining: nextRemaining,
            currentClue: null,
            guessesMadeThisTurn: 0,
            maxGuessesThisTurn: 0,
            roundNumber: state.roundNumber + 1,
          },
        };
      }

      return {
        state: {
          ...state,
          cards: nextCards,
          remaining: nextRemaining,
          guessesMadeThisTurn: nextGuesses,
        },
      };
    }

    // 3. Enemy team card
    if (targetCard.color === enemy) {
      nextRemaining[enemy] = Math.max(0, nextRemaining[enemy] - 1);
      if (nextRemaining[enemy] === 0) {
        const enemyLabel = enemy === 'RED' ? 'Đội Đỏ' : 'Đội Xanh';
        return {
          state: {
            ...state,
            phase: 'GAME_OVER',
            cards: nextCards,
            remaining: nextRemaining,
            winnerTeam: enemy,
            winningPlayerIds: teamPlayerIds(state.players, enemy),
            winReason: `Thẻ cuối cùng của ${enemyLabel} (${targetCard.word}) vừa được mở! ${enemyLabel} giành chiến thắng.`,
          },
        };
      }
      return {
        state: {
          ...state,
          phase: 'SPYMASTER_CLUE',
          currentTeam: enemy,
          cards: nextCards,
          remaining: nextRemaining,
          currentClue: null,
          guessesMadeThisTurn: 0,
          maxGuessesThisTurn: 0,
          roundNumber: state.roundNumber + 1,
        },
      };
    }

    // 4. Civilian card -> turn ends immediately
    return {
      state: {
        ...state,
        phase: 'SPYMASTER_CLUE',
        currentTeam: enemy,
        cards: nextCards,
        remaining: nextRemaining,
        currentClue: null,
        guessesMadeThisTurn: 0,
        maxGuessesThisTurn: 0,
        roundNumber: state.roundNumber + 1,
      },
    };
  }

  if (type === 'END_GUESSING') {
    if (state.phase !== 'OPERATIVE_GUESS') {
      return { state, error: 'Hiện không trong lượt đoán thẻ.' };
    }
    if (actor.team !== state.currentTeam) {
      return { state, error: 'Chưa đến lượt đội của bạn.' };
    }
    const teamHasOperative = state.players.some(
      (p) => p.team === state.currentTeam && p.role === 'OPERATIVE'
    );
    if (teamHasOperative && actor.role !== 'OPERATIVE') {
      return { state, error: 'Chỉ Điệp viên mới có thể kết thúc lượt đoán.' };
    }
    if (state.guessesMadeThisTurn < 1) {
      return { state, error: 'Đội bạn phải đoán ít nhất 1 thẻ trước khi kết thúc lượt.' };
    }

    const enemy = enemyOf(state.currentTeam);
    return {
      state: {
        ...state,
        phase: 'SPYMASTER_CLUE',
        currentTeam: enemy,
        currentClue: null,
        guessesMadeThisTurn: 0,
        maxGuessesThisTurn: 0,
        roundNumber: state.roundNumber + 1,
      },
    };
  }

  return { state, error: 'Hành động không được hỗ trợ.' };
}

export function sanitizeCodenamesState(
  state: CodenamesState,
  viewerId: string | null
): CodenamesViewState {
  const viewer = viewerId ? state.players.find((p) => p.playerId === viewerId) ?? null : null;
  const canSeeKeycard = state.phase === 'GAME_OVER' || viewer?.role === 'SPYMASTER';

  return {
    phase: state.phase,
    startingTeam: state.startingTeam,
    currentTeam: state.currentTeam,
    players: state.players,
    currentClue: state.currentClue,
    guessesMadeThisTurn: state.guessesMadeThisTurn,
    maxGuessesThisTurn: state.maxGuessesThisTurn,
    remaining: state.remaining,
    clueHistory: state.clueHistory,
    roundNumber: state.roundNumber,
    winnerTeam: state.winnerTeam,
    winningPlayerIds: state.winningPlayerIds,
    winReason: state.winReason,
    myRole: viewer?.role ?? null,
    myTeam: viewer?.team ?? null,
    cards: state.cards.map((c) => ({
      index: c.index,
      word: c.word,
      color: c.revealed || canSeeKeycard ? c.color : null,
      revealed: c.revealed,
      revealedByTeam: c.revealedByTeam,
    })),
  };
}
