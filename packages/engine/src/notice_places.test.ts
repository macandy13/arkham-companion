import { describe, expect, it } from 'vitest';
import { instanceId, investigatorId, noticePlaceOf, type Event, type NoticePlace } from './index';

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
