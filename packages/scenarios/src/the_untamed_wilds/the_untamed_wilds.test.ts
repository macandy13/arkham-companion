import { describe, expect, it } from 'vitest';
import {
  campaign,
  cardDbWith,
  decisionId,
  emptyState,
  execute,
  explorationDeck,
  instanceId,
  investigatorCode,
  investigatorId,
  PlayTable,
  scenario,
  scenarioDeck,
  skillTestSuggestion,
  suggestSkillTest,
  threatAreaOf,
  victoryDisplay,
  zoneKey,
  type CardCode,
  type ChaosToken,
  type Command,
  type Difficulty,
  type GameState,
  type InvestigatorId,
  type InvestigatorSeat,
  type ScenarioContext,
  type ScenarioOutcome,
  type InstanceId,
  type Zone,
} from '@arkham/engine';
import {
  answer,
  campaignMember,
  deferredCommands,
  makeCampaignLog,
  namesIn,
  pendingIds,
  rejectionOf,
  standardInvestigatorCards,
  stateAfter,
} from '@arkham/engine/test/utils';
import {
  EXPLORING_THE_RAINFOREST_DECISION,
  FORGOTTEN_AGE_CODES,
  FORGOTTEN_AGE_STORY,
  RAINFOREST,
  theUntamedWilds,
  UNTAMED_WILDS_CODES,
  UNTAMED_WILDS_RESOLUTIONS,
  untamedWildsCards,
  untamedWildsResolutions,
  FORGOTTEN_AGE_SUPPLIES,
} from '../index';
import { EXPEDITION_CAMP_DECISION } from './cards';
import { FORGOTTEN_AGE_DECISIONS } from '../the_forgotten_age/encounter_sets';

const ctx: ScenarioContext = {
  cards: cardDbWith(untamedWildsCards, standardInvestigatorCards),
  scenario: theUntamedWilds,
};
const story = FORGOTTEN_AGE_STORY;
const tank = investigatorId('tank');
const seeker = investigatorId('seeker');
const expeditionCamp = instanceId(`${UNTAMED_WILDS_CODES.expeditionCamp}#1`);

/** Two of the standard test investigators, the tank leading. */
const tankAndSeeker: InvestigatorSeat[] = [
  { id: tank, code: investigatorCode(tank) },
  { id: seeker, code: investigatorCode(seeker) },
];

/** A standalone game of The Untamed Wilds with the tank and the seeker, on `difficulty`. */
function started(difficulty: Difficulty = 'standard'): GameState {
  const setup = scenario.compileSetup(ctx, {
    seed: 1,
    difficulty,
    investigators: tankAndSeeker,
  });
  return execute(ctx, emptyState(), setup).state;
}

/** The game advanced from act 1 to `act`, Ichtaca engaging the tank as act 1's reverse side puts her into play. */
function advancedToAct(act: CardCode): GameState {
  return stateAfter(
    ctx,
    started(),
    { type: 'Advance', deck: 'act', to: instanceId(`${act}#1`) },
    answer(`engage:${UNTAMED_WILDS_CODES.ichtaca}#1`, tank),
  );
}

describe('The Untamed Wilds setup', () => {
  it('puts the Expedition Camp into play, revealed, with both investigators there', () => {
    const state = started();

    expect(namesIn(ctx.cards, state, { kind: 'location', mapId: RAINFOREST })).toEqual([
      'Expedition Camp',
    ]);
    expect(state.cards[expeditionCamp]?.faceUp).toBe(true);
    expect(state.investigators.map(({ locationId }) => locationId)).toEqual([
      expeditionCamp,
      expeditionCamp,
    ]);
  });

  it('shuffles the five Jungle paths and one copy of five treacheries into the exploration deck', () => {
    expect(namesIn(ctx.cards, started(), scenarioDeck(explorationDeck)).sort()).toEqual([
      'Arrows from the Trees',
      'Circuitous Trail',
      'Lost in the Wilds',
      'Low on Supplies',
      'Overgrowth',
      'Path of Thorns',
      'River Canyon',
      'Rope Bridge',
      "Serpent's Haven",
      'Snake Bite',
    ]);
  });

  it('sets aside the Ruins, the Agents of Yig, the Poisoned weaknesses, Alejandro, Ichtaca and the second act 3a', () => {
    expect(namesIn(ctx.cards, started(), { kind: 'setAside' }).sort()).toEqual([
      'Alejandro Vela',
      'Brood of Yig',
      'Brood of Yig',
      'Brood of Yig',
      'Curse of Yig',
      'Curse of Yig',
      'Ichtaca',
      'Overgrown Ruins',
      'Poisoned',
      'Poisoned',
      'Poisoned',
      'Poisoned',
      'Ruins of Eztli',
      'Serpent from Yoth',
      'Temple of the Fang',
      'The Guarded Ruins',
    ]);
  });

  it('builds the encounter deck from the rest of the gathered sets', () => {
    expect(namesIn(ctx.cards, started(), { kind: 'encounterDeck' }).sort()).toEqual([
      'Ancient Evils',
      'Ancient Evils',
      'Ancient Evils',
      'Arrows from the Trees',
      'Boa Constrictor',
      'Creeping Poison',
      'Creeping Poison',
      'Eztli Guardian',
      'Eztli Guardian',
      'Lost in the Wilds',
      'Lost in the Wilds',
      'Low on Supplies',
      'Overgrowth',
      'Pit Viper',
      'Pit Viper',
      'Pit Viper',
      'Snake Bite',
      'Snake Bite',
      'Voice of the Jungle',
      'Voice of the Jungle',
    ]);
  });
});

describe('The Untamed Wilds chaos tokens at the start, the camp the one location and 10 cards to explore', () => {
  /** The change `token` makes to the tank's intellect test at the camp on `difficulty`. */
  function tokenChange(difficulty: Difficulty, token: ChaosToken): number {
    const state = started(difficulty);
    const test = {
      investigatorId: tank,
      skill: 'intellect',
      difficulty: 2,
      locationId: expeditionCamp,
    } as const;
    const suggestion = skillTestSuggestion(ctx, state, test, { tokens: [token] });
    return suggestion.trace.find((step) => step.source.kind === 'chaosToken')?.change ?? 0;
  }

  it.each<{ difficulty: Difficulty; token: ChaosToken; change: number; reads: string }>([
    {
      difficulty: 'standard',
      token: 'skull',
      change: 0,
      reads: 'no vengeance in the victory display',
    },
    { difficulty: 'standard', token: 'cultist', change: -1, reads: 'one location in play' },
    { difficulty: 'standard', token: 'tablet', change: -5, reads: '10 cards to explore, max 5' },
    { difficulty: 'standard', token: 'elderThing', change: -2, reads: 'printed' },
    { difficulty: 'hard', token: 'skull', change: -1, reads: '1 more than no vengeance' },
    { difficulty: 'hard', token: 'cultist', change: -1, reads: 'one location in play' },
    { difficulty: 'hard', token: 'tablet', change: -10, reads: '10 cards to explore, min 3' },
    { difficulty: 'hard', token: 'elderThing', change: -3, reads: 'printed' },
  ])('reads the $token as $change on $difficulty: $reads', ({ difficulty, token, change }) => {
    expect(tokenChange(difficulty, token)).toBe(change);
  });
});

describe('The Untamed Wilds elder thing as the tank investigates the Expedition Camp', () => {
  const firstPoisoned = instanceId(`${FORGOTTEN_AGE_CODES.poisoned}#1`);
  const secondPoisoned = instanceId(`${FORGOTTEN_AGE_CODES.poisoned}#2`);

  /** The tank's investigation of the camp under way on `difficulty`, `firstPoisoned` with `poisoned`. */
  function investigating(difficulty: Difficulty, poisoned?: InvestigatorId): PlayTable {
    const table = PlayTable.setUp(ctx, { seed: 1, difficulty, investigators: tankAndSeeker });
    if (poisoned)
      table.play({ type: 'MoveCard', cardId: firstPoisoned, to: threatAreaOf(poisoned) });
    table.nextPhase();
    table.startTurn(tank);
    table.investigate(tank, { result: 'open' });
    return table;
  }

  it.each<{ difficulty: Difficulty; poisoned: InvestigatorId | undefined; fails: boolean }>([
    { difficulty: 'standard', poisoned: tank, fails: true },
    { difficulty: 'standard', poisoned: seeker, fails: false },
    { difficulty: 'standard', poisoned: undefined, fails: false },
    { difficulty: 'hard', poisoned: tank, fails: true },
    { difficulty: 'hard', poisoned: undefined, fails: false },
  ])(
    'fails the test automatically: $fails, on $difficulty with $poisoned poisoned',
    ({ difficulty, poisoned, fails }) => {
      const { trace } = skillTestSuggestion(
        ctx,
        investigating(difficulty, poisoned).state,
        { investigatorId: tank, skill: 'intellect', difficulty: 2, locationId: expeditionCamp },
        { tokens: ['elderThing'] },
      );

      expect(trace.some(({ source }) => source.kind === 'autoFail')).toBe(fails);
    },
  );

  it.each<{ difficulty: Difficulty; outcome: 'pass' | 'fail'; poisoned: InstanceId[] }>([
    { difficulty: 'hard', outcome: 'fail', poisoned: [firstPoisoned] },
    { difficulty: 'hard', outcome: 'pass', poisoned: [] },
    { difficulty: 'standard', outcome: 'fail', poisoned: [] },
  ])(
    'leaves the healthy tank with $poisoned after a $outcome on $difficulty',
    ({ difficulty, outcome, poisoned }) => {
      const table = investigating(difficulty);
      table.resolveTest(outcome, { revealed: ['elderThing'] });

      expect(table.state.order[zoneKey(threatAreaOf(tank))] ?? []).toEqual(poisoned);
    },
  );

  it('gives the poisoned tank no second Poisoned for a fail on hard', () => {
    const table = investigating('hard', tank);
    table.resolveTest('fail', { revealed: ['elderThing'] });

    expect(table.state.order[zoneKey(threatAreaOf(tank))]).toEqual([firstPoisoned]);
    expect(table.state.cards[secondPoisoned]?.zone).toEqual({ kind: 'setAside' });
  });
});

describe('The Untamed Wilds agenda 1, Expedition into the Wild, as it advances', () => {
  const tanksPoisoned = instanceId(`${FORGOTTEN_AGE_CODES.poisoned}#1`);
  const setAsidePoisoned = instanceId(`${FORGOTTEN_AGE_CODES.poisoned}#2`);
  const discardedPitViper = instanceId(`${FORGOTTEN_AGE_CODES.pitViper}#1`);

  /** Agenda 1 advanced, a Pit Viper in the encounter discard pile and `tanksPoisoned` before the tank. */
  function agendaOneAdvanced(): PlayTable {
    const table = PlayTable.setUp(ctx, { seed: 1, investigators: tankAndSeeker });
    table.play({ type: 'MoveCard', cardId: tanksPoisoned, to: threatAreaOf(tank) });
    table.play({ type: 'MoveCard', cardId: discardedPitViper, to: { kind: 'encounterDiscard' } });
    table.play({ type: 'Advance', deck: 'agenda' });
    return table;
  }

  it('shuffles the discarded Pit Viper and the six set-aside Agents of Yig into the encounter deck', () => {
    const { state } = agendaOneAdvanced();
    const encounterDeck = namesIn(ctx.cards, state, { kind: 'encounterDeck' });

    expect(encounterDeck.filter((name) => name.endsWith('Yig')).sort()).toEqual([
      'Brood of Yig',
      'Brood of Yig',
      'Brood of Yig',
      'Curse of Yig',
      'Curse of Yig',
    ]);
    expect(encounterDeck).toContain('Serpent from Yoth');
    expect(state.cards[discardedPitViper]?.zone).toEqual({ kind: 'encounterDeck' });
    expect(namesIn(ctx.cards, state, { kind: 'encounterDiscard' })).toEqual([]);
  });

  it('has the poisoned tank, then the seeker test willpower (3)', () => {
    const table = agendaOneAdvanced();
    const [tankTest] = table.state.pending;
    table.resolveTest('pass', { for: tank });
    const [seekerTest] = table.state.pending;

    expect(tankTest).toMatchObject({
      decider: { investigatorId: tank },
      skillTest: { skill: 'willpower', difficulty: 3 },
    });
    expect(seekerTest).toMatchObject({
      decider: { investigatorId: seeker },
      skillTest: { skill: 'willpower', difficulty: 3 },
    });
  });

  it('deals the poisoned tank 1 damage and 1 horror for a fail, and no second Poisoned', () => {
    const table = agendaOneAdvanced();
    table.resolveTest('fail', { for: tank });
    table.takeWounds(tank);

    expect(table.board.perInvestigator('damage')).toEqual({ tank: 1, seeker: 0 });
    expect(table.board.perInvestigator('horror')).toEqual({ tank: 1, seeker: 0 });
    expect(table.state.cards[setAsidePoisoned]?.zone).toEqual({ kind: 'setAside' });
  });

  it('takes the tank’s own Poisoned out of the game when the 1 damage defeats them, and leaves the set-aside one', () => {
    const table = agendaOneAdvanced();
    const { health } = table.board.investigator(tank);
    table.takeDamage(tank, health - 1);
    table.resolveTest('fail', { for: tank });
    table.takeWounds(tank);

    expect(table.board.investigator(tank).status).toBe('defeated');
    expect(table.state.cards[tanksPoisoned]?.zone).toEqual({ kind: 'outOfGame' });
    expect(table.state.cards[setAsidePoisoned]?.zone).toEqual({ kind: 'setAside' });
  });

  it('puts a set-aside Poisoned into the threat area of the seeker, who wasn’t poisoned, for a fail, unhurt', () => {
    const table = agendaOneAdvanced();
    table.resolveTest('pass', { for: tank });
    table.resolveTest('fail', { for: seeker });

    expect(table.state.cards[setAsidePoisoned]?.zone).toEqual(threatAreaOf(seeker));
    expect(table.board.perInvestigator('damage')).toEqual({ tank: 0, seeker: 0 });
    expect(table.board.perInvestigator('horror')).toEqual({ tank: 0, seeker: 0 });
    expect(table.state.pending).toEqual([]);
  });

  it('gives the seeker and the rogue, neither poisoned, a Poisoned each when both fail', () => {
    const rogue = investigatorId('rogue');
    const table = PlayTable.setUp(ctx, {
      seed: 1,
      investigators: [...tankAndSeeker, { id: rogue, code: investigatorCode(rogue) }],
    });
    table.play({ type: 'Advance', deck: 'agenda' });
    table.resolveTest('pass', { for: tank });
    table.resolveTest('fail', { for: seeker });
    table.resolveTest('fail', { for: rogue });

    expect(namesIn(ctx.cards, table.state, threatAreaOf(seeker))).toEqual(['Poisoned']);
    expect(namesIn(ctx.cards, table.state, threatAreaOf(rogue))).toEqual(['Poisoned']);
  });

  it('does nothing to either who passes', () => {
    const table = agendaOneAdvanced();
    table.resolveTest('pass', { for: tank });
    table.resolveTest('pass', { for: seeker });

    expect(table.state.cards[setAsidePoisoned]?.zone).toEqual({ kind: 'setAside' });
    expect(table.board.perInvestigator('damage')).toEqual({ tank: 0, seeker: 0 });
    expect(table.board.perInvestigator('horror')).toEqual({ tank: 0, seeker: 0 });
    expect(table.state.pending).toEqual([]);
  });
});

describe('The Untamed Wilds agenda 2, Intruders', () => {
  it('defeats each investigator as it advances, ending the game without a resolution', () => {
    const ended = stateAfter(
      ctx,
      started(),
      { type: 'Advance', deck: 'agenda' },
      answer(`test:${UNTAMED_WILDS_CODES.expeditionIntoTheWild}#1`, 'pass'),
      answer(`test:${UNTAMED_WILDS_CODES.expeditionIntoTheWild}#1`, 'pass'),
      { type: 'Advance', deck: 'agenda' },
    );

    expect(ended.investigators.map(({ status }) => status)).toEqual(['defeated', 'defeated']);
    expect(ended.meta).toMatchObject({ ended: true });
    expect(ended.meta.resolution).toBeUndefined();
  });

  it('leaves each investigator a Poisoned to add to their deck: the poisoned tank’s own, a set-aside one for the seeker', () => {
    const tanksPoisoned = instanceId(`${FORGOTTEN_AGE_CODES.poisoned}#1`);
    const setAsidePoisoned = instanceId(`${FORGOTTEN_AGE_CODES.poisoned}#2`);
    const table = PlayTable.setUp(ctx, { seed: 1, investigators: tankAndSeeker });
    table.play({ type: 'Advance', deck: 'agenda' });
    table.resolveTest('pass', { for: tank });
    table.resolveTest('pass', { for: seeker });
    table.play({ type: 'MoveCard', cardId: tanksPoisoned, to: threatAreaOf(tank) });

    table.play({ type: 'Advance', deck: 'agenda' });

    const poisonedMoves = table.events.flatMap((event) =>
      event.type === 'CardMoved' && [tanksPoisoned, setAsidePoisoned].includes(event.cardId)
        ? [{ card: event.cardId, to: event.to }]
        : [],
    );
    expect(poisonedMoves).toEqual([
      { card: tanksPoisoned, to: threatAreaOf(tank) },
      { card: setAsidePoisoned, to: threatAreaOf(seeker) },
      { card: tanksPoisoned, to: { kind: 'outOfGame' } },
      { card: setAsidePoisoned, to: { kind: 'outOfGame' } },
    ]);
    expect(
      namesIn(ctx.cards, table.state, { kind: 'setAside' }).filter((name) => name === 'Poisoned'),
    ).toEqual(['Poisoned', 'Poisoned']);
  });

  it('gives no Poisoned to the seeker, who resigned at the camp before it advanced', () => {
    const table = PlayTable.setUp(ctx, { seed: 1, investigators: tankAndSeeker });
    table.nextPhase();
    table.startTurn(seeker);
    table.play({ type: 'Resign', investigatorId: seeker });
    table.play({ type: 'Advance', deck: 'agenda' });
    table.resolveTest('pass', { for: tank });

    table.play({ type: 'Advance', deck: 'agenda' });

    const cardsPutIntoThreatAreas = table.events.flatMap((event) =>
      event.type === 'CardMoved' && event.to.kind === 'threatArea' ? [event.to] : [],
    );
    expect(cardsPutIntoThreatAreas).toEqual([threatAreaOf(tank)]);
  });

  it('has the last page ask for the Poisoned weaknesses once it has ended the game', () => {
    const table = PlayTable.setUp(ctx, { seed: 1, investigators: tankAndSeeker });
    table.play({ type: 'Advance', deck: 'agenda' });
    table.resolveTest('pass', { for: tank });
    table.resolveTest('pass', { for: seeker });
    table.play({ type: 'Advance', deck: 'agenda' });

    expect(
      campaign.proposeResolution(ctx, table.state, untamedWildsResolutions, {
        kind: 'noResolution',
      }),
    ).toContainEqual({
      kind: 'byHand',
      textKey: 'scenario.theUntamedWilds.resolution.poisoned',
    });
  });
});

describe('The Untamed Wilds act 1, Exploring the Rainforest, its 6 clues for two as the round ends', () => {
  const riverCanyon = instanceId(`${FORGOTTEN_AGE_CODES.riverCanyon}#1`);

  const cluesFor = (investigatorId: InvestigatorId, delta: number): Command => ({
    type: 'AdjustInvestigator',
    investigatorId,
    token: 'clue',
    delta,
  });

  /** Round 1 ended with the tank at the Expedition Camp and the seeker at River Canyon, holding the clues given. */
  function roundEnded({ campClues, canyonClues }: { campClues: number; canyonClues: number }) {
    const table = PlayTable.setUp(ctx, { seed: 1, investigators: tankAndSeeker });
    table.play({ type: 'PutLocationIntoPlay', locationId: riverCanyon, mapId: RAINFOREST });
    table.moveTo(seeker, riverCanyon, { free: true });
    table.play(cluesFor(tank, campClues));
    table.play(cluesFor(seeker, canyonClues));
    table.nextPhase();
    table.startTurn(tank);
    table.endTurn(tank);
    table.startTurn(seeker);
    table.endTurn(seeker);
    table.nextPhase();
    table.nextPhase();
    return table;
  }

  it('advances with the seeker’s 6 clues at River Canyon spent, the tank’s clue at the camp kept', () => {
    const table = roundEnded({ campClues: 1, canyonClues: 6 });
    const { act } = table.board;
    table.answerDecision(EXPLORING_THE_RAINFOREST_DECISION, 'spend clues');

    expect(act?.advance).toEqual({ kind: 'spendCluesAtRoundEnd', held: 6, threshold: 6 });
    expect(table.board.act?.name).toBe('Huntress of the Eztli');
    expect(table.board.perInvestigator('clues')).toEqual({ tank: 1, seeker: 0 });
  });
});

describe('The Untamed Wilds act 1, Exploring the Rainforest, as it advances', () => {
  it('puts Ichtaca into play engaged with the tank, the lead, away from the seeker at the camp, and shuffles the discard back', () => {
    const ichtaca = instanceId(`${UNTAMED_WILDS_CODES.ichtaca}#1`);
    const riverCanyon = instanceId(`${FORGOTTEN_AGE_CODES.riverCanyon}#1`);
    const discardedPitViper = instanceId(`${FORGOTTEN_AGE_CODES.pitViper}#1`);
    const table = PlayTable.setUp(ctx, { seed: 1, investigators: tankAndSeeker });
    table.play({ type: 'PutLocationIntoPlay', locationId: riverCanyon, mapId: RAINFOREST });
    table.moveTo(tank, riverCanyon, { free: true });
    table.play({ type: 'MoveCard', cardId: discardedPitViper, to: { kind: 'encounterDiscard' } });

    table.play({ type: 'Advance', deck: 'act' });

    expect(table.state.cards[ichtaca]?.zone).toEqual({ kind: 'engaged', investigatorId: tank });
    expect(table.state.cards[discardedPitViper]?.zone).toEqual({ kind: 'encounterDeck' });
    expect(namesIn(ctx.cards, table.state, { kind: 'encounterDiscard' })).toEqual([]);
  });
});

describe('The Untamed Wilds act 2, Huntress of the Eztli, with Ichtaca engaging the tank on their turn at the camp', () => {
  const ichtaca = instanceId(`${UNTAMED_WILDS_CODES.ichtaca}#1`);
  const alejandro = instanceId(`${UNTAMED_WILDS_CODES.alejandroVela}#1`);
  const ruins = ['Overgrown Ruins', 'Ruins of Eztli', 'Temple of the Fang'];

  function ichtacaBeforeTheTank(): PlayTable {
    const table = PlayTable.setUp(ctx, { seed: 1, investigators: tankAndSeeker });
    table.play({ type: 'Advance', deck: 'act' });
    table.answerOnly('tank');
    table.nextPhase();
    table.startTurn(tank);
    return table;
  }

  /** The [[Ruins]] in the exploration deck, by name. */
  const ruinsToExplore = (table: PlayTable) =>
    namesIn(ctx.cards, table.state, scenarioDeck(explorationDeck))
      .filter((name) => ruins.includes(name))
      .sort();

  const remembered = (table: PlayTable) =>
    (table.state.meta.reminders ?? []).map(({ text }) => text);

  it('has the tank test intellect (4) to Parley, which places 1 clue from the bank on her for a pass', () => {
    const table = ichtacaBeforeTheTank();
    table.useCardAction(tank, ichtaca);
    const [parley] = table.state.pending;
    table.resolveTest('pass');

    expect(parley).toMatchObject({ skillTest: { skill: 'intellect', difficulty: 4 } });
    expect(table.state.cards[ichtaca]?.tokens).toEqual({ clue: 1 });
    expect(table.board.act?.name).toBe('Huntress of the Eztli');
    expect(table.state.pending).toEqual([]);
  });

  it('has a ready Ichtaca attack the tank for 2 damage as the Parley fails', () => {
    const table = ichtacaBeforeTheTank();
    table.useCardAction(tank, ichtaca);
    table.resolveTest('fail');
    table.answerOnly('attack');

    expect(table.board.perInvestigator('damage')).toEqual({ tank: 2, seeker: 0 });
    expect(table.state.cards[ichtaca]?.tokens).toEqual({});
  });

  it('leaves the tank alone as the Parley fails after they evaded her', () => {
    const table = ichtacaBeforeTheTank();
    table.evade(tank, ichtaca);
    table.useCardAction(tank, ichtaca);
    table.resolveTest('fail');

    expect(table.state.pending).toEqual([]);
    expect(table.board.perInvestigator('damage')).toEqual({ tank: 0, seeker: 0 });
  });

  it('puts Ichtaca in the victory display with the second clue, 1 for each of the two, adds a cultist for the campaign and goes on to Search for the Ruins', () => {
    const table = ichtacaBeforeTheTank();
    table.useCardAction(tank, ichtaca);
    table.resolveTest('pass');
    table.useCardAction(tank, ichtaca);
    table.resolveTest('pass');

    expect(table.state.cards[ichtaca]?.zone).toEqual(victoryDisplay);
    expect(remembered(table)).toEqual(['scenario.theUntamedWilds.actTwo.ichtacaLeadsTheWay']);
    expect(table.state.chaosBagChanges).toEqual([{ token: 'cultist', change: 'add' }]);
    expect(ruinsToExplore(table)).toEqual(ruins);
    expect(table.state.cards[alejandro]?.zone).toEqual({ kind: 'setAside' });
    expect(table.board.act?.name).toBe('Search for the Ruins');
  });

  it('gives Alejandro to the seeker the lead chooses as Ichtaca is defeated, adds a tablet for the campaign and goes on to The Guarded Ruins', () => {
    const table = ichtacaBeforeTheTank();
    table.fight(tank, ichtaca, { damage: 4 });
    const [choice] = table.board.decisions;
    table.answerOnly('seeker');

    expect(choice?.options).toEqual(['tank', 'seeker']);
    expect(table.state.cards[alejandro]?.zone).toEqual({
      kind: 'playArea',
      investigatorId: seeker,
    });
    expect(table.state.cards[ichtaca]?.zone).toEqual(victoryDisplay);
    expect(remembered(table)).toEqual(['scenario.theUntamedWilds.actTwo.foughtWithIchtaca']);
    expect(table.state.chaosBagChanges).toEqual([{ token: 'tablet', change: 'add' }]);
    expect(ruinsToExplore(table)).toEqual(ruins);
    expect(table.board.act?.name).toBe('The Guarded Ruins');
  });

  it('shuffles only the Ruins in as the players advance the act by hand', () => {
    const table = ichtacaBeforeTheTank();
    table.play({ type: 'Advance', deck: 'act' });

    expect(ruinsToExplore(table)).toEqual(ruins);
    expect(table.state.chaosBagChanges ?? []).toEqual([]);
    expect(table.state.cards[alejandro]?.zone).toEqual({ kind: 'setAside' });
  });
});

describe('The Untamed Wilds acts 3a', () => {
  it.each([
    { name: 'Search for the Ruins', act: UNTAMED_WILDS_CODES.searchForTheRuins, resolution: 'R1' },
    { name: 'The Guarded Ruins', act: UNTAMED_WILDS_CODES.theGuardedRuins, resolution: 'R2' },
  ])('end the scenario with $resolution as $name advances', ({ act, resolution }) => {
    const ended = stateAfter(ctx, advancedToAct(act), { type: 'Advance', deck: 'act' });

    expect(ended.meta).toMatchObject({ ended: true, resolution });
  });
});

describe('The Untamed Wilds acts 3a, on the tank’s turn at the camp', () => {
  const guardian = instanceId(`${FORGOTTEN_AGE_CODES.eztliGuardian}#1`);
  const arrows = instanceId(`${FORGOTTEN_AGE_CODES.arrowsFromTheTrees}#1`);
  const pitViper = instanceId(`${FORGOTTEN_AGE_CODES.pitViper}#1`);
  const camp: Zone = { kind: 'atLocation', locationId: expeditionCamp };

  /** The tank's turn at the camp with `act` current, reached by hand, Ichtaca out of the game and an Eztli Guardian in `zone`. */
  function tanksTurnDuring(act: CardCode, zone: Zone = camp): PlayTable {
    const table = PlayTable.setUp(ctx, { seed: 1, investigators: tankAndSeeker });
    table.play({ type: 'Advance', deck: 'act', to: instanceId(`${act}#1`) });
    table.answerOnly('tank');
    table.play({
      type: 'MoveCard',
      cardId: instanceId(`${UNTAMED_WILDS_CODES.ichtaca}#1`),
      to: { kind: 'outOfGame' },
    });
    table.play({ type: 'MoveCard', cardId: guardian, to: zone });
    table.nextPhase();
    table.startTurn(tank);
    return table;
  }

  /** The tank draws Arrows from the Trees, a Pit Viper below it on the encounter deck. */
  function tankDrawsArrows(table: PlayTable): void {
    table.play({ type: 'MoveCard', cardId: pitViper, to: { kind: 'encounterDeck' }, index: 0 });
    table.play({ type: 'MoveCard', cardId: arrows, to: { kind: 'encounterDeck' }, index: 0 });
    table.drawEncounterCard(tank);
  }

  it.each<{ during: string; act: CardCode; asks: string; asked: string[] }>([
    {
      during: 'Search for the Ruins',
      act: UNTAMED_WILDS_CODES.searchForTheRuins,
      asks: 'no attack',
      asked: [],
    },
    {
      during: 'The Guarded Ruins',
      act: UNTAMED_WILDS_CODES.theGuardedRuins,
      asks: 'its attack',
      asked: [`cardAttack:${guardian}:tank`],
    },
  ])(
    'asks $asks on the tank at the camp for the unengaged Eztli Guardian at River Canyon during $during',
    ({ act, asked }) => {
      const riverCanyon = instanceId(`${FORGOTTEN_AGE_CODES.riverCanyon}#1`);
      const table = tanksTurnDuring(act);
      table.play({ type: 'PutLocationIntoPlay', locationId: riverCanyon, mapId: RAINFOREST });
      table.play({
        type: 'MoveCard',
        cardId: guardian,
        to: { kind: 'atLocation', locationId: riverCanyon },
      });
      table.endTurn(tank);
      table.startTurn(seeker);
      table.endTurn(seeker);
      table.nextPhase();
      table.nextPhase();

      expect(pendingIds(table.state)).toEqual(asked);
    },
  );

  describe('Search for the Ruins', () => {
    const { searchForTheRuins } = UNTAMED_WILDS_CODES;

    it('lets the tank evade the Eztli Guardian engaged with them, not fight it, and it doesn’t attack in the enemy phase', () => {
      const table = tanksTurnDuring(searchForTheRuins, {
        kind: 'engaged',
        investigatorId: tank,
      });
      const actions = table.board.enemyActions(tank, guardian);
      table.endTurn(tank);
      table.startTurn(seeker);
      table.endTurn(seeker);
      table.nextPhase();

      expect(actions).toEqual(['evade']);
      expect(table.board.phase).toBe('enemy');
      expect(table.state.pending).toEqual([]);
      expect(table.board.perInvestigator('damage')).toEqual({ tank: 0, seeker: 0 });
    });

    it('discards Arrows from the Trees as the tank draws it, hurting neither them nor the seeker in the Ancient Ruins of Eztli', () => {
      const ruinsOfEztli = instanceId(`${UNTAMED_WILDS_CODES.ruinsOfEztli}#1`);
      const table = tanksTurnDuring(searchForTheRuins);
      table.play({ type: 'PutLocationIntoPlay', locationId: ruinsOfEztli, mapId: RAINFOREST });
      table.play({
        type: 'MoveInvestigator',
        investigatorId: seeker,
        to: ruinsOfEztli,
        ignoreConnections: true,
      });
      tankDrawsArrows(table);
      table.resolveRevelation(arrows);

      expect(table.state.pending).toEqual([]);
      expect(table.state.cards[arrows]?.zone).toEqual({ kind: 'encounterDiscard' });
      expect(table.state.cards[pitViper]?.zone).toEqual({ kind: 'encounterDeck' });
      expect(table.board.perInvestigator('damage')).toEqual({ tank: 0, seeker: 0 });
    });
  });

  describe('The Guarded Ruins', () => {
    const { theGuardedRuins } = UNTAMED_WILDS_CODES;

    it('gives the Eztli Guardian 5 fight and 3 evade, its 4 and 2 with 1 more each', () => {
      const { board } = tanksTurnDuring(theGuardedRuins);

      expect(board.enemyStats(guardian)).toMatchObject({ fight: 5, evade: 3 });
    });

    it('has the tank draw the Pit Viper after Arrows from the Trees, which surges', () => {
      const table = tanksTurnDuring(theGuardedRuins);
      tankDrawsArrows(table);
      table.resolveRevelation(arrows);
      table.answerDecision(
        FORGOTTEN_AGE_DECISIONS.arrowsFromTheTrees,
        'scenario.theForgottenAge.arrowsFromTheTrees.allies0',
      );
      table.takeWounds(tank);

      expect(table.board.perInvestigator('damage')).toEqual({ tank: 1, seeker: 0 });
      expect(table.state.cards[arrows]?.zone).toEqual({ kind: 'encounterDiscard' });
      expect(table.state.cards[pitViper]?.zone).toEqual({ kind: 'engaged', investigatorId: tank });
    });
  });
});

describe('The Untamed Wilds’ Ruins of Eztli, the tank investigating there', () => {
  const ruinsOfEztli = instanceId(`${UNTAMED_WILDS_CODES.ruinsOfEztli}#1`);
  const pitViper = instanceId(`${FORGOTTEN_AGE_CODES.pitViper}#1`);

  it.each<{ result: 'pass' | 'fail'; drawn: string; viperIn: Zone }>([
    { result: 'fail', drawn: 'draws', viperIn: { kind: 'engaged', investigatorId: tank } },
    { result: 'pass', drawn: 'leaves', viperIn: { kind: 'encounterDeck' } },
  ])('$drawn the Pit Viper on top of the encounter deck after a $result', ({ result, viperIn }) => {
    const table = PlayTable.setUp(ctx, { seed: 1, investigators: tankAndSeeker });
    table.play({ type: 'PutLocationIntoPlay', locationId: ruinsOfEztli, mapId: RAINFOREST });
    table.play({
      type: 'MoveInvestigator',
      investigatorId: tank,
      to: ruinsOfEztli,
      ignoreConnections: true,
    });
    table.play({ type: 'MoveCard', cardId: pitViper, to: { kind: 'encounterDeck' }, index: 0 });
    table.nextPhase();
    table.startTurn(tank);

    table.investigate(tank, { result });

    expect(table.state.cards[pitViper]?.zone).toEqual(viperIn);
  });
});

describe('The Untamed Wilds resolutions', () => {
  /** The game ended by hand, with the act deck advanced to `act` first when given. */
  function endedAt(act?: CardCode): GameState {
    const advanced = act ? advancedToAct(act) : started();
    return { ...advanced, meta: { ...advanced.meta, ended: true } };
  }

  /** The flags a proposal records, as `key: true` or `key: false`. */
  function recordsOf(game: GameState, outcome: ScenarioOutcome): string[] {
    return (campaign.proposeResolution(ctx, game, untamedWildsResolutions, outcome) ?? []).flatMap(
      (change) =>
        change.kind === 'command' &&
        change.command.type === 'RecordStory' &&
        change.command.value.kind === 'flag'
          ? [`${change.command.key}: ${change.command.value.value}`]
          : [],
    );
  }

  it.each<{ ending: string; outcome: ScenarioOutcome; act?: CardCode; records: string[] }>([
    {
      ending: 'Resolution 1, Ichtaca leading the way',
      outcome: { kind: 'resolution', id: UNTAMED_WILDS_RESOLUTIONS.ledByIchtaca },
      act: undefined,
      records: [
        `${story.clearedAPathToTheRuins}: true`,
        `${story.earnedIchtacasTrust}: true`,
        `${story.alejandroFollowedIntoTheRuins}: false`,
      ],
    },
    {
      ending: 'Resolution 2, after fighting Ichtaca',
      outcome: { kind: 'resolution', id: UNTAMED_WILDS_RESOLUTIONS.foughtIchtaca },
      act: undefined,
      records: [
        `${story.clearedAPathToTheRuins}: true`,
        `${story.ichtacaIsWary}: true`,
        `${story.alejandroFollowedIntoTheRuins}: true`,
      ],
    },
    {
      ending: 'no resolution at act 1',
      outcome: { kind: 'noResolution' },
      act: undefined,
      records: [
        `${story.waitedForAdditionalSupplies}: true`,
        `${story.ichtacaObservedYourProgress}: true`,
        `${story.alejandroFollowedIntoTheRuins}: true`,
      ],
    },
    {
      ending: 'no resolution at Huntress of the Eztli',
      outcome: { kind: 'noResolution' },
      act: UNTAMED_WILDS_CODES.huntressOfTheEztli,
      records: [
        `${story.waitedForAdditionalSupplies}: true`,
        `${story.ichtacaObservedYourProgress}: true`,
        `${story.alejandroFollowedIntoTheRuins}: true`,
      ],
    },
    {
      ending: 'no resolution at The Guarded Ruins',
      outcome: { kind: 'noResolution' },
      act: UNTAMED_WILDS_CODES.theGuardedRuins,
      records: [
        `${story.waitedForAdditionalSupplies}: true`,
        `${story.ichtacaIsWary}: true`,
        `${story.alejandroFollowedIntoTheRuins}: true`,
      ],
    },
    {
      ending: 'no resolution at Search for the Ruins',
      outcome: { kind: 'noResolution' },
      act: UNTAMED_WILDS_CODES.searchForTheRuins,
      records: [
        `${story.waitedForAdditionalSupplies}: true`,
        `${story.earnedIchtacasTrust}: true`,
        `${story.alejandroFollowedIntoTheRuins}: false`,
      ],
    },
  ])('records $records after $ending', ({ outcome, act, records }) => {
    expect(recordsOf(endedAt(act), outcome)).toEqual(records);
  });

  it('raises Yig’s Fury by the Pit Viper’s 1 vengeance and gives each the 1 experience of Ichtaca in the victory display', () => {
    const pitViper = instanceId('04078#1');
    const ichtaca = instanceId(`${UNTAMED_WILDS_CODES.ichtaca}#1`);
    const won = stateAfter(
      ctx,
      started(),
      { type: 'MoveCard', cardId: pitViper, to: victoryDisplay },
      { type: 'MoveCard', cardId: ichtaca, to: victoryDisplay },
    );
    const proposal = campaign.proposeResolution(
      ctx,
      { ...won, meta: { ...won.meta, ended: true } },
      untamedWildsResolutions,
      { kind: 'resolution', id: UNTAMED_WILDS_RESOLUTIONS.ledByIchtaca },
    );

    const ichtacasXp = {
      printed: 0,
      victory: [{ card: UNTAMED_WILDS_CODES.ichtaca, points: 1 }],
      perCard: 0,
    };
    expect(proposal).toEqual(
      expect.arrayContaining([
        {
          kind: 'command',
          command: { type: 'RecordStory', key: story.yigsFury, value: { kind: 'count', value: 1 } },
        },
        { kind: 'command', command: { type: 'AwardXp', code: tank, amount: 1, from: ichtacasXp } },
        {
          kind: 'command',
          command: { type: 'AwardXp', code: seeker, amount: 1, from: ichtacasXp },
        },
      ]),
    );
  });

  it.each<{ ending: string; outcome: ScenarioOutcome }>([
    { ending: 'no resolution', outcome: { kind: 'noResolution' } },
    {
      ending: 'Resolution 1',
      outcome: { kind: 'resolution', id: UNTAMED_WILDS_RESOLUTIONS.ledByIchtaca },
    },
    {
      ending: 'Resolution 2',
      outcome: { kind: 'resolution', id: UNTAMED_WILDS_RESOLUTIONS.foughtIchtaca },
    },
  ])(
    'asks the poisoned to add their Poisoned weakness to their deck after $ending',
    ({ outcome }) => {
      const proposal = campaign.proposeResolution(ctx, endedAt(), untamedWildsResolutions, outcome);

      expect(proposal).toContainEqual({
        kind: 'byHand',
        textKey: 'scenario.theUntamedWilds.resolution.poisoned',
      });
    },
  );

  it.each([
    { ending: 'Resolution 1', id: UNTAMED_WILDS_RESOLUTIONS.ledByIchtaca },
    { ending: 'Resolution 2', id: UNTAMED_WILDS_RESOLUTIONS.foughtIchtaca },
  ])(
    'adds no chaos token of its own after $ending, as act 2 added it in play for the campaign',
    ({ id }) => {
      const proposal = campaign.proposeResolution(ctx, endedAt(), untamedWildsResolutions, {
        kind: 'resolution',
        id,
      });

      expect(proposal).not.toContainEqual(
        expect.objectContaining({ command: expect.objectContaining({ type: 'AddChaosToken' }) }),
      );
    },
  );
});

describe('The Expedition Camp’s map check, taken by the tank on their turn', () => {
  const ropeBridge = instanceId(`${FORGOTTEN_AGE_CODES.ropeBridge}#1`);
  const riverCanyon = instanceId(`${FORGOTTEN_AGE_CODES.riverCanyon}#1`);
  const pathOfThorns = instanceId(`${FORGOTTEN_AGE_CODES.pathOfThorns}#1`);
  const serpentsHaven = instanceId(`${FORGOTTEN_AGE_CODES.serpentsHaven}#1`);
  const deck = scenarioDeck(explorationDeck);

  /** The tank takes the camp's second action with an exploration deck of just `cards`, top first. */
  function tankChecksTheMap(cards: InstanceId[]): PlayTable {
    const table = PlayTable.setUp(ctx, { seed: 1, investigators: tankAndSeeker });
    for (const cardId of table.state.order[zoneKey(deck)] ?? [])
      table.play({ type: 'MoveCard', cardId, to: { kind: 'setAside' } });
    for (const cardId of cards) table.play({ type: 'MoveCard', cardId, to: deck });
    table.nextPhase();
    table.startTurn(tank);
    table.useCardAction(tank, expeditionCamp, 1);
    return table;
  }
  const deckOf = (table: PlayTable) => table.state.order[zoneKey(deck)];
  const pick = decisionId(`pick:${expeditionCamp}`);

  it('has the tank with a map put 1 of the top 3 cards on the bottom, then say which of the other 2 is on top', () => {
    const table = tankChecksTheMap([ropeBridge, riverCanyon, pathOfThorns, serpentsHaven]);

    table.answerDecision(EXPEDITION_CAMP_DECISION, 'scenario.theUntamedWilds.expeditionCamp.map');

    expect(table.state.pending).toMatchObject([
      {
        prompt: 'decision.chooseCardForDeckBottom',
        decider: { investigatorId: tank },
        options: [{ target: ropeBridge }, { target: riverCanyon }, { target: pathOfThorns }],
      },
    ]);
    table.answerDecision(pick, 'Rope Bridge');
    expect(table.state.pending).toMatchObject([
      {
        prompt: 'decision.chooseCardForDeckTop',
        decider: { investigatorId: tank },
        options: [{ target: riverCanyon }, { target: pathOfThorns }],
      },
    ]);
    table.answerDecision(pick, 'Path of Thorns');
    expect(table.state.pending).toEqual([]);
    expect(deckOf(table)).toEqual([pathOfThorns, riverCanyon, serpentsHaven, ropeBridge]);
  });

  it('has the tank with a map put 1 of the last 2 cards on the bottom, the other being on top', () => {
    const table = tankChecksTheMap([ropeBridge, riverCanyon]);

    table.answerDecision(EXPEDITION_CAMP_DECISION, 'scenario.theUntamedWilds.expeditionCamp.map');
    table.answerDecision(pick, 'Rope Bridge');

    expect(table.state.pending).toEqual([]);
    expect(deckOf(table)).toEqual([riverCanyon, ropeBridge]);
  });

  it('offers only the answer without cards to look at while the exploration deck is empty', () => {
    const table = tankChecksTheMap([]);

    expect(table.state.pending).toMatchObject([
      {
        id: EXPEDITION_CAMP_DECISION,
        options: [{ label: 'scenario.theUntamedWilds.expeditionCamp.none' }],
      },
    ]);
  });

  /** The tank's turn in a campaign whose log gives a map to `carrier` alone. */
  function tanksTurnWithTheMapOf(carrier: 'tank' | 'seeker'): PlayTable {
    const map = { [FORGOTTEN_AGE_SUPPLIES.map]: 1 };
    const table = PlayTable.setUp(ctx, {
      seed: 1,
      investigators: tankAndSeeker,
      campaign: makeCampaignLog({
        investigators: [
          { ...campaignMember(tank, 'Tank', 9, 5), supplies: carrier === 'tank' ? map : {} },
          { ...campaignMember(seeker, 'Seeker', 5, 9), supplies: carrier === 'seeker' ? map : {} },
        ],
        scenarioIds: [theUntamedWilds.id],
      }),
    });
    table.nextPhase();
    table.startTurn(tank);
    return table;
  }

  it('shows the tank, whose campaign log lists a map, the top 3 cards without asking about it', () => {
    const table = tanksTurnWithTheMapOf('tank');

    table.useCardAction(tank, expeditionCamp, 1);

    expect(table.state.pending).toMatchObject([
      { id: pick, prompt: 'decision.chooseCardForDeckBottom' },
    ]);
  });

  it('refuses the check to the tank when the campaign log lists a map only for the seeker', () => {
    const table = tanksTurnWithTheMapOf('seeker');

    expect(rejectionOf(() => table.useCardAction(tank, expeditionCamp, 1))).toMatchObject({
      code: 'cardActionConditionUnmet',
    });
  });

  it('leaves the deck as it is for the tank without a map, who spent the action', () => {
    const table = tankChecksTheMap([ropeBridge, riverCanyon, pathOfThorns]);

    table.answerDecision(EXPEDITION_CAMP_DECISION, 'scenario.theUntamedWilds.expeditionCamp.none');

    expect(table.state.pending).toEqual([]);
    expect(deckOf(table)).toEqual([ropeBridge, riverCanyon, pathOfThorns]);
    expect(table.board.investigator(tank).actions).toBe(2);
  });
});

describe('Alejandro Vela, controlled by the tank on their turn', () => {
  const alejandro = instanceId(`${UNTAMED_WILDS_CODES.alejandroVela}#1`);
  const ruinsOfEztli = instanceId(`${UNTAMED_WILDS_CODES.ruinsOfEztli}#1`);

  /** The tank with Alejandro in their play area, at the camp or in the Ancient Ruins of Eztli. */
  function tanksTurnWithAlejandro(at: InstanceId): PlayTable {
    const table = PlayTable.setUp(ctx, { seed: 1, investigators: tankAndSeeker });
    table.play({ type: 'PutLocationIntoPlay', locationId: ruinsOfEztli, mapId: RAINFOREST });
    table.play({
      type: 'MoveCard',
      cardId: alejandro,
      to: { kind: 'playArea', investigatorId: tank },
    });
    table.nextPhase();
    table.startTurn(tank);
    if (at !== expeditionCamp)
      table.play({
        type: 'MoveInvestigator',
        investigatorId: tank,
        to: at,
        ignoreConnections: true,
      });
    return table;
  }

  /** What Alejandro offers the tank now. */
  const alejandrosActions = (table: PlayTable) =>
    table.board.cardActions(tank).filter(({ cardId }) => cardId === alejandro);

  it('is exhausted by the tank’s action in the Ancient Ruins of Eztli to draw 2 cards, offered once until he readies', () => {
    const table = tanksTurnWithAlejandro(ruinsOfEztli);
    expect(alejandrosActions(table)).toHaveLength(1);

    table.useCardAction(tank, alejandro);

    expect(alejandrosActions(table)).toEqual([]);
    expect(deferredCommands(table.events)).toMatchObject([
      { type: 'DrawCards', investigatorId: tank, amount: 2 },
    ]);
    expect(table.state.cards[alejandro]?.exhausted).toBe(true);
    expect(rejectionOf(() => table.useCardAction(tank, alejandro))).toMatchObject({
      code: 'cardActionCostUnpaid',
    });
  });

  it('offers the tank no action at the camp, not Ancient', () => {
    const table = tanksTurnWithAlejandro(expeditionCamp);

    expect(alejandrosActions(table)).toEqual([]);
    expect(rejectionOf(() => table.useCardAction(tank, alejandro))).toMatchObject({
      code: 'cardActionConditionUnmet',
    });
  });

  it.each([{ alejandroIs: 'ready' }, { alejandroIs: 'exhausted' }])(
    'adds 1 to the tank’s intellect as they investigate the Ancient Ruins of Eztli while he is $alejandroIs',
    ({ alejandroIs }) => {
      const table = tanksTurnWithAlejandro(ruinsOfEztli);
      if (alejandroIs === 'exhausted') table.useCardAction(tank, alejandro);

      table.investigate(tank, { result: 'open' });

      const [investigation] = table.state.pending;
      const suggestion = investigation && suggestSkillTest(ctx, table.state, investigation);
      expect(suggestion?.trace.filter(({ source }) => source.kind === 'card')).toMatchObject([
        { target: 'skill', source: { cardId: alejandro }, change: 1 },
      ]);
    },
  );
});
