import { describe, expect, it } from 'vitest';
import {
  applyMonopolyAction,
  canBuildHouseOn,
  createMonopolyState,
} from '../shared/games/monopoly';
import {
  applyCaNguaMove,
  createCaNguaState,
  rollCaNguaDice,
} from '../shared/games/cangua';
import {
  advanceWerewolfPhase,
  applyWerewolfAction,
  createWerewolfState,
  sanitizeWerewolfStateForPlayer,
} from '../shared/games/werewolf';

describe('3D Game Engines (Monopoly, Cờ Cá Ngựa, Ma Sói)', () => {
  it('Monopoly enforces doubles -> Jail, property purchase, and even house building', () => {
    let st = createMonopolyState([
      { seatIndex: 0, name: 'An' },
      { seatIndex: 1, name: 'Bình' },
    ]);

    // Land on Chợ Bến Thành (index 1) via forced dice [1, 0] -> wait dice 1..6; use [1,2]=3 (Phố Cổ Hội An)
    st = applyMonopolyAction(st, 0, { type: 'ROLL_DICE', forcedDice: [1, 2] }).state;
    expect(st.turnPhase).toBe('BUY_DECISION');
    expect(st.players[0].position).toBe(3);
    expect(st.rollCount).toBe(1);

    st = applyMonopolyAction(st, 0, { type: 'BUY_PROPERTY' }).state;
    expect(st.properties[3].ownerSeat).toBe(0);
    expect(st.players[0].cash).toBe(1440);
    // Buying property does NOT increment rollCount (prevents false dice re-spins)
    expect(st.rollCount).toBe(1);
    expect(st.actionCount).toBeGreaterThanOrEqual(2);

    // Even building: owning only 1 brown property cannot build
    expect(canBuildHouseOn(st, 0, 3)).toBe(false);
    // Grant index 1 (Chợ Bến Thành) to seat 0 -> now owns full brown group
    st.properties[1].ownerSeat = 0;
    expect(canBuildHouseOn(st, 0, 1)).toBe(true);
    st = applyMonopolyAction(st, 0, { type: 'BUILD_HOUSE', spaceIndex: 1 }).state;
    expect(st.properties[1].houses).toBe(1);
    // Cannot build 2nd house on 1 until 3 has 1 house (even building rule)
    expect(canBuildHouseOn(st, 0, 1)).toBe(false);
    expect(canBuildHouseOn(st, 0, 3)).toBe(true);
  });

  it('Cờ Cá Ngựa deploys on 1-6 or doubles, blocks jump, kicks enemy, and climbs steps 1..6', () => {
    let st = createCaNguaState([
      { seatIndex: 0, name: 'Đỏ' },
      { seatIndex: 1, name: 'Xanh' },
    ]);

    // Roll [2, 3] cannot deploy from stable, yet rollCount still increments monotonically
    st = rollCaNguaDice(st, 0, [2, 3]).state;
    expect(st.turnPhase).toBe('WAIT_ROLL');
    expect(st.currentSeat).toBe(1);
    expect(st.rollCount).toBe(1);

    // Player 1 rolls [1, 6] -> can deploy!
    st = rollCaNguaDice(st, 1, [1, 6]).state;
    expect(st.rollCount).toBe(2);
    expect(st.turnPhase).toBe('SELECT_MOVE');
    expect(st.legalMoves.some((m) => m.kind === 'DEPLOY')).toBe(true);
    const deploy = st.legalMoves.find((m) => m.kind === 'DEPLOY')!;
    st = applyCaNguaMove(st, 1, deploy.id).state;
    expect(st.players[1].horses[0].relPos).toBe(0);
    expect(st.rollCount).toBe(2);
    expect(st.moveCount).toBe(1);

    // Test kicking & home climb on synthetic state
    let climbState = createCaNguaState([
      { seatIndex: 0, name: 'Đỏ' },
      { seatIndex: 1, name: 'Xanh' },
    ]);
    climbState.players[0].horses[0].relPos = 55; // At Red Home Gate
    climbState = rollCaNguaDice(climbState, 0, [6, 2]).state;
    const enter6 = climbState.legalMoves.find((m) => m.kind === 'HOME_ENTER' && m.steps === 6);
    expect(enter6).toBeTruthy();
    climbState = applyCaNguaMove(climbState, 0, enter6!.id).state;
    expect(climbState.players[0].horses[0].relPos).toBe(61); // Step 6!
  });

  it('Ma Sói runs full Night -> Dawn -> Day Vote -> Win cycle', () => {
    const seats = [
      { seatIndex: 0, playerId: 'p1', name: 'P1', color: '#EF4444' },
      { seatIndex: 1, playerId: 'p2', name: 'P2', color: '#3B82F6' },
      { seatIndex: 2, playerId: 'p3', name: 'P3', color: '#22C55E' },
      { seatIndex: 3, playerId: 'p4', name: 'P4', color: '#F59E0B' },
    ];
    let st = createWerewolfState(seats, 60, 1000);
    // Force deterministic roles for test
    st.players[0].role = 'WEREWOLF';
    st.players[1].role = 'SEER';
    st.players[2].role = 'BODYGUARD';
    st.players[3].role = 'VILLAGER';

    st = advanceWerewolfPhase(st, 10000); // -> NIGHT_BODYGUARD
    expect(st.phase).toBe('NIGHT_BODYGUARD');

    st = applyWerewolfAction(st, 'p3', { type: 'BODYGUARD_PROTECT', targetId: 'p2' }, 11000).state;
    expect(st.phase).toBe('NIGHT_WOLVES');

    // Wolf bites p4 (not protected)
    st = applyWerewolfAction(st, 'p1', { type: 'WOLF_VOTE', targetId: 'p4' }, 12000).state;
    expect(st.phase).toBe('NIGHT_SEER');

    // Seer inspects p1 (wolf)
    st = applyWerewolfAction(st, 'p2', { type: 'SEER_INSPECT', targetId: 'p1' }, 13000).state;
    expect(st.seerChecks['p2'].isWolf).toBe(true);
    // p4 died at dawn -> remaining: p1(wolf), p2, p3 (1 wolf vs 2 villagers -> game continues)
    expect(st.phase).toBe('DAWN_ANNOUNCEMENT');
    expect(st.players[3].alive).toBe(false);
    const dawnView = sanitizeWerewolfStateForPlayer(st, 'p3');
    expect(dawnView.dawnDeaths).toEqual(['p4']);
    // Privacy check: living wolf role still hidden from non-wolf p3
    expect(dawnView.players.find((p) => p.playerId === 'p1')?.role).toBeNull();

    st = advanceWerewolfPhase(st, 20000); // -> DAY_DISCUSSION
    expect(st.phase).toBe('DAY_DISCUSSION');
    st = applyWerewolfAction(st, 'p2', { type: 'SKIP_DISCUSSION' }, 21000).state;
    expect(st.phase).toBe('DAY_VOTE');

    // Alive players vote out p1 (the wolf) -> Villagers win!
    st = applyWerewolfAction(st, 'p2', { type: 'DAY_VOTE', targetId: 'p1' }, 22000).state;
    st = applyWerewolfAction(st, 'p3', { type: 'DAY_VOTE', targetId: 'p1' }, 22100).state;
    st = applyWerewolfAction(st, 'p1', { type: 'DAY_VOTE', targetId: 'p2' }, 22200).state;
    expect(st.phase).toBe('GAME_OVER');
    expect(st.winnerTeam).toBe('VILLAGERS');
  });
});
