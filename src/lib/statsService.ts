import { GAME_CATALOG, type GameType, type PlayMode, type PublicRoomState } from '@shared/types';
import type { TicTacToeState } from '@shared/games/tictactoe';
import type { ChessGameState } from '@shared/games/chess';
import type { XiangqiGameState } from '@shared/games/xiangqi';
import type { MonopolyGameState } from '@shared/games/monopoly';
import type { CaNguaGameState } from '@shared/games/cangua';
import type { WerewolfViewState } from '@shared/games/werewolf';
import { isSupabaseConfigured, supabase } from './supabase';

export interface MatchParticipantRecord {
  playerKey: string;
  userId?: string | null;
  name: string;
  isBot: boolean;
  outcome: 'win' | 'loss' | 'draw';
}

export interface FinishedMatchPayload {
  dedupKey: string;
  roomId: string;
  gameType: GameType;
  mode: PlayMode;
  winnerName: string | null;
  winnerKey: string | null;
  summary: string;
  participants: MatchParticipantRecord[];
  snapshot: Record<string, unknown>;
}

export interface LeaderboardRow {
  player_key: string;
  user_id: string | null;
  display_name: string;
  game_type: GameType;
  games_played: number;
  wins: number;
  losses: number;
  draws: number;
  elo: number;
  updated_at: string;
}

export interface MatchHistoryRow {
  id: string;
  user_id: string;
  room_id: string;
  game_type: GameType;
  mode: PlayMode;
  outcome: 'win' | 'loss' | 'draw';
  winner_name: string | null;
  winner_key: string | null;
  summary: string;
  participants: MatchParticipantRecord[];
  snapshot: Record<string, unknown>;
  created_at: string;
}

export function extractFinishedMatchPayload(
  room: PublicRoomState,
  localContext?: { myPlayerId?: string; authUserId?: string | null }
): FinishedMatchPayload | null {
  if (room.phase !== 'PLAYING' || !room.gameState) return null;

  const resolveKey = (playerId: string) => {
    if (localContext?.authUserId && localContext.myPlayerId === playerId) {
      return { playerKey: localContext.authUserId, userId: localContext.authUserId };
    }
    return { playerKey: playerId, userId: null };
  };

  const baseKey = `${room.roomId}-${room.createdAt}-${room.gameType}`;

  if (room.gameType === 'tictactoe') {
    const st = room.gameState as TicTacToeState;
    if (!st.winner) return null;
    const size = st.boardSize ?? (st.board.length === 625 ? 25 : 3);
    const roundSig =
      size === 25
        ? `25-${st.scores.X}-${st.scores.O}-${st.scores.DRAW}-${st.moveCount}`
        : `${st.scores.X}-${st.scores.O}-${st.scores.DRAW}-${st.moveCount}`;
    const isDraw = st.winner === 'DRAW';
    const winnerSeatIdx = st.winner === 'X' ? 0 : st.winner === 'O' ? 1 : -1;
    const winnerSeat = room.seats[winnerSeatIdx] ?? null;

    const participants: MatchParticipantRecord[] = room.seats.map((s) => {
      const k = resolveKey(s.playerId);
      return {
        playerKey: k.playerKey,
        userId: k.userId,
        name: s.name,
        isBot: s.isBot,
        outcome: isDraw ? 'draw' : s.seatIndex === winnerSeatIdx ? 'win' : 'loss',
      };
    });

    return {
      dedupKey: `${baseKey}-ttt-${roundSig}`,
      roomId: room.roomId,
      gameType: room.gameType,
      mode: room.mode,
      winnerName: isDraw ? 'Hòa' : winnerSeat?.name ?? st.winner,
      winnerKey: isDraw ? null : winnerSeat ? resolveKey(winnerSeat.playerId).playerKey : null,
      summary: isDraw
        ? `Hòa Cờ Ca-rô ${size}×${size} sau ${st.moveCount} nước (${st.scores.X}-${st.scores.O}-${st.scores.DRAW})`
        : `${winnerSeat?.name ?? st.winner} thắng Cờ Ca-rô ${size}×${size} (${st.scores.X}-${st.scores.O}-${st.scores.DRAW})`,
      participants,
      snapshot: { boardSize: size, scores: st.scores, moveCount: st.moveCount, winner: st.winner },
    };
  }

  if (room.gameType === 'chess') {
    const st = room.gameState as ChessGameState;
    if (st.winnerSeat === null) return null;
    const isDraw = st.winnerSeat === -1;
    const winnerSeat = room.seats.find((s) => s.seatIndex === st.winnerSeat) ?? null;

    const participants: MatchParticipantRecord[] = room.seats.map((s) => {
      const k = resolveKey(s.playerId);
      return {
        playerKey: k.playerKey,
        userId: k.userId,
        name: s.name,
        isBot: s.isBot,
        outcome: isDraw ? 'draw' : s.seatIndex === st.winnerSeat ? 'win' : 'loss',
      };
    });

    return {
      dedupKey: `${baseKey}-chess-${st.history.length}-${st.winnerSeat}`,
      roomId: room.roomId,
      gameType: room.gameType,
      mode: room.mode,
      winnerName: isDraw ? 'Hòa' : winnerSeat?.name ?? 'Người thắng',
      winnerKey: isDraw ? null : winnerSeat ? resolveKey(winnerSeat.playerId).playerKey : null,
      summary: isDraw
        ? st.drawReason ?? `Hòa Cờ Vua sau ${st.history.length} nước`
        : `${winnerSeat?.name ?? 'Người chơi'} thắng Cờ Vua sau ${st.history.length} nước`,
      participants,
      snapshot: { moves: st.history.length, isCheckmate: st.isCheckmate, resignedBySeat: st.resignedBySeat },
    };
  }

  if (room.gameType === 'xiangqi') {
    const st = room.gameState as XiangqiGameState;
    if (st.winnerSeat === null) return null;
    const isDraw = st.winnerSeat === -1;
    const winnerSeat = room.seats.find((s) => s.seatIndex === st.winnerSeat) ?? null;

    const participants: MatchParticipantRecord[] = room.seats.map((s) => {
      const k = resolveKey(s.playerId);
      return {
        playerKey: k.playerKey,
        userId: k.userId,
        name: s.name,
        isBot: s.isBot,
        outcome: isDraw ? 'draw' : s.seatIndex === st.winnerSeat ? 'win' : 'loss',
      };
    });

    return {
      dedupKey: `${baseKey}-xiangqi-${st.history.length}-${st.winnerSeat}`,
      roomId: room.roomId,
      gameType: room.gameType,
      mode: room.mode,
      winnerName: isDraw ? 'Hòa' : winnerSeat?.name ?? 'Người thắng',
      winnerKey: isDraw ? null : winnerSeat ? resolveKey(winnerSeat.playerId).playerKey : null,
      summary: isDraw
        ? st.winReason ?? `Hòa Cờ Tướng sau ${st.history.length} nước`
        : `${winnerSeat?.name ?? 'Người chơi'} thắng Cờ Tướng (${st.winReason ?? `${st.history.length} nước`})`,
      participants,
      snapshot: { moves: st.history.length, winReason: st.winReason },
    };
  }

  if (room.gameType === 'monopoly') {
    const st = room.gameState as MonopolyGameState;
    if (st.turnPhase !== 'GAME_OVER' || st.winnerSeat === null) return null;
    const winnerSeat = room.seats.find((s) => s.seatIndex === st.winnerSeat) ?? null;

    const participants: MatchParticipantRecord[] = room.seats.map((s) => {
      const k = resolveKey(s.playerId);
      return {
        playerKey: k.playerKey,
        userId: k.userId,
        name: s.name,
        isBot: s.isBot,
        outcome: s.seatIndex === st.winnerSeat ? 'win' : 'loss',
      };
    });

    return {
      dedupKey: `${baseKey}-monopoly-${st.logs.length}-${st.winnerSeat}`,
      roomId: room.roomId,
      gameType: room.gameType,
      mode: room.mode,
      winnerName: winnerSeat?.name ?? 'Tỷ phú',
      winnerKey: winnerSeat ? resolveKey(winnerSeat.playerId).playerKey : null,
      summary: `${winnerSeat?.name ?? 'Người chơi'} chiến thắng Cờ Tỷ Phú 3D!`,
      participants,
      snapshot: {
        standings: st.players.map((p) => ({ name: p.name, cash: p.cash, bankrupt: p.bankrupt })),
      },
    };
  }

  if (room.gameType === 'cangua') {
    const st = room.gameState as CaNguaGameState;
    if (st.turnPhase !== 'GAME_OVER' || st.winnerSeat === null) return null;
    const winnerSeat = room.seats.find((s) => s.seatIndex === st.winnerSeat) ?? null;

    const participants: MatchParticipantRecord[] = room.seats.map((s) => {
      const k = resolveKey(s.playerId);
      return {
        playerKey: k.playerKey,
        userId: k.userId,
        name: s.name,
        isBot: s.isBot,
        outcome: s.seatIndex === st.winnerSeat ? 'win' : 'loss',
      };
    });

    return {
      dedupKey: `${baseKey}-cangua-${st.logs.length}-${st.winnerSeat}`,
      roomId: room.roomId,
      gameType: room.gameType,
      mode: room.mode,
      winnerName: winnerSeat?.name ?? 'Người thắng',
      winnerKey: winnerSeat ? resolveKey(winnerSeat.playerId).playerKey : null,
      summary: `${winnerSeat?.name ?? 'Người chơi'} đưa 4 ngựa về đích thắng Cờ Cá Ngựa 3D!`,
      participants,
      snapshot: {
        horses: st.players.map((p) => ({
          name: p.name,
          homeCount: p.horses.filter((h) => h.relPos >= 56).length,
        })),
      },
    };
  }

  if (room.gameType === 'werewolf') {
    const st = room.gameState as WerewolfViewState;
    if (st.phase !== 'GAME_OVER' || !st.winnerTeam) return null;
    const wolvesWon = st.winnerTeam === 'WEREWOLVES';

    const participants: MatchParticipantRecord[] = st.players.map((p) => {
      const k = resolveKey(p.playerId);
      const isWolf = p.role === 'WEREWOLF';
      const won = wolvesWon ? isWolf : !isWolf;
      return {
        playerKey: k.playerKey,
        userId: k.userId,
        name: p.name,
        isBot: false,
        outcome: won ? 'win' : 'loss',
      };
    });

    return {
      dedupKey: `${baseKey}-werewolf-${st.dayNumber}-${st.winnerTeam}`,
      roomId: room.roomId,
      gameType: room.gameType,
      mode: room.mode,
      winnerName: wolvesWon ? 'Phe Ma Sói' : 'Phe Dân Làng',
      winnerKey: st.winnerTeam,
      summary: wolvesWon
        ? `Phe Ma Sói thắng sau ${st.dayNumber} ngày`
        : `Phe Dân Làng thắng sau ${st.dayNumber} ngày`,
      participants,
      snapshot: {
        dayNumber: st.dayNumber,
        winnerTeam: st.winnerTeam,
        roles: st.players.map((p) => ({ name: p.name, role: p.role, alive: p.alive })),
      },
    };
  }

  // 10 new individual / FFA board & card games
  if (
    room.gameType === 'othello' ||
    room.gameType === 'oanquan' ||
    room.gameType === 'connectfour' ||
    room.gameType === 'go' ||
    room.gameType === 'battleship' ||
    room.gameType === 'uno' ||
    room.gameType === 'explodingkittens' ||
    room.gameType === 'dominoes' ||
    room.gameType === 'splendor' ||
    room.gameType === 'catan'
  ) {
    const st = room.gameState as {
      winnerSeat?: number | null;
      moveCount?: number;
      winReason?: string | null;
      scores?: { R?: number; Y?: number; DRAW?: number };
    };
    if (st.winnerSeat === null || st.winnerSeat === undefined) return null;

    const metaName = GAME_CATALOG[room.gameType]?.name ?? room.gameType;
    const isDraw = st.winnerSeat === -1;
    const winnerSeat = room.seats.find((s) => s.seatIndex === st.winnerSeat) ?? null;
    const moves = st.moveCount ?? 0;
    const extraSig =
      room.gameType === 'connectfour' && st.scores
        ? `${st.scores.R ?? 0}-${st.scores.Y ?? 0}-${st.scores.DRAW ?? 0}-`
        : '';

    const participants: MatchParticipantRecord[] = room.seats.map((s) => {
      const k = resolveKey(s.playerId);
      return {
        playerKey: k.playerKey,
        userId: k.userId,
        name: s.name,
        isBot: s.isBot,
        outcome: isDraw ? 'draw' : s.seatIndex === st.winnerSeat ? 'win' : 'loss',
      };
    });

    return {
      dedupKey: `${baseKey}-${room.gameType}-${extraSig}${moves}-${st.winnerSeat}`,
      roomId: room.roomId,
      gameType: room.gameType,
      mode: room.mode,
      winnerName: isDraw ? 'Hòa' : winnerSeat?.name ?? 'Người thắng',
      winnerKey: isDraw ? null : winnerSeat ? resolveKey(winnerSeat.playerId).playerKey : null,
      summary:
        st.winReason ||
        (isDraw
          ? `Hòa ${metaName} sau ${moves} nước`
          : `${winnerSeat?.name ?? 'Người chơi'} thắng ${metaName} sau ${moves} nước`),
      participants,
      snapshot: {
        winnerSeat: st.winnerSeat,
        moveCount: moves,
        winReason: st.winReason ?? null,
      },
    };
  }

  // 3 new team / hidden-role social deduction games
  if (
    room.gameType === 'codenames' ||
    room.gameType === 'spyfall' ||
    room.gameType === 'avalon'
  ) {
    const st = room.gameState as {
      phase?: string;
      winnerTeam?: string | null;
      winningPlayerIds?: string[];
      roundNumber?: number;
      winReason?: string | null;
    };
    if (st.phase !== 'GAME_OVER' || !st.winnerTeam) return null;

    const metaName = GAME_CATALOG[room.gameType]?.name ?? room.gameType;
    const winners = new Set(st.winningPlayerIds ?? []);
    const roundNum = st.roundNumber ?? 1;

    const TEAM_LABELS: Record<string, string> = {
      RED: 'Đội Đỏ',
      BLUE: 'Đội Xanh',
      AGENTS: 'Phe Đặc Vụ',
      SPY: 'Gián Điệp',
      GOOD: 'Phe Chính Nghĩa',
      EVIL: 'Phe Phản Bội',
    };
    const winnerLabel = TEAM_LABELS[st.winnerTeam] ?? st.winnerTeam;

    const participants: MatchParticipantRecord[] = room.seats.map((s) => {
      const k = resolveKey(s.playerId);
      return {
        playerKey: k.playerKey,
        userId: k.userId,
        name: s.name,
        isBot: s.isBot,
        outcome: winners.has(s.playerId) ? 'win' : 'loss',
      };
    });

    return {
      dedupKey: `${baseKey}-${room.gameType}-${roundNum}-${st.winnerTeam}`,
      roomId: room.roomId,
      gameType: room.gameType,
      mode: room.mode,
      winnerName: winnerLabel,
      winnerKey: st.winnerTeam,
      summary: st.winReason || `${winnerLabel} thắng ${metaName}`,
      participants,
      snapshot: {
        roundNumber: roundNum,
        winnerTeam: st.winnerTeam,
        winReason: st.winReason ?? null,
      },
    };
  }

  return null;
}

export function shouldRecordMatchForUser(
  payload: FinishedMatchPayload | null,
  authUserId?: string | null
): boolean {
  if (!payload || !authUserId) return false;
  return payload.participants.some((p) => !p.isBot && p.userId === authUserId);
}

export async function recordMatchToSupabase(
  payload: FinishedMatchPayload
): Promise<{ ok: boolean; inserted?: boolean; error?: string }> {
  if (!supabase || !isSupabaseConfigured) {
    return { ok: false, inserted: false, error: 'DB_NOT_CONFIGURED' };
  }
  const hasAuthParticipant = payload.participants.some((p) => !p.isBot && Boolean(p.userId));
  if (!hasAuthParticipant) {
    return { ok: false, inserted: false, error: 'ANONYMOUS_SKIPPED' };
  }

  const { data, error } = await supabase.rpc('record_match_result', {
    p_dedup_key: payload.dedupKey,
    p_room_id: payload.roomId,
    p_game_type: payload.gameType,
    p_mode: payload.mode,
    p_winner_name: payload.winnerName,
    p_winner_key: payload.winnerKey,
    p_summary: payload.summary,
    p_participants: payload.participants,
    p_snapshot: payload.snapshot,
  });

  if (error) {
    return { ok: false, error: error.message };
  }
  const inserted = Boolean((data as { inserted?: boolean } | null)?.inserted);
  return { ok: true, inserted };
}

export async function fetchLeaderboard(
  gameType: GameType | 'all' = 'all',
  limit = 20
): Promise<{ rows: LeaderboardRow[]; error?: string }> {
  if (!supabase || !isSupabaseConfigured) {
    return { rows: [] };
  }
  let q = supabase
    .from('player_stats')
    .select('*')
    .not('user_id', 'is', null)
    .order('elo', { ascending: false })
    .order('wins', { ascending: false })
    .limit(limit);

  if (gameType !== 'all') {
    q = q.eq('game_type', gameType);
  }

  const { data, error } = await q;
  if (error) return { rows: [], error: error.message };
  return { rows: (data as LeaderboardRow[]) ?? [] };
}

export async function fetchRecentMatches(
  userId: string | null | undefined,
  gameType: GameType | 'all' = 'all',
  limit = 20
): Promise<{ rows: MatchHistoryRow[]; error?: string }> {
  if (!userId || !supabase || !isSupabaseConfigured) {
    return { rows: [] };
  }

  let q = supabase
    .from('matches')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (gameType !== 'all') {
    q = q.eq('game_type', gameType);
  }

  const { data, error } = await q;
  if (error) return { rows: [], error: error.message };
  return { rows: (data as MatchHistoryRow[]) ?? [] };
}

export async function fetchMyProfile(
  userId: string
): Promise<{ display_name: string; role: 'user' | 'admin' } | null> {
  if (!supabase || !isSupabaseConfigured) return null;
  const { data } = await supabase
    .from('profiles')
    .select('display_name, role')
    .eq('id', userId)
    .maybeSingle();
  if (!data) return null;
  return {
    display_name: data.display_name,
    role: data.role === 'admin' ? 'admin' : 'user',
  };
}

export async function updateMyProfile(userId: string, displayName: string): Promise<void> {
  if (!supabase || !isSupabaseConfigured) return;
  const clean = displayName.trim().slice(0, 32);
  if (!clean) return;
  await supabase
    .from('profiles')
    .upsert({ id: userId, display_name: clean, updated_at: new Date().toISOString() });
}
