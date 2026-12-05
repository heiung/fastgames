import { describe, expect, it } from 'vitest';
import { ALL_GAME_TYPES } from '../shared/types';
import { GAME_OFFICIAL_RULES } from '../shared/gameRules';
import { applyChessMove, createChessState } from '../shared/games/chess';
import {
  applyXiangqiMove,
  createXiangqiState,
  encodeXiangqiPosition,
  offerOrAcceptXiangqiDraw,
  type XiangqiBoard,
  type XiangqiGameState,
} from '../shared/games/xiangqi';
import { applyMonopolyAction, createMonopolyState } from '../shared/games/monopoly';
import {
  advanceWerewolfPhase,
  applyWerewolfAction,
  createWerewolfState,
} from '../shared/games/werewolf';

function emptyXiangqiBoard(): XiangqiBoard {
  return Array.from({ length: 10 }, () => Array(9).fill(null));
}

describe('Official Rules Enforcement & Rulebook Completeness', () => {
  it('provides complete structured official rulebooks for all 19 games', () => {
    expect(ALL_GAME_TYPES.length).toBe(19);
    for (const g of ALL_GAME_TYPES) {
      const rb = GAME_OFFICIAL_RULES[g];
      expect(rb).toBeTruthy();
      expect(rb.authorityBadge.length).toBeGreaterThan(5);
      expect(rb.quickFacts.length).toBe(4);
      expect(rb.keyDistinction.length).toBeGreaterThan(20);
      expect(rb.tabs.length).toBe(3);
      for (const tab of rb.tabs) {
        expect(tab.items.length).toBeGreaterThan(0);
      }
    }
  });

  it('Chess enforces FIDE Article 9.2 Threefold Repetition across move history', () => {
    let st = createChessState();
    const cycle: [number, string, string][] = [
      [0, 'g1', 'f3'],
      [1, 'g8', 'f6'],
      [0, 'f3', 'g1'],
      [1, 'f6', 'g8'],
    ];
    // Repeat twice -> starting position occurs 3 times (initial + end of cycle 1 + end of cycle 2)
    for (let rep = 0; rep < 2; rep++) {
      for (const [seat, from, to] of cycle) {
        const res = applyChessMove(st, seat, { from, to });
        expect(res.error).toBeUndefined();
        st = res.state;
      }
    }
    expect(st.isDraw).toBe(true);
    expect(st.winnerSeat).toBe(-1);
    expect(st.drawReason).toContain('Lặp lại thế cờ 3 lần');
  });

  it('Xiangqi enforces WXF Insufficient Attacking Material draw, Mutual Draw Offer, and Perpetual Check rejection', () => {
    // 1. Insufficient attacking material draw after capturing last Rook
    const b1 = emptyXiangqiBoard();
    b1[0][3] = { color: 'black', type: 'K' };
    b1[9][4] = { color: 'red', type: 'K' };
    b1[5][5] = { color: 'red', type: 'R' };
    b1[5][6] = { color: 'black', type: 'R' };
    // Red Rook captures Black Rook -> Wait: Red still has Rook! Instead Red King captures Black Pawn leaving only Kings:
    const bDraw = emptyXiangqiBoard();
    bDraw[0][3] = { color: 'black', type: 'K' };
    bDraw[9][4] = { color: 'red', type: 'K' };
    bDraw[8][4] = { color: 'black', type: 'P' };
    const stDrawInit: XiangqiGameState = {
      ...createXiangqiState(),
      board: bDraw,
      turn: 'red',
      positionCounts: { [encodeXiangqiPosition(bDraw, 'red')]: 1 },
    };
    const afterCap = applyXiangqiMove(stDrawInit, 0, { from: { r: 9, c: 4 }, to: { r: 8, c: 4 } });
    expect(afterCap.error).toBeUndefined();
    expect(afterCap.state.winnerSeat).toBe(-1);
    expect(afterCap.state.winReason).toContain('không còn quân tấn công');

    // 2. Mutual Draw Offer
    let stOffer = createXiangqiState();
    stOffer = offerOrAcceptXiangqiDraw(stOffer, 0, false);
    expect(stOffer.drawOfferBySeat).toBe(0);
    stOffer = offerOrAcceptXiangqiDraw(stOffer, 1, true);
    expect(stOffer.winnerSeat).toBe(-1);

    // 3. WXF Perpetual Check rejection on 3rd repetition
    const bPerp = emptyXiangqiBoard();
    bPerp[0][4] = { color: 'black', type: 'K' };
    bPerp[9][3] = { color: 'red', type: 'K' };
    bPerp[2][3] = { color: 'red', type: 'R' }; // Can check at (2,4) or move elsewhere (e.g. (3,3))
    let stPerp: XiangqiGameState = {
      ...createXiangqiState(),
      board: bPerp,
      turn: 'red',
      positionCounts: { [encodeXiangqiPosition(bPerp, 'red')]: 1 },
      consecutiveChecks: { red: 0, black: 0 },
    };
    // Check 1: R (2,3)->(2,4) checks K at (0,4); Black K (0,4)->(0,5)
    stPerp = applyXiangqiMove(stPerp, 0, { from: { r: 2, c: 3 }, to: { r: 2, c: 4 } }).state;
    stPerp = applyXiangqiMove(stPerp, 1, { from: { r: 0, c: 4 }, to: { r: 0, c: 5 } }).state;
    // Check 2: R (2,4)->(2,5) checks K at (0,5); Black K (0,5)->(0,4)
    stPerp = applyXiangqiMove(stPerp, 0, { from: { r: 2, c: 4 }, to: { r: 2, c: 5 } }).state;
    stPerp = applyXiangqiMove(stPerp, 1, { from: { r: 0, c: 5 }, to: { r: 0, c: 4 } }).state;
    // Check 3 (repeats position after check 1 for the 2nd time -> allowed once): R (2,5)->(2,4)
    stPerp = applyXiangqiMove(stPerp, 0, { from: { r: 2, c: 5 }, to: { r: 2, c: 4 } }).state;
    stPerp = applyXiangqiMove(stPerp, 1, { from: { r: 0, c: 4 }, to: { r: 0, c: 5 } }).state;
    // Check 4 (repeats position after check 2 for the 2nd time -> allowed once): R (2,4)->(2,5)
    stPerp = applyXiangqiMove(stPerp, 0, { from: { r: 2, c: 4 }, to: { r: 2, c: 5 } }).state;
    stPerp = applyXiangqiMove(stPerp, 1, { from: { r: 0, c: 5 }, to: { r: 0, c: 4 } }).state;
    // Check 5: R (2,5)->(2,4) would repeat the exact checked position a 3rd time -> FORBIDDEN!
    const forbidden = applyXiangqiMove(stPerp, 0, { from: { r: 2, c: 5 }, to: { r: 2, c: 4 } });
    expect(forbidden.error).toContain('Trường chiếu');
  });

  it('Monopoly enforces Hasbro 3rd Jail turn $50 debt and Bankruptcy liquidation + Jail card transfer', () => {
    // 1. 3rd Jail turn with $20 cash -> must enter DEBT_RESOLUTION for $50 (not discounted to $20)
    let st = createMonopolyState([
      { seatIndex: 0, name: 'An' },
      { seatIndex: 1, name: 'Bình' },
    ]);
    st.players[0].inJail = true;
    st.players[0].position = 10;
    st.players[0].jailTurns = 2;
    st.players[0].cash = 20;
    // Roll [4, 6] = 10 -> lands on Free Parking (index 20), fails 3rd doubles attempt
    const res3rd = applyMonopolyAction(st, 0, { type: 'ROLL_DICE', forcedDice: [4, 6] });
    expect(res3rd.error).toBeUndefined();
    expect(res3rd.state.players[0].inJail).toBe(false);
    expect(res3rd.state.players[0].position).toBe(20);
    expect(res3rd.state.turnPhase).toBe('DEBT_RESOLUTION');
    expect(res3rd.state.pendingDebt?.amount).toBe(50);

    // 2. Bankruptcy transfers liquidated 50% building value + cash + Get Out of Jail Free cards to creditor
    let stBank = createMonopolyState([
      { seatIndex: 0, name: 'An' },
      { seatIndex: 1, name: 'Bình' },
      { seatIndex: 2, name: 'Chi' },
    ]);
    stBank.players[0].cash = 30;
    stBank.players[0].jailFreeCards = 2;
    stBank.properties[1] = { ownerSeat: 0, houses: 2, mortgaged: false }; // houseCost 50 -> 2 * 25 = 50 liquidated
    stBank.turnPhase = 'DEBT_RESOLUTION';
    stBank.pendingDebt = { amount: 400, creditorSeat: 1, reason: 'tiền thuê' };

    const bankRes = applyMonopolyAction(stBank, 0, { type: 'DECLARE_BANKRUPTCY' });
    expect(bankRes.error).toBeUndefined();
    expect(bankRes.state.players[0].bankrupt).toBe(true);
    expect(bankRes.state.players[0].jailFreeCards).toBe(0);
    // Creditor Bình gets 1500 + 30 (cash) + 50 (liquidated 2 houses) = 1580 and 2 jail cards
    expect(bankRes.state.players[1].cash).toBe(1580);
    expect(bankRes.state.players[1].jailFreeCards).toBe(2);
    expect(bankRes.state.properties[1].ownerSeat).toBe(1);
    expect(bankRes.state.properties[1].houses).toBe(0);
  });

  it('Ma Sói enforces SKIP vote majority and Hunter final shot before Werewolf parity win', () => {
    const seats = [
      { seatIndex: 0, playerId: 'w1', name: 'Sói', color: '#EF4444' },
      { seatIndex: 1, playerId: 'h1', name: 'Thợ Săn', color: '#3B82F6' },
      { seatIndex: 2, playerId: 'v1', name: 'Dân 1', color: '#22C55E' },
      { seatIndex: 3, playerId: 'v2', name: 'Dân 2', color: '#F59E0B' },
    ];
    let st = createWerewolfState(seats, 60, 1000);
    st.players[0].role = 'WEREWOLF';
    st.players[1].role = 'HUNTER';
    st.players[2].role = 'VILLAGER';
    st.players[3].role = 'VILLAGER';

    // 1. Day vote: 3 SKIP vs 1 vote on v1 -> nobody executed!
    st.phase = 'DAY_VOTE';
    st = applyWerewolfAction(st, 'w1', { type: 'DAY_VOTE', targetId: 'v1' }, 2000).state;
    st = applyWerewolfAction(st, 'h1', { type: 'DAY_VOTE', targetId: 'SKIP' }, 2100).state;
    st = applyWerewolfAction(st, 'v1', { type: 'DAY_VOTE', targetId: 'SKIP' }, 2200).state;
    st = applyWerewolfAction(st, 'v2', { type: 'DAY_VOTE', targetId: 'SKIP' }, 2300).state;
    expect(st.players.every((p) => p.alive)).toBe(true);
    expect(st.phase).toBe('NIGHT_WOLVES');

    // 2. Parity clutch: v2 already dead -> alive = 1 Wolf (w1), 1 Hunter (h1), 1 Villager (v1)
    st.players[3].alive = false;
    st.players[3].isRevealedDead = true;
    // Wolf bites Hunter (h1) -> remaining alive becomes 1 Wolf vs 1 Villager (parity!),
    // MUST still let Hunter shoot BEFORE declaring Werewolves win!
    st = applyWerewolfAction(st, 'w1', { type: 'WOLF_VOTE', targetId: 'h1' }, 5000).state;
    expect(st.phase).toBe('HUNTER_SHOT');
    expect(st.pendingHunterId).toBe('h1');

    // Hunter shoots the last Wolf -> Villagers win!
    st = applyWerewolfAction(st, 'h1', { type: 'HUNTER_SHOOT', targetId: 'w1' }, 6000).state;
    expect(st.phase).toBe('GAME_OVER');
    expect(st.winnerTeam).toBe('VILLAGERS');

    // Verify timeout path when Hunter doesn't shoot -> Werewolves win by parity
    let stTimeout = createWerewolfState(seats, 60, 1000);
    stTimeout.players[0].role = 'WEREWOLF';
    stTimeout.players[1].role = 'HUNTER';
    stTimeout.players[2].role = 'VILLAGER';
    stTimeout.players[3].role = 'VILLAGER';
    stTimeout.players[3].alive = false;
    stTimeout.phase = 'NIGHT_WOLVES';
    stTimeout = applyWerewolfAction(stTimeout, 'w1', { type: 'WOLF_VOTE', targetId: 'h1' }, 5000).state;
    expect(stTimeout.phase).toBe('HUNTER_SHOT');
    stTimeout = advanceWerewolfPhase(stTimeout, 30000);
    expect(stTimeout.phase).toBe('GAME_OVER');
    expect(stTimeout.winnerTeam).toBe('WEREWOLVES');
  });
});
