import { describe, expect, it } from 'vitest';
import {
  atLocation,
  blankEnemy,
  blankLocation,
  cardDbFrom,
  dealDamageTo,
  engagedWith,
  fixed,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
} from '@arkham/engine';
import { cardIn, logCarrying, randomHandDiscards } from '@arkham/engine/test/utils';
import { FORGOTTEN_AGE_SUPPLIES } from '../the_forgotten_age/supplies';
import {
  RETURN_TO_THE_FORGOTTEN_AGE_CODES,
  returnToTheForgottenAgeEncounterCardDefs,
} from './encounter_sets';

const rainforestCards = cardDbFrom(returnToTheForgottenAgeEncounterCardDefs);
const alice = investigatorId('alice');
const bob = investigatorId('bob');
const carol = investigatorId('carol');
const camp = instanceId('camp');

describe('Waterfall', () => {
  const waterfall = instanceId('waterfall');
  const { rope } = FORGOTTEN_AGE_SUPPLIES;

  /** Alice on her turn and bob at the Waterfall, carol at the camp. */
  const atTheWaterfall = () =>
    newGame()
      .withLocation(
        waterfall,
        cardIn(rainforestCards, RETURN_TO_THE_FORGOTTEN_AGE_CODES.waterfall),
        {
          revealed: true,
        },
      )
      .withLocation(camp, blankLocation('Camp'), { revealed: true })
      .withInvestigator(alice, { locationId: waterfall })
      .withInvestigator(bob, { locationId: waterfall })
      .withInvestigator(carol, { locationId: camp })
      .withTurnOf(alice);

  it.each([
    { who: 'alice, who investigates,', supplies: { alice: [rope], bob: [], carol: [] }, shroud: 1 },
    { who: 'bob beside her', supplies: { alice: [], bob: [rope], carol: [] }, shroud: 1 },
    { who: 'only carol at the camp', supplies: { alice: [], bob: [], carol: [rope] }, shroud: 4 },
  ])('is investigated by alice at shroud $shroud when $who has rope', ({ supplies, shroud }) => {
    const table = PlayTable.start(atTheWaterfall().withCampaign(logCarrying(supplies)));

    table.investigate(alice, { result: 'open' });

    expect(table.state.pending).toMatchObject([{ skillTest: { difficulty: shroud } }]);
  });

  it('keeps its shroud of 4 on the table though alice there has rope', () => {
    const table = PlayTable.start(
      atTheWaterfall().withCampaign(logCarrying({ alice: [rope], bob: [], carol: [] })),
    );

    expect(table.board.location(waterfall)).toMatchObject({ shroud: 4 });
  });

  it('is investigated at shroud 4 in a standalone game that doesn’t know who has rope', () => {
    const table = PlayTable.start(atTheWaterfall());

    table.investigate(alice, { result: 'open' });

    expect(table.state.pending).toMatchObject([{ skillTest: { difficulty: 4 } }]);
  });

  it('has alice, not bob, discard 1 card at random after her investigation failed', () => {
    const table = PlayTable.start(atTheWaterfall());

    table.investigate(alice, { result: 'fail' });

    expect(randomHandDiscards(table.events, alice)).toBe(1);
    expect(randomHandDiscards(table.events)).toBe(1);
  });

  it('has alice discard nothing after her investigation passed', () => {
    const table = PlayTable.start(atTheWaterfall());

    table.investigate(alice);

    expect(randomHandDiscards(table.events)).toBe(0);
  });
});

describe('Cloud Forest', () => {
  const forest = instanceId('forest');
  const ghoul = instanceId('ghoul');
  const { torches } = FORGOTTEN_AGE_SUPPLIES;

  /** Alice on her turn at Cloud Forest, bob at the camp. */
  const atCloudForest = () =>
    newGame()
      .withLocation(
        forest,
        cardIn(rainforestCards, RETURN_TO_THE_FORGOTTEN_AGE_CODES.cloudForest),
        {
          revealed: true,
        },
      )
      .withLocation(camp, blankLocation('Camp'), { revealed: true })
      .withInvestigator(alice, { locationId: forest })
      .withInvestigator(bob, { locationId: camp })
      .withTurnOf(alice);
  const threeHealthGhoul = blankEnemy('ghoul', { health: fixed(3) });
  const onlyBobHasTorches = logCarrying({ alice: [], bob: [torches] });

  it('cancels the damage of alice’s passed fight when only bob, elsewhere, has torches', () => {
    const table = PlayTable.start(
      atCloudForest()
        .withCard(ghoul, threeHealthGhoul, engagedWith(alice))
        .withCampaign(onlyBobHasTorches),
    );

    table.fight(alice, ghoul);

    expect(table.state.cards[ghoul]?.tokens.damage ?? 0).toBe(0);
  });

  it.each([
    { where: 'at Cloud Forest, where nobody has torches', zone: atLocation(forest), damage: 0 },
    { where: 'at the camp with bob and his torches', zone: atLocation(camp), damage: 2 },
  ])('deals a ghoul $where $damage of an effect’s 2 damage', ({ zone, damage }) => {
    const table = PlayTable.start(
      atCloudForest().withCard(ghoul, threeHealthGhoul, zone).withCampaign(onlyBobHasTorches),
    );

    table.play(dealDamageTo(ghoul, 2));

    expect(table.state.cards[ghoul]?.tokens.damage ?? 0).toBe(damage);
  });

  it('lets a ghoul there take the 2 damage once alice there has torches', () => {
    const table = PlayTable.start(
      atCloudForest()
        .withCard(ghoul, threeHealthGhoul, atLocation(forest))
        .withCampaign(logCarrying({ alice: [torches], bob: [] })),
    );

    table.play(dealDamageTo(ghoul, 2));

    expect(table.state.cards[ghoul]?.tokens.damage).toBe(2);
  });

  it('lets a ghoul there take the 2 damage in a standalone game that doesn’t know who has torches', () => {
    const table = PlayTable.start(
      atCloudForest().withCard(ghoul, threeHealthGhoul, atLocation(forest)),
    );

    table.play(dealDamageTo(ghoul, 2));

    expect(table.state.cards[ghoul]?.tokens.damage).toBe(2);
  });
});
