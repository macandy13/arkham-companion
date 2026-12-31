import { describe, expect, it } from 'vitest';
import {
  PlayTable,
  attachedTo,
  byName,
  campaign,
  decisionId,
  enemyMatching,
  cardDbWith,
  investigatorCode,
  investigatorId,
  playAreaOf,
  skillTestSuggestion,
  type CampaignLog,
  type CardCode,
  type Command,
  type Difficulty,
  type GameState,
  type InstanceId,
  type InvestigatorId,
  type InvestigatorSeat,
  type ScenarioContext,
  type ScenarioOutcome,
} from '@arkham/engine';
import {
  codesIn,
  makeCampaignLog,
  rejectionOf,
  rolandMember,
  standardInvestigatorCards,
} from '@arkham/engine/test/utils';
import {
  CREATURES_TRACKS_DECISION,
  DUNWICH_STORY,
  TOWERING_BEASTS_DECISION,
  UNDIMENSIONED_AND_UNSEEN_CODES,
  UNDIMENSIONED_AND_UNSEEN_RESOLUTIONS,
  undimensionedAndUnseen,
  undimensionedAndUnseenCards,
  undimensionedAndUnseenResolutions,
} from '../index';

const ctx: ScenarioContext = {
  cards: cardDbWith(undimensionedAndUnseenCards, standardInvestigatorCards),
  scenario: undimensionedAndUnseen,
};
const codes = UNDIMENSIONED_AND_UNSEEN_CODES;
const story = DUNWICH_STORY;
const tank = investigatorId('tank');
const seeker = investigatorId('seeker');
const setupKey = 'scenario.undimensionedAndUnseen.setup';
const brood = 'Brood of Yog-Sothoth';

/** Two of the standard test investigators, the tank leading. */
const tankAndSeeker: InvestigatorSeat[] = [
  { id: tank, code: investigatorCode(tank) },
  { id: seeker, code: investigatorCode(seeker) },
];

/** Four names under "Sacrificed to Yog-Sothoth": no Brood in play at the start, 2 set aside. */
const fourSacrificed = [
  'Earl Sawyer',
  'Zebulon Whateley',
  'Dr. Henry Armitage',
  'Dr. Francis Morgan',
];

/**
 * A table of Undimensioned and Unseen with the tank and the seeker, set up with `seed` from `log`
 * (standalone on `difficulty` without one), the townsfolk answered with `townsfolk` and the
 * setup's two by-hand steps confirmed.
 */
function started({
  seed = 1,
  log,
  difficulty = 'standard',
  townsfolk = 'calm',
}: {
  seed?: number;
  log?: CampaignLog;
  difficulty?: Difficulty;
  townsfolk?: 'calm' | 'warn';
} = {}): PlayTable {
  const choices = { [`${setupKey}.townsfolk`]: `${setupKey}.${townsfolk}` };
  const table = PlayTable.setUp(
    ctx,
    log
      ? { seed, investigators: tankAndSeeker, choices, campaign: log }
      : { seed, investigators: tankAndSeeker, choices, difficulty },
  );
  table.answerDecision(decisionId(`setupByHand:${setupKey}.powder`), 'setup by hand done');
  table.answerDecision(decisionId(`setupByHand:${setupKey}.weakness`), 'setup by hand done');
  return table;
}

/**
 * A campaign log that lists `sacrificed` under "Sacrificed to Yog-Sothoth", the tank having earned
 * the story cards `tankEarned`.
 */
function logWith({
  sacrificed = [],
  tankEarned = [],
}: {
  sacrificed?: string[];
  tankEarned?: CardCode[];
}): CampaignLog {
  return makeCampaignLog({
    investigators: [
      { ...rolandMember, code: investigatorCode(tank), name: 'Tank', earnedCards: tankEarned },
      { ...rolandMember, code: investigatorCode(seeker), name: 'Seeker' },
    ],
    story: { [story.sacrificedToYogSothoth]: { kind: 'list', entries: sacrificed } },
    scenarioIds: [undimensionedAndUnseen.id],
    position: 0,
  });
}

/** The id of the location named `name`, in whichever version setup picked. */
function locationId(table: PlayTable, name: string): InstanceId {
  return table.board.location(byName(name)).id;
}

/** The names of the locations the Brood of Yog-Sothoth in play stand at, sorted. */
function broodLocations(table: PlayTable): string[] {
  return table.board.enemies
    .filter((enemy) => enemy.name === brood)
    .map((enemy) => enemy.at ?? 'nowhere')
    .sort();
}

/** The ids of the Brood of Yog-Sothoth in play. */
function broodIds(table: PlayTable): InstanceId[] {
  const { board } = table;
  return board.locations
    .flatMap(({ id }) => board.enemiesAt(id))
    .filter((enemy) => enemy.name === brood)
    .map(({ id }) => id);
}

/** The Brood of Yog-Sothoth standing at the location named `name`. */
function broodAt(table: PlayTable, name: string): InstanceId {
  return table.board.enemyId(enemyMatching(byName(brood), { at: byName(name) }));
}

/** How many copies of `code` are set aside. */
function setAsideCopies(table: PlayTable, code: CardCode): number {
  return codesIn(table.state, { kind: 'setAside' }).filter((each) => each === code).length;
}

/** One set-aside Brood removed from the game, as a card effect could. */
function oneSetAsideBroodRemoved(table: PlayTable): Command {
  const setAside = Object.values(table.state.cards).find(
    (card) => card.code === codes.broodOfYogSothoth && card.zone.kind === 'setAside',
  );
  if (!setAside) throw new Error('no Brood set aside');
  return { type: 'MoveCard', cardId: setAside.id, to: { kind: 'outOfGame' } };
}

/** The current agenda advancing; no verb advances it outside the mythos phase's doom check. */
const agendaAdvances: Command = { type: 'Advance', deck: 'agenda' };
/** The current act advancing, as the players advance it by hand. */
const actAdvances: Command = { type: 'Advance', deck: 'act' };

/** The ids of the options the open decision `id` offers. */
function offered(table: PlayTable, id: string): string[] {
  const asked = table.state.pending.find((each) => each.id === id);
  return asked?.options.map((option) => option.id) ?? [];
}

describe('Undimensioned and Unseen setup', () => {
  it.each([1, 2, 3, 4])(
    'puts one version of each of the six locations into play, seed %i',
    (seed) => {
      const names = started({ seed })
        .board.locations.map(({ name }) => name)
        .sort();

      expect(names).toEqual([
        'Blasted Heath',
        'Cold Spring Glen',
        "Devil's Hop Yard",
        'Dunwich Village',
        'Ten-Acre Meadow',
        'Whateley Ruins',
      ]);
    },
  );

  it('starts each investigator in Dunwich Village', () => {
    const table = started();

    expect(table.board.investigators.map(({ at }) => at)).toEqual([
      'Dunwich Village',
      'Dunwich Village',
    ]);
  });

  it("connects Whateley Ruins to Cold Spring Glen, Ten-Acre Meadow and Devil's Hop Yard", () => {
    const table = started();
    const { board } = table;

    const names = board
      .connectedTo(locationId(table, 'Whateley Ruins'))
      .map((id) => board.location(id).name)
      .sort();

    expect(names).toEqual(['Cold Spring Glen', "Devil's Hop Yard", 'Ten-Acre Meadow']);
  });

  it.each<{ townsfolk: 'calm' | 'warn'; recorded: string }>([
    { townsfolk: 'calm', recorded: story.calmedTheTownsfolk },
    { townsfolk: 'warn', recorded: story.warnedTheTownsfolk },
  ])(
    'records $recorded when the players answer $townsfolk to the townsfolk question',
    ({ townsfolk, recorded }) => {
      const table = started({ log: logWith({}), townsfolk });

      expect(table.state.storyRecordedInGame).toEqual([recorded]);
    },
  );

  it.each<{ sacrificed: string[]; broodAt: string[]; setAside: number }>([
    { sacrificed: [], broodAt: ['Blasted Heath', 'Cold Spring Glen'], setAside: 3 },
    { sacrificed: ['Earl Sawyer'], broodAt: ['Blasted Heath', 'Cold Spring Glen'], setAside: 3 },
    {
      sacrificed: ['Earl Sawyer', 'Zebulon Whateley'],
      broodAt: ['Cold Spring Glen'],
      setAside: 3,
    },
    {
      sacrificed: ['Earl Sawyer', 'Zebulon Whateley', 'Dr. Henry Armitage'],
      broodAt: ['Cold Spring Glen'],
      setAside: 2,
    },
    { sacrificed: fourSacrificed, broodAt: [], setAside: 2 },
  ])(
    'puts a Brood of Yog-Sothoth in $broodAt and sets $setAside aside with $sacrificed sacrificed',
    ({ sacrificed, broodAt, setAside }) => {
      const table = started({ log: logWith({ sacrificed }) });

      expect(broodLocations(table)).toEqual(broodAt);
      expect(setAsideCopies(table, codes.broodOfYogSothoth)).toBe(setAside);
    },
  );

  it('sets the four Esoteric Formulas aside and keeps every Brood and Formula out of the encounter deck', () => {
    const table = started();
    const deck = codesIn(table.state, { kind: 'encounterDeck' });

    expect(setAsideCopies(table, codes.esotericFormula)).toBe(4);
    expect(deck).not.toContain(codes.broodOfYogSothoth);
    expect(deck).not.toContain(codes.esotericFormula);
  });
});

describe('Undimensioned and Unseen agendas', () => {
  it('shuffles the encounter discard pile back and spawns one of the set-aside Brood as agenda 1 advances', () => {
    const table = started();
    const discarded = Object.values(table.state.cards).find(
      (card) => card.zone.kind === 'encounterDeck',
    )!;
    table.play({ type: 'MoveCard', cardId: discarded.id, to: { kind: 'encounterDiscard' } });

    table.play(agendaAdvances);

    expect(codesIn(table.state, { kind: 'encounterDiscard' })).toEqual([]);
    expect(broodLocations(table)).toHaveLength(3);
    expect(setAsideCopies(table, codes.broodOfYogSothoth)).toBe(2);
  });

  it("spawns a set-aside Brood at the lead's location as agenda 2 advances, attacking the tank for 2 damage and 2 horror when they fail the agility test", () => {
    // Seed 3's agenda 1 spawns its Brood away from Dunwich Village, so only the new one attacks.
    const table = started({ seed: 3 });
    table.play(agendaAdvances);
    table.play(agendaAdvances);
    const spawned = broodLocations(table);

    table.resolveTest('fail', { for: tank, revealed: ['-1'] });
    table.answerOnly('attack', { for: tank });

    expect(spawned).toContain('Dunwich Village');
    expect(table.board.investigator(tank)).toMatchObject({ damage: 2, horror: 2 });
  });

  it('tests nobody as agenda 2 advances with no Brood left set aside', () => {
    const table = started({ log: logWith({ sacrificed: fourSacrificed }) });
    table.play(agendaAdvances);
    table.play(oneSetAsideBroodRemoved(table));
    const before = broodLocations(table);

    table.play(agendaAdvances);

    expect(broodLocations(table)).toEqual(before);
    expect(table.state.pending).toEqual([]);
  });

  it('ends the game with Resolution 1 as agenda 3 advances', () => {
    const table = started({ log: logWith({ sacrificed: fourSacrificed }) });
    table.play(agendaAdvances);
    table.play(oneSetAsideBroodRemoved(table));
    table.play(agendaAdvances);

    table.play(agendaAdvances);

    expect(table.state.meta.resolution).toBe(UNDIMENSIONED_AND_UNSEEN_RESOLUTIONS.broodEscaped);
  });

  it('moves the Brood of Blasted Heath to Dunwich Village and the one of Cold Spring Glen to Ten-Acre Meadow at the end of the enemy phase, seed 2', () => {
    const table = started({ seed: 2 });
    table.nextPhase();
    table.startTurn(tank);
    table.endTurn(tank);
    table.startTurn(seeker);
    table.endTurn(seeker);
    table.nextPhase();

    table.nextPhase();

    expect(broodLocations(table)).toEqual(['Dunwich Village', 'Ten-Acre Meadow']);
  });
});

describe('Undimensioned and Unseen acts', () => {
  /** The tank, holding 4 clues, at the location named `at` in their turn. */
  function tankWith4CluesAt(at: string): PlayTable {
    const table = started();
    table.nextPhase();
    table.startTurn(tank);
    if (at !== 'Dunwich Village')
      table.play({
        type: 'MoveInvestigator',
        investigatorId: tank,
        to: locationId(table, at),
        ignoreConnections: true,
      });
    table.play({ type: 'AdjustInvestigator', investigatorId: tank, token: 'clue', delta: 4 });
    return table;
  }

  it('advances act 1 as the tank spends 4 clues, 2 per investigator, at Whateley Ruins', () => {
    const table = tankWith4CluesAt('Whateley Ruins');

    table.spendCluesToAdvanceAct([[tank, 4]]);

    expect(table.board.act?.name).toBe('They Must Be Destroyed!');
  });

  it('refuses act 1 to the tank spending 4 clues in Dunwich Village', () => {
    const table = tankWith4CluesAt('Dunwich Village');

    expect(rejectionOf(() => table.spendCluesToAdvanceAct([[tank, 4]]))).toBeDefined();
    expect(table.board.act?.name).toBe('Saracenic Script');
  });

  it('puts a set-aside Esoteric Formula into play for each investigator as act 1 advances', () => {
    const table = started();

    table.play(actAdvances);

    expect(codesIn(table.state, playAreaOf(tank))).toEqual([codes.esotericFormula]);
    expect(codesIn(table.state, playAreaOf(seeker))).toEqual([codes.esotericFormula]);
    expect(setAsideCopies(table, codes.esotericFormula)).toBe(2);
  });

  it.each<{ sacrificed: string[]; doom: number }>([
    { sacrificed: [], doom: 0 },
    { sacrificed: ['Dr. Henry Armitage'], doom: 1 },
  ])(
    'places $doom doom on the agenda as act 1 advances with $sacrificed sacrificed',
    ({ sacrificed, doom }) => {
      const table = started({ log: logWith({ sacrificed }) });

      table.play(actAdvances);

      expect(table.board.agenda?.doom).toBe(doom);
    },
  );

  it('ends the game with Resolution 2 once the last Brood is defeated with none set aside', () => {
    const table = started({ log: logWith({ sacrificed: fourSacrificed }) });
    table.play(actAdvances);
    table.play(agendaAdvances);
    table.play(agendaAdvances);
    table.resolveTest('pass', { for: tank });
    table.resolveTest('pass', { for: seeker });
    const [first, second] = broodIds(table);

    table.play({ type: 'DefeatEnemy', enemyId: first! });
    table.play({ type: 'DefeatEnemy', enemyId: second! });

    expect(table.state.meta.resolution).toBe(UNDIMENSIONED_AND_UNSEEN_RESOLUTIONS.broodEnded);
  });

  it('plays on when the Brood in play is defeated while another is still set aside', () => {
    const table = started({ log: logWith({ sacrificed: fourSacrificed }) });
    table.play(actAdvances);
    table.play(agendaAdvances);
    const [only] = broodIds(table);

    table.play({ type: 'DefeatEnemy', enemyId: only! });

    expect(table.state.meta.ended).toBeFalsy();
  });
});

describe('Undimensioned and Unseen treacheries', () => {
  /** The tank draws a copy of `code`, put on top of the encounter deck, and resolves it. */
  function tankDraws(table: PlayTable, code: CardCode): void {
    const card = Object.values(table.state.cards).find(
      (each) => each.code === code && each.zone.kind === 'encounterDeck',
    )!;
    table.play({ type: 'MoveCard', cardId: card.id, to: { kind: 'encounterDeck' }, index: 0 });
    table.drawEncounterCard(tank);
    table.resolveRevelation(card.id);
  }

  it("offers the tank 2 horror or a spawn as The Creatures' Tracks is revealed while a Brood is set aside", () => {
    const table = started();

    tankDraws(table, codes.theCreaturesTracks);

    expect(offered(table, CREATURES_TRACKS_DECISION)).toEqual(['horror', 'spawn']);
  });

  it("deals the tank 2 horror without asking as The Creatures' Tracks is revealed with no Brood set aside", () => {
    const table = started({ log: logWith({ sacrificed: fourSacrificed }) });
    table.play(agendaAdvances);
    table.play(oneSetAsideBroodRemoved(table));

    tankDraws(table, codes.theCreaturesTracks);
    const asked = offered(table, CREATURES_TRACKS_DECISION);
    table.takeWounds(tank);

    expect(asked).toEqual([]);
    expect(table.board.investigator(tank).horror).toBe(2);
  });

  it("spawns a set-aside Brood when the tank picks The Creatures' Tracks' spawn", () => {
    const table = started();
    tankDraws(table, codes.theCreaturesTracks);

    table.answerDecision(
      CREATURES_TRACKS_DECISION,
      'scenario.undimensionedAndUnseen.creaturesTracks.spawn',
    );

    expect(broodLocations(table)).toHaveLength(3);
  });

  it('moves each Brood one location toward the tank as Attracting Attention is revealed', () => {
    const table = started();

    tankDraws(table, codes.attractingAttention);

    expect(broodLocations(table)).toEqual(['Dunwich Village', 'Dunwich Village']);
  });

  it('attaches Towering Beasts to the Brood the tank picks, +1 fight and +1 health, asking nothing with no Brood at their location', () => {
    const table = started();
    tankDraws(table, codes.toweringBeasts);
    const heathBrood = broodAt(table, 'Blasted Heath');

    table.answer(byName('Towering Beasts'), `${brood} (Blasted Heath)`);

    const beasts = Object.values(table.state.cards).find(
      (card) => card.code === codes.toweringBeasts,
    )!;
    expect(beasts.zone).toEqual(attachedTo(heathBrood));
    expect(table.board.enemyStats(heathBrood).fight).toBe(7);
    expect(table.board.enemiesAt(locationId(table, 'Blasted Heath'))).toEqual([
      expect.objectContaining({ id: heathBrood, health: 4 }),
    ]);
    expect(table.state.pending).toEqual([]);
  });

  it('asks the tank whether Towering Beasts went to the Brood at their location, and deals 1 damage for here', () => {
    const table = started();
    const heathBrood = broodAt(table, 'Blasted Heath');
    table.moveEnemy(heathBrood, byName('Dunwich Village'));
    tankDraws(table, codes.toweringBeasts);
    table.answer(byName('Towering Beasts'), `${brood} (Dunwich Village)`);
    const asked = offered(table, TOWERING_BEASTS_DECISION);

    table.answerDecision(
      TOWERING_BEASTS_DECISION,
      'scenario.undimensionedAndUnseen.toweringBeasts.here',
    );
    table.takeWounds(tank);

    expect(asked).toEqual(['here', 'elsewhere']);
    expect(table.board.investigator(tank).damage).toBe(1);
  });

  /**
   * The investigator `who` moved, as a card effect could, to the location named `at`, where setup
   * put a Brood (`broodAt` finds it or fails).
   */
  function besideTheBroodAt(table: PlayTable, who: InvestigatorId, at: string): void {
    broodAt(table, at);
    table.play({
      type: 'MoveInvestigator',
      investigatorId: who,
      to: locationId(table, at),
      ignoreConnections: true,
    });
  }

  it('surges as Ruin and Destruction is revealed with nobody at a Brood’s location, so the tank draws the card below it', () => {
    const table = started();
    const deckSize = codesIn(table.state, { kind: 'encounterDeck' }).length;
    expect(table.board.investigator(tank).at).toBe('Dunwich Village');
    expect(table.board.investigator(seeker).at).toBe('Dunwich Village');
    expect(broodLocations(table)).toEqual(['Blasted Heath', 'Cold Spring Glen']);

    tankDraws(table, codes.ruinAndDestruction);

    expect(codesIn(table.state, { kind: 'encounterDeck' })).toHaveLength(deckSize - 2);
  });

  it('tests each investigator at a Brood’s location as Ruin and Destruction is revealed, 1 damage per point failed', () => {
    const table = started();
    besideTheBroodAt(table, tank, 'Blasted Heath');
    besideTheBroodAt(table, seeker, 'Blasted Heath');

    tankDraws(table, codes.ruinAndDestruction);
    table.resolveTest({ failedBy: 2 }, { for: tank });
    table.takeWounds(tank);
    table.resolveTest('pass', { for: seeker });

    expect(table.board.investigator(tank).damage).toBe(2);
    expect(table.board.investigator(seeker).damage).toBe(0);
  });

  it('leaves the seeker away from every Brood untested by Ruin and Destruction, and does not surge', () => {
    const table = started();
    besideTheBroodAt(table, tank, 'Cold Spring Glen');
    expect(table.board.investigator(seeker).at).toBe('Dunwich Village');
    expect(broodLocations(table)).toEqual(['Blasted Heath', 'Cold Spring Glen']);
    const deckSize = codesIn(table.state, { kind: 'encounterDeck' }).length;

    tankDraws(table, codes.ruinAndDestruction);
    table.resolveTest({ failedBy: 1 }, { for: tank });
    table.takeWounds(tank);

    expect(table.state.pending.find((each) => each.skillTest)).toBeUndefined();
    expect(codesIn(table.state, { kind: 'encounterDeck' })).toHaveLength(deckSize - 1);
    expect(table.board.investigator(seeker).damage).toBe(0);
  });
});

describe('Undimensioned and Unseen modifiers', () => {
  /**
   * The fight and evade of the Brood at the location named `at`, revealed, as an unrevealed side
   * prints no ability.
   */
  function broodValuesAt(table: PlayTable, at: string) {
    table.play({ type: 'RevealLocation', locationId: locationId(table, at) });
    const { fight, evade } = table.board.enemyStats(broodAt(table, at));
    return { fight, evade };
  }

  /**
   * The table at agenda 3 from seed 2, where agenda 1's Brood spawns away from the Heath and the
   * Glen, both investigators having passed agenda 2's test.
   */
  function atAgenda3(): PlayTable {
    const table = started({ seed: 2 });
    table.play(agendaAdvances);
    table.play(agendaAdvances);
    table.resolveTest('pass', { for: tank });
    table.resolveTest('pass', { for: seeker });
    return table;
  }

  it.each<{ agenda: string; at: string; fight: number; evade: number; table: () => PlayTable }>([
    { agenda: 'agenda 1', at: 'Blasted Heath', fight: 6, evade: 3, table: () => started() },
    { agenda: 'agenda 1', at: 'Cold Spring Glen', fight: 6, evade: 2, table: () => started() },
    { agenda: 'agenda 3', at: 'Blasted Heath', fight: 7, evade: 4, table: atAgenda3 },
    { agenda: 'agenda 3', at: 'Cold Spring Glen', fight: 7, evade: 3, table: atAgenda3 },
  ])(
    'gives the Brood in $at, revealed, fight $fight and evade $evade at $agenda',
    ({ at, fight, evade, table }) => {
      expect(broodValuesAt(table(), at)).toEqual({ fight, evade });
    },
  );

  it.each<{ at: string; change: number }>([
    { at: 'Dunwich Village', change: 0 },
    { at: 'Whateley Ruins', change: -1 },
  ])("changes the tank's willpower by $change once they are in $at", ({ at, change }) => {
    const table = started();
    if (at !== 'Dunwich Village')
      table.play({
        type: 'MoveInvestigator',
        investigatorId: tank,
        to: locationId(table, at),
        ignoreConnections: true,
      });

    const { skills, skillValues } = table.board.investigator(tank);

    expect(skillValues.willpower - skills.willpower).toBe(change);
  });

  it('lets the tank resign with the action of Dunwich Village in their turn there', () => {
    const table = started();
    table.nextPhase();
    table.startTurn(tank);

    table.useCardAction(tank, byName('Dunwich Village'));

    expect(table.board.investigator(tank).status).toBe('resigned');
  });
});

describe('Undimensioned and Unseen reference card', () => {
  /** The change the token `token` makes to the tank's intellect test (3) at `table`. */
  function changeOf(table: PlayTable, token: 'skull' | 'cultist') {
    const suggestion = skillTestSuggestion(
      ctx,
      table.state,
      { investigatorId: tank, skill: 'intellect', difficulty: 3 },
      { tokens: [token] },
    );
    return suggestion.trace.find((entry) => 'token' in entry.source && entry.source.token === token)
      ?.change;
  }

  it.each<{ difficulty: Difficulty; skull: number }>([
    { difficulty: 'standard', skull: -2 },
    { difficulty: 'hard', skull: -4 },
  ])('reads the skull as $skull on $difficulty with 2 Brood in play', ({ difficulty, skull }) => {
    expect(changeOf(started({ difficulty }), 'skull')).toBe(skull);
  });

  it.each([
    { side: 'easyStandard' as const, wounds: [{ type: 'TakeDamageAndHorror', horror: 1 }] },
    {
      side: 'hardExpert' as const,
      wounds: [{ type: 'TakeDamageAndHorror', damage: 1, horror: 1 }],
    },
  ])(
    'has the cultist reveal another token and wound the tester on a fail on $side',
    ({ side, wounds }) => {
      const cultist = undimensionedAndUnseen.reference![side].cultist;

      expect(cultist?.revealsAnother).toEqual({});
      expect(cultist?.effects?.map(({ timing }) => timing)).toEqual(['failed']);
      expect(cultist?.effects?.[0]?.effects).toEqual(
        wounds.map((wound) => expect.objectContaining(wound)),
      );
    },
  );
});

describe('Undimensioned and Unseen resolutions', () => {
  /** What a resolution proposes for `state` once the game has ended with `outcome`. */
  function proposed(state: GameState, outcome: ScenarioOutcome) {
    const ended: GameState = { ...state, meta: { ...state.meta, ended: true } };
    const proposal = campaign.askResolution(
      ctx,
      ended,
      undimensionedAndUnseenResolutions,
      outcome,
      [],
    );
    return proposal?.kind === 'changes' ? proposal.changes : [];
  }

  /** The story records a resolution proposes for `state` once the game has ended with `outcome`. */
  function recordsOf(state: GameState, outcome: ScenarioOutcome): unknown[] {
    return proposed(state, outcome).flatMap((change): unknown[] =>
      change.kind === 'command' && change.command.type === 'RecordStory'
        ? [{ [change.command.key]: change.command.value }]
        : [],
    );
  }

  const r1: ScenarioOutcome = {
    kind: 'resolution',
    id: UNDIMENSIONED_AND_UNSEEN_RESOLUTIONS.broodEscaped,
  };
  const r2: ScenarioOutcome = {
    kind: 'resolution',
    id: UNDIMENSIONED_AND_UNSEEN_RESOLUTIONS.broodEnded,
  };

  it.each<{ ending: string; outcome: ScenarioOutcome }>([
    { ending: 'Resolution 1', outcome: r1 },
    { ending: 'no resolution', outcome: { kind: 'noResolution' } },
  ])(
    'records that the 2 Brood in play and 3 set aside escaped into the wild after $ending',
    ({ outcome }) => {
      expect(recordsOf(started().state, outcome)).toEqual([
        { [story.broodEscapedIntoTheWild]: { kind: 'count', value: 5 } },
      ]);
    },
  );

  it('records that no brood escaped into the wild after Resolution 2', () => {
    expect(recordsOf(started().state, r2)).toEqual([
      { [story.noBroodEscapedIntoTheWild]: { kind: 'flag', value: true } },
    ]);
  });

  it.each<{ ending: string; outcome: ScenarioOutcome }>([
    { ending: 'Resolution 1', outcome: r1 },
    { ending: 'Resolution 2', outcome: r2 },
  ])(
    'awards each of the two investigators the 1 experience of a defeated Brood after $ending',
    ({ outcome }) => {
      const table = started();
      table.play({ type: 'DefeatEnemy', enemyId: broodAt(table, 'Blasted Heath') });

      const awards = proposed(table.state, outcome).filter(
        (change) => change.kind === 'command' && change.command.type === 'AwardXp',
      );

      expect(awards).toEqual([
        expect.objectContaining({ command: expect.objectContaining({ amount: 1 }) }),
        expect.objectContaining({ command: expect.objectContaining({ amount: 1 }) }),
      ]);
    },
  );

  it.each<{ tankEarned: CardCode[]; byHand: string[] }>([
    { tankEarned: [], byHand: [] },
    {
      tankEarned: [codes.powderOfIbnGhazi],
      byHand: ['scenario.undimensionedAndUnseen.resolution.removePowder'],
    },
  ])(
    'tells the players to remove the Powder of Ibn-Ghazi only when an investigator earned it: $tankEarned',
    ({ tankEarned, byHand }) => {
      const state = started({ log: logWith({ tankEarned }) }).state;

      const steps = proposed(state, r2).flatMap((change) =>
        change.kind === 'byHand' ? [change.textKey] : [],
      );

      expect(steps).toEqual(byHand);
    },
  );
});
