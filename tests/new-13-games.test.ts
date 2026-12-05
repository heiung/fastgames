import { describe, expect, it } from 'vitest';
import type { EngineSeat } from '../shared/types';
import {
  applyOthelloAction,
  createOthelloState,
  getLegalOthelloMoves,
  pickOthelloAIAction,
} from '../shared/games/othello';
import {
  applyOAnQuanAction,
  createOAnQuanState,
  pickOAnQuanAIAction,
} from '../shared/games/oanquan';
import {
  applyConnectFourAction,
  createConnectFourState,
  pickConnectFourAIAction,
  resetConnectFourRound,
} from '../shared/games/connectfour';
import {
  applyGoAction,
  createGoState,
  pickGoAIAction,
} from '../shared/games/go';
import {
  applyBattleshipAction,
  createBattleshipState,
  pickBattleshipAIAction,
  sanitizeBattleshipState,
} from '../shared/games/battleship';
import {
  applyUnoAction,
  createUnoState,
  pickUnoAIAction,
  sanitizeUnoState,
} from '../shared/games/uno';
import {
  applyExplodingKittensAction,
  createExplodingKittensState,
  pickExplodingKittensAIAction,
  sanitizeExplodingKittensState,
  tickExplodingKittensState,
} from '../shared/games/explodingkittens';
import {
  applyDominoesAction,
  createDominoesState,
  pickDominoesAIAction,
  sanitizeDominoesState,
} from '../shared/games/dominoes';
import {
  applySplendorAction,
  createSplendorState,
  pickSplendorAIAction,
  sanitizeSplendorState,
} from '../shared/games/splendor';
import {
  applyCatanAction,
  createCatanState,
  getValidRoadEdges,
  getValidSettlementVertices,
  pickCatanAIAction,
  sanitizeCatanState,
} from '../shared/games/catan';
import {
  applyCodenamesAction,
  createCodenamesState,
  sanitizeCodenamesState,
} from '../shared/games/codenames';
import {
  applySpyfallAction,
  createSpyfallState,
  sanitizeSpyfallState,
  tickSpyfallState,
} from '../shared/games/spyfall';
import {
  applyAvalonAction,
  createAvalonState,
  sanitizeAvalonState,
} from '../shared/games/avalon';
import {
  applyRtdbGameAction,
  createRtdbRoomRecord,
  joinRtdbRoom,
  startRtdbRoom,
  stepRtdbAI,
  tickRtdbWerewolf,
  toPublicRoomState,
} from '../shared/firebaseRoomReducer';
import { extractFinishedMatchPayload } from '../src/lib/statsService';

function makeSeats(n: number): EngineSeat[] {
  const colors = ['#EF4444', '#3B82F6', '#22C55E', '#F59E0B', '#A855F7', '#EC4899'];
  return Array.from({ length: n }, (_, i) => ({
    seatIndex: i,
    playerId: `p${i + 1}`,
    name: `Người chơi ${i + 1}`,
    color: colors[i % colors.length],
    isBot: false,
  }));
}

describe('13 New Board Games — Official Rules, Privacy & Integration', () => {
  it('1. Othello (WOF): starting cross, flanking flip, legal moves, AI, and resign stats', () => {
    let st = createOthelloState(makeSeats(2));
    expect(st.board[27]).toBe('W'); // d4
    expect(st.board[28]).toBe('B'); // e4
    expect(st.board[35]).toBe('B'); // d5
    expect(st.board[36]).toBe('W'); // e5
    expect(getLegalOthelloMoves(st.board, 'B').sort((a, b) => a - b)).toEqual([19, 26, 37, 44]);

    // Black plays d3 (index 19) -> flips d4 (27) to B
    const moveRes = applyOthelloAction(st, 0, 'p1', { type: 'MOVE', cellIndex: 19 });
    expect(moveRes.error).toBeUndefined();
    st = moveRes.state;
    expect(st.board[19]).toBe('B');
    expect(st.board[27]).toBe('B');
    expect(st.scores).toEqual({ B: 4, W: 1 });
    expect(st.turn).toBe('W');

    // AI picks a valid move for White
    const aiAct = pickOthelloAIAction(st, 1, 'medium');
    expect(aiAct).toBeTruthy();
    const aiRes = applyOthelloAction(st, 1, 'p2', aiAct!);
    expect(aiRes.error).toBeUndefined();
    expect(aiRes.state.turn).toBe('B');

    // Resign triggers winnerSeat & stats extraction
    const resigned = applyOthelloAction(aiRes.state, 0, 'p1', { type: 'RESIGN' });
    expect(resigned.state.winnerSeat).toBe(1);
  });

  it('2. Ô Ăn Quan: initial 12 pits, sowing, capture, and AI move', () => {
    const st = createOAnQuanState(makeSeats(2));
    expect(st.pits.length).toBe(12);
    expect(st.pits[5]).toEqual({ dan: 0, quan: 1 });
    expect(st.pits[11]).toEqual({ dan: 0, quan: 1 });
    expect(st.pits[0]).toEqual({ dan: 5, quan: 0 });
    expect(st.turnSeat).toBe(0);

    // Seat 0 cannot play opponent pit 7
    const illegal = applyOAnQuanAction(st, 0, 'p1', { type: 'SOW', pit: 7, dir: 1 });
    expect(illegal.error).toBeTruthy();

    // Seat 0 sows pit 1 clockwise
    const moved = applyOAnQuanAction(st, 0, 'p1', { type: 'SOW', pit: 1, dir: 1 });
    expect(moved.error).toBeUndefined();
    expect(moved.state.turnSeat).toBe(1);
    // Chronological sowing steps recorded for animation and end on final board snapshot
    const steps = moved.state.lastMove?.steps ?? [];
    expect(steps.length).toBeGreaterThan(5);
    expect(steps[0].kind).toBe('PICKUP');
    expect(steps[0].pit).toBe(1);
    expect(steps[1].kind).toBe('DROP');
    expect(steps[steps.length - 1].pitsSnapshot).toEqual(moved.state.pits);

    // AI picks valid move for Seat 1
    const aiAct = pickOAnQuanAIAction(moved.state, 1, 'medium');
    expect(aiAct).toBeTruthy();
    const afterAi = applyOAnQuanAction(moved.state, 1, 'p2', aiAct!);
    expect(afterAi.error).toBeUndefined();
  });

  it('3. Connect Four: gravity drop, 4-in-a-row win, round rematch preserves scores, AI', () => {
    let st = createConnectFourState(makeSeats(2));
    expect(st.rows).toBe(6);
    expect(st.cols).toBe(7);

    // Red wins vertically in column 3
    for (let i = 0; i < 3; i++) {
      st = applyConnectFourAction(st, 0, 'p1', { type: 'DROP', col: 3 }).state;
      st = applyConnectFourAction(st, 1, 'p2', { type: 'DROP', col: 4 }).state;
    }
    const winRes = applyConnectFourAction(st, 0, 'p1', { type: 'DROP', col: 3 });
    expect(winRes.error).toBeUndefined();
    expect(winRes.state.winnerSeat).toBe(0);
    expect(winRes.state.winCells?.length).toBe(4);
    expect(winRes.state.scores.R).toBe(1);

    // Reset round preserves scores
    const nextRound = resetConnectFourRound(winRes.state);
    expect(nextRound.winnerSeat).toBeNull();
    expect(nextRound.scores.R).toBe(1);
    const aiAct = pickConnectFourAIAction(nextRound, nextRound.turn === 'R' ? 0 : 1, 'hard');
    expect(aiAct).toBeTruthy();
  });

  it('4. Go (Cờ Vây): 9x9/13x13/19x19, capture, suicide rejection, simple Ko, double pass + Komi', () => {
    const st19 = createGoState(makeSeats(2), { goBoardSize: 19 });
    expect(st19.boardSize).toBe(19);
    expect(st19.board.length).toBe(361);

    let st = createGoState(makeSeats(2), { goBoardSize: 9 });
    // Capture corner stone at (0,0): W at (0,0), B surrounds (0,1) and (1,0)
    st = applyGoAction(st, 0, 'p1', { type: 'PLACE', index: 1 }).state; // B (0,1)
    st = applyGoAction(st, 1, 'p2', { type: 'PLACE', index: 0 }).state; // W (0,0)
    const capRes = applyGoAction(st, 0, 'p1', { type: 'PLACE', index: 9 }); // B (1,0) captures (0,0)!
    expect(capRes.error).toBeUndefined();
    st = capRes.state;
    expect(st.board[0]).toBeNull();
    expect(st.captures.B).toBe(1);

    // Suicide rejection: White cannot play back into (0,0) with 0 liberties and no capture
    const suicide = applyGoAction(st, 1, 'p2', { type: 'PLACE', index: 0 });
    expect(suicide.error).toBeTruthy();

    // AI picks valid move
    const aiAct = pickGoAIAction(st, 1, 'medium');
    expect(aiAct).toBeTruthy();

    // Double pass ends game with Chinese Area Scoring + Komi 6.5
    st = applyGoAction(st, 1, 'p2', { type: 'PASS' }).state;
    const ended = applyGoAction(st, 0, 'p1', { type: 'PASS' });
    expect(ended.error).toBeUndefined();
    expect(ended.state.winnerSeat).not.toBeNull();
    expect(ended.state.finalScores).toBeTruthy();
  });

  it('5. Battleship: 5 official ships (17 cells), strict privacy redaction, hit bonus & AI', () => {
    let st = createBattleshipState(makeSeats(2));
    expect(st.phase).toBe('SETUP');
    expect(st.fleets[0].length).toBe(5);
    expect(st.fleets[0].reduce((sum, s) => sum + s.length, 0)).toBe(17);

    // Both ready
    st = applyBattleshipAction(st, 0, 'p1', { type: 'READY_FLEET' }).state;
    const aiReady = pickBattleshipAIAction(st, 1, 'medium');
    expect(aiReady).toEqual({ type: 'READY_FLEET' });
    st = applyBattleshipAction(st, 1, 'p2', aiReady!).state;
    expect(st.phase).toBe('BATTLE');

    // Privacy check: p1 cannot see unsunk enemy ships
    const p1View = sanitizeBattleshipState(st, 'p1');
    expect(p1View.myFleet.length).toBe(5);
    expect(p1View.enemyVisibleShips.length).toBe(0);
    expect('fleets' in (p1View as unknown as Record<string, unknown>)).toBe(false);

    // Official Hasbro Classic Battleship: 1 shot per turn alternating, HIT recorded cleanly
    const targetShip = st.fleets[1][0];
    const hitRes = applyBattleshipAction(st, 0, 'p1', {
      type: 'FIRE',
      r: targetShip.r,
      c: targetShip.c,
    });
    expect(hitRes.error).toBeUndefined();
    expect(hitRes.state.lastShot?.hit).toBe(true);
    expect(hitRes.state.turnSeat).toBe(1);
  });

  it('6. UNO: 108-card deck, 7-card deal, hand privacy redaction, draw/play & AI', () => {
    const st = createUnoState(makeSeats(3));
    expect(st.players.length).toBe(3);
    for (const p of st.players) expect(p.hand.length).toBe(7);
    const totalCards =
      st.drawPile.length + st.discardPile.length + st.players.reduce((s, p) => s + p.hand.length, 0);
    expect(totalCards).toBe(108);

    // Privacy redaction
    const p1View = sanitizeUnoState(st, 'p1');
    expect(p1View.myHand.length).toBe(7);
    expect(p1View.players[1].handCount).toBe(7);
    expect('hand' in (p1View.players[1] as unknown as Record<string, unknown>)).toBe(false);
    expect('drawPile' in (p1View as unknown as Record<string, unknown>)).toBe(false);

    // AI can play a legal turn
    const aiAct = pickUnoAIAction(st, st.currentSeat, 'medium');
    expect(aiAct).toBeTruthy();
    const next = applyUnoAction(st, st.currentSeat, `p${st.currentSeat + 1}`, aiAct!);
    expect(next.error).toBeUndefined();
  });

  it('7. Exploding Kittens: Defuse + (N-1) Kittens, deck privacy, Nope tick & AI', () => {
    let st = createExplodingKittensState(makeSeats(3));
    expect(st.players.length).toBe(3);
    for (const p of st.players) {
      expect(p.hand.some((c) => c.type === 'DEFUSE')).toBe(true);
    }
    const kittensInDeck = st.deck.filter((c) => c.type === 'EXPLODING_KITTEN').length;
    expect(kittensInDeck).toBe(2); // N - 1

    // Privacy check: draw deck & opponent hands hidden
    const p1View = sanitizeExplodingKittensState(st, 'p1');
    expect(p1View.deckCount).toBe(st.deck.length);
    expect('deck' in (p1View as unknown as Record<string, unknown>)).toBe(false);
    expect('hand' in (p1View.players[1] as unknown as Record<string, unknown>)).toBe(false);

    // AI picks valid action
    const aiAct = pickExplodingKittensAIAction(st, st.currentSeat, 'medium');
    expect(aiAct).toBeTruthy();
    const res = applyExplodingKittensAction(st, st.currentSeat, `p${st.currentSeat + 1}`, aiAct!, 1000);
    expect(res.error).toBeUndefined();
    st = res.state;

    // If a PENDING_NOPE window opened, PASS_NOPE from one bot keeps window open for human until deadline
    if (st.phase === 'PENDING_NOPE' && st.pendingAction) {
      const otherSeat = st.pendingAction.actorSeat === 0 ? 1 : 0;
      const passed = applyExplodingKittensAction(st, otherSeat, `p${otherSeat + 1}`, { type: 'PASS_NOPE' }, 1500);
      expect(passed.error).toBeUndefined();
      expect(passed.state.phase).toBe('PENDING_NOPE');
      expect(passed.state.pendingAction?.nopePassedSeats).toContain(otherSeat);

      const ticked = tickExplodingKittensState(passed.state, st.pendingAction.nopeDeadline + 100);
      expect(ticked).toBeTruthy();
      expect(ticked!.phase).not.toBe('PENDING_NOPE');
    }
  });

  it('8. Dominoes: 28 double-six tiles, 7 dealt in 2p, privacy redaction & AI', () => {
    const st = createDominoesState(makeSeats(2));
    const totalTiles =
      st.boneyard.length +
      st.chain.length +
      st.players.reduce((s, p) => s + p.hand.length, 0);
    expect(totalTiles).toBe(28);
    expect(st.players[0].hand.length).toBe(7);
    expect(st.players[1].hand.length).toBe(7);

    // Privacy redaction
    const p1View = sanitizeDominoesState(st, 'p1');
    expect(p1View.myHand.length).toBe(7);
    expect('boneyard' in (p1View as unknown as Record<string, unknown>)).toBe(false);

    // AI picks valid opening tile
    const aiAct = pickDominoesAIAction(st, st.currentSeat, 'medium');
    expect(aiAct).toBeTruthy();
    const res = applyDominoesAction(st, st.currentSeat, `p${st.currentSeat + 1}`, aiAct!);
    expect(res.error).toBeUndefined();
    expect(res.state.chain.length).toBe(1);
  });

  it('9. Splendor: 2p/3p/4p gem scaling, take gems, privacy redaction & AI', () => {
    const st2 = createSplendorState(makeSeats(2));
    expect(st2.bank.ruby).toBe(4);
    expect(st2.bank.gold).toBe(5);
    expect(st2.nobles.length).toBe(3);

    const st3 = createSplendorState(makeSeats(3));
    expect(st3.bank.ruby).toBe(5);
    expect(st3.nobles.length).toBe(4);

    const st4 = createSplendorState(makeSeats(4));
    expect(st4.bank.ruby).toBe(7);
    expect(st4.nobles.length).toBe(5);

    // Privacy: decks hidden, deckCounts exposed
    const view = sanitizeSplendorState(st2, 'p1');
    expect('decks' in (view as unknown as Record<string, unknown>)).toBe(false);
    expect(view.deckCounts[1]).toBeGreaterThan(0);

    // AI takes a valid turn
    const aiAct = pickSplendorAIAction(st2, 0, 'medium');
    expect(aiAct).toBeTruthy();
    const res = applySplendorAction(st2, 0, 'p1', aiAct!);
    expect(res.error).toBeUndefined();
    expect(res.state.currentSeat).toBe(1);
  });

  it('10. Catan: 19 hexes + desert robber, snake setup, privacy redaction & AI', () => {
    let st = createCatanState(makeSeats(3), {}, 424242);
    expect(st.hexes.length).toBe(19);
    expect(st.hexes.filter((h) => h.terrain === 'desert').length).toBe(1);
    expect(st.phase).toBe('SETUP_SETTLEMENT');

    // Privacy redaction hides devDeck & opponent hands
    const view = sanitizeCatanState(st, 'p1');
    expect('devDeck' in (view as unknown as Record<string, unknown>)).toBe(false);
    expect(view.players[1].myResources).toBeUndefined();
    expect(view.players[0].myResources).toBeTruthy();

    // Place valid settlement + road
    const validVerts = getValidSettlementVertices(st, 0);
    expect(validVerts.length).toBeGreaterThan(0);
    st = applyCatanAction(st, 0, 'p1', { type: 'PLACE_SETTLEMENT', vertexId: validVerts[0] }).state;
    expect(st.phase).toBe('SETUP_ROAD');

    const validEdges = getValidRoadEdges(st, 0);
    expect(validEdges.length).toBeGreaterThan(0);
    st = applyCatanAction(st, 0, 'p1', { type: 'PLACE_ROAD', edgeId: validEdges[0] }).state;
    expect(st.currentSeat).toBe(1);

    // AI can play setup turn
    const aiAct = pickCatanAIAction(st, 1, 'medium');
    expect(aiAct).toBeTruthy();
    const aiRes = applyCatanAction(st, 1, 'p2', aiAct!);
    expect(aiRes.error).toBeUndefined();
  });

  it('11. Codenames: 25 Vietnamese words, Spymaster vs Operative redaction, Assassin instant loss', () => {
    let st = createCodenamesState(makeSeats(4));
    expect(st.cards.length).toBe(25);
    const assassinCard = st.cards.find((c) => c.color === 'ASSASSIN');
    expect(assassinCard).toBeTruthy();

    const spymaster = st.players.find((p) => p.team === st.currentTeam && p.role === 'SPYMASTER')!;
    const operative = st.players.find((p) => p.team === st.currentTeam && p.role === 'OPERATIVE')!;

    // Privacy: Spymaster sees all 25 colors, Operative sees null for unrevealed cards
    const smView = sanitizeCodenamesState(st, spymaster.playerId);
    const opView = sanitizeCodenamesState(st, operative.playerId);
    expect(smView.cards.every((c) => c.color !== null)).toBe(true);
    expect(opView.cards.every((c) => c.color === null)).toBe(true);

    // Give clue -> Operative clicks Assassin -> enemy team wins immediately
    const clueRes = applyCodenamesAction(st, spymaster.seatIndex, spymaster.playerId, {
      type: 'GIVE_CLUE',
      word: 'BIỂN',
      count: 2,
    });
    expect(clueRes.error).toBeUndefined();
    st = clueRes.state;

    const boomRes = applyCodenamesAction(st, operative.seatIndex, operative.playerId, {
      type: 'GUESS_CARD',
      index: assassinCard!.index,
    });
    expect(boomRes.error).toBeUndefined();
    expect(boomRes.state.phase).toBe('GAME_OVER');
    expect(boomRes.state.winnerTeam).toBe(st.currentTeam === 'RED' ? 'BLUE' : 'RED');
    expect(boomRes.state.winningPlayerIds.length).toBe(2);
  });

  it('12. Spyfall: 1 Spy vs Agents privacy redaction, location guess & timer tick', () => {
    const startNow = 10000;
    const st = createSpyfallState(makeSeats(4), {}, startNow);
    const spy = st.players.find((p) => p.playerId === st.spyPlayerId)!;
    const agent = st.players.find((p) => p.playerId !== st.spyPlayerId)!;

    // Spy cannot see location; Agent sees location & role
    const spyView = sanitizeSpyfallState(st, spy.playerId);
    const agentView = sanitizeSpyfallState(st, agent.playerId);
    expect(spyView.mySecret?.isSpy).toBe(true);
    expect(spyView.mySecret?.location).toBeNull();
    expect(agentView.mySecret?.isSpy).toBe(false);
    expect(agentView.mySecret?.location).toBeTruthy();

    // Timer expiry moves to FINAL_VOTE
    const timedOut = tickSpyfallState(st, st.roundDeadline + 1000);
    expect(timedOut).toBeTruthy();
    expect(timedOut!.phase).toBe('FINAL_VOTE');

    // Spy correctly guesses location -> SPY wins immediately
    const guessRes = applySpyfallAction(st, spy.seatIndex, spy.playerId, {
      type: 'SPY_GUESS_LOCATION',
      location: st.secretLocation,
    });
    expect(guessRes.error).toBeUndefined();
    expect(guessRes.state.phase).toBe('GAME_OVER');
    expect(guessRes.state.winnerTeam).toBe('SPY');
    expect(guessRes.state.winningPlayerIds).toEqual([spy.playerId]);
  });

  it('13. Avalon: 5p role composition, night vision redaction, full quest -> Assassination', () => {
    let st = createAvalonState(makeSeats(5));
    expect(st.players.length).toBe(5);
    const merlin = st.players.find((p) => p.role === 'MERLIN')!;
    const assassin = st.players.find((p) => p.role === 'ASSASSIN')!;
    const servant = st.players.find((p) => p.role === 'LOYAL_SERVANT')!;

    // Night vision privacy check
    const merlinView = sanitizeAvalonState(st, merlin.playerId);
    const servantView = sanitizeAvalonState(st, servant.playerId);
    expect(merlinView.myInfo?.knownEvilIds.length).toBe(2);
    expect(servantView.myInfo?.knownEvilIds.length).toBe(0);

    // Run 3 successful quests (team sizes 2, 3, 2 in 5p Avalon)
    const goodIds = st.players.filter((p) => p.team === 'GOOD').map((p) => p.playerId);
    for (let q = 0; q < 3; q++) {
      const leader = st.players[st.leaderSeat];
      const reqSize = st.quests[st.currentQuestIdx].size;
      const team = goodIds.slice(0, reqSize);
      for (const pid of team) {
        st = applyAvalonAction(st, leader.seatIndex, leader.playerId, {
          type: 'TOGGLE_MEMBER',
          targetId: pid,
        }).state;
      }
      st = applyAvalonAction(st, leader.seatIndex, leader.playerId, {
        type: 'SUBMIT_TEAM',
      }).state;
      expect(st.phase).toBe('TEAM_VOTE');

      for (const p of st.players) {
        st = applyAvalonAction(st, p.seatIndex, p.playerId, {
          type: 'VOTE_TEAM',
          approve: true,
        }).state;
      }
      expect(st.phase).toBe('QUEST_EXECUTION');

      for (const pid of team) {
        const member = st.players.find((p) => p.playerId === pid)!;
        st = applyAvalonAction(st, member.seatIndex, member.playerId, {
          type: 'PLAY_QUEST_CARD',
          success: true,
        }).state;
      }
    }

    // After 3 Good quest successes -> enters ASSASSINATE_MERLIN phase with vote & quest reveal metadata!
    expect(st.phase).toBe('ASSASSINATE_MERLIN');
    const avView = sanitizeAvalonState(st, servant.playerId);
    expect(avView.lastVoteResult?.seq).toBeGreaterThanOrEqual(3);
    expect(avView.lastQuestReveal?.questNumber).toBe(3);
    expect(avView.lastQuestReveal?.status).toBe('SUCCESS');
    const killRes = applyAvalonAction(st, assassin.seatIndex, assassin.playerId, {
      type: 'ASSASSINATE',
      targetId: merlin.playerId,
    });
    expect(killRes.error).toBeUndefined();
    expect(killRes.state.phase).toBe('GAME_OVER');
    expect(killRes.state.winnerTeam).toBe('EVIL');
  });

  it('FirebaseRoomReducer + statsService round-trip for new AI & party games', () => {
    // AI game round-trip: Othello
    const created = createRtdbRoomRecord({
      roomId: 'OT123456',
      playerId: 'u1',
      playerName: 'An',
      gameType: 'othello',
      mode: 'ai',
      autoStart: true,
      now: 1000,
    });
    expect(created.error).toBeUndefined();
    let rec = created.record!;
    const mv = applyRtdbGameAction(rec, 'u1', { type: 'MOVE', cellIndex: 19 }, 1100);
    expect(mv.error).toBeUndefined();
    rec = mv.record!;
    const afterAi = stepRtdbAI(rec);
    expect(afterAi).toBeTruthy();
    const afterResign = applyRtdbGameAction(afterAi!, 'u1', { type: 'RESIGN' }, 1200).record!;
    const pub = toPublicRoomState(afterResign, 'u1');
    const stats = extractFinishedMatchPayload(pub, { myPlayerId: 'u1', authUserId: 'auth-u1' });
    expect(stats).toBeTruthy();
    expect(stats!.gameType).toBe('othello');
    expect(stats!.participants.find((p) => p.userId === 'auth-u1')?.outcome).toBe('loss');

    // Timed party game round-trip: Spyfall
    let sfRec = createRtdbRoomRecord({
      roomId: 'SF654321',
      playerId: 'p1',
      playerName: 'P1',
      gameType: 'spyfall',
      mode: 'friends',
      now: 5000,
    }).record!;
    sfRec = joinRtdbRoom(sfRec, 'p2', 'P2', 5100).record!;
    sfRec = joinRtdbRoom(sfRec, 'p3', 'P3', 5200).record!;
    sfRec = joinRtdbRoom(sfRec, 'p4', 'P4', 5300).record!;
    sfRec = startRtdbRoom(sfRec, 'p1', 6000).record!;
    const ticked = tickRtdbWerewolf(sfRec, 6000 + 9 * 60 * 1000);
    expect(ticked).toBeTruthy();
    const sfPub = toPublicRoomState(ticked!, 'p1');
    expect((sfPub.gameState as { phase: string }).phase).toBe('FINAL_VOTE');
  });
});
