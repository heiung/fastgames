import { describe, expect, it } from 'vitest';
import {
  extractFinishedMatchPayload,
  shouldRecordMatchForUser,
} from '../src/lib/statsService';
import type { PublicRoomState } from '../shared/types';
import { applyTicTacToeMove, createTicTacToeState } from '../shared/games/tictactoe';
import { createChessState, resignChessGame } from '../shared/games/chess';

describe('Supabase Stats Extractor', () => {
  it('extracts finished Tic-Tac-Toe match with deterministic dedupKey and win/loss outcomes', () => {
    let st = createTicTacToeState('X');
    st = applyTicTacToeMove(st, 0, 0).state;
    st = applyTicTacToeMove(st, 1, 3).state;
    st = applyTicTacToeMove(st, 0, 1).state;
    st = applyTicTacToeMove(st, 1, 4).state;
    st = applyTicTacToeMove(st, 0, 2).state;

    const room: PublicRoomState = {
      roomId: 'TT123456',
      gameType: 'tictactoe',
      mode: 'ai',
      phase: 'PLAYING',
      hostId: 'p1',
      seats: [
        { seatIndex: 0, playerId: 'p1', name: 'Hieu', isBot: false, isHost: true, connected: true, ready: true, color: '#EF4444' },
        { seatIndex: 1, playerId: 'BOT_1', name: 'AI Bot 1', isBot: true, isHost: false, connected: true, ready: true, color: '#3B82F6' },
      ],
      minPlayers: 2,
      maxPlayers: 2,
      supportsChat: false,
      supportsVoice: false,
      settings: { aiDifficulty: 'medium', botCount: 1, discussionSeconds: 90 },
      gameState: st,
      chat: [],
      voiceParticipants: [],
      createdAt: 1700000000000,
    };

    const payload = extractFinishedMatchPayload(room, { myPlayerId: 'p1', authUserId: 'user-uuid-1' });
    expect(payload).not.toBeNull();
    expect(payload!.dedupKey).toBe('TT123456-1700000000000-tictactoe-ttt-1-0-0-5');
    expect(payload!.winnerName).toBe('Hieu');
    expect(payload!.participants[0]).toEqual({
      playerKey: 'user-uuid-1',
      userId: 'user-uuid-1',
      name: 'Hieu',
      isBot: false,
      outcome: 'win',
    });
    expect(payload!.participants[1].isBot).toBe(true);
    expect(payload!.participants[1].outcome).toBe('loss');
  });

  it('extracts resigned Chess match cleanly', () => {
    const chess = resignChessGame(createChessState(), 0);
    const room: PublicRoomState = {
      roomId: 'CH000002',
      gameType: 'chess',
      mode: 'friends',
      phase: 'PLAYING',
      hostId: 'p1',
      seats: [
        { seatIndex: 0, playerId: 'p1', name: 'An', isBot: false, isHost: true, connected: true, ready: true, color: '#EF4444' },
        { seatIndex: 1, playerId: 'p2', name: 'Binh', isBot: false, isHost: false, connected: true, ready: true, color: '#3B82F6' },
      ],
      minPlayers: 2,
      maxPlayers: 2,
      supportsChat: false,
      supportsVoice: false,
      settings: { aiDifficulty: 'medium', botCount: 0, discussionSeconds: 90 },
      gameState: chess,
      chat: [],
      voiceParticipants: [],
      createdAt: 1700000000100,
    };

    const payload = extractFinishedMatchPayload(room);
    expect(payload).not.toBeNull();
    expect(payload!.winnerName).toBe('Binh');
    expect(payload!.participants[0].outcome).toBe('loss');
    expect(payload!.participants[1].outcome).toBe('win');
    expect(shouldRecordMatchForUser(payload, null)).toBe(false);
    expect(shouldRecordMatchForUser(payload, 'some-other-user')).toBe(false);

    const authPayload = extractFinishedMatchPayload(room, {
      myPlayerId: 'p1',
      authUserId: 'auth-user-123',
    });
    expect(shouldRecordMatchForUser(authPayload, 'auth-user-123')).toBe(true);
    expect(shouldRecordMatchForUser(authPayload, null)).toBe(false);
  });
});
