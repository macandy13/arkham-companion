import { describe, expect, it } from 'vitest';
import {
  instanceId,
  investigatorId,
  noticeOriginOf,
  noticePlaceOf,
  type Event,
  type NoticePlace,
} from './index';

const ghoul = instanceId('ghoul');
const hall = instanceId('hall');
const cellar = instanceId('cellar');
const agenda = instanceId('agenda');
const alice = investigatorId('alice');

describe('noticePlaceOf', () => {
  it.each<{ name: string; event: Event; place: NoticePlace | undefined }>([
    {
      name: 'doom on a card pins to that card',
      event: { type: 'TokensChanged', token: 'doom', delta: 1, cardId: agenda },
      place: { kind: 'card', cardId: agenda },
    },
    {
      name: 'a resource for an investigator pins to them',
      event: { type: 'TokensChanged', token: 'resource', delta: 1, investigatorId: alice },
      place: { kind: 'investigator', investigatorId: alice },
    },
    {
      name: 'a key spent onto the scenario reference card pins to the scenario',
      event: { type: 'KeyMoved', key: 'red', to: { kind: 'spent' } },
      place: { kind: 'scenario' },
    },
    {
      name: 'an enemy readied pins to the enemy',
      event: { type: 'ExhaustChanged', cardId: ghoul, exhausted: false },
      place: { kind: 'card', cardId: ghoul },
    },
    {
      name: 'an enemy engaging pins to the enemy',
      event: { type: 'EnemyEngaged', enemyId: ghoul, investigatorId: alice },
      place: { kind: 'card', cardId: ghoul },
    },
    {
      name: 'an enemy moving to a location pins to the enemy',
      event: {
        type: 'CardMoved',
        cardId: ghoul,
        from: { kind: 'atLocation', locationId: hall },
        to: { kind: 'atLocation', locationId: cellar },
      },
      place: { kind: 'card', cardId: ghoul },
    },
    {
      name: 'a card going to the victory display pins to the victory display',
      event: {
        type: 'CardMoved',
        cardId: ghoul,
        from: { kind: 'atLocation', locationId: hall },
        to: { kind: 'victoryDisplay' },
      },
      place: { kind: 'zone', zone: { kind: 'victoryDisplay' } },
    },
    {
      name: 'a defeated enemy pins to the pile it went to',
      event: {
        type: 'EnemyDefeated',
        enemyId: ghoul,
        to: { kind: 'encounterDiscard' },
        locationId: hall,
      },
      place: { kind: 'zone', zone: { kind: 'encounterDiscard' } },
    },
    {
      name: 'a card put beneath a location pins to the location',
      event: {
        type: 'CardMoved',
        cardId: ghoul,
        from: { kind: 'setAside' },
        to: { kind: 'beneath', hostId: hall },
      },
      place: { kind: 'card', cardId: hall },
    },
    {
      name: 'the encounter deck shuffled pins to the deck',
      event: {
        type: 'DeckShuffled',
        zone: { kind: 'encounterDeck' },
        order: [],
        rngState: [1, 2, 3, 4],
      },
      place: { kind: 'zone', zone: { kind: 'encounterDeck' } },
    },
    {
      name: 'a chaos token added pins to the chaos bag',
      event: { type: 'ChaosBagChanged', token: 'cultist', change: 'add', lasts: 'scenario' },
      place: { kind: 'chaosBag' },
    },
    {
      name: 'barriers pin between their two locations',
      event: { type: 'BarriersChanged', between: [hall, cellar], from: 0, to: 1 },
      place: { kind: 'between', ids: [hall, cellar] },
    },
    {
      name: 'a line in the campaign log pins to the scenario card',
      event: {
        type: 'CampaignStoryRecorded',
        key: 'ghoul_priest_alive',
        value: { kind: 'flag', value: true },
      },
      place: { kind: 'scenario' },
    },
    {
      name: 'the last agenda used up pins to the agenda deck',
      event: { type: 'CurrentCardChanged', deck: 'agenda' },
      place: { kind: 'zone', zone: { kind: 'agendaDeck' } },
    },
    {
      name: 'a key given to an investigator pins to them',
      event: { type: 'KeyMoved', key: 'red', to: { kind: 'investigator', investigatorId: alice } },
      place: { kind: 'investigator', investigatorId: alice },
    },
    {
      name: 'a drawn card has its own page, so no place',
      event: {
        type: 'EncounterCardDrawn',
        investigatorId: alice,
        cardId: ghoul,
        peril: false,
        surge: false,
      },
      place: undefined,
    },
    {
      name: 'the round ending is no change',
      event: { type: 'RoundEnded', round: 1 },
      place: undefined,
    },
  ])('$name', ({ event, place }) => {
    expect(noticePlaceOf(event)).toEqual(place);
  });
});

describe('noticeOriginOf', () => {
  const dark_cloud = instanceId('dark_cloud');
  it.each<{ name: string; event: Event; origin: NoticePlace | undefined }>([
    {
      name: 'an enemy moving comes from the location it left',
      event: {
        type: 'CardMoved',
        cardId: ghoul,
        from: { kind: 'atLocation', locationId: hall },
        to: { kind: 'atLocation', locationId: cellar },
      },
      origin: { kind: 'card', cardId: hall },
    },
    {
      name: 'a treachery discarded from a threat area comes from its investigator',
      event: {
        type: 'CardMoved',
        cardId: dark_cloud,
        from: { kind: 'threatArea', investigatorId: alice },
        to: { kind: 'encounterDiscard' },
      },
      origin: { kind: 'investigator', investigatorId: alice },
    },
    {
      name: 'a card discarded from the location it was attached to comes from that location',
      event: {
        type: 'CardMoved',
        cardId: dark_cloud,
        from: { kind: 'attachedTo', hostId: hall },
        to: { kind: 'encounterDiscard' },
      },
      origin: { kind: 'card', cardId: hall },
    },
    {
      name: 'a card moving between one investigator’s threat area and play area comes from nowhere else',
      event: {
        type: 'CardMoved',
        cardId: dark_cloud,
        from: { kind: 'threatArea', investigatorId: alice },
        to: { kind: 'playArea', investigatorId: alice },
      },
      origin: undefined,
    },
    {
      name: 'a card put into play from the encounter deck comes from out of sight',
      event: {
        type: 'CardMoved',
        cardId: ghoul,
        from: { kind: 'encounterDeck' },
        to: { kind: 'atLocation', locationId: hall },
      },
      origin: undefined,
    },
    {
      name: 'a defeated enemy comes from the location it was at',
      event: {
        type: 'EnemyDefeated',
        enemyId: ghoul,
        to: { kind: 'victoryDisplay' },
        locationId: hall,
      },
      origin: { kind: 'card', cardId: hall },
    },
    {
      name: 'clues discovered come from their location',
      event: { type: 'CluesDiscovered', investigatorId: alice, locationId: hall, amount: 1 },
      origin: { kind: 'card', cardId: hall },
    },
    {
      name: 'doom placed moves nothing',
      event: { type: 'TokensChanged', token: 'doom', delta: 1, cardId: agenda },
      origin: undefined,
    },
  ])('$name', ({ event, origin }) => {
    expect(noticeOriginOf(event)).toEqual(origin);
  });
});
