import { describe, expect, it } from 'vitest';
import {
  GAME_ROOM_PREFIX,
  generateRoomId,
  getGameByRoomId,
  isValidRoomId,
  isValidRoomIdForGame,
  normalizeRoomId,
} from '../shared/roomId';
import { ALL_GAME_TYPES, GAME_CATALOG } from '../shared/types';
import { RoomManager } from '../server/roomManager';

describe('Room ID & RoomManager', () => {
  it('validates strict ^[A-Z]{2}\\d{6}$ format', () => {
    expect(isValidRoomId('AI123456')).toBe(true);
    expect(isValidRoomId('ai123456')).toBe(true);
    expect(isValidRoomId('FG000001')).toBe(true);
    expect(isValidRoomId('A123456')).toBe(false);
    expect(isValidRoomId('ABC12345')).toBe(false);
    expect(isValidRoomId('AI12345')).toBe(false);
    expect(isValidRoomId('AI1234567')).toBe(false);
    expect(normalizeRoomId(' ai-123456 ')).toBe('AI123456');

    expect(ALL_GAME_TYPES.length).toBe(19);
    const seenPrefixes = new Set<string>();
    for (const g of ALL_GAME_TYPES) {
      const id = generateRoomId(g);
      expect(isValidRoomId(id)).toBe(true);
      expect(id.startsWith(GAME_ROOM_PREFIX[g])).toBe(true);
      expect(seenPrefixes.has(GAME_ROOM_PREFIX[g])).toBe(false);
      seenPrefixes.add(GAME_ROOM_PREFIX[g]);
      expect(isValidRoomIdForGame(id, g)).toBe(true);
      expect(getGameByRoomId(id)).toBe(g);
    }
    expect(getGameByRoomId('ZZ123456')).toBeNull();
  });

  it('enforces exact 2-player capacity and game-specific prefix on 2D games', () => {
    const rm = new RoomManager();

    // Rejects mismatched game prefix
    const wrongPrefix = rm.createRoom({
      playerId: 'p1',
      playerName: 'An',
      gameType: 'chess',
      mode: 'friends',
      customRoomId: 'TT123456',
    });
    expect(wrongPrefix.error).toContain('CH');

    // Auto-generated room ID matches game prefix
    const autoMonopoly = rm.createRoom({
      playerId: 'p9',
      playerName: 'Auto',
      gameType: 'monopoly',
      mode: 'friends',
    });
    expect(autoMonopoly.error).toBeUndefined();
    expect(autoMonopoly.room?.roomId.startsWith('MP')).toBe(true);

    const created = rm.createRoom({
      playerId: 'p1',
      playerName: 'An',
      gameType: 'chess',
      mode: 'friends',
      customRoomId: 'CH123456',
    });
    expect(created.error).toBeUndefined();
    expect(created.room?.roomId).toBe('CH123456');

    // Cannot start with 1 player
    expect(rm.startGame('CH123456', 'p1').error).toBeTruthy();

    // Player 2 joins
    expect(rm.joinRoom('CH123456', 'p2', 'Bình').error).toBeUndefined();
    // Player 3 rejected
    expect(rm.joinRoom('CH123456', 'p3', 'Chi').error).toContain('tối đa 2');

    // Start succeeds at 2 players
    expect(rm.startGame('CH123456', 'p1').error).toBeUndefined();
  });

  it('enforces friends-only and min-4 players on Ma Sói (Werewolf)', () => {
    const rm = new RoomManager();
    const badAi = rm.createRoom({
      playerId: 'p1',
      playerName: 'Host',
      gameType: 'werewolf',
      mode: 'ai',
    });
    expect(badAi.error).toBeTruthy();

    const created = rm.createRoom({
      playerId: 'p1',
      playerName: 'P1',
      gameType: 'werewolf',
      mode: 'friends',
      customRoomId: 'WW000001',
    });
    expect(created.error).toBeUndefined();

    rm.joinRoom('WW000001', 'p2', 'P2');
    rm.joinRoom('WW000001', 'p3', 'P3');
    expect(rm.startGame('WW000001', 'p1').error).toContain('tối thiểu 4');

    rm.joinRoom('WW000001', 'p4', 'P4');
    expect(rm.startGame('WW000001', 'p1').error).toBeUndefined();

    // Check role privacy redaction
    const p1View = rm.getPublicRoomState('WW000001', 'p1')!.gameState as {
      players: { playerId: string; role: string | null }[];
      myInfo: { myRole: string };
    };
    expect(p1View.myInfo.myRole).toBeTruthy();
    const othersWithVisibleRole = p1View.players.filter(
      (p) => p.playerId !== 'p1' && p.role !== null
    );
    expect(othersWithVisibleRole.length).toBe(0);
  });

  it('enforces friends-only on Codenames/Spyfall/Avalon and supports AI auto-start on all 10 new AI games', () => {
    const rm = new RoomManager();
    for (const friendsOnly of ['codenames', 'spyfall', 'avalon'] as const) {
      const res = rm.createRoom({
        playerId: 'p1',
        playerName: 'Host',
        gameType: friendsOnly,
        mode: 'ai',
      });
      expect(res.error).toBeTruthy();
    }

    const aiNewGames = ALL_GAME_TYPES.filter(
      (g) => GAME_CATALOG[g].supportsAI && !['tictactoe', 'chess', 'xiangqi', 'monopoly', 'cangua'].includes(g)
    );
    expect(aiNewGames.length).toBe(10);

    for (const g of aiNewGames) {
      const res = rm.createRoom({
        playerId: `host-${g}`,
        playerName: 'Host',
        gameType: g,
        mode: 'ai',
        autoStart: true,
      });
      expect(res.error).toBeUndefined();
      expect(res.room?.phase).toBe('PLAYING');
      expect(res.room?.gameState).toBeTruthy();
      rm.leaveRoom(res.room!.roomId, `host-${g}`);
    }
  });

  it('uses pure Vietnamese game titles without English parentheses or 3D suffix', () => {
    for (const g of ALL_GAME_TYPES) {
      const title = GAME_CATALOG[g].name;
      expect(title).not.toMatch(/[()]/);
      expect(title).not.toMatch(/\b3D\b/i);
      expect(title).not.toMatch(
        /Tic-Tac-Toe|Chess|Monopoly|Werewolf|Othello|Reversi|Connect Four|Battleship|Exploding Kittens|Dominoes|Splendor|Catan|Codenames|Spyfall|Avalon|\bUNO\b/i
      );
    }
  });
});
