import { describe, expect, it } from 'vitest';
import {
  campaign,
  cardDbWith,
  decisionId,
  encounterDeck,
  investigatorCode,
  investigatorId,
  PlayTable,
  type CampaignLog,
  type CardCode,
  type CardPlaceView,
  type Command,
  type GameState,
  type InstanceId,
  type InvestigatorSeat,
  type ScenarioContext,
} from '@arkham/engine';
import {
  cardIn,
  codesIn,
  makeCampaignLog,
  resolutionSummary,
  rolandMember,
  standardInvestigatorCards,
} from '@arkham/engine/test/utils';
import {
  DUNWICH_STORY,
  RETURN_TO_UNDIMENSIONED_AND_UNSEEN_CODES,
  UNDIMENSIONED_AND_UNSEEN_CODES,
  UNDIMENSIONED_AND_UNSEEN_RESOLUTIONS,
  returnToUndimensionedAndUnseen,
  returnToUndimensionedAndUnseenCards,
  undimensionedAndUnseenResolutions,
} from '../index';

const ctx: ScenarioContext = {
  cards: cardDbWith(returnToUndimensionedAndUnseenCards, standardInvestigatorCards),
  scenario: returnToUndimensionedAndUnseen,
};
const codes = RETURN_TO_UNDIMENSIONED_AND_UNSEEN_CODES;
const tank = investigatorId('tank');
const setupKey = 'scenario.undimensionedAndUnseen.setup';

/** The tank alone, as the only seat. */
const tankAlone: InvestigatorSeat[] = [{ id: tank, code: investigatorCode(tank) }];

/** The original Brood of Yog-Sothoth and the four new versions. */
const fiveVersions: readonly CardCode[] = [
  UNDIMENSIONED_AND_UNSEEN_CODES.broodOfYogSothoth,
  codes.chargingBeast,
  codes.swellingDevourer,
  codes.thrashingSpawn,
  codes.amorphousTerror,
];

/** A campaign log that lists `sacrificed` under "Sacrificed to Yog-Sothoth". */
function logWith(sacrificed: string[]): CampaignLog {
  return makeCampaignLog({
    investigators: [{ ...rolandMember, code: investigatorCode(tank), name: 'Tank' }],
    story: { [DUNWICH_STORY.sacrificedToYogSothoth]: { kind: 'list', entries: sacrificed } },
    scenarioIds: [returnToUndimensionedAndUnseen.id],
    position: 0,
  });
}

/** The tank's campaign game of Return to Undimensioned and Unseen, set up with `seed`. */
function started(seed: number, sacrificed: string[] = []): PlayTable {
  const table = PlayTable.setUp(ctx, {
    seed,
    investigators: tankAlone,
    choices: { [`${setupKey}.townsfolk`]: `${setupKey}.calm` },
    campaign: logWith(sacrificed),
  });
  table.answerDecision(decisionId(`setupByHand:${setupKey}.powder`), 'setup by hand done');
  table.answerDecision(decisionId(`setupByHand:${setupKey}.weakness`), 'setup by hand done');
  return table;
}

/** Four names under "Sacrificed to Yog-Sothoth": no Brood in play at the start, 2 set aside. */
const fourSacrificed = [
  'Earl Sawyer',
  'Zebulon Whateley',
  'Dr. Henry Armitage',
  'Dr. Francis Morgan',
];

/** The codes of the Brood in play and set aside. */
function broodsDealt(table: PlayTable): CardCode[] {
  return Object.values(table.state.cards)
    .filter(({ code }) => fiveVersions.includes(code))
    .map(({ code }) => code);
}

/** The id of the only copy of `code`, which must be in the game. */
function idOf(table: PlayTable, code: CardCode): InstanceId {
  const card = Object.values(table.state.cards).find((each) => each.code === code);
  if (card === undefined) throw new Error(`no copy of ${code} in the game`);
  return card.id;
}

/** Where the only copy of `code` is, as the board shows it. */
function placeOfVersion(table: PlayTable, code: CardCode): CardPlaceView {
  return table.board.placeOf(idOf(table, code));
}

/** The agenda advancing, as doom on it reaches its threshold. */
const agendaAdvances: Command = { type: 'Advance', deck: 'agenda' };
/** The current act advancing, as the players advance it by hand. */
const actAdvances: Command = { type: 'Advance', deck: 'act' };

describe('Return to Undimensioned and Unseen setup', () => {
  it('deals 5 different versions of Brood of Yog-Sothoth with none sacrificed: 2 in play, 3 set aside', () => {
    const table = started(1);

    expect(new Set(broodsDealt(table)).size).toBe(5);
    expect(table.board.enemies.map(({ name }) => name)).toEqual([
      'Brood of Yog-Sothoth',
      'Brood of Yog-Sothoth',
    ]);
  });

  it('deals 2 different set-aside versions with four sacrificed', () => {
    const dealt = broodsDealt(started(1, fourSacrificed));

    expect(dealt).toHaveLength(2);
    expect(new Set(dealt).size).toBe(2);
  });

  it('deals the versions at random: seed 1 puts Thrashing Spawn in Cold Spring Glen and Charging Beast in Blasted Heath', () => {
    const table = started(1);

    expect(fiveVersions.map((code) => placeOfVersion(table, code))).toEqual([
      { kind: 'setAside' },
      { kind: 'atLocation', location: 'Blasted Heath' },
      { kind: 'setAside' },
      { kind: 'atLocation', location: 'Cold Spring Glen' },
      { kind: 'setAside' },
    ]);
  });

  it('keeps every Brood out of the encounter deck and shuffles in Imperceptible Creature', () => {
    const deck = codesIn(started(1).state, encounterDeck);

    expect(deck.filter((code) => fiveVersions.some((version) => version === code))).toEqual([]);
    expect(deck.filter((code) => code === codes.imperceptibleCreature)).toHaveLength(2);
  });

  it('builds the encounter deck from Erratic Fear in place of Striking Fear', () => {
    const sets = new Set(
      codesIn(started(1).state, encounterDeck).map((code) => cardIn(ctx.cards, code).encounterCode),
    );

    expect(sets).toContain('erratic_fear');
    expect(sets).not.toContain('striking_fear');
  });

  it('deals every version in some of 8 games', () => {
    const eightDeals = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => broodsDealt(started(seed)));

    expect(
      fiveVersions.filter((code) => eightDeals.every((dealt) => !dealt.includes(code))),
    ).toEqual([]);
  });
});

describe('Return to Undimensioned and Unseen agendas', () => {
  it.each<{ seed: number; spawned: CardCode; stillAside: CardCode }>([
    {
      seed: 1,
      spawned: UNDIMENSIONED_AND_UNSEEN_CODES.broodOfYogSothoth,
      stillAside: codes.amorphousTerror,
    },
    {
      seed: 4,
      spawned: codes.amorphousTerror,
      stillAside: UNDIMENSIONED_AND_UNSEEN_CODES.broodOfYogSothoth,
    },
  ])(
    'spawns a random one of the original and the Amorphous Terror set aside as agenda 1 advances: $spawned with seed $seed',
    ({ seed, spawned, stillAside }) => {
      const table = started(seed, fourSacrificed);
      expect(broodsDealt(table).sort()).toEqual(
        [UNDIMENSIONED_AND_UNSEEN_CODES.broodOfYogSothoth, codes.amorphousTerror].sort(),
      );

      table.play(agendaAdvances);

      expect(placeOfVersion(table, spawned).kind).toBe('atLocation');
      expect(placeOfVersion(table, stillAside)).toEqual({ kind: 'setAside' });
    },
  );

  it("spawns the last set-aside version, the Swelling Devourer, at the tank's Dunwich Village as agenda 2 advances", () => {
    const table = started(2, fourSacrificed);
    table.play(agendaAdvances);
    expect(placeOfVersion(table, codes.swellingDevourer)).toEqual({ kind: 'setAside' });

    table.play(agendaAdvances);

    expect(placeOfVersion(table, codes.swellingDevourer)).toEqual({
      kind: 'atLocation',
      location: 'Dunwich Village',
    });
  });
});

describe('Return to Undimensioned and Unseen act 2', () => {
  it('ends the game with Resolution 2 once the Swelling Devourer and the Thrashing Spawn, the only versions dealt, are defeated', () => {
    const table = started(2, fourSacrificed);
    expect(broodsDealt(table).sort()).toEqual(
      [codes.swellingDevourer, codes.thrashingSpawn].sort(),
    );
    table.play(actAdvances);
    table.play(agendaAdvances);
    table.play(agendaAdvances);
    table.resolveTest('pass', { for: tank });

    table.play({ type: 'DefeatEnemy', enemyId: idOf(table, codes.swellingDevourer) });
    table.play({ type: 'DefeatEnemy', enemyId: idOf(table, codes.thrashingSpawn) });

    expect(table.state.meta.resolution).toBe(UNDIMENSIONED_AND_UNSEEN_RESOLUTIONS.broodEnded);
  });
});

describe('Return to Undimensioned and Unseen resolutions', () => {
  it('counts every version in play or set aside as a Brood that escaped into the wild after Resolution 1', () => {
    const state = started(1).state;
    const ended: GameState = { ...state, meta: { ...state.meta, ended: true } };

    const proposal = campaign.askResolution(
      ctx,
      ended,
      undimensionedAndUnseenResolutions,
      { kind: 'resolution', id: UNDIMENSIONED_AND_UNSEEN_RESOLUTIONS.broodEscaped },
      [],
    );

    expect(resolutionSummary(proposal?.kind === 'changes' ? proposal.changes : [])).toContain(
      `${DUNWICH_STORY.broodEscapedIntoTheWild}: 5`,
    );
  });
});
