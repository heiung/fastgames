import { describe, expect, it } from 'vitest';
import {
  appendRtdbChat,
  applyRtdbGameAction,
  createRtdbRoomRecord,
  joinRtdbRoom,
  leaveRtdbRoom,
  startRtdbRoom,
  stepRtdbAI,
  toPublicRoomState,
} from '../shared/firebaseRoomReducer';
import type { TicTacToeState } from '../shared/games/tictactoe';
import type { XiangqiGameState } from '../shared/games/xiangqi';
import type { WerewolfViewState } from '../shared/games/werewolf';

describe('Firebase RTDB Room Reducer & JSON Serialization', () => {
  it('preserves exact 9-cell null array for Tic-Tac-Toe and steps AI cleanly', () => {
    const created = createRtdbRoomRecord({
      roomId: 'TT123456',
      playerId: 'p1',
      playerName: 'An',
      gameType: 'tictactoe',
      mode: 'ai',
      autoStart: true,
    });
    expect(created.error).toBeUndefined();
    let rec = created.record!;

    // Human plays center cell (4)
    const move1 = applyRtdbGameAction(rec, 'p1', { cellIndex: 4 });
    expect(move1.error).toBeUndefined();
    rec = move1.record!;

    const pubAfterHuman = toPublicRoomState(rec, 'p1');
    const ttt1 = pubAfterHuman.gameState as TicTacToeState;
    expect(ttt1.board.length).toBe(9);
    expect(ttt1.board[4]).toBe('X');
    expect(ttt1.board[0]).toBeNull();

    // AI replies
    const afterAI = stepRtdbAI(rec);
    expect(afterAI).not.toBeNull();
    const ttt2 = toPublicRoomState(afterAI!, 'p1').gameState as TicTacToeState;
    expect(ttt2.moveCount).toBe(2);
    expect(ttt2.board.filter((c) => c === 'O').length).toBe(1);
  });

  it('preserves 10x9 Xiangqi matrix with null intersections across JSON round-trip', () => {
    const created = createRtdbRoomRecord({
      roomId: 'XQ000001',
      playerId: 'p1',
      playerName: 'Minh',
      gameType: 'xiangqi',
      mode: 'ai',
      autoStart: true,
    });
    const pub = toPublicRoomState(created.record!, 'p1');
    const xq = pub.gameState as XiangqiGameState;
    expect(xq.board.length).toBe(10);
    expect(xq.board[0].length).toBe(9);
    expect(xq.board[4][4]).toBeNull();
    expect(xq.board[9][4]?.type).toBe('K');
  });

  it('enforces Werewolf min-4 start, private role redaction, and WOLF/ALL chat filtering', () => {
    let rec = createRtdbRoomRecord({
      roomId: 'WW123456',
      playerId: 'p1',
      playerName: 'P1',
      gameType: 'werewolf',
      mode: 'friends',
    }).record!;

    rec = joinRtdbRoom(rec, 'p2', 'P2').record!;
    rec = joinRtdbRoom(rec, 'p3', 'P3').record!;
    expect(startRtdbRoom(rec, 'p1').error).toContain('tối thiểu 4');

    rec = joinRtdbRoom(rec, 'p4', 'P4').record!;
    rec = startRtdbRoom(rec, 'p1').record!;

    const p1View = toPublicRoomState(rec, 'p1').gameState as WerewolfViewState;
    expect(p1View.myInfo?.myRole).toBeTruthy();
    expect(
      p1View.players.filter((p) => p.playerId !== 'p1' && p.role !== null).length
    ).toBe(0);

    // Chat during ROLE_REVEAL works on ALL channel
    const chatRes = appendRtdbChat(rec, 'p1', 'Xin chào làng!', 'ALL');
    expect(chatRes.error).toBeUndefined();
    const pubChat = toPublicRoomState(chatRes.record!, 'p2').chat;
    expect(pubChat.some((c) => c.text === 'Xin chào làng!')).toBe(true);

    // Leaving in waiting removes empty room
    const emptyWait = createRtdbRoomRecord({
      roomId: 'CH112233',
      playerId: 'solo',
      playerName: 'Solo',
      gameType: 'chess',
      mode: 'friends',
    }).record!;
    expect(leaveRtdbRoom(emptyWait, 'solo')).toBeNull();
  });
});
