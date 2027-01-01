import { beforeAll, describe, expect, it } from 'vitest';
import {
  supplyId,
  addReminder,
  atLocation,
  blankAgenda,
  blankEnemy,
  blankLocation,
  blankPlayerAsset,
  blankTreachery,
  blankUntilTurnEnds,
  byName,
  campaign,
  cardCode,
  codexEntry,
  flashbackNumber,
  counterName,
  decisionId,
  encounterDeckName,
  engagedWith,
  explorationDeck,
  explore,
  fixed,
  instanceId,
  investigatorId,
  type FloodChange,
  type KeyPlace,
  type LoggedEvent,
  mapId,
  namedEncounterDeck,
  newGame,
  onlyCopy,
  type Phase,
  placeDoomOnAgenda,
  placeTokens,
  playAreaOf,
  placeEmptySpace,
  PlayTable,
  putAssetIntoPlay,
  removeEmptySpace,
  removeReminder,
  revealLocation,
  scenarioDeck,
  scenarioDeckName,
  move,
  pursuit,
  setAside,
  shuffleEncounterDeck,
  shuffleScenarioDeck,
  skillTest,
  trait,
  whenAdvanced,
  whenRevealed,
  zoneKey,
} from '@arkham/engine';
import { campaignMember, makeCampaignLog } from '@arkham/engine/test/utils';
import type { TFunction } from 'i18next';
import { initI18n } from '../i18n';
import {
  askingOf,
  automaticChanges,
  changesAsking,
  gameLog,
  logSections,
  type LogStep,
} from './gameLog';

const study = instanceId('study');
const hallway = instanceId('hallway');
const roland = investigatorId('roland');

/** The log of `table`, in English, without store times. */
const logOf = (t: TFunction, table: PlayTable) =>
  gameLog(t, table.ctx, table.state, { entries: table.entries, stepTimes: new Map() });

/** What the lines of `step` say. */
const textOf = (step: LogStep | undefined) => step?.lines.map((line) => line.text);

/** The lines of the last step played on `table`, in English. */
const lastStepOf = (t: TFunction, table: PlayTable) => textOf(logOf(t, table).at(-1));

describe('gameLog', () => {
  let t: TFunction;
  beforeAll(async () => {
    t = (await initI18n('en')).t;
  });

  /** Roland Banks in the revealed Study, connected to the Hallway (1 clue); his turn has begun. */
  const rolandsTurn = newGame()
    .withLocation(study, blankLocation('Study'), { revealed: true })
    .withLocation(hallway, blankLocation('Hallway', { clues: fixed(1) }))
    .withConnection(study, hallway)
    .withAgenda(instanceId('agenda'), blankAgenda('What Lurks Below', fixed(5)))
    .withInvestigator(roland, { name: 'Roland Banks', locationId: study })
    .withTurnOf(roland);

  it.each([
    [
      'the doom the mythos phase places, which its heading names already',
      (table: PlayTable) => {
        table.endTurn(byName('Roland Banks'));
        table.nextPhase();
        table.nextPhase();
        table.nextPhase();
      },
      { text: '1 doom on What Lurks Below', cause: undefined },
    ],
    [
      'the damage the players take themselves',
      (table: PlayTable) => {
        table.takeDamage(byName('Roland Banks'), 2);
      },
      { text: 'Roland Banks takes 2 damage', cause: undefined },
    ],
  ])('says why the game did a line by itself, but not for %s', (_situation, play, line) => {
    const table = PlayTable.start(rolandsTurn);

    play(table);

    const lines = logOf(t, table).at(-1)?.lines ?? [];
    expect(lines.map(({ text, cause }) => ({ text, cause }))).toContainEqual(line);
  });

  it("names the card whose forced ability did a line, which the heading doesn't", () => {
    const cellar = instanceId('cellar');
    const table = PlayTable.start(
      rolandsTurn
        .withLocation(
          cellar,
          blankLocation('Dooming Cellar', { abilities: [whenRevealed(placeDoomOnAgenda(1))] }),
        )
        .withConnection(study, cellar),
    );

    table.moveTo(byName('Roland Banks'), byName('Dooming Cellar'));

    expect(logOf(t, table).at(-1)?.lines).toContainEqual(
      expect.objectContaining({ text: '1 doom on What Lurks Below', cause: 'Dooming Cellar' }),
    );
  });

  it('says that an Acolyte finds no empty location with Roland in the only one in play', () => {
    const acolyte = instanceId('acolyte');
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('Study'), { revealed: true })
        .withInvestigator(roland, { name: 'Roland Banks', locationId: study })
        .withCard(
          acolyte,
          blankEnemy('Acolyte', { keywords: [{ name: 'spawn', detail: 'Any empty location' }] }),
          setAside,
        ),
    );

    table.play({ type: 'SpawnEnemy', enemyId: acolyte, investigatorId: roland });

    expect(lastStepOf(t, table)).toContain('Acolyte finds no empty location to spawn at');
  });

  it('starts with the scenario', () => {
    const table = PlayTable.start(newGame());

    expect(textOf(logOf(t, table)[0])).toEqual(['The scenario begins']);
  });

  it('gives each step its own lines, named by its undo group, with the groups after it', () => {
    const table = PlayTable.start(rolandsTurn);
    const stepsBefore = logOf(t, table).length;

    table.takeDamage(byName('Roland Banks'), 2);
    table.takeHorror(byName('Roland Banks'), 1);

    const steps = logOf(t, table).slice(stepsBefore);
    expect(steps.map(textOf)).toEqual([
      ['Roland Banks takes 2 damage'],
      ['Roland Banks takes 1 horror'],
    ]);
    expect(steps[0]?.id).not.toEqual(steps[1]?.id);
    expect(steps.map((step) => step.later)).toEqual([1, 0]);
  });

  it('says where an investigator moved and what the move revealed', () => {
    const table = PlayTable.start(rolandsTurn);

    table.moveTo(byName('Roland Banks'), byName('Hallway'));

    expect(lastStepOf(t, table)).toEqual([
      'Roland Banks moves to Hallway',
      'Hallway is revealed',
      '1 clue on Hallway',
    ]);
  });

  it('says that a Guard Dog came into play under Roland Banks and fell to the horror placed on it', () => {
    const guardDog = blankPlayerAsset('Guard Dog', { health: fixed(3), sanity: 1 });
    const table = PlayTable.start(rolandsTurn.withCardData(guardDog));
    table.play(putAssetIntoPlay(roland, guardDog.code));
    const [dog] = table.state.order[zoneKey(playAreaOf(roland))] ?? [];
    if (dog === undefined) throw new Error('the Guard Dog is in play');

    const putInPlay = lastStepOf(t, table);
    table.play(placeTokens(dog, 'horror', 1));

    expect(putInPlay).toEqual(['Guard Dog comes into play under Roland Banks']);
    expect(lastStepOf(t, table)).toEqual([
      '1 horror on Guard Dog',
      'Guard Dog is defeated by horror',
    ]);
  });

  it('says which card took the place of a swapped one, but not that the old one went aside', () => {
    const nightStudy = instanceId('night_study');
    const table = PlayTable.start(
      rolandsTurn.withCard(nightStudy, blankLocation('Study at Night'), setAside),
    );

    table.play({ type: 'SwapCard', cardId: study, versionId: nightStudy });

    expect(lastStepOf(t, table)).toEqual(['A card turns into Study at Night']);
  });

  it.each([
    [{ card: study }, 'Reminder on Study: Smoke-filled'],
    [{ investigator: roland }, 'Reminder on Roland Banks: Smoke-filled'],
    ['table', 'Reminder: Smoke-filled'],
  ] as const)('names what a reminder on %o sits on and its words', (on, line) => {
    const table = PlayTable.start(rolandsTurn);

    table.play(addReminder({ on, text: 'Smoke-filled', ends: 'scenario' }));

    expect(lastStepOf(t, table)).toEqual([line]);
  });

  it('tells that a card counts as blank, and that the blank text box is taken away', () => {
    const table = PlayTable.start(rolandsTurn);
    table.play(blankUntilTurnEnds(study));
    const blanked = lastStepOf(t, table);
    const [blank] = table.state.meta.reminders ?? [];

    table.play(removeReminder(blank!.id));

    expect(blanked).toEqual(['Study counts as blank until the end of the turn']);
    expect(lastStepOf(t, table)).toEqual(['Reminder removed: blank text box']);
  });

  it('names the words of a reminder taken away', () => {
    const table = PlayTable.start(rolandsTurn);
    table.play(addReminder({ on: { card: study }, text: 'Smoke-filled', ends: 'scenario' }));
    const [smoky] = table.state.meta.reminders ?? [];

    table.play(removeReminder(smoky!.id));

    expect(lastStepOf(t, table)).toEqual(['Reminder removed: Smoke-filled']);
  });

  it('reads a card effect’s reminder in the app’s language, adding and removing it', () => {
    const table = PlayTable.start(rolandsTurn);
    table.play({
      type: 'AddReminder',
      on: 'table',
      text: 'scenario.theDepthsOfYoth.strangeLiquid.remembered',
      textIsKey: true,
      ends: 'scenario',
    });
    const added = lastStepOf(t, table);
    const [remembered] = table.state.meta.reminders ?? [];

    table.play(removeReminder(remembered!.id));

    expect(added).toEqual(['Reminder: Remember that you have “collected a strange liquid”.']);
    expect(lastStepOf(t, table)).toEqual([
      'Reminder removed: Remember that you have “collected a strange liquid”.',
    ]);
  });

  it('reads a line picked from a card as plain words, adding and removing it', () => {
    const table = PlayTable.start(rolandsTurn);
    const line = '<b>Forced</b> – No [[Ghoul]] enters.';
    table.play(addReminder({ on: 'table', text: line, ends: 'round' }));
    const added = lastStepOf(t, table);
    const [picked] = table.state.meta.reminders ?? [];

    table.play(removeReminder(picked!.id));

    expect(added).toEqual(['Reminder: Forced – No Ghoul enters.']);
    expect(lastStepOf(t, table)).toEqual(['Reminder removed: Forced – No Ghoul enters.']);
  });

  it('names an investigation by its test and the clues found, without the counters it moved', () => {
    const table = PlayTable.start(rolandsTurn);
    table.moveTo(byName('Roland Banks'), byName('Hallway'));

    table.investigate(byName('Roland Banks'));

    expect(lastStepOf(t, table)).toEqual([
      'Roland Banks: Intellect test (0) passed',
      'Roland Banks discovers 1 clue at Hallway',
    ]);
  });

  it.each([
    { step: (table: PlayTable) => table.placeDoom(2), line: '2 doom on What Lurks Below' },
    {
      step: (table: PlayTable) => {
        table.placeDoom(2);
        table.removeDoom(1);
      },
      line: '1 doom removed from What Lurks Below',
    },
    {
      step: (table: PlayTable) => table.gainResources(byName('Roland Banks'), 1),
      line: 'Roland Banks gains 1 resource',
    },
    {
      step: (table: PlayTable) => table.spendResources(byName('Roland Banks'), 3),
      line: 'Roland Banks spends 3 resources',
    },
    {
      step: (table: PlayTable) => table.drawCard(byName('Roland Banks')),
      line: 'Roland Banks draws 1 card',
    },
    {
      step: (table: PlayTable) =>
        table.play({ type: 'DiscardFromHand', investigatorId: roland, amount: 1, atRandom: true }),
      line: 'Roland Banks discards 1 random card from their hand',
    },
    {
      step: (table: PlayTable) => table.play({ type: 'DiscardAsset', investigatorId: roland }),
      line: 'Roland Banks discards an asset',
    },
    {
      step: (table: PlayTable) =>
        table.play({ type: 'DiscardEachCardOfType', investigatorId: roland, types: ['skill'] }),
      line: 'Roland Banks discards each of their skills in hand',
    },
    {
      step: (table: PlayTable) =>
        table.play({
          type: 'DiscardFromDeck',
          investigatorId: roland,
          amount: 2,
          removedFromGame: true,
        }),
      line: 'Roland Banks removes the top 2 cards of their deck from the game',
    },
    {
      step: (table: PlayTable) =>
        table.play({
          type: 'DiscardHandDownTo',
          investigatorId: roland,
          keep: 'testedSkillValue',
        }),
      line: 'Roland Banks discards down to as many cards in their hand as their skill value for the test',
    },
    {
      step: (table: PlayTable) =>
        table.play({
          type: 'DiscardHandWorth',
          investigatorId: roland,
          atLeast: 5,
          of: 'cost',
        }),
      line: 'Roland Banks discards cards with a total cost of at least 5 from their hand',
    },
    {
      step: (table: PlayTable) =>
        table.play({
          type: 'DiscardHandWorth',
          investigatorId: roland,
          atLeast: 4,
          of: 'skillIcons',
        }),
      line: 'Roland Banks discards cards with a total of at least 4 skill icons from their hand',
    },
    {
      step: (table: PlayTable) =>
        table.play({ type: 'ShuffleAssetIntoDeck', investigatorId: roland, damagedNow: true }),
      line: 'Roland Banks shuffles each asset that took the damage and survived into its owner’s deck',
    },
    {
      step: (table: PlayTable) =>
        table.play({ type: 'DiscardEachNonWeakness', investigatorId: roland }),
      line: 'Roland Banks discards each non-weakness card in their hand',
    },
    {
      step: (table: PlayTable) =>
        table.play({ type: 'DiscardAndRedraw', investigatorId: roland, extra: 1 }),
      line: 'Roland Banks discards any number of cards, shuffles their discard pile into their deck and draws 1 more than they discarded',
    },
    {
      step: (table: PlayTable) =>
        table.play({ type: 'DrawHandUpTo', investigatorId: roland, cards: 5 }),
      line: 'Roland Banks draws up to 5 cards in hand',
    },
    {
      step: (table: PlayTable) => table.play({ type: 'DigForWeakness', investigatorId: roland }),
      line: 'Roland Banks discards from their deck until they draw a weakness',
    },
    {
      step: (table: PlayTable) =>
        table.play({ type: 'ShuffleWeaknessIntoDeck', investigatorId: roland }),
      line: 'Roland Banks shuffles a weakness into their deck',
    },
    {
      step: (table: PlayTable) =>
        table.play({ type: 'ReadCodexEntry', investigatorId: roland, entry: codexEntry(6) }),
      line: 'Roland Banks reads codex entry 6',
    },
    {
      step: (table: PlayTable) =>
        table.play({
          type: 'ReadFlashback',
          investigatorId: roland,
          flashback: flashbackNumber(4),
        }),
      line: 'Roland Banks reads Flashback IV',
    },
    {
      step: (table: PlayTable) =>
        table.play({
          type: 'TakeRandomBasicWeakness',
          investigatorId: roland,
          trait: trait('Madness'),
        }),
      line: 'Roland Banks takes a random basic Madness weakness into their hand',
    },
    {
      step: (table: PlayTable) =>
        table.play({
          type: 'TakeRandomBasicWeakness',
          investigatorId: roland,
          trait: trait('Madness'),
          orTrait: trait('Injury'),
          into: 'deck',
        }),
      line: 'Roland Banks shuffles a random basic Madness or Injury weakness into their deck',
    },
    {
      step: (table: PlayTable) =>
        table.play({
          type: 'RestrictInvestigator',
          investigatorId: roland,
          restriction: { cannot: ['play', 'commit'], what: 'cards', cards: { types: ['skill'] } },
          until: 'round',
        }),
      line: 'Roland Banks cannot play or commit skills this round',
    },
    {
      step: (table: PlayTable) =>
        table.play({
          type: 'RestrictInvestigator',
          investigatorId: roland,
          restriction: { cannot: ['discover'], what: 'clues' },
          until: 'round',
        }),
      line: 'Roland Banks cannot discover clues this round',
    },
    {
      step: (table: PlayTable) =>
        table.play({
          type: 'RestrictInvestigator',
          investigatorId: roland,
          restriction: { cannot: ['draw'], what: 'actions' },
          until: 'round',
        }),
      line: 'Roland Banks cannot take draw actions this round',
    },
    {
      step: (table: PlayTable) =>
        table.play({
          type: 'RestrictInvestigator',
          investigatorId: roland,
          restriction: { cannot: ['resource'], what: 'actions' },
          until: 'round',
        }),
      line: 'Roland Banks cannot take resource actions this round',
    },
    {
      step: (table: PlayTable) =>
        table.play({
          type: 'RestrictInvestigator',
          investigatorId: roland,
          restriction: { cannot: ['resource', 'draw'], what: 'actions' },
          until: 'round',
        }),
      line: 'Roland Banks cannot take draw or resource actions this round',
    },
    {
      step: (table: PlayTable) =>
        table.play({
          type: 'RestrictInvestigator',
          investigatorId: roland,
          restriction: { cannot: ['parley'], what: 'actions' },
          until: 'round',
        }),
      line: 'Roland Banks cannot parley this round',
    },
    {
      step: (table: PlayTable) =>
        table.play({ type: 'ChangeChaosBag', token: 'cultist', change: 'add', lasts: 'scenario' }),
      line: 'Cultist token added to the chaos bag until the end of the scenario',
    },
    {
      step: (table: PlayTable) =>
        table.play({ type: 'ChangeChaosBag', token: 'cultist', change: 'add', lasts: 'campaign' }),
      line: 'Cultist token added to the chaos bag for the rest of the campaign',
    },
    {
      step: (table: PlayTable) => {
        table.play({ type: 'ChangeChaosBag', token: 'cultist', change: 'add', lasts: 'scenario' });
        table.play({ type: 'SealChaosToken', token: 'cultist', investigatorId: roland });
      },
      line: 'Cultist token sealed on Roland Banks',
    },
    {
      step: (table: PlayTable) => {
        table.play({ type: 'ChangeChaosBag', token: 'cultist', change: 'add', lasts: 'scenario' });
        table.play({ type: 'SealChaosToken', token: 'cultist', investigatorId: roland });
        table.play({ type: 'ReleaseChaosToken', token: 'cultist', investigatorId: roland });
      },
      line: "Roland Banks's sealed Cultist token released into the chaos bag",
    },
    {
      step: (table: PlayTable) => {
        table.play({ type: 'ChangeChaosBag', token: 'cultist', change: 'add', lasts: 'scenario' });
        table.play({ type: 'SealChaosToken', token: 'cultist', cardId: study });
      },
      line: 'Cultist token sealed on Study',
    },
  ])('says "$line"', ({ step, line }) => {
    const table = PlayTable.start(rolandsTurn);

    step(table);

    expect(lastStepOf(t, table)).toEqual([line]);
  });

  it('tells the players to lay empty space and to shuffle it back into its deck', () => {
    const table = PlayTable.start(rolandsTurn);
    const cell = { column: 0, row: 0 };

    table.play(placeEmptySpace(mapId('main'), cell));
    const placed = lastStepOf(t, table);
    table.play(removeEmptySpace(mapId('main'), cell));

    expect([placed, lastStepOf(t, table)]).toEqual([
      ['Place the top card of the active investigator’s deck facedown as empty space.'],
      ['Shuffle the empty space’s card back into its owner’s deck.'],
    ]);
  });

  it('names the encounter card drawn and its failed test', () => {
    const table = PlayTable.start(
      rolandsTurn
        .withCard(
          instanceId('grasping_hands'),
          blankTreachery('Grasping Hands', { abilities: [whenRevealed(skillTest('agility', 3))] }),
          { kind: 'encounterDeck' },
        )
        // A card left in the deck, so the discard pile isn't shuffled back once the deck runs out.
        .withCard(instanceId('next_card'), blankTreachery('Next card'), { kind: 'encounterDeck' }),
    );
    table.drawEncounterCard(byName('Roland Banks'));
    table.resolveRevelation(byName('Grasping Hands'));

    table.answer(byName('Grasping Hands'), 'fail');

    expect(logOf(t, table).slice(-2).map(textOf)).toEqual([
      ['Roland Banks draws Grasping Hands'],
      ['Roland Banks: Agility test (3) failed'],
    ]);
  });

  it('names the location an exploration found', () => {
    const table = PlayTable.start(
      rolandsTurn
        .withScenarioDecks([explorationDeck])
        .withCard(
          instanceId('ancient_ruins'),
          blankLocation('Ancient Ruins', { traits: [trait('Ancient')] }),
          scenarioDeck(explorationDeck),
        ),
    );

    table.play(explore(roland, explorationDeck, { trait: trait('Ancient') }));

    expect(lastStepOf(t, table)).toEqual(['Roland Banks explores and finds Ancient Ruins']);
  });

  it('tells that the revelation of a drawn treachery was cancelled', () => {
    const table = PlayTable.start(
      rolandsTurn
        .withCard(
          instanceId('grasping_hands'),
          blankTreachery('Grasping Hands', { abilities: [whenRevealed(skillTest('agility', 3))] }),
          { kind: 'encounterDeck' },
        )
        .withCard(instanceId('next_card'), blankTreachery('Next card'), { kind: 'encounterDeck' }),
    );
    table.drawEncounterCard(byName('Roland Banks'));

    table.cancelRevelation(byName('Grasping Hands'));

    expect(lastStepOf(t, table)).toEqual(['Roland Banks cancels the revelation of Grasping Hands']);
  });

  it.each([
    { what: 'added', steps: [2], line: 'Counter Time added at 2' },
    { what: 'raised', steps: [2, 1], line: 'Time: 2 → 3' },
  ])('tells that the Time counter was $what', ({ steps, line }) => {
    const table = PlayTable.start(rolandsTurn);

    for (const by of steps)
      table.play({ type: 'ChangeScenarioCounter', name: counterName('Time'), by });

    expect(lastStepOf(t, table)).toEqual([line]);
  });

  it.each([
    {
      what: 'a remembered line',
      value: { kind: 'flag' as const, value: true },
      line: 'Campaign log: Doubt',
    },
    { what: 'a tally', value: { kind: 'count' as const, value: 2 }, line: 'Campaign log: Doubt 2' },
    {
      what: 'a struck line',
      value: { kind: 'flag' as const, value: false },
      line: 'Campaign log: Doubt struck out',
    },
  ])('words $what the players wrote in the campaign log', ({ value, line }) => {
    const table = PlayTable.start(rolandsTurn.withCampaign(campaign.createEmptyLog()));

    table.play({ type: 'RecordCampaignStory', key: campaign.handWrittenRecord('Doubt'), value });

    expect(lastStepOf(t, table)).toEqual([line]);
  });

  it('words a note the players wrote', () => {
    const table = PlayTable.start(rolandsTurn);

    table.play({ type: 'WriteNote', text: 'Leo found the relic' });

    expect(lastStepOf(t, table)).toEqual(['Note: Leo found the relic']);
  });

  it.each([
    {
      what: "the Study's shroud until the end of the round",
      target: { cardId: study, value: 'shroud' as const },
      by: -1,
      until: 'round' as const,
      line: 'Study gets -1 shroud until the end of the round (Dark Ritual)',
    },
    {
      what: "the Study's shroud for the rest of the game",
      target: { cardId: study, value: 'shroud' as const },
      by: -2,
      until: 'game' as const,
      line: 'Study gets -2 shroud for the rest of the game (Dark Ritual)',
    },
    {
      what: "the Study's victory points for the rest of the game",
      target: { cardId: study, value: 'victory' as const },
      by: 1,
      until: 'game' as const,
      line: 'Study gets +1 victory for the rest of the game (Dark Ritual)',
    },
    {
      what: "the Study's vengeance points for the rest of the game",
      target: { cardId: study, value: 'vengeance' as const },
      by: -1,
      until: 'game' as const,
      line: 'Study gets -1 vengeance for the rest of the game (Dark Ritual)',
    },
    {
      what: "Roland's willpower for this test",
      target: { investigatorId: roland, value: 'willpower' as const },
      by: 2,
      until: 'test' as const,
      line: 'Roland Banks gets +2 willpower for this test (Dark Ritual)',
    },
  ])('tells a lasting change to $what and the card behind it', ({ target, by, until, line }) => {
    const darkRitual = instanceId('dark_ritual');
    const table = PlayTable.start(
      rolandsTurn.withCard(darkRitual, blankTreachery('Dark Ritual'), atLocation(study)),
    );

    table.play({
      type: 'Modify',
      ...target,
      by,
      until,
      source: { cardId: darkRitual, window: 'revealed' },
    });

    expect(lastStepOf(t, table)).toEqual([line]);
  });

  it('tells a value an effect set for the rest of the game', () => {
    const table = PlayTable.start(rolandsTurn);

    table.play({
      type: 'Modify',
      cardId: study,
      value: 'shroud',
      setTo: 0,
      until: 'game',
      source: { cardId: study, window: 'revealed' },
    });

    expect(lastStepOf(t, table)).toEqual(['Study has 0 shroud for the rest of the game (Study)']);
  });

  it.each<{ case: string; to: KeyPlace; line: string }>([
    { case: 'set aside', to: { kind: 'setAside' }, line: 'The Tablet key is set aside' },
    {
      case: 'placed on the Study',
      to: { kind: 'card', cardId: study },
      line: 'The Tablet key is placed on Study',
    },
    {
      case: 'taken by Roland',
      to: { kind: 'investigator', investigatorId: roland },
      line: 'Roland Banks takes control of the Tablet key',
    },
    {
      case: 'spent',
      to: { kind: 'spent' },
      line: 'The Tablet key is spent onto the scenario reference card',
    },
  ])('tells that the Tablet key was $case', ({ to, line }) => {
    const table = PlayTable.start(rolandsTurn.withSetAsideKeys(['tablet']));

    table.play({ type: 'MoveKey', key: 'tablet', to });

    expect(lastStepOf(t, table)).toEqual([line]);
  });

  it.each<{ case: string; to: KeyPlace; line: string }>([
    {
      case: 'placed on the Study, still face down',
      to: { kind: 'card', cardId: study },
      line: 'A face-down key is placed on Study',
    },
    {
      case: 'taken by Roland, who turns it face up',
      to: { kind: 'investigator', investigatorId: roland },
      line: 'Roland Banks takes control of the Red key',
    },
  ])('tells that the face-down red key was $case', ({ to, line }) => {
    const table = PlayTable.start(rolandsTurn.withSetAsideKeysFaceDown({ faceDown: ['red'] }));

    table.play({ type: 'MoveKey', key: 'red', to });

    expect(lastStepOf(t, table)).toEqual([line]);
  });

  it.each<{ change: FloodChange; line: string }>([
    { change: 'increase', line: 'Study is now partially flooded' },
    { change: 'full', line: 'Study is now fully flooded' },
  ])('tells that the Study’s flood level changed by $change', ({ change, line }) => {
    const table = PlayTable.start(rolandsTurn);

    table.play({ type: 'ChangeFloodLevel', locationId: study, change });

    expect(lastStepOf(t, table)).toEqual([line]);
  });

  it.each([
    { type: 'RecordSupply', line: 'Roland Banks records Mysterious scepter in their supplies' },
    { type: 'CrossOffSupply', line: 'Roland Banks crosses Mysterious scepter off their supplies' },
  ] as const)('tells what Roland does with the mysterious scepter: $line', ({ type, line }) => {
    const mysteriousScepter = supplyId('mysteriousScepter');
    const rolandWithScepter = {
      ...campaignMember('roland', 'Roland Banks', 9, 5),
      supplies: { [mysteriousScepter]: 1 },
    };
    const table = PlayTable.start(
      rolandsTurn.withCampaign(makeCampaignLog({ investigators: [rolandWithScepter] })),
    );

    table.play({ type, investigatorId: roland, supply: mysteriousScepter });

    expect(lastStepOf(t, table)).toEqual([line]);
  });

  it.each([
    { trauma: 'physical', line: 'Roland Banks suffers 1 physical trauma' },
    { trauma: 'mental', line: 'Roland Banks suffers 1 mental trauma' },
  ] as const)('tells that Roland suffers $trauma trauma', ({ trauma, line }) => {
    const team = [campaignMember('roland', 'Roland Banks', 9, 5)];
    const table = PlayTable.start(
      rolandsTurn.withCampaign(makeCampaignLog({ investigators: team })),
    );

    table.play({ type: 'SufferTrauma', investigatorId: roland, trauma });

    expect(lastStepOf(t, table)).toEqual([line]);
  });

  it.each([
    { until: 'round', line: 'Study and Hallway are connected until the end of the round' },
    { until: 'act', line: 'Study and Hallway are connected for the remainder of this act' },
  ] as const)(
    'tells that an effect connected the Study and the Hallway for the $until',
    ({ until, line }) => {
      const table = PlayTable.start(rolandsTurn);

      table.play({ type: 'ConnectUntil', from: study, to: hallway, until });

      expect(lastStepOf(t, table)).toEqual([line]);
    },
  );

  it.each<{ placed: number; delta: number; line: string }>([
    { placed: 0, delta: 2, line: 'Now 2 barriers stand between Study and Hallway' },
    { placed: 2, delta: -1, line: 'Now 1 barrier stands between Study and Hallway' },
    { placed: 1, delta: -1, line: 'No barrier stands between Study and Hallway any more' },
  ])(
    'tells that $delta barriers on $placed changed the path to the Hallway',
    ({ placed, delta, line }) => {
      const table = PlayTable.start(
        placed === 0 ? rolandsTurn : rolandsTurn.withBarriers([study, hallway], placed),
      );

      table.play({ type: 'ChangeBarriers', between: [study, hallway], delta });

      expect(lastStepOf(t, table)).toEqual([line]);
    },
  );

  it('tells that the Time counter was removed', () => {
    const table = PlayTable.start(rolandsTurn);
    table.play({ type: 'ChangeScenarioCounter', name: counterName('Time'), by: 1 });

    table.play({ type: 'RemoveScenarioCounter', name: counterName('Time') });

    expect(lastStepOf(t, table)).toEqual(['Counter Time removed']);
  });

  it('tells that the Cultist deck was shuffled', () => {
    const cultist = scenarioDeckName('cultist');
    const table = PlayTable.start(
      rolandsTurn
        .withCard(instanceId('herman_collins'), blankEnemy('Herman Collins'), scenarioDeck(cultist))
        .withCard(instanceId('ruth_turner'), blankEnemy('Ruth Turner'), scenarioDeck(cultist)),
    );

    table.play(shuffleScenarioDeck(cultist));

    expect(lastStepOf(t, table)).toEqual(['The Cultist deck is shuffled']);
  });

  it('names the Spectral encounter deck it shuffles', () => {
    const spectral = encounterDeckName('spectral');
    const table = PlayTable.start(
      rolandsTurn
        .withSecondEncounterDeck({ name: spectral, trait: trait('Spectral') })
        .withCard(
          instanceId('spectral_mist'),
          blankTreachery('Spectral Mist'),
          namedEncounterDeck(spectral),
        )
        .withCard(
          instanceId('grave_light'),
          blankTreachery('Grave Light'),
          namedEncounterDeck(spectral),
        ),
    );

    table.play(shuffleEncounterDeck(spectral));

    expect(lastStepOf(t, table)).toEqual(['The Spectral encounter deck is shuffled']);
  });

  it('tells an incursion at the Study and the breach it opens in the connecting Hallway', () => {
    const table = PlayTable.start(rolandsTurn.withScenarioTokens(['breach']));

    table.play({ type: 'ResolveIncursion', locationId: study });

    expect(lastStepOf(t, table)).toEqual([
      'An incursion resolves at Study',
      '1 doom on Study',
      '1 breach on Hallway',
    ]);
  });

  it('names the key a random key placement picks, the only one set aside here', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('Study'), { revealed: true })
        .withInvestigator(roland, { name: 'Roland Banks', locationId: study })
        .withSetAsideKeys(['skull']),
    );

    table.play({
      type: 'MoveKey',
      key: { random: 'setAside' },
      to: { kind: 'card', cardId: study },
    });

    expect(lastStepOf(t, table)).toEqual([
      'Skull picked at random',
      'The Skull key is placed on Study',
    ]);
  });

  it('keeps the colour of a face-down key a random placement picked unnamed, also once Roland took it', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('Study'), { revealed: true })
        .withInvestigator(roland, { name: 'Roland Banks', locationId: study })
        .withSetAsideKeysFaceDown({ faceDown: ['red'] }),
    );

    table.play({
      type: 'MoveKey',
      key: { random: 'setAside', faceDown: true },
      to: { kind: 'card', cardId: study },
    });
    table.play({
      type: 'MoveKey',
      key: 'red',
      to: { kind: 'investigator', investigatorId: roland },
    });

    expect(textOf(logOf(t, table).at(-2))).toEqual([
      'Face-down key picked at random',
      'A face-down key is placed on Study',
    ]);
  });

  it('names the only investigator a random pick could pick', () => {
    const table = PlayTable.start(rolandsTurn);

    table.play({ type: 'PickAtRandom', among: { investigators: [roland] } });

    expect(lastStepOf(t, table)).toEqual(['Roland Banks picked at random']);
  });

  it('tells a fight that defeats an enemy', () => {
    const table = PlayTable.start(
      rolandsTurn.withCard(
        instanceId('ghoul'),
        blankEnemy('Ghoul', { damage: 1 }),
        engagedWith(roland),
      ),
    );

    table.fight(byName('Roland Banks'), byName('Ghoul'));

    expect(lastStepOf(t, table)).toEqual([
      'Roland Banks: Combat test (0) passed',
      '1 damage on Ghoul',
      'Ghoul is defeated',
    ]);
  });

  it('marks the end of a turn and the next phase', () => {
    const table = PlayTable.start(rolandsTurn);
    const stepsBefore = logOf(t, table).length;

    table.endTurn(byName('Roland Banks'));
    table.nextPhase();

    const steps = logOf(t, table).slice(stepsBefore);
    expect(steps.map(textOf)).toEqual([["Roland Banks's turn ends"], ['Enemy phase begins']]);
  });

  it('tells an enemy spawning, then moving in and engaging', () => {
    const table = PlayTable.start(
      rolandsTurn
        .withCard(
          instanceId('ghoul'),
          blankEnemy('Ghoul', { keywords: [{ name: 'spawn', detail: 'Hallway' }] }),
          { kind: 'encounterDeck' },
        )
        .withCard(instanceId('next_card'), blankTreachery('Next card'), { kind: 'encounterDeck' }),
    );
    table.drawEncounterCard(byName('Roland Banks'));

    table.moveEnemy(byName('Ghoul'), byName('Study'));

    expect(logOf(t, table).slice(-2).map(textOf)).toEqual([
      ['Roland Banks draws Ghoul', 'Ghoul spawns at Hallway'],
      ['Ghoul moves to Study', 'Ghoul engages Roland Banks'],
    ]);
  });

  it('tells that Yig, set aside, goes into the pursuit area', () => {
    const table = PlayTable.start(
      rolandsTurn.withCard(instanceId('yig'), blankEnemy('Yig'), setAside),
    );

    table.play(move(instanceId('yig'), pursuit));

    expect(lastStepOf(t, table)).toEqual(['Yig goes into the pursuit area']);
  });

  it('tells that The Amalgam, set aside, goes into the depths in a scenario whose pursuit area they are', () => {
    const table = PlayTable.start(
      rolandsTurn
        .withPursuitArea('theDepths')
        .withCard(instanceId('amalgam'), blankEnemy('The Amalgam'), setAside),
    );

    table.play(move(instanceId('amalgam'), pursuit));

    expect(lastStepOf(t, table)).toEqual(['The Amalgam goes into the depths']);
  });

  it('tells that an enemy cannot spawn at a set-aside location, before it is discarded', () => {
    const table = PlayTable.start(
      rolandsTurn
        .withCard(instanceId('attic'), blankLocation('Attic'), setAside)
        .withCard(
          instanceId('flesh_eater'),
          blankEnemy('Flesh-Eater', { keywords: [{ name: 'spawn', detail: 'Attic' }] }),
          { kind: 'encounterDeck' },
        )
        .withCard(instanceId('next_card'), blankTreachery('Next card'), { kind: 'encounterDeck' }),
    );

    table.drawEncounterCard(byName('Roland Banks'));

    expect(lastStepOf(t, table)).toEqual([
      'Roland Banks draws Flesh-Eater',
      'Flesh-Eater attempts to spawn at Attic, which is not in play',
    ]);
  });

  it('gives each step the round and phase it ends in and whose turn it was', () => {
    const table = PlayTable.start(rolandsTurn);
    const stepsBefore = logOf(t, table).length;

    table.takeDamage(byName('Roland Banks'), 2);
    table.endTurn(byName('Roland Banks'));
    table.nextPhase();

    const steps = logOf(t, table).slice(stepsBefore);
    expect(steps.map(({ round, phase, actor }) => ({ round, phase, actor }))).toEqual([
      { round: 1, phase: 'investigation', actor: 'Roland Banks' },
      { round: 1, phase: 'investigation', actor: 'Roland Banks' },
      { round: 1, phase: 'enemy', actor: undefined },
    ]);
  });

  it('names the event and the actor of each line', () => {
    const table = PlayTable.start(rolandsTurn);

    table.moveTo(byName('Roland Banks'), byName('Hallway'));

    const lines = logOf(t, table).at(-1)?.lines ?? [];
    expect(lines.map(({ event, actor, text }) => ({ event, actor, text }))).toEqual([
      { event: 'InvestigatorMoved', actor: 'Roland Banks', text: 'Roland Banks moves to Hallway' },
      { event: 'CardFlipped', text: 'Hallway is revealed' },
      { event: 'TokensChanged', text: '1 clue on Hallway' },
    ]);
  });

  it('names where on the table each line happened', () => {
    const table = PlayTable.start(rolandsTurn);
    const roland = table.board.investigators[0]?.id;
    const hallway = table.board.locations.find(({ name }) => name === 'Hallway')?.id;

    table.moveTo(byName('Roland Banks'), byName('Hallway'));

    expect(
      logOf(t, table)
        .at(-1)
        ?.lines.map(({ text, place }) => ({ text, place })),
    ).toEqual([
      {
        text: 'Roland Banks moves to Hallway',
        place: { kind: 'investigator', investigatorId: roland },
      },
      { text: 'Hallway is revealed', place: { kind: 'card', cardId: hallway } },
      { text: '1 clue on Hallway', place: { kind: 'card', cardId: hallway } },
    ]);
  });

  it('dates each step by when it was stored', () => {
    const table = PlayTable.start(rolandsTurn);
    table.takeDamage(byName('Roland Banks'), 2);
    const damageStep = table.entries.at(-1)?.commandId ?? '';

    const steps = gameLog(t, table.ctx, table.state, {
      entries: table.entries,
      stepTimes: new Map([[damageStep, 1_800_000_000_000]]),
    });

    expect(steps.at(-1)?.timestamp).toBe(1_800_000_000_000);
  });
});

describe('logSections', () => {
  /** A step of `round` and `phase` with one line, `text`. */
  const step = (id: string, round: number, phase: Phase, text: string): LogStep => ({
    id,
    round,
    phase,
    lines: [{ event: 'TokensChanged', text }],
    later: 0,
  });

  it('cuts the steps into rounds and phases, in the order played', () => {
    const doom = step('doom', 2, 'mythos', '1 doom on the agenda');
    const draw = step('draw', 2, 'mythos', 'Roland Banks draws Ghoul');
    const turn = step('turn', 2, 'investigation', "Roland Banks's turn begins");

    expect(logSections([doom, draw, turn])).toEqual([
      { round: 2, phase: 'mythos', steps: [doom, draw] },
      { round: 2, phase: 'investigation', steps: [turn] },
    ]);
  });
});

describe('automaticChanges', () => {
  let t: TFunction;
  beforeAll(async () => {
    t = (await initI18n('en')).t;
  });

  /** Roland Banks in the revealed Study, his turn begun, the agenda What Lurks Below without doom. */
  const rolandsTurn = newGame()
    .withLocation(study, blankLocation('Study'), { revealed: true })
    .withAgenda(instanceId('agenda'), blankAgenda('What Lurks Below', fixed(5)))
    .withInvestigator(roland, { name: 'Roland Banks', locationId: study })
    .withTurnOf(roland);

  /** What the game did by itself in the last step played on `table`, in English. */
  const changesOf = (table: PlayTable) =>
    automaticChanges(t, table.ctx, table.state, table.entries)?.lines.map((line) => line.text);

  it('tells the resources of the upkeep phase, without the phase and round lines or the draw told at the table', () => {
    const table = PlayTable.start(rolandsTurn);
    table.endTurn(byName('Roland Banks'));
    table.nextPhase();

    table.nextPhase();

    expect(table.state.meta.phase).toBe('upkeep');
    expect(changesOf(table)).toEqual(['Roland Banks gains 1 resource']);
  });

  it('tells the doom the mythos phase places on the agenda', () => {
    const table = PlayTable.start(rolandsTurn);
    table.endTurn(byName('Roland Banks'));
    table.nextPhase();
    table.nextPhase();

    table.nextPhase();

    expect(table.state.meta.phase).toBe('mythos');
    expect(changesOf(table)).toEqual(['1 doom on What Lurks Below']);
  });

  it('names the step the changes belong to', () => {
    const table = PlayTable.start(rolandsTurn);
    table.endTurn(byName('Roland Banks'));
    table.nextPhase();

    table.nextPhase();

    expect(automaticChanges(t, table.ctx, table.state, table.entries)?.step).toBe(
      table.entries.at(-1)?.commandId,
    );
  });

  it('leaves out the encounter card the mythos phase draws, which the drawn-cards notice tells', () => {
    const table = PlayTable.start(
      rolandsTurn
        .withCard(instanceId('crypt_chill'), blankTreachery('Crypt Chill'), {
          kind: 'encounterDeck',
        })
        // A second card, so the draw doesn't empty the deck and reshuffle it.
        .withCard(instanceId('next_card'), blankTreachery('Next card'), { kind: 'encounterDeck' }),
    );
    table.endTurn(byName('Roland Banks'));
    table.nextPhase();
    table.nextPhase();

    table.nextPhase();

    expect(changesOf(table)).toEqual(['1 doom on What Lurks Below']);
  });

  it("tells what a card's forced ability did in a step the players took, naming the card", () => {
    const cellar = instanceId('cellar');
    const table = PlayTable.start(
      rolandsTurn
        .withLocation(
          cellar,
          blankLocation('Dooming Cellar', { abilities: [whenRevealed(placeDoomOnAgenda(1))] }),
        )
        .withConnection(study, cellar),
    );

    table.moveTo(byName('Roland Banks'), byName('Dooming Cellar'));

    expect(
      automaticChanges(t, table.ctx, table.state, table.entries)?.lines.map(({ text, cause }) => ({
        text,
        cause,
      })),
    ).toEqual([{ text: '1 doom on What Lurks Below', cause: 'Dooming Cellar' }]);
  });

  it.each([
    [
      'a phase that changes nothing else',
      (table: PlayTable) => {
        table.endTurn(byName('Roland Banks'));
        table.nextPhase();
      },
    ],
    [
      'a step the players took',
      (table: PlayTable) => {
        table.takeDamage(byName('Roland Banks'), 2);
      },
    ],
  ])('has none after %s', (_situation, play) => {
    const table = PlayTable.start(rolandsTurn);

    play(table);

    expect(changesOf(table)).toBeUndefined();
  });
});

describe('changesAsking', () => {
  let t: TFunction;
  beforeAll(async () => {
    t = (await initI18n('en')).t;
  });

  const study = instanceId('study');
  const cellar = instanceId('cellar');
  /**
   * Roland Banks in the revealed Study, at a table that reads each back, the agenda Locked Doors
   * revealing the Cellar as it advances, They Are Coming next.
   */
  const lockedDoorsAhead = newGame()
    .atTable()
    .withLocation(study, blankLocation('Study'), { revealed: true })
    .withLocation(cellar, blankLocation('Cellar'))
    .withInvestigator(investigatorId('roland'), { name: 'Roland Banks', locationId: study })
    .withAgenda(
      instanceId('locked_doors'),
      blankAgenda('Locked Doors', fixed(3), {
        abilities: [whenAdvanced(revealLocation(onlyCopy(cardCode('Cellar'))))],
      }),
    )
    .withAgenda(instanceId('they_are_coming'), blankAgenda('They Are Coming', fixed(5)));
  const lockedDoorsPage = decisionId('reverseSide:locked_doors');

  /** What the game did by itself in the step that asked Locked Doors' page, in English. */
  const changesAskingPage = (table: PlayTable) =>
    changesAsking(t, table.ctx, table.state, table.entries, lockedDoorsPage)?.lines.map(
      (line) => line.text,
    );

  it('tells what the back of Locked Doors did once the players read it and continued', () => {
    const table = PlayTable.start(lockedDoorsAhead);

    table.play({ type: 'Advance', deck: 'agenda' });
    table.answerOnly('reverse side continue');

    expect(changesAskingPage(table)).toEqual(['Cellar is revealed']);
  });

  it('still tells what the back did once the players took a step by hand while the page waits', () => {
    const table = PlayTable.start(lockedDoorsAhead);
    table.play({ type: 'Advance', deck: 'agenda' });
    table.answerOnly('reverse side continue');

    table.play({ type: 'MoveTokens', token: 'clue', amount: 2, from: 'pool', to: { card: study } });

    expect(changesAskingPage(table)).toEqual(['Cellar is revealed']);
  });

  it('tells nothing for a page no step asked', () => {
    const table = PlayTable.start(lockedDoorsAhead);

    expect(changesAskingPage(table)).toBeUndefined();
  });
});

describe('askingOf', () => {
  /** The log entry that asks the question `id`, as a step's events would carry it. */
  const asked = (id: string): LoggedEvent => ({
    commandId: 'command-1',
    event: {
      type: 'DecisionRequested',
      decision: {
        id: decisionId(id),
        kind: 'confirm',
        prompt: 'Resolve the revelation?',
        decider: { kind: 'group' },
        options: [],
      },
    },
  });
  const answeredInBetween: LoggedEvent = {
    commandId: 'command-2',
    event: {
      type: 'DecisionResolved',
      decisionId: decisionId('revelation:grasping_hands'),
      optionId: 'resolve',
    },
  };

  it('tells a question asked again under the same id from its first asking', () => {
    const first = [asked('revelation:grasping_hands')];
    const again = [...first, answeredInBetween, asked('revelation:grasping_hands')];

    expect(askingOf(first, decisionId('revelation:grasping_hands'))).not.toBe(
      askingOf(again, decisionId('revelation:grasping_hands')),
    );
  });

  it('knows no asking of a question the log never requested', () => {
    expect(askingOf([], decisionId('revelation:grasping_hands'))).toBeUndefined();
  });
});
