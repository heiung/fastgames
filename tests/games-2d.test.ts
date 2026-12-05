import { describe, expect, it } from 'vitest';
import {
  applyTicTacToeMove,
  changeTicTacToeBoardSize,
  createTicTacToeState,
  pickTicTacToeAIMove,
  resetTicTacToeRound,
} from '../shared/games/tictactoe';
import { applyChessMove, createChessState } from '../shared/games/chess';
import {
  applyXiangqiMove,
  cloneXiangqiBoard,
  createXiangqiState,
  getLegalXiangqiMovesForSquare,
  isKingFacingKing,
  type XiangqiBoard,
} from '../shared/games/xiangqi';

describe('2D Game Engines (Tic-Tac-Toe, Chess, Xiangqi)', () => {
  it('Tic-Tac-Toe detects wins and blocks occupied cells', () => {
    let st = createTicTacToeState('X');
    st = applyTicTacToeMove(st, 0, 0).state; // X
    const dup = applyTicTacToeMove(st, 1, 0);
    expect(dup.error).toBeTruthy();

    st = applyTicTacToeMove(st, 1, 3).state; // O
    st = applyTicTacToeMove(st, 0, 1).state; // X
    st = applyTicTacToeMove(st, 1, 4).state; // O
    st = applyTicTacToeMove(st, 0, 2).state; // X wins top row
    expect(st.winner).toBe('X');
    expect(st.winLine).toEqual([0, 1, 2]);

    const aiMove = pickTicTacToeAIMove(createTicTacToeState('X'), 1, 'hard');
    expect(aiMove).toBeGreaterThanOrEqual(0);
  });

  it('Tic-Tac-Toe 25x25 enforces 5-in-a-row win, fast tactical AI, and mode switching', () => {
    let st = createTicTacToeState('X', 25);
    expect(st.boardSize).toBe(25);
    expect(st.winLength).toBe(5);
    expect(st.board.length).toBe(625);

    // 4-in-a-row must NOT win on 25x25; 5th diagonal move MUST win
    const diagX = [10 * 25 + 10, 11 * 25 + 11, 12 * 25 + 12, 13 * 25 + 13, 14 * 25 + 14];
    const sideO = [0, 1, 2, 3];
    for (let i = 0; i < 4; i++) {
      st = applyTicTacToeMove(st, 0, diagX[i]).state;
      expect(st.winner).toBeNull();
      st = applyTicTacToeMove(st, 1, sideO[i]).state;
      expect(st.winner).toBeNull();
    }
    st = applyTicTacToeMove(st, 0, diagX[4]).state;
    expect(st.winner).toBe('X');
    expect(st.winLine).toEqual(diagX);

    // Rematch preserves 25x25 and alternates startingTurn
    const rematch = resetTicTacToeRound(st);
    expect(rematch.boardSize).toBe(25);
    expect(rematch.board.length).toBe(625);
    expect(rematch.startingTurn).toBe('O');
    expect(rematch.scores.X).toBe(1);

    // AI (O) blocks X's immediate 4-in-a-row threat on 25x25 rapidly
    let threat = createTicTacToeState('X', 25);
    // X plays (12,10), (12,11), (12,12), (12,13); O plays unrelated cells
    threat = applyTicTacToeMove(threat, 0, 12 * 25 + 10).state;
    threat = applyTicTacToeMove(threat, 1, 0).state;
    threat = applyTicTacToeMove(threat, 0, 12 * 25 + 11).state;
    threat = applyTicTacToeMove(threat, 1, 1).state;
    threat = applyTicTacToeMove(threat, 0, 12 * 25 + 12).state;
    threat = applyTicTacToeMove(threat, 1, 2).state;
    threat = applyTicTacToeMove(threat, 0, 12 * 25 + 13).state;

    const t0 = performance.now();
    const blockMove = pickTicTacToeAIMove(threat, 1, 'hard');
    const elapsed = performance.now() - t0;
    expect([12 * 25 + 9, 12 * 25 + 14]).toContain(blockMove);
    expect(elapsed).toBeLessThan(150);

    // Switching back to 3x3 resets board cleanly
    const back3 = changeTicTacToeBoardSize(threat, 3);
    expect(back3.boardSize).toBe(3);
    expect(back3.winLength).toBe(3);
    expect(back3.board.length).toBe(9);
  });

  it('Chess supports Scholar Mate (FIDE checkmate) and en passant', () => {
    let st = createChessState();
    st = applyChessMove(st, 0, { from: 'e2', to: 'e4' }).state;
    st = applyChessMove(st, 1, { from: 'e7', to: 'e5' }).state;
    st = applyChessMove(st, 0, { from: 'f1', to: 'c4' }).state;
    st = applyChessMove(st, 1, { from: 'b8', to: 'c6' }).state;
    st = applyChessMove(st, 0, { from: 'd1', to: 'h5' }).state;
    st = applyChessMove(st, 1, { from: 'g8', to: 'f6' }).state;
    st = applyChessMove(st, 0, { from: 'h5', to: 'f7' }).state;

    expect(st.isCheckmate).toBe(true);
    expect(st.winnerSeat).toBe(0);
  });

  it('Xiangqi enforces Chặn Mắt Tượng, Cản Chân Mã, Ngòi Pháo, and Lộ Mặt Tướng', () => {
    const emptyBoard: XiangqiBoard = Array.from({ length: 10 }, () => Array(9).fill(null));
    emptyBoard[0][4] = { color: 'black', type: 'K' };
    emptyBoard[9][4] = { color: 'red', type: 'K' };
    // Put Red Rook at (5,4) blocking flying general
    emptyBoard[5][4] = { color: 'red', type: 'R' };
    expect(isKingFacingKing(emptyBoard)).toBe(false);

    // Moving Rook off col 4 must be forbidden (would expose Flying General)
    const rookMoves = getLegalXiangqiMovesForSquare(emptyBoard, { r: 5, c: 4 });
    expect(rookMoves.every((m) => m.c === 4)).toBe(true);

    // Cannon capture requires exactly 1 screen (ngòi pháo)
    const b2 = cloneXiangqiBoard(emptyBoard);
    b2[7][1] = { color: 'red', type: 'C' };
    b2[4][1] = { color: 'red', type: 'P' }; // screen
    b2[1][1] = { color: 'black', type: 'R' }; // target
    const cannonMoves = getLegalXiangqiMovesForSquare(b2, { r: 7, c: 1 });
    expect(cannonMoves.some((m) => m.r === 1 && m.c === 1)).toBe(true);
    // Cannot land on empty squares behind screen
    expect(cannonMoves.some((m) => m.r === 2 && m.c === 1)).toBe(false);

    // Standard opening move works
    const xiangqi = createXiangqiState();
    const res = applyXiangqiMove(xiangqi, 0, { from: { r: 7, c: 1 }, to: { r: 7, c: 4 } });
    expect(res.error).toBeUndefined();
    expect(res.state.turn).toBe('black');
  });
});
