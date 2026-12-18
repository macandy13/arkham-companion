import { describe, expect, it } from 'vitest';
import {
  cardDbWith,
  encounterDeck,
  investigatorId,
  mapId,
  PlayTable,
  zoneKey,
  type CampaignLog,
  type InstanceId,
  type ScenarioContext,
} from '@arkham/engine';
import {
  investigatorSeats,
  makeCampaignLog,
  rolandMember,
  standardInvestigatorCards,
} from '@arkham/engine/test/utils';
import { ZEALOT_STORY } from '../night_of_the_zealot/story';
import { DEVOURER_BELOW_CODES } from '../the_devourer_below/cards';
import { rolandBanks, zealotInvestigatorCards } from '../investigators';
import { RETURN_TO_THE_DEVOURER_BELOW_CODES, returnToTheDevourerBelowCards } from './cards';
import { returnToTheDevourerBelow } from './scenario';

const ctx: ScenarioContext = {
  cards: cardDbWith(returnToTheDevourerBelowCards, [
    ...standardInvestigatorCards,
    ...zealotInvestigatorCards,
  ]),
  scenario: returnToTheDevourerBelow,
};
const returnTo = RETURN_TO_THE_DEVOURER_BELOW_CODES;
const core = DEVOURER_BELOW_CODES;

/** One investigator at a table shuffled with `seed`. */
function soloTable(seed: number): PlayTable {
  return PlayTable.setUp(ctx, { investigators: investigatorSeats(1), seed });
}

describe('Return to the Devourer Below setup', () => {
  it('picks the 4 Woods of seed 8 from all 10: three new ones and Old House', () => {
    const table = soloTable(8);
    const woods = table.state.order[zoneKey({ kind: 'location', mapId: mapId('woods') })] ?? [];

    expect(woods.map((id) => table.state.cards[id]?.code)).toEqual([
      core.mainPath,
      returnTo.arkhamWoodsCorpseRiddenClearing,
      core.arkhamWoodsOldHouse,
      returnTo.arkhamWoodsLakeside,
      returnTo.arkhamWoodsWoodenBridge,
    ]);
  });

  it('connects Corpse-Ridden Clearing and Wooden Bridge once revealed, Lakeside without Great Willow only to the Main Path', () => {
    const table = soloTable(8);
    const idOf = (code: string) =>
      Object.values(table.state.cards).find((card) => card.code === code)!.id;
    const codesNextTo = (id: InstanceId) =>
      table.board.connectedTo(id).map((to) => table.state.cards[to]?.code);
    const newWoods = [
      returnTo.arkhamWoodsCorpseRiddenClearing,
      returnTo.arkhamWoodsLakeside,
      returnTo.arkhamWoodsWoodenBridge,
    ].map(idOf);
    for (const locationId of newWoods) table.play({ type: 'RevealLocation', locationId });

    expect(
      Object.fromEntries(newWoods.map((id) => [table.state.cards[id]?.code, codesNextTo(id)])),
    ).toEqual({
      [returnTo.arkhamWoodsCorpseRiddenClearing]: [core.mainPath, returnTo.arkhamWoodsWoodenBridge],
      [returnTo.arkhamWoodsLakeside]: [core.mainPath],
      [returnTo.arkhamWoodsWoodenBridge]: [core.mainPath, returnTo.arkhamWoodsCorpseRiddenClearing],
    });
  });

  it("builds the encounter deck with Ghouls of Umôrdhoth, the Devourer's Cult and Umôrdhoth's Hunger, not their Core Set sets", () => {
    const deck = soloTable(1).board.namesIn(encounterDeck);

    expect(deck).toEqual(
      expect.arrayContaining([
        'Grave-Eater',
        'Acolyte of Umôrdhoth',
        'Chill from Below',
        'Disciple of the Devourer',
        'Corpse-Taker',
        "Umôrdhoth's Hunger",
      ]),
    );
    for (const absent of ['Ghoul Minion', 'Ravenous Ghoul', 'Acolyte', 'Wizard of the Order']) {
      expect(deck).not.toContain(absent);
    }
  });
});

describe('Return to the Devourer Below setup in the campaign', () => {
  it('sets aside Jeremiah Pierce and Narôgath when The Midnight Masks recorded them as got away', () => {
    const story: CampaignLog['story'] = {
      [ZEALOT_STORY.cultistsWhoGotAway]: {
        kind: 'list',
        entries: ['Jeremiah Pierce', 'Narôgath', 'Peter Warren'],
      },
    };
    const table = PlayTable.setUp(ctx, {
      seed: 1,
      investigators: [{ id: investigatorId('roland'), code: rolandBanks.code }],
      campaign: makeCampaignLog({
        investigators: [rolandMember],
        story,
        scenarioIds: [returnToTheDevourerBelow.id],
        position: 0,
      }),
    });

    expect(table.board.namesIn({ kind: 'setAside' }).sort()).toEqual([
      'Jeremiah Pierce',
      'Narôgath',
      'Peter Warren',
      'Ritual Site',
      'Umôrdhoth',
    ]);
  });
});
