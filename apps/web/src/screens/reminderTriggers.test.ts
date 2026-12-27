import { describe, expect, it } from 'vitest';
import type { CardTrigger } from '@arkham/carddata';
import {
  blankAct,
  blankAgenda,
  blankEnemy,
  blankLocation,
  blankTreachery,
  boardView,
  instanceId,
  investigatorId,
  newGame,
  atLocation,
  threatAreaOf,
  type ReminderHolder,
  type ReminderTrigger,
} from '@arkham/engine';
import { holderKind, offeredMoments, startingTrigger, type HolderKind } from './reminderTriggers';

const alice = investigatorId('alice');
const hall = instanceId('hall');
const ghoul = instanceId('ghoul');
const curse = instanceId('curse');
const agenda = instanceId('agenda');
const act = instanceId('act');

/** Alice in the hall with a ghoul there, a curse in her threat area, an agenda and an act. */
const { state, context } = newGame()
  .withLocation(hall, blankLocation('hall'), { revealed: true })
  .withInvestigator(alice, { locationId: hall })
  .withCard(ghoul, blankEnemy('ghoul'), atLocation(hall))
  .withCard(curse, blankTreachery('curse'), threatAreaOf(alice))
  .withAgenda(agenda, blankAgenda('agenda', null))
  .withAct(act, blankAct('act'))
  .start();

describe('holderKind', () => {
  it.each<{ name: string; holder: ReminderHolder; kind: HolderKind }>([
    { name: 'the table', holder: 'table', kind: 'table' },
    { name: 'alice', holder: { investigator: alice }, kind: 'investigator' },
    { name: 'the curse in alice’s threat area', holder: { card: curse }, kind: 'threatArea' },
    { name: 'the ghoul', holder: { card: ghoul }, kind: 'enemy' },
    { name: 'the hall', holder: { card: hall }, kind: 'location' },
    { name: 'the agenda', holder: { card: agenda }, kind: 'agenda' },
    { name: 'the act', holder: { card: act }, kind: 'act' },
  ])('takes $name for $kind', ({ holder, kind }) => {
    expect(holderKind(boardView(context, state), holder)).toBe(kind);
  });
});

describe('startingTrigger', () => {
  it.each<{ kind: HolderKind; read: CardTrigger | undefined; starts: unknown }>([
    { kind: 'threatArea', read: { on: 'turnEnds' }, starts: { on: 'turnEnds' } },
    { kind: 'enemy', read: { on: 'attacked' }, starts: { on: 'attacked' } },
    {
      kind: 'location',
      read: { on: 'tested', outcome: 'fail', action: 'investigate' },
      starts: { on: 'tested', action: 'investigate', outcome: 'fail' },
    },
    { kind: 'location', read: { on: 'succeeded' }, starts: { on: 'succeeded' } },
    { kind: 'threatArea', read: { on: 'attacked' }, starts: undefined },
    { kind: 'location', read: undefined, starts: undefined },
  ])('starts a reminder on $kind reading $read on $starts', ({ kind, read, starts }) => {
    expect(startingTrigger(kind, read)).toEqual(starts);
  });
});

describe('offeredMoments', () => {
  it.each<{
    kind: HolderKind;
    named: CardTrigger[];
    pills: ReminderTrigger[];
    inMenu: ReminderTrigger | undefined;
  }>([
    { kind: 'enemy', named: [{ on: 'defeated' }], pills: [{ on: 'defeated' }], inMenu: undefined },
    {
      kind: 'threatArea',
      named: [{ on: 'roundEnds' }, { on: 'turnEnds' }],
      pills: [{ on: 'turnEnds' }, { on: 'roundEnds' }],
      inMenu: undefined,
    },
    {
      kind: 'location',
      named: [],
      pills: [
        { on: 'entered' },
        { on: 'tested', action: 'investigate', outcome: 'fail' },
        { on: 'turnEnds' },
      ],
      inMenu: { on: 'tested', action: 'investigate', outcome: 'pass' },
    },
    {
      kind: 'threatArea',
      named: [{ on: 'attacked' }],
      pills: [{ on: 'turnEnds' }, { on: 'roundEnds' }, { on: 'turnBegins' }],
      inMenu: { on: 'phaseEnds', phase: 'enemy' },
    },
  ])(
    'offers $kind naming $named the pills $pills, $inMenu in the menu',
    ({ kind, named, pills, inMenu }) => {
      const offered = offeredMoments(kind, { named });

      expect(offered.pills).toEqual(pills);
      expect(offered.more).toEqual(inMenu === undefined ? [] : expect.arrayContaining([inMenu]));
    },
  );
});

describe('offeredMoments for a scenario', () => {
  it.each<{
    case: string;
    named: CardTrigger[];
    scenario: CardTrigger[];
    pills: ReminderTrigger[];
  }>([
    {
      case: "the scenario's most printed moments first, then the kind's usual ones",
      named: [],
      scenario: [{ on: 'phaseEnds', phase: 'enemy' }, { on: 'explored' }],
      pills: [{ on: 'phaseEnds', phase: 'enemy' }, { on: 'explored' }, { on: 'turnEnds' }],
    },
    {
      case: 'none of the scenario’s moments where the holder hears none of them',
      named: [],
      scenario: [{ on: 'attacked' }],
      pills: [{ on: 'turnEnds' }, { on: 'roundEnds' }, { on: 'turnBegins' }],
    },
    {
      case: 'only the card’s own moments where its words name one',
      named: [{ on: 'roundEnds' }],
      scenario: [{ on: 'phaseEnds', phase: 'enemy' }],
      pills: [{ on: 'roundEnds' }],
    },
  ])('offers a threat area card $case', ({ named, scenario, pills }) => {
    expect(offeredMoments('threatArea', { named, scenario }).pills).toEqual(pills);
  });
});
