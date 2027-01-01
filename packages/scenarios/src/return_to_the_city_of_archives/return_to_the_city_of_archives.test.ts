import { describe, expect, it } from 'vitest';
import {
  atLocation,
  campaign,
  cardDbWith,
  emptyState,
  execute,
  instanceId,
  investigatorId,
  PlayTable,
  PRINTED_HAND_SIZE,
  scenario,
  type CardCode,
  type Command,
  type GameState,
  type SkillTestResult,
  type ScenarioContext,
} from '@arkham/engine';
import {
  answer,
  codesIn,
  makeCampaignLog,
  namesIn,
  pendingIds,
  rememberFact,
  rolandMember,
  daisyMember,
  stateAfter,
  deferredCommands,
} from '@arkham/engine/test/utils';
import {
  CITY_OF_ARCHIVES_CODES,
  CITY_OF_ARCHIVES_RESOLUTIONS,
  FORGOTTEN_AGE_STORY,
  PNAKOTUS,
  CITY_OF_ARCHIVES_TASKS,
  RETURN_TO_THE_CITY_OF_ARCHIVES_CODES,
  RETURN_TO_THE_CITY_OF_ARCHIVES_TASKS,
  returnToTheCityOfArchives,
  returnToTheCityOfArchivesCards,
  returnToTheCityOfArchivesResolutions,
} from '../index';
import { daisyWalker, rolandBanks, zealotInvestigatorCards } from '../investigators';
import { cardCell } from '../the_city_of_archives/cards';

const ctx: ScenarioContext = {
  cards: cardDbWith(returnToTheCityOfArchivesCards, zealotInvestigatorCards),
  scenario: returnToTheCityOfArchives,
};
const original = CITY_OF_ARCHIVES_CODES;
const codes = RETURN_TO_THE_CITY_OF_ARCHIVES_CODES;
const story = FORGOTTEN_AGE_STORY;
const investigators = [
  { id: investigatorId('roland'), code: rolandBanks.code },
  { id: investigatorId('daisy'), code: daisyWalker.code },
];
const setupKey = 'scenario.theCityOfArchives.setup';
const pnakotus = { kind: 'location', mapId: PNAKOTUS } as const;
const southernCorridors = instanceId(`${codes.southernCorridors}#1`);
const cyclopeanVaults = instanceId(`${codes.cyclopeanVaults}#1`);
const alienConservatory = instanceId(`${codes.alienConservatory}#1`);
const roland = investigatorId('roland');
const daisy = investigatorId('daisy');
const tasks = { ...CITY_OF_ARCHIVES_TASKS, ...RETURN_TO_THE_CITY_OF_ARCHIVES_TASKS };

/**
 * Roland's and Daisy's campaign game once its setup has run, the players having resisted; `seed`
 * decides what the game picks at random.
 */
function started(seed = 1): GameState {
  const setup = scenario.compileSetup(ctx, {
    seed,
    investigators,
    campaign: makeCampaignLog({
      investigators: [rolandMember, daisyMember],
      scenarioIds: [returnToTheCityOfArchives.id],
    }),
    choices: { [`${setupKey}.captivity`]: `${setupKey}.resist` },
  });
  return stateAfter(
    ctx,
    execute(ctx, emptyState(), setup).state,
    ...(setup.byHand ?? []).map((key) => answer(`setupByHand:${key}`, 'done')),
  );
}

describe('Return to The City of Archives setup', () => {
  it('puts the four Halls of Pnakotus into play, the Southern Corridors below the gap between the Western and Eastern ones', () => {
    const state = started();

    expect(namesIn(ctx.cards, state, pnakotus).sort()).toEqual([
      'Halls of Pnakotus',
      'Halls of Pnakotus',
      'Halls of Pnakotus',
      'Halls of Pnakotus',
      'Interview Room',
      'Interview Room',
      'Interview Room',
    ]);
    expect(state.board.maps[PNAKOTUS]?.layout[southernCorridors]).toEqual(cardCell(1, 3));
  });

  it('sets aside Cyclopean Vaults and the Alien Conservatory with the other five locations, The Custodian and the four Out of Body Experience weaknesses', () => {
    expect(namesIn(ctx.cards, started(), { kind: 'setAside' }).sort()).toEqual([
      'Alien Conservatory',
      'Cyclopean Vaults',
      'Deconstruction Room',
      'Great Library',
      'Laboratory of the Great Race',
      'Out of Body Experience',
      'Out of Body Experience',
      'Out of Body Experience',
      'Out of Body Experience',
      'The Custodian',
      'Towers of Pnakotus',
      'Yithian Orrery',
    ]);
  });

  it('shuffles the two Captive Subjects into the encounter deck, but none of the new locations', () => {
    const deck = namesIn(ctx.cards, started(), { kind: 'encounterDeck' });

    expect(deck.filter((name) => name === 'Captive Subjects')).toHaveLength(2);
    expect(deck).not.toContain('Cyclopean Vaults');
    expect(deck).not.toContain('Alien Conservatory');
    expect(deck).not.toContain('Halls of Pnakotus');
  });

  it('replaces act 2, Restricted Access, with Unrestricted Access', () => {
    expect(codesIn(started(), { kind: 'actDeck' })).toEqual([
      original.exploringPnakotus,
      codes.unrestrictedAccess,
      original.repossession,
    ]);
  });
});

describe('Return to The City of Archives act 1', () => {
  it('puts Cyclopean Vaults and the Alien Conservatory into play beside the Southern Corridors with the others', () => {
    const state = stateAfter(ctx, started(), { type: 'Advance', deck: 'act' });
    const layout = state.board.maps[PNAKOTUS]?.layout;

    expect(new Set(codesIn(state, { kind: 'setAside' }))).toEqual(
      new Set([original.outOfBodyExperience]),
    );
    expect(layout?.[cyclopeanVaults]).toEqual(cardCell(1, 4));
    expect(layout?.[alienConservatory]).toEqual(cardCell(2, 3));
  });

  it('puts The Custodian into play at one of the seven new locations at random: the Deconstruction Room with seed 1', () => {
    const state = stateAfter(ctx, started(1), { type: 'Advance', deck: 'act' });

    expect(state.cards[instanceId(`${original.theCustodian}#1`)]?.zone).toEqual({
      kind: 'atLocation',
      locationId: instanceId(`${original.deconstructionRoom}#1`),
    });
  });
});

describe('Return to The City of Archives resolutions', () => {
  it('asks how many of act 2’s eight tasks were completed, 8 to 3, for Resolution 1', () => {
    const state = started();
    const ended: GameState = { ...state, meta: { ...state.meta, ended: true } };

    const proposal = campaign.proposeResolution(ctx, ended, returnToTheCityOfArchivesResolutions, {
      kind: 'resolution',
      id: CITY_OF_ARCHIVES_RESOLUTIONS.backToTheFuture,
    });

    expect(proposal?.find((change) => change.kind === 'choice')).toEqual({
      kind: 'choice',
      options: [8, 7, 6, 5, 4, 3].map((value) => ({
        type: 'RecordStory',
        key: story.tasksCompleted,
        value: { kind: 'count', value },
      })),
    });
  });
});

/**
 * Roland's turn at `location` under act 2, Unrestricted Access: act 1 advanced, which put the
 * set-aside locations into play, and Roland placed there by hand. Daisy stays in the Interview
 * Room.
 */
function rolandsTurnAt(location: typeof cyclopeanVaults): PlayTable {
  const setup = scenario.compileSetup(ctx, {
    seed: 1,
    investigators,
    campaign: makeCampaignLog({
      investigators: [rolandMember, daisyMember],
      scenarioIds: [returnToTheCityOfArchives.id],
    }),
    choices: { [`${setupKey}.captivity`]: `${setupKey}.resist` },
  });
  const table = PlayTable.from(ctx, setup);
  for (const key of setup.byHand ?? []) table.play(answer(`setupByHand:${key}`, 'done'));
  table.play({ type: 'Advance', deck: 'act' });
  table.play({
    type: 'MoveInvestigator',
    investigatorId: roland,
    to: location,
    ignoreConnections: true,
  });
  table.nextPhase();
  table.startTurn(roland);
  return table;
}

/** The translation keys the table remembers, in the order they were added. */
const remembered = (table: PlayTable) =>
  (table.state.meta.reminders ?? []).map(({ on, text }) => ({ on, text }));

/** Cyclopean Vaults' second action, "Remember that you 'read about Earth.'" */
const READ_ABOUT_EARTH = 1;

describe('Return to The City of Archives Cyclopean Vaults, Roland on his turn there', () => {
  it('remembers that he “read about Earth” for an action', () => {
    const table = rolandsTurnAt(cyclopeanVaults);
    const actionsBefore = table.board.investigator(roland).actions;

    table.useCardAction(roland, cyclopeanVaults, READ_ABOUT_EARTH);

    expect(remembered(table)).toEqual([{ on: 'table', text: tasks.readAboutEarth }]);
    expect(table.board.investigator(roland).actions).toBe(actionsBefore - 1);
  });

  it.each<{ does: string; action: number; cost: number; told: object }>([
    {
      does: 'discard each non-weakness card in his hand',
      action: 0,
      cost: 1,
      told: { type: 'DiscardEachNonWeakness', investigatorId: roland },
    },
    {
      does: 'draw until he has 5 cards in hand',
      action: 2,
      cost: 2,
      told: { type: 'DrawHandUpTo', investigatorId: roland, cards: 5 },
    },
  ])('tells Roland to $does, for $cost of his actions', ({ action, cost, told }) => {
    const table = rolandsTurnAt(cyclopeanVaults);
    const actionsBefore = table.board.investigator(roland).actions;

    table.useCardAction(roland, cyclopeanVaults, action);

    expect(deferredCommands(table.events)).toMatchObject([told]);
    expect(remembered(table)).toEqual([]);
    expect(table.board.investigator(roland).actions).toBe(actionsBefore - cost);
  });
});

describe('Return to The City of Archives Alien Conservatory, Roland on his turn there', () => {
  type Specimen = { tests: SkillTestResult[]; asked: string[]; outcome: string; noted: string[] };
  it.each<Specimen>([
    {
      tests: ['pass', 'pass', 'pass'],
      asked: ['willpower 1', 'agility 2', 'intellect 3'],
      outcome: 'remembers that he “saw a familiar specimen”',
      noted: [tasks.sawAFamiliarSpecimen],
    },
    {
      tests: ['pass', 'pass', 'fail'],
      asked: ['willpower 1', 'agility 2', 'intellect 3'],
      outcome: 'remembers nothing',
      noted: [],
    },
    {
      tests: ['pass', 'fail'],
      asked: ['willpower 1', 'agility 2'],
      outcome: 'remembers nothing',
      noted: [],
    },
    { tests: ['fail'], asked: ['willpower 1'], outcome: 'remembers nothing', noted: [] },
  ])('$outcome after its tests $asked end $tests', ({ tests, asked, noted }) => {
    const table = rolandsTurnAt(alienConservatory);
    const tested: string[] = [];

    table.useCardAction(roland, alienConservatory);
    for (const result of tests) {
      const test = table.state.pending[0]?.skillTest;
      tested.push(`${test?.skill} ${test?.difficulty}`);
      table.resolveTest(result);
    }

    expect(tested).toEqual(asked);
    expect(table.state.pending).toEqual([]);
    expect(remembered(table).map(({ text }) => text)).toEqual(noted);
  });

  it('has a hand size 2 smaller for Roland there, 6, while Daisy outside keeps 8', () => {
    const table = rolandsTurnAt(alienConservatory);

    expect({
      roland: table.board.investigator(roland).handSize ?? PRINTED_HAND_SIZE,
      daisy: table.board.investigator(daisy).handSize ?? PRINTED_HAND_SIZE,
    }).toEqual({ roland: 6, daisy: 8 });
  });
});

describe('Return to The City of Archives Captive Subjects, in the Alien Conservatory on Roland’s turn elsewhere', () => {
  const captiveSubjects = instanceId(`${codes.captiveSubjects}#1`);

  type Hunts = { noted: string; facts: string[]; keywords: string[] };
  it.each<Hunts>([
    { noted: 'nothing', facts: [], keywords: ['aloof'] },
    { noted: 'that one read about Earth', facts: [tasks.readAboutEarth], keywords: ['hunter'] },
    {
      noted: 'that one saw a familiar specimen',
      facts: [tasks.sawAFamiliarSpecimen],
      keywords: ['hunter'],
    },
    {
      noted: 'the process found, a task of the Keeper of the Great Library',
      facts: [tasks.foundTheProcess],
      keywords: ['aloof'],
    },
  ])('are $keywords while the table remembers $noted', ({ facts, keywords }) => {
    const table = rolandsTurnAt(cyclopeanVaults);
    table.play({
      type: 'MoveCard',
      cardId: captiveSubjects,
      to: { kind: 'atLocation', locationId: alienConservatory },
    });

    for (const fact of facts) table.play(rememberFact(fact));

    expect(
      table.board
        .enemyStats(captiveSubjects)
        .keywords.map(({ name }) => name)
        .filter((name) => name === 'aloof' || name === 'hunter'),
    ).toEqual(keywords);
  });
});

describe('Return to The City of Archives Arrival Chamber, as Daisy’s turn begins there', () => {
  const arrivalChamber = instanceId(`${original.arrivalChamber}#1`);

  it.each<{ enemy: string; code: CardCode; asked: readonly string[] }>([
    {
      enemy: 'a Scientist of Yith',
      code: original.scientistOfYith,
      asked: [`reaction:${arrivalChamber}:0`],
    },
    { enemy: 'Captive Subjects, no Yithian', code: codes.captiveSubjects, asked: [] },
  ])('asks her $asked with $enemy there', ({ code, asked }) => {
    const table = rolandsTurnAt(cyclopeanVaults);
    table.endTurn(roland);
    table.play({
      type: 'MoveInvestigator',
      investigatorId: daisy,
      to: arrivalChamber,
      ignoreConnections: true,
    });
    table.play({
      type: 'MoveCard',
      cardId: instanceId(`${code}#1`),
      to: atLocation(arrivalChamber),
    });

    table.startTurn(daisy);

    expect(pendingIds(table.state)).toEqual(asked);
  });
});

describe('Return to The City of Archives act 2, Unrestricted Access: three of the seven tasks and The Custodian', () => {
  const rolandTakesTheCustodian: Command = {
    type: 'MoveCard',
    cardId: instanceId(`${original.theCustodian}#1`),
    to: { kind: 'playArea', investigatorId: roland },
  };
  const currentAct = (table: PlayTable) => table.state.cards[table.state.act.current!]?.code;

  type Counted = { done: string; steps: Command[]; act: string; current: string };
  it.each<Counted>([
    {
      done: 'the two new tasks',
      steps: [rememberFact(tasks.readAboutEarth), rememberFact(tasks.sawAFamiliarSpecimen)],
      act: 'act 2, Unrestricted Access',
      current: codes.unrestrictedAccess,
    },
    {
      done: 'the two new tasks and one of the first five',
      steps: [
        rememberFact(tasks.readAboutEarth),
        rememberFact(tasks.sawAFamiliarSpecimen),
        rememberFact(tasks.dissectedAnOrgan),
      ],
      act: 'act 3, Repossession',
      current: original.repossession,
    },
    {
      done: 'three of the first five tasks',
      steps: [
        rememberFact(tasks.foundTheProcess),
        rememberFact(tasks.dissectedAnOrgan),
        rememberFact(tasks.activatedTheDevice),
      ],
      act: 'act 3, Repossession',
      current: original.repossession,
    },
    {
      done: 'a new task, Roland taking control of The Custodian and another new task',
      steps: [
        rememberFact(tasks.readAboutEarth),
        rolandTakesTheCustodian,
        rememberFact(tasks.sawAFamiliarSpecimen),
      ],
      act: 'act 3, Repossession',
      current: original.repossession,
    },
  ])('has $act current after $done', ({ steps, current }) => {
    const table = rolandsTurnAt(cyclopeanVaults);

    for (const step of steps) table.play(step);

    expect(currentAct(table)).toBe(current);
  });

  it('advances to act 3 as Roland reads about Earth in Cyclopean Vaults, the third task', () => {
    const table = rolandsTurnAt(cyclopeanVaults);
    table.play(rememberFact(tasks.foundTheProcess));
    table.play(rememberFact(tasks.sawAFamiliarSpecimen));

    table.useCardAction(roland, cyclopeanVaults, READ_ABOUT_EARTH);

    expect(currentAct(table)).toBe(original.repossession);
  });
});

describe('Return to The City of Archives Halls of Pnakotus, Roland on his turn in the Southern Corridors', () => {
  it('offers him the Northern, Eastern and Western Corridors to move to for a card from his hand', () => {
    const table = rolandsTurnAt(southernCorridors);

    table.useCardAction(roland, southernCorridors);

    expect(
      table.state.pending[0]?.options
        .map(({ id }) => id)
        .sort((one, other) => one.localeCompare(other)),
    ).toEqual([
      instanceId(`${original.northernCorridors}#1`),
      instanceId(`${original.easternCorridors}#1`),
      instanceId(`${original.westernCorridors}#1`),
    ]);
  });
});
