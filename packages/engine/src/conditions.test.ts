import { describe, expect, it } from 'vitest';
import {
  actDecksInPlay,
  blankAct,
  direct,
  atLocation,
  blankAgenda,
  blankEnemy,
  blankLocation,
  blankTreachery,
  cardCode,
  duringAgenda,
  atStage,
  ifCondition,
  ifYouHave,
  not,
  eachEnemy,
  eachInvestigator,
  eachInZone,
  eachInPlay,
  placeDoomOn,
  blankAsset,
  ifValue,
  lead,
  playAreaOf,
  setAside,
  startedWithInvestigators,
  statOf,
  tokensOn,
  encounterDeck,
  engagedWith,
  fixed,
  ifThereAre,
  instanceId,
  investigatorId,
  newGame,
  onlyCopy,
  takeHorror,
  trait,
  victoryDisplay,
  whenRevealed,
  campaign,
  resolutionId,
  scenarioId,
  you,
  yourLocation,
  type Command,
  type AbilityCondition,
} from './index';
import { resolveRevelation, stateAfter, tokensOf } from '../test/utils';

const hall = instanceId('hall');
const study = instanceId('study');
const omen = instanceId('omen');
const ghoul = instanceId('ghoul');
const alice = investigatorId('alice');
const bob = investigatorId('bob');
const aliceDraws: Command = { type: 'DrawCard', investigatorId: alice, from: encounterDeck };

describe('a condition on the enemies at your location', () => {
  /** "Revelation – If there is an enemy at your location, take 1 horror." */
  const omenCard = blankTreachery('omen', {
    abilities: [
      ifThereAre(
        eachEnemy({ at: yourLocation() }),
        { min: 1 },
        whenRevealed(direct(takeHorror(1))),
      ),
    ],
  });

  it.each([
    { ghoulIs: 'in the hall with alice', zone: atLocation(hall), horror: 1 },
    { ghoulIs: 'engaged with alice', zone: engagedWith(alice), horror: 1 },
    { ghoulIs: 'in the study', zone: atLocation(study), horror: 0 },
  ])('gives alice $horror horror while the ghoul is $ghoulIs', ({ zone, horror }) => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(study, blankLocation('study'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(ghoul, blankEnemy('ghoul'), zone)
      .withCard(omen, omenCard, encounterDeck)
      .start();

    const after = stateAfter(context, state, aliceDraws, resolveRevelation('omen'));

    expect(tokensOf(after, alice).horror).toBe(horror);
  });
});

describe('conditions combined with anyOf and not', () => {
  const enemyHere: AbilityCondition = {
    kind: 'countOf',
    of: eachEnemy({ at: yourLocation() }),
    min: 1,
  };
  const noClues: AbilityCondition = {
    kind: 'valueOf',
    value: statOf(you(), 'clue'),
    max: 0,
  };

  it.each([
    {
      card: '"If there is no enemy at your location"',
      condition: { kind: 'not', condition: enemyHere } as const,
      ghoulInHall: false,
      clues: 1,
      horror: 1,
    },
    {
      card: '"If there is no enemy at your location"',
      condition: { kind: 'not', condition: enemyHere } as const,
      ghoulInHall: true,
      clues: 1,
      horror: 0,
    },
    {
      card: '"If there is an enemy at your location or you have no clues"',
      condition: { kind: 'anyOf', conditions: [enemyHere, noClues] } as const,
      ghoulInHall: false,
      clues: 0,
      horror: 1,
    },
    {
      card: '"If there is an enemy at your location or you have no clues"',
      condition: { kind: 'anyOf', conditions: [enemyHere, noClues] } as const,
      ghoulInHall: false,
      clues: 1,
      horror: 0,
    },
  ])(
    '$card gives alice $horror horror (ghoul in the hall: $ghoulInHall, clues: $clues)',
    ({ condition, ghoulInHall, clues, horror }) => {
      const omenCard = blankTreachery('omen', {
        abilities: [{ ...whenRevealed(direct(takeHorror(1))), condition }],
      });
      const { context, state } = newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withInvestigator(alice, { locationId: hall, tokens: { clue: clues } })
        .withCard(ghoul, blankEnemy('ghoul'), atLocation(ghoulInHall ? hall : study))
        .withCard(omen, omenCard, encounterDeck)
        .start();

      const after = stateAfter(context, state, aliceDraws, resolveRevelation('omen'));

      expect(tokensOf(after, alice).horror).toBe(horror);
    },
  );
});

describe('a condition on the enemies at one of several locations', () => {
  /** "Revelation – If there is an enemy in the hall or the attic, take 1 horror." */
  const omenCard = blankTreachery('omen', {
    abilities: [
      ifThereAre(
        eachEnemy({ at: [onlyCopy(cardCode('hall')), onlyCopy(cardCode('attic'))] }),
        { min: 1 },
        whenRevealed(direct(takeHorror(1))),
      ),
    ],
  });

  it('counts the ghoul in the hall while the attic is not in play', () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(study, blankLocation('study'), { revealed: true })
      .withInvestigator(alice, { locationId: study })
      .withCard(ghoul, blankEnemy('ghoul'), atLocation(hall))
      .withCard(omen, omenCard, encounterDeck)
      .start();

    const after = stateAfter(context, state, aliceDraws, resolveRevelation('omen'));

    expect(tokensOf(after, alice).horror).toBe(1);
  });
});

describe('a condition on the enemies engaged with you', () => {
  /** "Revelation – If no enemy is engaged with you, take 1 horror." */
  const omenCard = blankTreachery('omen', {
    abilities: [
      ifThereAre(
        eachEnemy({ engagedWith: you() }),
        { max: 0 },
        whenRevealed(direct(takeHorror(1))),
      ),
    ],
  });

  it.each([
    { ghoulIs: 'engaged with alice', zone: engagedWith(alice), horror: 0 },
    { ghoulIs: 'engaged with bob', zone: engagedWith(bob), horror: 1 },
  ])('gives alice $horror horror while the ghoul is $ghoulIs', ({ zone, horror }) => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withInvestigator(bob, { locationId: hall })
      .withCard(ghoul, blankEnemy('ghoul'), zone)
      .withCard(omen, omenCard, encounterDeck)
      .start();

    const after = stateAfter(context, state, aliceDraws, resolveRevelation('omen'));

    expect(tokensOf(after, alice).horror).toBe(horror);
  });
});

describe('a condition on the investigators at a location', () => {
  /** "Revelation – If there are no investigators in the study, take 1 horror." */
  const omenCard = blankTreachery('omen', {
    abilities: [
      ifThereAre(
        eachInvestigator({ at: onlyCopy(cardCode('study')) }),
        { max: 0 },
        whenRevealed(direct(takeHorror(1))),
      ),
    ],
  });

  it.each([
    { bobIn: hall, horror: 1 },
    { bobIn: study, horror: 0 },
  ])('gives alice $horror horror while bob is in the $bobIn', ({ bobIn, horror }) => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(study, blankLocation('study'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withInvestigator(bob, { locationId: bobIn })
      .withCard(omen, omenCard, encounterDeck)
      .start();

    const after = stateAfter(context, state, aliceDraws, resolveRevelation('omen'));

    expect(tokensOf(after, alice).horror).toBe(horror);
  });
});

describe('a condition on the current agenda', () => {
  const firstAgenda = instanceId('first_agenda');
  const secondAgenda = instanceId('second_agenda');
  /** "Revelation – If it is agenda 2, take 1 horror." */
  const omenCard = blankTreachery('omen', {
    abilities: [duringAgenda([cardCode('second_agenda')], whenRevealed(direct(takeHorror(1))))],
  });

  const twoAgendas = newGame()
    .withAgenda(firstAgenda, blankAgenda('first_agenda', fixed(5)))
    .withAgenda(secondAgenda, blankAgenda('second_agenda', fixed(5), { stage: { number: 2 } }))
    .withLocation(hall, blankLocation('hall'), { revealed: true })
    .withInvestigator(alice, { locationId: hall })
    .withCard(omen, omenCard, encounterDeck);

  it('gives alice no horror during the first agenda', () => {
    const { context, state } = twoAgendas.start();

    const after = stateAfter(context, state, aliceDraws, resolveRevelation('omen'));

    expect(tokensOf(after, alice).horror).toBe(0);
  });

  it('gives alice 1 horror once the second agenda is current', () => {
    const { context, state } = twoAgendas.start();
    const advanced = stateAfter(context, state, { type: 'Advance', deck: 'agenda' });

    const after = stateAfter(context, advanced, aliceDraws, resolveRevelation('omen'));

    expect(advanced.agenda.current).toBe(secondAgenda);
    expect(tokensOf(after, alice).horror).toBe(1);
  });
});

describe('a condition on the scenarios the campaign has completed', () => {
  const houseAlwaysWins = scenarioId('the-house-always-wins');
  /** "Revelation – If the players have completed The House Always Wins, take 1 horror." */
  const omenCard = blankTreachery('omen', {
    abilities: [
      ifCondition(
        { kind: 'played', scenario: houseAlwaysWins },
        whenRevealed(direct(takeHorror(1))),
      ),
    ],
  });
  const atTheHall = newGame()
    .withLocation(hall, blankLocation('hall'), { revealed: true })
    .withInvestigator(alice, { locationId: hall })
    .withCard(omen, omenCard, encounterDeck);

  it.each([
    { game: 'a standalone game', builder: atTheHall, horror: 0 },
    {
      game: 'a campaign that has completed The House Always Wins',
      builder: atTheHall.withCampaign({
        ...campaign.createEmptyLog(),
        playedScenarios: [
          { scenarioId: houseAlwaysWins, outcome: { kind: 'resolution', id: resolutionId('R1') } },
        ],
      }),
      horror: 1,
    },
  ])('gives alice $horror horror in $game', ({ builder, horror }) => {
    const { context, state } = builder.start();

    const after = stateAfter(context, state, aliceDraws, resolveRevelation('omen'));

    expect(tokensOf(after, alice).horror).toBe(horror);
  });
});

describe('a condition around an ability that already has one', () => {
  /** "Revelation – If you have no clues and at least 2 horror, take 1 horror." */
  const omenCard = blankTreachery('omen', {
    abilities: [
      ifYouHave(
        'clue',
        { max: 0 },
        ifYouHave('horror', { min: 2 }, whenRevealed(direct(takeHorror(1)))),
      ),
    ],
  });

  it.each([
    { clues: 0, horrorBefore: 2, horror: 3 },
    { clues: 1, horrorBefore: 2, horror: 2 },
    { clues: 0, horrorBefore: 1, horror: 1 },
  ])(
    'leaves alice, with $clues clues and $horrorBefore horror, at $horror horror',
    ({ clues, horrorBefore, horror }) => {
      const { context, state } = newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withInvestigator(alice, {
          locationId: hall,
          tokens: { clue: clues, horror: horrorBefore },
        })
        .withCard(omen, omenCard, encounterDeck)
        .start();

      const after = stateAfter(context, state, aliceDraws, resolveRevelation('omen'));

      expect(tokensOf(after, alice).horror).toBe(horror);
    },
  );
});

describe('a condition on the current agenda’s stage', () => {
  /** "Revelation – If the current agenda is not agenda 1, take 1 horror." */
  const omenCard = blankTreachery('omen', {
    abilities: [ifCondition(not(atStage('agenda', [1])), whenRevealed(direct(takeHorror(1))))],
  });

  it.each([
    { agenda: 'the usual agenda 1', code: 'agenda_1a', stage: 1, horror: 0 },
    { agenda: 'another version of agenda 1', code: 'agenda_1c', stage: 1, horror: 0 },
    { agenda: 'agenda 2', code: 'agenda_2a', stage: 2, horror: 1 },
  ])('gives alice $horror horror during $agenda', ({ code, stage, horror }) => {
    const { context, state } = newGame()
      .withAgenda(instanceId(code), blankAgenda(code, fixed(5), { stage: { number: stage } }))
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(omen, omenCard, encounterDeck)
      .start();

    const after = stateAfter(context, state, aliceDraws, resolveRevelation('omen'));

    expect(tokensOf(after, alice).horror).toBe(horror);
  });
});

describe('a condition on a value every named investigator has', () => {
  /** "Revelation – If each investigator has no clues, take 1 horror." */
  const omenCard = blankTreachery('omen', {
    abilities: [
      {
        window: { on: 'revealed' },
        condition: {
          kind: 'valueOf',
          value: { kind: 'stat', stat: 'clue', who: eachInvestigator() },
          max: 0,
        },
        effects: [direct(takeHorror(1))],
      },
    ],
  });

  it.each([
    { bobClues: 0, horror: 1 },
    { bobClues: 1, horror: 0 },
  ])('gives alice $horror horror while bob holds $bobClues clues', ({ bobClues, horror }) => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withInvestigator(bob, { locationId: hall, tokens: { clue: bobClues } })
      .withCard(omen, omenCard, encounterDeck)
      .start();

    const after = stateAfter(context, state, aliceDraws, resolveRevelation('omen'));

    expect(tokensOf(after, alice).horror).toBe(horror);
  });
});

describe('an effect on each card in the victory display', () => {
  it('shuffles each Cultist from the victory display into the encounter deck', () => {
    const acolyte = instanceId('acolyte');
    const ghoulInDisplay = instanceId('ghoul_in_display');
    /** "Revelation – Shuffle each [[Cultist]] enemy in the victory display into the encounter deck." */
    const omenCard = blankTreachery('omen', {
      abilities: [
        whenRevealed({
          type: 'MoveCard',
          cardId: eachInZone({ kind: 'victoryDisplay' }, { trait: trait('Cultist') }),
          to: { kind: 'encounterDeck' },
        }),
      ],
    });
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(acolyte, blankEnemy('acolyte', { traits: [trait('Cultist')] }), victoryDisplay)
      .withCard(ghoulInDisplay, blankEnemy('ghoul'), victoryDisplay)
      .withCard(omen, omenCard, encounterDeck)
      .start();

    const after = stateAfter(context, state, aliceDraws, resolveRevelation('omen'));

    expect(after.cards[acolyte]?.zone).toEqual(encounterDeck);
    expect(after.cards[ghoulInDisplay]?.zone).toEqual(victoryDisplay);
  });
});

describe('a condition on a named card in play', () => {
  const hunter = instanceId('hunter');
  /** "Revelation – If the hunter is in play, take 1 horror." */
  const omenCard = blankTreachery('omen', {
    abilities: [
      ifThereAre(
        eachInPlay({ code: cardCode('hunter') }),
        { min: 1 },
        whenRevealed(direct(takeHorror(1))),
      ),
    ],
  });

  it.each([
    { hunterIs: 'in the study', zone: atLocation(study), horror: 1 },
    { hunterIs: 'set aside', zone: setAside, horror: 0 },
  ])('gives alice $horror horror while the hunter is $hunterIs', ({ zone, horror }) => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(study, blankLocation('study'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(hunter, blankEnemy('hunter'), zone)
      .withCard(omen, omenCard, encounterDeck)
      .start();

    const after = stateAfter(context, state, aliceDraws, resolveRevelation('omen'));

    expect(tokensOf(after, alice).horror).toBe(horror);
  });
});

describe('a condition on a named card at your location', () => {
  const lita = instanceId('lita');
  /** "Revelation – If Lita is at your location, take 1 horror." */
  const omenCard = blankTreachery('omen', {
    abilities: [
      ifThereAre(
        eachInPlay({ code: cardCode('lita'), at: yourLocation() }),
        { min: 1 },
        whenRevealed(direct(takeHorror(1))),
      ),
    ],
  });

  it.each([
    { litaIs: 'with bob in the hall', bobIn: hall, zone: playAreaOf(bob), horror: 1 },
    { litaIs: 'with bob in the study', bobIn: study, zone: playAreaOf(bob), horror: 0 },
    { litaIs: 'placed in the hall', bobIn: study, zone: atLocation(hall), horror: 1 },
  ])('gives alice in the hall $horror horror while Lita is $litaIs', ({ bobIn, zone, horror }) => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(study, blankLocation('study'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withInvestigator(bob, { locationId: bobIn })
      .withCard(lita, blankAsset('lita'), zone)
      .withCard(omen, omenCard, encounterDeck)
      .start();

    const after = stateAfter(context, state, aliceDraws, resolveRevelation('omen'));

    expect(tokensOf(after, alice).horror).toBe(horror);
  });
});

describe('a condition on a stat of the lead investigator', () => {
  /** "Revelation – If the lead investigator has no clues, take 1 horror." */
  const omenCard = blankTreachery('omen', {
    abilities: [ifValue(statOf(lead(), 'clue'), { max: 0 }, whenRevealed(direct(takeHorror(1))))],
  });

  it.each([
    { aliceClues: 0, horror: 1 },
    { aliceClues: 2, horror: 0 },
  ])(
    'gives bob $horror horror while the lead, alice, holds $aliceClues clues',
    ({ aliceClues, horror }) => {
      const { context, state } = newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withInvestigator(alice, { locationId: hall, tokens: { clue: aliceClues } })
        .withInvestigator(bob, { locationId: hall })
        .withCard(omen, omenCard, encounterDeck)
        .start();

      const after = stateAfter(
        context,
        state,
        { type: 'DrawCard', investigatorId: bob, from: encounterDeck },
        resolveRevelation('omen'),
      );

      expect(state.meta.leadInvestigator).toBe(alice);
      expect(tokensOf(after, bob).horror).toBe(horror);
    },
  );
});

describe('a condition on the tokens on a named card', () => {
  /** "Revelation – If there are no clues on the hall, take 1 horror." */
  const omenCard = blankTreachery('omen', {
    abilities: [
      ifValue(
        tokensOn(onlyCopy(cardCode('hall')), 'clue'),
        { max: 0 },
        whenRevealed(direct(takeHorror(1))),
      ),
    ],
  });

  it.each([
    { hallClues: 0, horror: 1 },
    { hallClues: 2, horror: 0 },
  ])('gives alice $horror horror while the hall has $hallClues clues', ({ hallClues, horror }) => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true, clues: hallClues })
      .withInvestigator(alice, { locationId: hall })
      .withCard(omen, omenCard, encounterDeck)
      .start();

    const after = stateAfter(context, state, aliceDraws, resolveRevelation('omen'));

    expect(tokensOf(after, alice).horror).toBe(horror);
  });
});

describe('a condition on the act decks in play', () => {
  /** "Revelation – If there are only 2 act decks in play, take 1 horror." */
  const omenCard = blankTreachery('omen', {
    abilities: [ifValue(actDecksInPlay(), { min: 2, max: 2 }, whenRevealed(direct(takeHorror(1))))],
  });
  const aliceInTheHall = newGame()
    .withLocation(hall, blankLocation('hall'))
    .withInvestigator(alice, { locationId: hall })
    .withCard(omen, omenCard, encounterDeck);
  /** An act on top of the first act deck (`deck` 1) or of the further deck `deck`. */
  const actOfDeck = (game: typeof aliceInTheHall, deck: 1 | 2 | 3) =>
    game.withAct(
      instanceId(`act_of_deck_${deck}`),
      blankAct(`act_of_deck_${deck}`),
      deck === 1 ? undefined : deck,
    );

  it.each<{ decks: readonly (1 | 2 | 3)[]; horror: number }>([
    { decks: [1], horror: 0 },
    { decks: [1, 2], horror: 1 },
    { decks: [2, 3], horror: 1 },
    { decks: [1, 2, 3], horror: 0 },
  ])(
    'gives alice $horror horror with an act in each of the act decks $decks',
    ({ decks, horror }) => {
      const { context, state } = decks.reduce(actOfDeck, aliceInTheHall).start();

      const after = stateAfter(context, state, aliceDraws, resolveRevelation('omen'));

      expect(tokensOf(after, alice).horror).toBe(horror);
    },
  );
});

describe('an effect on each card in play at your location', () => {
  /** "Revelation – Place 1 doom on each [[Cultist]] at your location." */
  const omenCard = blankTreachery('omen', {
    abilities: [
      whenRevealed(placeDoomOn(eachInPlay({ trait: trait('Cultist'), at: yourLocation() }), 1)),
    ],
  });
  const cultist = blankEnemy('cultist', { traits: [trait('Cultist')] });
  const hallCultist = instanceId('hall_cultist');
  const studyCultist = instanceId('study_cultist');
  const setAsideCultist = instanceId('set_aside_cultist');

  it('places doom only on the Cultist in the hall with alice', () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(study, blankLocation('study'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(hallCultist, cultist, atLocation(hall))
      .withCard(studyCultist, cultist, atLocation(study))
      .withCard(setAsideCultist, cultist, setAside)
      .withCard(omen, omenCard, encounterDeck)
      .start();

    const after = stateAfter(context, state, aliceDraws, resolveRevelation('omen'));

    expect(after.cards[hallCultist]?.tokens.doom).toBe(1);
    expect(after.cards[studyCultist]?.tokens.doom ?? 0).toBe(0);
    expect(after.cards[setAsideCultist]?.tokens.doom ?? 0).toBe(0);
  });
});

describe('a condition on the number of investigators who began the game', () => {
  /** "Revelation – If the game began with 2 investigators, take 1 horror." */
  const omenCard = blankTreachery('omen', {
    abilities: [ifCondition(startedWithInvestigators(2), whenRevealed(direct(takeHorror(1))))],
  });
  const aliceAtTheHall = newGame()
    .withLocation(hall, blankLocation('hall'), { revealed: true })
    .withInvestigator(alice, { locationId: hall })
    .withCard(omen, omenCard, encounterDeck);

  it.each([
    { game: 'alice alone', builder: aliceAtTheHall, horror: 0 },
    {
      game: 'alice and bob',
      builder: aliceAtTheHall.withInvestigator(bob, { locationId: hall }),
      horror: 1,
    },
  ])('gives alice $horror horror in a game of $game', ({ builder, horror }) => {
    const { context, state } = builder.start();

    const after = stateAfter(context, state, aliceDraws, resolveRevelation('omen'));

    expect(tokensOf(after, alice).horror).toBe(horror);
  });

  it('still counts bob once he has resigned', () => {
    const { context, state } = aliceAtTheHall.withInvestigator(bob, { locationId: hall }).start();

    const after = stateAfter(
      context,
      state,
      { type: 'Resign', investigatorId: bob, immediately: true },
      aliceDraws,
      resolveRevelation('omen'),
    );

    expect(tokensOf(after, alice).horror).toBe(1);
  });
});
