import { describe, expect, it } from 'vitest';
import {
  beneath,
  blankAct,
  blankAgenda,
  blankAsset,
  blankLocation,
  blankTreachery,
  encounterDeck,
  encounterDeckName,
  encounterDiscard,
  encounterSetCode,
  fixed,
  instanceId,
  investigatorId,
  move,
  namedEncounterDeck,
  namedEncounterDiscard,
  newGame,
  nextToDeck,
  outOfGame,
  playAreaOf,
  PlayTable,
  scenarioDeck,
  scenarioDeckName,
  setAside,
  shuffleIntoEncounterDeck,
  threatAreaOf,
  trait,
  victoryDisplay,
} from '@arkham/engine';
import {
  cardDestinations,
  destinationEffects,
  type CardDestination,
  type DirectDestination,
} from './cardDestinations';

const study = instanceId('study');
const voices = instanceId('dissonant_voices');
const lita = instanceId('lita_chantler');
const weakness = instanceId('lingering_weakness');
const ritual = instanceId('ritual_act');
const midnight = instanceId('midnight_agenda');
const alder = investigatorId('alder');
const bea = investigatorId('bea');
const masks = encounterSetCode('masks');

/**
 * Alder (whose turn it is) and bea in the study, with the ritual act and the midnight agenda.
 * Dissonant Voices of the masks set lies in alder's threat area, lita_chantler of the masks set
 * in bea's play area, and alder's own lingering_weakness in his threat area.
 */
const table = () =>
  PlayTable.start(
    newGame()
      .withLocation(study, blankLocation('study'), { revealed: true })
      .withInvestigator(alder, { locationId: study })
      .withInvestigator(bea, { locationId: study })
      .withAct(ritual, blankAct('ritual_act'))
      .withAgenda(midnight, blankAgenda('midnight_agenda', fixed(3)))
      .withCard(
        voices,
        blankTreachery('dissonant_voices', { encounterCode: masks }),
        threatAreaOf(alder),
      )
      .withCard(lita, blankAsset('lita_chantler', { encounterCode: masks }), playAreaOf(bea))
      .withCard(weakness, blankTreachery('lingering_weakness'), threatAreaOf(alder), {
        owner: alder,
      })
      .withTurnOf(alder),
  );

const deckEnds: CardDestination[] = [
  { to: 'encounterDeck', end: 'top' },
  { to: 'encounterDeck', end: 'bottom' },
  { to: 'encounterDeck', end: 'shuffled' },
];
const displays: CardDestination[] = [
  { to: 'setAside' },
  { to: 'victoryDisplay' },
  { to: 'outOfGame' },
  { to: 'beneath', host: 'act', id: ritual },
  { to: 'beneath', host: 'agenda', id: midnight },
  { to: 'nextToDeck', deck: 'act' },
  { to: 'nextToDeck', deck: 'agenda' },
];

describe('cardDestinations', () => {
  it.each([
    {
      card: 'dissonant_voices in alder’s threat area',
      moved: { id: voices, type: 'treachery', encounterSet: masks },
      destinations: [
        { to: 'discard' },
        { to: 'threatArea', investigator: bea },
        { to: 'location' },
        ...deckEnds,
        ...displays,
      ],
    },
    {
      card: 'dissonant_voices without its encounter set',
      moved: { id: voices, type: 'treachery' },
      destinations: [
        { to: 'discard' },
        { to: 'threatArea', investigator: bea },
        { to: 'location' },
        ...displays,
      ],
    },
    {
      card: 'lita_chantler in bea’s play area',
      moved: { id: lita, type: 'asset', encounterSet: masks },
      destinations: [
        { to: 'discard' },
        { to: 'playArea', investigator: alder },
        ...deckEnds,
        ...displays,
      ],
    },
    {
      card: 'alder’s lingering_weakness',
      moved: { id: weakness, type: 'treachery', owner: alder },
      destinations: [
        { to: 'discard' },
        { to: 'playerDeck' },
        { to: 'threatArea', investigator: bea },
      ],
    },
  ] as const)('lists where $card can go', ({ moved, destinations }) => {
    expect(cardDestinations(table().board, moved)).toEqual(destinations);
  });

  it('offers the top, the bottom of and shuffling into the Cultist deck after the encounter deck', () => {
    const cultist = scenarioDeckName('cultist');
    const board = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withScenarioDecks([cultist])
        .withCard(
          voices,
          blankTreachery('dissonant_voices', { encounterCode: masks }),
          encounterDiscard,
        ),
    ).board;

    expect(
      cardDestinations(board, { id: voices, type: 'treachery', encounterSet: masks }).filter(
        ({ to }) => to === 'encounterDeck' || to === 'scenarioDeck',
      ),
    ).toEqual([
      ...deckEnds,
      { to: 'scenarioDeck', deck: cultist, end: 'top' },
      { to: 'scenarioDeck', deck: cultist, end: 'bottom' },
      { to: 'scenarioDeck', deck: cultist, end: 'shuffled' },
    ]);
  });

  describe('with a Spectral second encounter deck', () => {
    const spectral = encounterDeckName('spectral');
    /** dissonant_voices of the masks set lies in the discard pile `pile`. */
    const boardWithVoicesIn = (pile: typeof encounterDiscard) =>
      PlayTable.start(
        newGame()
          .withSecondEncounterDeck({ name: spectral, trait: trait('Spectral') })
          .withLocation(study, blankLocation('study'), { revealed: true })
          .withCard(voices, blankTreachery('dissonant_voices', { encounterCode: masks }), pile),
      ).board;
    const piles = (board: ReturnType<typeof boardWithVoicesIn>) =>
      cardDestinations(board, { id: voices, type: 'treachery', encounterSet: masks }).filter(
        ({ to }) =>
          to === 'discard' ||
          to === 'secondDiscard' ||
          to === 'encounterDeck' ||
          to === 'secondDeck',
      );

    it('offers the Spectral discard pile and the Spectral deck after the standard ones', () => {
      expect(piles(boardWithVoicesIn(encounterDiscard))).toEqual([
        { to: 'secondDiscard', deck: spectral },
        ...deckEnds,
        { to: 'secondDeck', deck: spectral, end: 'top' },
        { to: 'secondDeck', deck: spectral, end: 'bottom' },
        { to: 'secondDeck', deck: spectral, end: 'shuffled' },
      ]);
    });

    it('offers the standard discard pile but not the Spectral one for a card in the Spectral discard pile', () => {
      expect(piles(boardWithVoicesIn(namedEncounterDiscard(spectral)))).toEqual([
        { to: 'discard' },
        ...deckEnds,
        { to: 'secondDeck', deck: spectral, end: 'top' },
        { to: 'secondDeck', deck: spectral, end: 'bottom' },
        { to: 'secondDeck', deck: spectral, end: 'shuffled' },
      ]);
    });
  });

  it('leaves out the agenda deck for a card already next to it', () => {
    const board = table();
    board.play(move(voices, nextToDeck('agenda')));

    expect(
      cardDestinations(board.board, { id: voices, type: 'treachery', encounterSet: masks }),
    ).not.toContainEqual({ to: 'nextToDeck', deck: 'agenda' });
  });

  it('leaves out the discard for a card already in the discard pile', () => {
    const board = table();
    board.play(move(voices, encounterDiscard));

    expect(
      cardDestinations(board.board, { id: voices, type: 'treachery', encounterSet: masks }),
    ).not.toContainEqual({ to: 'discard' });
  });
});

describe('destinationEffects', () => {
  it.each<{ destination: DirectDestination; effects: unknown[] }>([
    { destination: { to: 'discard' }, effects: [move(voices, encounterDiscard, 'top')] },
    { destination: { to: 'playerDeck' }, effects: [move(voices, encounterDiscard, 'top')] },
    {
      destination: { to: 'encounterDeck', end: 'top' },
      effects: [move(voices, encounterDeck, 'top')],
    },
    {
      destination: { to: 'encounterDeck', end: 'bottom' },
      effects: [move(voices, encounterDeck, 'bottom')],
    },
    {
      destination: { to: 'encounterDeck', end: 'shuffled' },
      effects: shuffleIntoEncounterDeck(voices),
    },
    {
      destination: { to: 'scenarioDeck', deck: scenarioDeckName('cultist'), end: 'shuffled' },
      effects: [move(voices, scenarioDeck(scenarioDeckName('cultist')), 'shuffled')],
    },
    {
      destination: { to: 'secondDiscard', deck: encounterDeckName('spectral') },
      effects: [move(voices, namedEncounterDiscard(encounterDeckName('spectral')), 'top')],
    },
    {
      destination: { to: 'secondDeck', deck: encounterDeckName('spectral'), end: 'shuffled' },
      effects: [move(voices, namedEncounterDeck(encounterDeckName('spectral')), 'shuffled')],
    },
    { destination: { to: 'setAside' }, effects: [move(voices, setAside)] },
    { destination: { to: 'outOfGame' }, effects: [move(voices, outOfGame)] },
    { destination: { to: 'victoryDisplay' }, effects: [move(voices, victoryDisplay)] },
    {
      destination: { to: 'beneath', host: 'act', id: ritual },
      effects: [move(voices, beneath(ritual))],
    },
    {
      destination: { to: 'nextToDeck', deck: 'agenda' },
      effects: [move(voices, nextToDeck('agenda'))],
    },
    {
      destination: { to: 'threatArea', investigator: bea },
      effects: [move(voices, threatAreaOf(bea))],
    },
    {
      destination: { to: 'playArea', investigator: bea },
      effects: [move(voices, playAreaOf(bea))],
    },
  ])('puts dissonant_voices $destination.to with $effects.0.type', ({ destination, effects }) => {
    expect(destinationEffects(voices, destination)).toEqual(effects);
  });
});
