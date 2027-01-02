import { describe, expect, it } from 'vitest';
import {
  enemyAttacks,
  whenEnemiesAttack,
  currentCard,
  resetStageDeck,
  direct,
  investigatorNearestTo,
  enemyValueOf,
  plusDifficultyPer,
  tokensOn,
  tokensItCarried,
  cluesJustDiscovered,
  randomCards,
  timesValueOf,
  timesTheLeastOf,
  eachInZone,
  encounterDeck,
  encounterDiscard,
  ifThereAre,
  move,
  outOfGame,
  resolutionId,
  atEndOfPhase,
  forItsController,
  whenPhaseBegins,
  atEndOfEachTurn,
  atEndOfRound,
  whenRoundEnds,
  healEnemy,
  gainSurge,
  ifYouHave,
  searchAndDraw,
  searchAndDrawCopies,
  reaction,
  gainResources,
  anInvestigator,
  anyInvestigator,
  whoeverResolvesIt,
  advanceActByYou,
  heal,
  thisLocation,
  lead,
  drawCard,
  self,
  thatCard,
  setAsideCopy,
  locationOf,
  shuffleEncounterDeck,
  readyCard,
  atEndOfTurn,
  advanceAct,
  afterAttacking,
  afterDealingAttackDamage,
  whenAttacking,
  whenTheAgendaAdvances,
  afterDiscoveringClues,
  afterEngaging,
  ifCondition,
  afterEntering,
  afterYouEnter,
  afterYouMove,
  afterEvaded,
  becomeActAndAgenda,
  nextAgendaBecomesActAndAgenda,
  afterRevealing,
  afterRevealingAt,
  afterTokensPlacedHere,
  placeAdditionalDoomOn,
  afterYouMoveBetweenThisAnd,
  amountForEach,
  afterTest,
  afterSucceedingHere,
  afterYouSucceed,
  afterYouFail,
  afterEnemyDefeatedHere,
  afterYouDefeatOrEvadeHere,
  afterDrawingThis,
  afterYouDraw,
  drawEachCopyFrom,
  afterNthTokenPlaced,
  afterTheLastClueIsDiscovered,
  thisIsReady,
  anyLocation,
  type GridCell,
  type ResolveDecision,
  atLocation,
  attachedTo,
  blankAct,
  boardView,
  blankAgenda,
  blankAsset,
  blankPlayerAsset,
  blankEnemy,
  blankLocation,
  blankTreachery,
  cardCode,
  checkInvariants,
  decisionId,
  describeDecision,
  defeatEachInvestigator,
  killInvestigator,
  discardEachEnemy,
  discardSelf,
  disengageFromEachEnemy,
  engageReadyEnemies,
  eachEnemy,
  yourLocation,
  eachInPlay,
  thereAre,
  playAreaOf,
  forEachEnemy,
  forEachInvestigator,
  eachInvestigator,
  engagedWith,
  duringAct,
  defeatEnemy,
  advanceAgenda,
  endScenario,
  execute,
  fixed,
  instanceId,
  investigatorId,
  itsLocation,
  leadDecides,
  locationWith,
  mapId,
  neighbours,
  MAX_TRIGGERED_COMMANDS,
  moveEnemyTowards,
  attachTo,
  farthestEnemy,
  locationFarthestFromAllInvestigators,
  enemyFarthestFromAllInvestigators,
  enemyWithHighest,
  pursuit,
  host,
  nearestToIt,
  newGame,
  PlayTable,
  setAside,
  shuffleEncounterDiscard,
  drawDiscardingUntil,
  onlyCopy,
  parleyAction,
  drawTopEncounterCards,
  changeDrawer,
  perInvestigator,
  nearestEnemy,
  placeDoomOn,
  placeCluesOnSelfUpTo,
  placeDoomOnAgenda,
  placeDoomOnSelf,
  afterAnEnemyHereLeavesPlay,
  putLocationIntoPlay,
  putMapIntoPlay,
  revealLocation,
  skillTest,
  forEachPoint,
  discardEncounterTop,
  byMargin,
  spawnEnemyAt,
  spawnEnemyEngagedWith,
  spendClues,
  moveTo,
  putIntoThreatArea,
  placeYourClues,
  takeDamage,
  takeDamageAndHorror,
  takeHorror,
  gainClues,
  threatAreaOf,
  trait,
  victoryDisplay,
  scenarioDeck,
  explorationDeck,
  loseClues,
  whenAdvanced,
  whenDefeated,
  whenEnemyDefeated,
  whenAnInvestigatorEnters,
  whenEachInvestigatorIsAt,
  whenEachUndefeatedInvestigatorResigned,
  whenVictoryDisplayHolds,
  whenTokensOnSelf,
  whenTokensOn,
  whenRevealed,
  whenEntersPlay,
  forEachCard,
  placeResourcesOnSelf,
  placeTokens,
  removeTokens,
  whenTurnBegins,
  you,
  youMustEither,
  atLeast,
  statOf,
  zoneKey,
  type AbilityEffect,
  type AddMapStep,
  type CardStats,
  type ChaosToken,
  type Command,
  type InstanceId,
  type InvestigatorId,
  type SkillName,
  type ResolutionId,
  type Zone,
  placeCluesOn,
  moveTokens,
  flipCluesToDoom,
  whenInvestigatedWithoutSucceedingBy,
  type SkillTestResult,
  aLocation,
  onChosen,
  randomCard,
} from './index';
import { agendaThresholdDecision } from './doom';
import { requireInvestigator } from './investigators';
import {
  answer,
  cancelRevelation,
  idsIn,
  pendingIds,
  rejectionFrom,
  resolveRevelation,
  runFrom,
  cluesAndDoomOn,
  stateAfter,
  tokensOf,
} from '../test/utils';
import { cardsInZone } from './lookup';
import { heldTokens } from './tokens';
import { dealDamageTo } from './abilities/dsl';
import type { Quantity } from './abilities/types';

const hall = instanceId('hall');
const cellar = instanceId('cellar');
const attic = instanceId('attic');
const agenda1 = instanceId('agenda1');
const agenda2 = instanceId('agenda2');
const act1 = instanceId('act1');
const act2 = instanceId('act2');
const alice = investigatorId('alice');

/** The first agenda advances at 3 doom, the second at 5. */
const firstAgendaCard = blankAgenda('first_agenda', fixed(3));
const secondAgendaCard = blankAgenda('second_agenda', fixed(5), { stage: { number: 2 } });
const firstActCard = blankAct('first_act');
const secondActCard = blankAct('second_act', { stage: { number: 2 } });
/** The cellar has clues, so revealing it places them (a `TokensChanged` after its `CardFlipped`). */
const cellarCard = blankLocation('cellar', { clues: perInvestigator(2) });
const ghoulCard = blankEnemy('ghoul');

describe('trigger bus', () => {
  it('fires no forced effects for the setup: a location set up revealed', () => {
    const doomingHall = blankLocation('dooming_hall', {
      abilities: [whenRevealed(placeDoomOnAgenda(1))],
    });
    const { state } = newGame()
      .withAgenda(agenda1, firstAgendaCard)
      .withLocation(hall, doomingHall, { revealed: true })
      .start();

    expect(state.cards[hall]?.faceUp).toBe(true);
    expect(state.cards[agenda1]?.tokens.doom).toBeUndefined();
  });

  it('runs the reverse side of the advancing agenda before the next one becomes current', () => {
    const revealingAgenda = blankAgenda('revealing_agenda', fixed(3), {
      abilities: [whenAdvanced(revealLocation(onlyCopy(cardCode('cellar'))))],
    });
    const { context: ctx, state: started } = newGame()
      .withAgenda(agenda1, revealingAgenda)
      .withAgenda(agenda2, secondAgendaCard)
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(cellar, cellarCard)
      .withInvestigator(alice, { locationId: hall })
      .start();

    const { events, state } = execute(ctx, started, { type: 'Advance', deck: 'agenda' });

    expect(events.map((event) => event.type)).toEqual([
      'CardFlipped',
      'AgendaAdvanced',
      'CardFlipped',
      'TokensChanged',
      'CardMoved',
      'CurrentCardChanged',
    ]);
    expect(state.agenda.current).toBe(agenda2);
    expect(state.cards[cellar]?.faceUp).toBe(true);
  });

  describe('the reverse side of the last agenda', () => {
    /** "(→R2)" on the back of the last agenda, after the first one. */
    const endingAgenda = blankAgenda('ending_agenda', fixed(5), {
      stage: { number: 2 },
      abilities: [whenAdvanced(endScenario(resolutionId('R2')))],
    });
    const lastAgendaTable = newGame()
      .withAgenda(agenda1, firstAgendaCard)
      .withAgenda(agenda2, endingAgenda);

    it('ends the scenario with its resolution', () => {
      const { context: ctx, state: started } = lastAgendaTable.start();
      const lastAgenda = stateAfter(ctx, started, { type: 'Advance', deck: 'agenda' });

      const { events, state } = execute(ctx, lastAgenda, { type: 'Advance', deck: 'agenda' });

      expect(events.map((event) => event.type).slice(-3)).toEqual([
        'ScenarioEnded',
        'CardMoved',
        'CurrentCardChanged',
      ]);
      expect(state.meta.resolution).toBe('R2');
      expect(state.agenda.current).toBeUndefined();
    });

    it('wins over the fallback resolution', () => {
      const { context: ctx, state: started } = lastAgendaTable.start();
      const lastAgenda = stateAfter(ctx, started, { type: 'Advance', deck: 'agenda' });

      const { events, state } = execute(ctx, lastAgenda, {
        type: 'Advance',
        deck: 'agenda',
        resolution: resolutionId('R1'),
      });

      expect(events.filter((event) => event.type === 'ScenarioEnded')).toEqual([
        { type: 'ScenarioEnded', resolution: resolutionId('R2') },
      ]);
      expect(state.meta.resolution).toBe('R2');
    });
  });

  describe('revealed abilities', () => {
    /**
     * The cellar's revealed ability places 1 doom on the agenda and deals 1
     * horror to whoever the window names; dooming_agenda has the same doom
     * ability. Alice stands next to the unrevealed cellar.
     */
    const doomingCellar = blankLocation('dooming_cellar', {
      abilities: [whenRevealed(placeDoomOnAgenda(1), direct(takeHorror(1)))],
    });
    const doomingAgenda = blankAgenda('dooming_agenda', fixed(3), {
      abilities: [whenRevealed(placeDoomOnAgenda(1))],
    });
    const revealTable = newGame()
      .withAgenda(instanceId('dooming_agenda'), doomingAgenda)
      .withAgenda(instanceId('second_agenda'), secondAgendaCard)
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(cellar, doomingCellar)
      .withConnection(hall, cellar)
      .withInvestigator(alice, { locationId: hall });

    it('runs the abilities of a card turned face up by a card effect, naming no investigator', () => {
      const { context, state: started } = revealTable.start();

      const { state } = execute(context, started, { type: 'RevealLocation', locationId: cellar });

      expect(state.cards[instanceId('dooming_agenda')]?.tokens.doom).toBe(1);
      expect(tokensOf(state, alice).horror).toBe(0);
    });

    it('places doom on the card itself when the ability names it', () => {
      const cursedCellar = blankLocation('cursed_cellar', {
        abilities: [whenRevealed(placeDoomOnSelf(1))],
      });
      const { context, state: started } = newGame()
        .withAgenda(instanceId('second_agenda'), secondAgendaCard)
        .withLocation(cellar, cursedCellar)
        .start();

      const { state } = execute(context, started, { type: 'RevealLocation', locationId: cellar });

      expect(state.cards[cellar]?.tokens.doom).toBe(1);
      expect(state.cards[instanceId('second_agenda')]?.tokens.doom).toBeUndefined();
    });

    it('resolves them within the move that revealed the location, naming the investigator who entered', () => {
      const { context, state: started } = revealTable.start();

      const { state } = execute(context, started, {
        type: 'MoveInvestigator',
        investigatorId: alice,
        to: cellar,
      });

      expect(state.cards[instanceId('dooming_agenda')]?.tokens.doom).toBe(1);
      expect(tokensOf(state, alice).horror).toBe(1);
      expect(checkInvariants(state)).toEqual([]);
    });

    it('drops an effect whose nested reference names nobody', () => {
      const clingingCellar = blankLocation('clinging_cellar', {
        abilities: [whenRevealed(move(self(), threatAreaOf(you())))],
      });
      const { context, state: started } = newGame()
        .withLocation(cellar, clingingCellar)
        .withInvestigator(alice)
        .start();

      const { state } = execute(context, started, { type: 'RevealLocation', locationId: cellar });

      expect(state.cards[cellar]?.zone.kind).toBe('location');
    });

    it('does not run them when a card is turned face down', () => {
      const { context, state: started } = revealTable.start();

      const { events } = execute(context, started, { type: 'Advance', deck: 'agenda' });

      // The flipped agenda leaves the game afterwards, so only the events show whether it placed doom.
      expect(events.filter((e) => e.type === 'TokensChanged' && e.delta > 0)).toEqual([]);
    });
  });

  describe('a reverse side that is act and agenda at once', () => {
    const devourer = instanceId('devourer');
    const elder = instanceId('elder');
    /**
     * "Replace the current act and agenda with this card" on its reverse side, whose objective is
     * "If the elder is defeated, (→R2)" (agenda 3 of The Devourer Below).
     */
    const devourerCard = blankAgenda('devourer', fixed(3), {
      abilities: [
        whenAdvanced(becomeActAndAgenda()),
        whenEnemyDefeated(cardCode('elder'), endScenario(resolutionId('R2'))),
      ],
    });
    /** The devourer as the only agenda, both acts still to come, the elder in the hall. */
    const devourerTable = newGame()
      .withAgenda(devourer, devourerCard)
      .withAct(act1, firstActCard)
      .withAct(act2, secondActCard)
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(elder, blankEnemy('elder', { keywords: [{ name: 'aloof' }] }), atLocation(hall));

    it('replaces the act and stays as both, face down, without ending the scenario', () => {
      const { context, state: started } = devourerTable.start();

      const state = stateAfter(context, started, { type: 'Advance', deck: 'agenda' });

      expect(state.agenda.current).toBe(devourer);
      expect(state.act.current).toBe(devourer);
      expect(state.cards[devourer]?.faceUp).toBe(false);
      expect(state.cards[act1]?.zone).toEqual({ kind: 'outOfGame' });
      expect(state.cards[act2]?.zone).toEqual({ kind: 'outOfGame' });
      expect(state.meta.ended).toBeUndefined();
    });

    it('fulfils its objective once, as one card', () => {
      const { context, state: started } = devourerTable.start();
      const merged = stateAfter(context, started, { type: 'Advance', deck: 'agenda' });

      const { state, events } = execute(context, merged, { type: 'DefeatEnemy', enemyId: elder });

      expect(events.filter((event) => event.type === 'ScenarioEnded')).toEqual([
        { type: 'ScenarioEnded', resolution: resolutionId('R2') },
      ]);
      expect(state.meta.resolution).toBe('R2');
    });

    it('asks for no advance by doom, as its reverse side prints no threshold', () => {
      const { context, state: started } = devourerTable.start();
      const merged = stateAfter(context, started, { type: 'Advance', deck: 'agenda' });

      const state = stateAfter(context, merged, placeDoomOnAgenda(3));

      expect(agendaThresholdDecision(context, state)).toEqual([]);
    });
  });

  describe('an objective on the act of a second act deck', () => {
    const elder = instanceId('elder');

    it('ends the scenario when the elder its objective names is defeated', () => {
      const { context, state } = newGame()
        .withAct(act1, blankAct('first_act'))
        .withAct(
          instanceId('second_deck_act'),
          blankAct('second_deck_act', {
            abilities: [whenEnemyDefeated(cardCode('elder'), endScenario(resolutionId('R1')))],
          }),
          2,
        )
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withCard(elder, blankEnemy('elder'), atLocation(hall))
        .start();

      const defeated = stateAfter(context, state, { type: 'DefeatEnemy', enemyId: elder });

      expect(defeated.meta.resolution).toBe(resolutionId('R1'));
    });
  });

  describe('a reverse side that makes the next agenda act and agenda', () => {
    const ritual = instanceId('ritual');
    const brethren = instanceId('brethren');
    /** "Special agenda 3a replaces the current act and agenda" (Queen of Ash, agenda 2b). */
    const ritualCard = blankAgenda('ritual', fixed(3), {
      abilities: [whenAdvanced(nextAgendaBecomesActAndAgenda())],
    });
    /** The ritual with the brethren after it, and both acts still to come. */
    const ritualTable = newGame()
      .withAgenda(ritual, ritualCard)
      .withAgenda(brethren, blankAgenda('brethren', fixed(4), { stage: { number: 3 } }))
      .withAct(act1, firstActCard)
      .withAct(act2, secondActCard);

    it('puts the ritual and the acts out of the game and makes the brethren act and agenda', () => {
      const { context, state: started } = ritualTable.start();

      const state = stateAfter(context, started, { type: 'Advance', deck: 'agenda' });

      expect(state.agenda.current).toBe(brethren);
      expect(state.act.current).toBe(brethren);
      expect(state.cards[brethren]?.faceUp).toBe(true);
      expect(state.cards[ritual]?.zone).toEqual({ kind: 'outOfGame' });
      expect(state.cards[act1]?.zone).toEqual({ kind: 'outOfGame' });
      expect(state.cards[act2]?.zone).toEqual({ kind: 'outOfGame' });
    });

    it('is rejected while no agenda follows', () => {
      const { context, state } = newGame().withAgenda(ritual, ritualCard).start();

      expect(rejectionFrom(context, state, { type: 'BecomeActAndAgenda', next: true })).toEqual({
        code: 'noNextAgenda',
      });
    });
  });

  describe('abilities after entering a location', () => {
    const bob = investigatorId('bob');
    const attic = instanceId('attic');
    /** The attic deals 1 horror to whoever enters it. */
    const atticCard = blankLocation('attic', { abilities: [afterEntering(direct(takeHorror(1)))] });
    /** Alice in the hall, bob already in the revealed attic next to it. */
    const atticTable = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(attic, atticCard, { revealed: true })
      .withConnection(hall, attic)
      .withInvestigator(alice, { locationId: hall })
      .withInvestigator(bob, { locationId: attic });

    it.each<{ name: string; move: Command }>([
      {
        name: 'moving there',
        move: { type: 'MoveInvestigator', investigatorId: alice, to: attic },
      },
      {
        name: 'being moved there by an effect',
        move: {
          type: 'MoveInvestigator',
          investigatorId: alice,
          to: attic,
          ignoreConnections: true,
        },
      },
    ])('deals the horror to alice for $name, not to bob who was there', ({ move }) => {
      const { context, state: started } = atticTable.start();

      const { state } = execute(context, started, move);

      expect(tokensOf(state, alice).horror).toBe(1);
      expect(tokensOf(state, bob).horror).toBe(0);
    });

    it('fires when the move reveals the location too', () => {
      const { context, state: started } = newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withLocation(attic, atticCard)
        .withConnection(hall, attic)
        .withInvestigator(alice, { locationId: hall })
        .start();

      const { state } = execute(context, started, {
        type: 'MoveInvestigator',
        investigatorId: alice,
        to: attic,
      });

      expect(tokensOf(state, alice).horror).toBe(1);
    });

    it('opens no window for an investigator who starts there', () => {
      const { state } = atticTable.start();

      expect(tokensOf(state, bob).horror).toBe(0);
      expect(state.pending).toEqual([]);
    });

    it('opens no window for an investigator without a location placed there', () => {
      const { context, state: started } = newGame()
        .withLocation(attic, atticCard, { revealed: true })
        .withInvestigator(alice)
        .start();

      const { state } = execute(context, started, {
        type: 'MoveInvestigator',
        investigatorId: alice,
        to: attic,
      });

      expect(requireInvestigator(state, alice)).toMatchObject({ locationId: attic });
      expect(tokensOf(state, alice).horror).toBe(0);
    });
  });

  describe('turn-end and round-end abilities', () => {
    const endTurnOfAlice: Command = { type: 'EndTurn', investigatorId: alice };
    /** From alice's turn, `endTurnOfAlice` and two of these end round 1 (the enemy and upkeep phases). */
    const nextPhase: Command = { type: 'NextPhase' };
    const hauntingDread = instanceId('haunting_dread');
    /** A threat-area treachery: at the end of its holder's turn, willpower (3); a fail deals 1 horror. */
    const hauntingDreadCard = blankTreachery('haunting_dread', {
      abilities: [atEndOfTurn(skillTest('willpower', 3, { onFail: [direct(takeHorror(1))] }))],
    });

    it.each([
      { result: 'pass', horror: 0 },
      { result: 'fail', horror: 1 },
    ])(
      '$result: the test outcome acts on the investigator whose turn ended',
      ({ result, horror }) => {
        const { context, state } = newGame()
          .withLocation(hall, blankLocation('hall'), { revealed: true })
          .withInvestigator(alice, { locationId: hall })
          .withCard(hauntingDread, hauntingDreadCard, threatAreaOf(alice))
          .withTurnOf(alice)
          .start();

        const after = stateAfter(
          context,
          state,
          { type: 'EndTurn', investigatorId: alice },
          answer('test:haunting_dread', result),
        );

        expect(tokensOf(after, alice).horror).toBe(horror);
        expect(after.cards[hauntingDread]?.zone).toEqual(threatAreaOf(alice));
      },
    );

    it('opens no turn-end window for a card outside the threat area', () => {
      const { context, state } = newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withCard(hauntingDread, hauntingDreadCard, atLocation(hall))
        .withTurnOf(alice)
        .start();

      const after = stateAfter(context, state, { type: 'EndTurn', investigatorId: alice });

      expect(after.pending).toEqual([]);
    });

    describe('“when the round ends” on the storm and “at the end of the round” on the clock', () => {
      const storm = instanceId('storm');
      const clock = instanceId('clock');
      /** "When the round ends: Discard Storm." */
      const stormCard = blankTreachery('storm', {
        name: 'Storm',
        abilities: [whenRoundEnds(discardSelf())],
      });
      /** "At the end of the round, if no Storm is in play: Place 1 doom on Clock." */
      const clockCard = blankTreachery('clock', {
        abilities: [
          ifThereAre(eachInPlay({ name: 'Storm' }), { max: 0 }, atEndOfRound(placeDoomOnSelf(1))),
        ],
      });

      it('discards the storm before the clock, which was in play first, looks for one', () => {
        const { context, state } = newGame()
          .withLocation(hall, blankLocation('hall'), { revealed: true })
          .withInvestigator(alice, { locationId: hall })
          .withCard(clock, clockCard, atLocation(hall))
          .withCard(storm, stormCard, atLocation(hall))
          .withTurnOf(alice)
          .start();

        const after = stateAfter(context, state, endTurnOfAlice, nextPhase, nextPhase);

        expect(after.cards[storm]?.zone).toEqual({ kind: 'encounterDiscard' });
        expect(after.cards[clock]?.tokens.doom).toBe(1);
      });
    });

    it('discards a card in play at the end of the round, with its tokens', () => {
      const fadingOmen = blankTreachery('fading_omen', {
        abilities: [atEndOfRound(discardSelf())],
      });
      const { context, state } = newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withCard(instanceId('fading_omen'), fadingOmen, atLocation(hall), { tokens: { doom: 1 } })
        .withTurnOf(alice)
        .start();

      const after = stateAfter(context, state, endTurnOfAlice, nextPhase, nextPhase);

      expect(after.cards[instanceId('fading_omen')]).toMatchObject({
        zone: { kind: 'encounterDiscard' },
        tokens: {},
      });
    });

    it.each([
      { cellar: 'revealed', revealed: true, clues: 4 },
      { cellar: 'unrevealed', revealed: false, clues: undefined },
    ])(
      'tops up the $cellar cellar to 4 clues at the end of the round only once revealed',
      ({ revealed, clues }) => {
        /** "At the end of the round: add clues to it until it has 4 clues on it." */
        const fillingCellar = blankLocation('filling_cellar', {
          abilities: [atEndOfRound(placeCluesOnSelfUpTo(fixed(4)))],
        });
        const { context, state } = newGame()
          .withLocation(hall, blankLocation('hall'), { revealed: true })
          .withLocation(cellar, fillingCellar, { revealed })
          .withInvestigator(alice, { locationId: hall })
          .withTurnOf(alice)
          .start();

        const after = stateAfter(context, state, endTurnOfAlice, nextPhase, nextPhase);

        expect(after.cards[cellar]?.tokens.clue).toBe(clues);
      },
    );

    it('gives doom at the end of the round to the empty copy of a location that names itself while empty, and none to the copy alice stands in', () => {
      /** "At the end of the round: If there are no investigators in this location, place 1 doom on it." */
      const driftingIsle = blankLocation('drifting_isle', {
        abilities: [
          atEndOfRound(
            onChosen(
              randomCard(eachInPlay({ itself: true, investigators: { max: 0 } })),
              placeDoomOn(thatCard(), 1),
            ),
          ),
        ],
      });
      const { context, state } = newGame()
        .withLocation(instanceId('isle_with_alice'), driftingIsle, { revealed: true })
        .withLocation(instanceId('empty_isle'), driftingIsle, { revealed: true })
        .withInvestigator(alice, { locationId: instanceId('isle_with_alice') })
        .withTurnOf(alice)
        .start();

      const after = stateAfter(context, state, endTurnOfAlice, nextPhase, nextPhase);

      expect([
        after.cards[instanceId('isle_with_alice')]?.tokens.doom,
        after.cards[instanceId('empty_isle')]?.tokens.doom,
      ]).toEqual([undefined, 1]);
    });

    it('drops a test at the end of the round, which names no investigator', () => {
      const testingOmen = blankTreachery('testing_omen', {
        abilities: [atEndOfRound(skillTest('willpower', 3, { onFail: [direct(takeHorror(1))] }))],
      });
      const { context, state } = newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withCard(instanceId('testing_omen'), testingOmen, atLocation(hall))
        .withTurnOf(alice)
        .start();

      const after = stateAfter(context, state, endTurnOfAlice, nextPhase, nextPhase);

      expect(after.meta.round).toBe(1);
      expect(after.pending).toEqual([]);
    });
  });

  describe('turn-start and phase-end abilities', () => {
    const nextPhase: Command = { type: 'NextPhase' };
    const omen = instanceId('omen');

    it.each([
      { zone: threatAreaOf(alice), where: 'in her threat area', horror: 1 },
      { zone: atLocation(hall), where: 'at her location', horror: 0 },
    ])('deals 1 horror when alice starts her turn with the card $where', ({ zone, horror }) => {
      const gnawingDread = blankTreachery('gnawing_dread', {
        abilities: [whenTurnBegins(direct(takeHorror(1)))],
      });
      const { context, state } = newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withCard(instanceId('gnawing_dread'), gnawingDread, zone)
        .start();

      const after = stateAfter(context, state, nextPhase, {
        type: 'StartTurn',
        investigatorId: alice,
      });

      expect(tokensOf(after, alice).horror).toBe(horror);
    });

    it('deals 1 horror when alice starts her turn at a location with the ability', () => {
      /** "When your turn begins at this location, take 1 horror." */
      const dreadfulHall = blankLocation('dreadful_hall', {
        abilities: [whenTurnBegins(direct(takeHorror(1)))],
      });
      const { context, state } = newGame()
        .withLocation(hall, dreadfulHall, { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .start();

      const after = stateAfter(context, state, nextPhase, {
        type: 'StartTurn',
        investigatorId: alice,
      });

      expect(tokensOf(after, alice).horror).toBe(1);
    });

    it.each(['investigation', 'enemy', 'mythos'] as const)(
      'places doom on the card when the $0 phase ends',
      (phase) => {
        const omenCard = blankTreachery('omen', {
          abilities: [atEndOfPhase(phase, placeDoomOnSelf(1))],
        });
        const { context, state } = newGame()
          .withLocation(hall, blankLocation('hall'), { revealed: true })
          .withInvestigator(alice, { locationId: hall })
          .withCard(omen, omenCard, atLocation(hall))
          .withTurnOf(alice)
          .start();
        let during = stateAfter(context, state, { type: 'EndTurn', investigatorId: alice });
        while (during.meta.phase !== phase) during = stateAfter(context, during, nextPhase);

        const after = stateAfter(context, during, nextPhase);

        expect(during.cards[omen]?.tokens.doom).toBeUndefined();
        expect(after.cards[omen]?.tokens.doom).toBe(1);
      },
    );
  });

  describe('abilities when a phase begins', () => {
    const bob = investigatorId('bob');
    const omen = instanceId('omen');
    const doom = instanceId('doom');

    it.each<{ phase: Parameters<typeof whenPhaseBegins>[0]; before: string }>([
      { phase: 'enemy', before: 'investigation' },
      { phase: 'mythos', before: 'upkeep' },
      { phase: 'investigation', before: 'setup' },
    ])(
      'places doom on the card as the $phase phase begins, none in the $before phase before it',
      ({ phase, before }) => {
        const omenCard = blankTreachery('omen', {
          abilities: [whenPhaseBegins(phase, placeDoomOnSelf(1))],
        });
        const table = PlayTable.start(
          newGame()
            .withLocation(hall, blankLocation('hall'), { revealed: true })
            .withInvestigator(alice, { locationId: hall })
            .withCard(omen, omenCard, atLocation(hall)),
        );
        while (table.state.meta.phase !== before) {
          table.nextPhase();
          if (table.state.meta.phase !== 'investigation') continue;
          table.startTurn(alice);
          table.endTurn(alice);
        }
        const doomBefore = table.state.cards[omen]?.tokens.doom;

        table.nextPhase();

        expect(doomBefore).toBeUndefined();
        expect(table.state.cards[omen]?.tokens.doom).toBe(1);
      },
    );

    it('comes before the first step of the phase: the omen’s doom before the agenda’s in the mythos phase', () => {
      const omenCard = blankTreachery('omen', {
        abilities: [whenPhaseBegins('mythos', placeDoomOnSelf(1))],
      });
      const table = PlayTable.start(
        newGame()
          .withLocation(hall, blankLocation('hall'), { revealed: true })
          .withInvestigator(alice, { locationId: hall })
          .withAgenda(doom, blankAgenda('doom', fixed(5)))
          .withCard(omen, omenCard, atLocation(hall))
          .withTurnOf(alice),
      );
      table.endTurn(alice);

      while (table.state.meta.phase !== 'mythos') table.nextPhase();

      const doomPlacedOn = table.events.flatMap((event) =>
        event.type === 'TokensChanged' && event.token === 'doom' && 'cardId' in event
          ? [event.cardId]
          : [],
      );
      expect(doomPlacedOn).toEqual([omen, doom]);
    });

    it('comes after the abilities at the end of the phase before', () => {
      const dawn = instanceId('dawn');
      const dusk = instanceId('dusk');
      const table = PlayTable.start(
        newGame()
          .withLocation(hall, blankLocation('hall'), { revealed: true })
          .withInvestigator(alice, { locationId: hall })
          .withCard(
            dawn,
            blankTreachery('dawn', { abilities: [whenPhaseBegins('enemy', placeDoomOnSelf(1))] }),
            atLocation(hall),
          )
          .withCard(
            dusk,
            blankTreachery('dusk', {
              abilities: [atEndOfPhase('investigation', placeDoomOnSelf(1))],
            }),
            atLocation(hall),
          )
          .withTurnOf(alice),
      );
      table.endTurn(alice);

      table.nextPhase();

      const doomPlacedOn = table.events.flatMap((event) =>
        event.type === 'TokensChanged' && event.token === 'doom' && 'cardId' in event
          ? [event.cardId]
          : [],
      );
      expect(doomPlacedOn).toEqual([dusk, dawn]);
    });

    it.each<{ guideIn: string; zone: Zone; asked: string }>([
      { guideIn: 'alice’s play area', zone: playAreaOf(alice), asked: 'alice' },
      { guideIn: 'the hall, controlled by nobody', zone: atLocation(hall), asked: 'nobody' },
    ])(
      'asks $asked to use a controller’s reaction with the guide in $guideIn',
      ({ zone, asked }) => {
        const guide = blankAsset('guide', {
          abilities: [
            forItsController(reaction(whenPhaseBegins('investigation', gainResources(1, you())))),
          ],
        });
        const table = PlayTable.start(
          newGame()
            .withLocation(hall, blankLocation('hall'), { revealed: true })
            .withInvestigator(bob, { locationId: hall })
            .withInvestigator(alice, { locationId: hall })
            .withCard(instanceId('guide'), guide, zone),
        );

        table.nextPhase();

        expect(table.state.pending.map(({ decider }) => decider)).toEqual(
          asked === 'nobody' ? [] : [{ kind: 'investigator', investigatorId: asked }],
        );
      },
    );
  });

  describe('abilities when enemies attack during the enemy phase', () => {
    const nextPhase: Command = { type: 'NextPhase' };
    const endTurn: Command = { type: 'EndTurn', investigatorId: alice };
    const sentry = instanceId('sentry');
    /** While it is ready and unengaged, it attacks each investigator at a connecting location. */
    const sentryCard = blankEnemy('sentry', {
      damage: 1,
      keywords: [{ name: 'aloof' }],
      abilities: [
        {
          ...whenEnemiesAttack(
            enemyAttacks(self(), eachInvestigator({ connectedTo: thisLocation() })),
          ),
          condition: thereAre(eachInPlay({ itself: true, ready: true, unengaged: true }), {
            min: 1,
          }),
        },
      ],
    });
    /** Alice in the hall and the unengaged sentry in the cellar, on alice's turn. */
    const sentryInCellar = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(cellar, blankLocation('cellar'), { revealed: true })
      .withConnection(hall, cellar)
      .withInvestigator(alice, { locationId: hall })
      .withCard(sentry, sentryCard, atLocation(cellar))
      .withTurnOf(alice);

    it('resolve before the attack of the ghoul engaged with alice is asked', () => {
      const { context, state } = sentryInCellar
        .withCard(instanceId('ghoul'), blankEnemy('ghoul', { damage: 1 }), engagedWith(alice))
        .start();

      const enemyPhase = stateAfter(context, state, endTurn, nextPhase, nextPhase);
      const answered = stateAfter(context, enemyPhase, answer('cardAttack:sentry:alice', 'attack'));
      const attacks = stateAfter(context, answered, nextPhase);

      expect(pendingIds(enemyPhase)).toEqual(['cardAttack:sentry:alice']);
      expect(pendingIds(attacks)).toEqual(['enemyAttack:ghoul:alice']);
    });

    it('resolve once when no enemy is engaged with anyone', () => {
      const { context, state } = sentryInCellar.start();

      const enemyPhase = stateAfter(context, state, endTurn, nextPhase, nextPhase);
      const answered = stateAfter(context, enemyPhase, answer('cardAttack:sentry:alice', 'attack'));
      const next = stateAfter(context, answered, nextPhase);

      expect(pendingIds(enemyPhase)).toEqual(['cardAttack:sentry:alice']);
      expect(pendingIds(next)).toEqual([]);
      expect(tokensOf(next, alice).damage).toBe(1);
    });

    it('wait for the player window after the hunters: exhausted there, the sentry attacks nobody', () => {
      const { context, state } = sentryInCellar.start();

      const window = stateAfter(context, state, endTurn, nextPhase);
      const exhausted = stateAfter(context, window, { type: 'ExhaustCard', cardId: sentry });
      const next = stateAfter(context, exhausted, nextPhase);

      expect(window.meta.phase).toBe('enemy');
      expect(pendingIds(window)).toEqual([]);
      expect(pendingIds(next)).toEqual([]);
      expect(tokensOf(next, alice).damage).toBe(0);
    });

    describe('with alice in the hall, bob in the cellar next to it and the attic behind the cellar', () => {
      const bob = investigatorId('bob');
      const aliceAndBob = newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withLocation(cellar, blankLocation('cellar'), { revealed: true })
        .withLocation(attic, blankLocation('attic'), { revealed: true })
        .withConnection(hall, cellar)
        .withConnection(cellar, attic)
        .withInvestigator(alice, { locationId: hall })
        .withInvestigator(bob, { locationId: cellar })
        .withTurnOf(alice);
      const bothTurns: Command[] = [
        endTurn,
        { type: 'StartTurn', investigatorId: bob },
        { type: 'EndTurn', investigatorId: bob },
      ];

      it.each([
        { sentryAt: hall, attacked: 'bob' },
        { sentryAt: cellar, attacked: 'alice' },
        { sentryAt: attic, attacked: 'bob' },
      ])(
        'has the sentry in the $sentryAt attack only $attacked, next to it',
        ({ sentryAt, attacked }) => {
          const { context, state } = aliceAndBob
            .withCard(sentry, sentryCard, atLocation(sentryAt))
            .start();

          const asked = stateAfter(context, state, ...bothTurns, nextPhase, nextPhase);
          const answered = stateAfter(
            context,
            asked,
            answer(`cardAttack:sentry:${attacked}`, 'attack'),
          );

          expect(pendingIds(asked)).toEqual([`cardAttack:sentry:${attacked}`]);
          expect(pendingIds(answered)).toEqual([]);
        },
      );

      it('has the sentry engaged with bob make only its engaged attack, without a pause before it', () => {
        const { context, state } = aliceAndBob
          .withCard(sentry, sentryCard, engagedWith(bob))
          .start();

        const enemyPhase = stateAfter(context, state, ...bothTurns, nextPhase);

        expect(pendingIds(enemyPhase)).toEqual(['enemyAttack:sentry:bob']);
      });
    });
  });

  describe("abilities after a basic action's test", () => {
    const ghoul = instanceId('ghoul');
    /**
     * The ghoul has 3 health; after a successful attack on it, 1 doom goes on
     * it, and after a failed one its attacker takes 1 horror.
     */
    const markedGhoulCard = blankEnemy('marked_ghoul', {
      health: fixed(3),
      abilities: [
        afterTest('fight', 'pass', placeDoomOnSelf(1)),
        afterTest('fight', 'fail', direct(takeHorror(1))),
      ],
    });
    /** Alice in the hall, engaged with the marked ghoul, on her turn. */
    const engagedTable = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(ghoul, markedGhoulCard, engagedWith(alice))
      .withTurnOf(alice);

    it.each([
      { name: 'a hit places 1 doom on the enemy', result: 'pass', doom: 1, horror: 0 },
      { name: 'a miss deals alice 1 horror', result: 'fail', doom: undefined, horror: 1 },
    ])('$name', ({ result, doom, horror }) => {
      const { context, state } = engagedTable.start();

      const after = stateAfter(
        context,
        state,
        { type: 'Fight', investigatorId: alice, enemyId: ghoul },
        answer('fight:alice:ghoul', result),
      );

      expect(after.cards[ghoul]?.tokens.doom).toBe(doom);
      expect(tokensOf(after, alice).horror).toBe(horror);
    });

    it('opens no fight window for an evade', () => {
      const { context, state } = engagedTable.start();

      const after = stateAfter(
        context,
        state,
        { type: 'Evade', investigatorId: alice, enemyId: ghoul },
        answer('evade:alice:ghoul', 'pass'),
      );

      expect(after.cards[ghoul]?.tokens.doom).toBeUndefined();
    });

    it('fires for the investigated location and its attachment, before the clue', () => {
      const fog = instanceId('fog');
      const study = instanceId('haunted_study');
      /** A study with 1 clue that deals 1 horror to whoever investigates it successfully. */
      const hauntedStudy = blankLocation('haunted_study', {
        clues: fixed(1),
        abilities: [afterTest('investigate', 'pass', direct(takeHorror(1)))],
      });
      const fogCard = blankTreachery('fog', {
        abilities: [afterTest('investigate', 'pass', discardSelf())],
      });
      const { context, state } = newGame()
        .withLocation(study, hauntedStudy, { revealed: true })
        .withInvestigator(alice, { locationId: study })
        .withCard(fog, fogCard, attachedTo(study))
        .withTurnOf(alice)
        .start();
      const asked = stateAfter(context, state, { type: 'Investigate', investigatorId: alice });

      const { state: after, events } = execute(context, asked, answer('investigate:alice', 'pass'));

      expect(tokensOf(after, alice)).toMatchObject({ clue: 1, horror: 1 });
      expect(after.cards[fog]?.zone).toEqual({ kind: 'encounterDiscard' });
      const discarded = events.findIndex((e) => e.type === 'CardMoved' && e.cardId === fog);
      const discovered = events.findIndex((e) => e.type === 'CluesDiscovered');
      expect(discarded).toBeLessThan(discovered);
    });
  });

  describe('abilities after revealing a token while investigating', () => {
    const study = instanceId('creaky_study');
    /** A study that deals 1 horror after a skull or the auto-fail is revealed investigating it. */
    const creakyStudy = blankLocation('creaky_study', {
      clues: fixed(1),
      abilities: afterRevealing('investigate', ['skull', 'autoFail'], direct(takeHorror(1))),
    });

    it.each<{
      case: string;
      outcome: 'pass' | 'fail';
      revealed?: readonly ChaosToken[];
      resolved?: readonly ChaosToken[];
      horror: number;
    }>([
      { case: 'a skull on a pass', outcome: 'pass', revealed: ['skull'], horror: 1 },
      { case: 'the auto-fail on a fail', outcome: 'fail', revealed: ['autoFail'], horror: 1 },
      { case: 'a skull after a bless', outcome: 'fail', revealed: ['bless', 'skull'], horror: 1 },
      { case: 'only a cultist', outcome: 'fail', revealed: ['cultist'], horror: 0 },
      { case: 'no tokens the app drew', outcome: 'fail', horror: 0 },
      {
        case: 'an elder sign treated as a skull',
        outcome: 'pass',
        revealed: ['elderSign'],
        resolved: ['skull'],
        horror: 1,
      },
      {
        case: 'a skull treated as an elder sign',
        outcome: 'pass',
        revealed: ['skull'],
        resolved: ['elderSign'],
        horror: 0,
      },
    ])('gives alice $horror horror for $case', ({ outcome, revealed, resolved, horror }) => {
      const { context, state } = newGame()
        .withLocation(study, creakyStudy, { revealed: true })
        .withInvestigator(alice, { locationId: study })
        .withTurnOf(alice)
        .start();
      const asked = stateAfter(context, state, { type: 'Investigate', investigatorId: alice });

      const after = stateAfter(context, asked, {
        ...answer('investigate:alice', outcome),
        ...(revealed === undefined ? {} : { revealed }),
        ...(resolved === undefined ? {} : { resolved }),
      });

      expect(tokensOf(after, alice).horror).toBe(horror);
    });
  });

  describe('abilities after a token is revealed in any test at their location, or at any location', () => {
    const plateau = instanceId('windy_plateau');
    const isle = instanceId('sinking_isle');
    const watcher = instanceId('watcher');
    /** A plateau that deals 1 horror to whoever reveals an elder thing in a test there. */
    const windyPlateau = blankLocation('windy_plateau', {
      clues: fixed(1),
      abilities: [afterRevealingAt('here', ['elderThing'], direct(takeHorror(1)))],
    });
    /** An isle that takes 1 doom after an auto-fail is revealed in a test anywhere. */
    const sinkingIsle = blankLocation('sinking_isle', {
      clues: fixed(1),
      abilities: [afterRevealingAt('anywhere', ['autoFail'], placeDoomOnSelf(1))],
    });
    /**
     * Alice's turn at `at`, the isle beside the plateau, and an aloof watcher either engaged with
     * her, to fight, or on the plateau.
     */
    const aliceAt = (at: typeof plateau, watcherIs: Revealed['watcher']) =>
      newGame()
        .withLocation(plateau, windyPlateau, { revealed: true })
        .withLocation(isle, sinkingIsle, { revealed: true })
        .withInvestigator(alice, { locationId: at })
        .withCard(
          watcher,
          blankEnemy('watcher', { keywords: [{ name: 'aloof' }] }),
          watcherIs === 'engaged' ? engagedWith(alice) : atLocation(plateau),
        )
        .withTurnOf(alice)
        .start();

    type Revealed = {
      test: string;
      at: typeof plateau;
      watcher: 'engaged' | 'onThePlateau';
      ask: Command;
      decision: string;
      revealed?: readonly ChaosToken[];
      horror: number;
      doomOnTheIsle: number;
    };
    const investigate: Command = { type: 'Investigate', investigatorId: alice };
    const fightTheWatcher: Command = { type: 'Fight', investigatorId: alice, enemyId: watcher };
    it.each<Revealed>([
      {
        test: 'investigating the plateau with an elder thing',
        at: plateau,
        watcher: 'onThePlateau',
        ask: investigate,
        decision: 'investigate:alice',
        revealed: ['elderThing'],
        horror: 1,
        doomOnTheIsle: 0,
      },
      {
        test: 'fighting the watcher engaged with her on the plateau with an elder thing',
        at: plateau,
        watcher: 'engaged',
        ask: fightTheWatcher,
        decision: 'fight:alice:watcher',
        revealed: ['elderThing'],
        horror: 1,
        doomOnTheIsle: 0,
      },
      {
        test: 'investigating the isle with an elder thing',
        at: isle,
        watcher: 'onThePlateau',
        ask: investigate,
        decision: 'investigate:alice',
        revealed: ['elderThing'],
        horror: 0,
        doomOnTheIsle: 0,
      },
      {
        test: 'investigating the plateau with the auto-fail',
        at: plateau,
        watcher: 'onThePlateau',
        ask: investigate,
        decision: 'investigate:alice',
        revealed: ['autoFail'],
        horror: 0,
        doomOnTheIsle: 1,
      },
      {
        test: 'investigating the plateau with two elder things, which count once',
        at: plateau,
        watcher: 'onThePlateau',
        ask: investigate,
        decision: 'investigate:alice',
        revealed: ['elderThing', 'elderThing'],
        horror: 1,
        doomOnTheIsle: 0,
      },
      {
        test: 'investigating the isle with a bless and then the auto-fail',
        at: isle,
        watcher: 'onThePlateau',
        ask: investigate,
        decision: 'investigate:alice',
        revealed: ['bless', 'autoFail'],
        horror: 0,
        doomOnTheIsle: 1,
      },
      {
        test: 'investigating the plateau with tokens from a real bag, which the app did not draw',
        at: plateau,
        watcher: 'onThePlateau',
        ask: investigate,
        decision: 'investigate:alice',
        horror: 0,
        doomOnTheIsle: 0,
      },
    ])(
      'gives alice $horror horror and the isle $doomOnTheIsle doom for $test',
      ({ at, watcher: watcherIs, ask, decision, revealed, horror, doomOnTheIsle }) => {
        const { context, state } = aliceAt(at, watcherIs);
        const asked = stateAfter(context, state, ask);

        const after = stateAfter(context, asked, {
          ...answer(decision, 'fail'),
          ...(revealed === undefined ? {} : { revealed }),
        });

        expect(tokensOf(after, alice).horror).toBe(horror);
        expect(after.cards[isle]?.tokens.doom ?? 0).toBe(doomOnTheIsle);
      },
    );
  });

  describe('abilities after a success at their location', () => {
    const watcher = instanceId('watcher');
    const study = instanceId('study');
    const cellar = instanceId('cellar');
    /**
     * Aloof watchers (so they stay unengaged at the location): the first deals 1 horror after any
     * success there, the second only after a successful investigation, the third after a success
     * by 2 or more.
     */
    const watcherCards = {
      any: blankEnemy('any_success_watcher', {
        keywords: [{ name: 'aloof' }],
        abilities: [afterSucceedingHere({}, direct(takeHorror(1)))],
      }),
      investigate: blankEnemy('investigation_watcher', {
        keywords: [{ name: 'aloof' }],
        abilities: [afterSucceedingHere({ action: 'investigate' }, direct(takeHorror(1)))],
      }),
      byTwo: blankEnemy('wide_margin_watcher', {
        keywords: [{ name: 'aloof' }],
        abilities: [afterSucceedingHere({ by: 2 }, direct(takeHorror(1)))],
      }),
    };
    /** "Revelation – Test willpower (3)", with nothing on either result. */
    const omenCard = blankTreachery('omen', {
      abilities: [whenRevealed(skillTest('willpower', 3, {}))],
    });
    /** Alice in the study (1 clue) on her turn, the watcher in the study or the cellar, the omen on top of the encounter deck. */
    const watched = (watcherCard: CardStats, watcherAt: InstanceId) =>
      newGame()
        .withLocation(study, blankLocation('study', { clues: fixed(1) }), { revealed: true })
        .withLocation(cellar, blankLocation('cellar'), { revealed: true })
        .withInvestigator(alice, { locationId: study })
        .withCard(watcher, watcherCard, atLocation(watcherAt))
        .withCard(instanceId('omen'), omenCard, encounterDeck)
        .withTurnOf(alice)
        .start();
    const investigates = (result: string, margin?: number): Command[] => [
      { type: 'Investigate', investigatorId: alice },
      { ...answer('investigate:alice', result), ...(margin === undefined ? {} : { margin }) },
    ];
    const omen = (result: string): Command[] => [
      { type: 'DrawCard', investigatorId: alice, from: encounterDeck },
      resolveRevelation('omen'),
      answer('test:omen', result),
    ];

    it.each([
      {
        case: 'any success there, after a successful investigation',
        watcher: 'any',
        at: study,
        commands: investigates('pass'),
        horror: 1,
      },
      {
        case: 'any success there, after a failed investigation',
        watcher: 'any',
        at: study,
        commands: investigates('fail'),
        horror: 0,
      },
      {
        case: 'any success there, after a passed revelation test',
        watcher: 'any',
        at: study,
        commands: omen('pass'),
        horror: 1,
      },
      {
        case: 'any success in the cellar, after alice succeeds in the study',
        watcher: 'any',
        at: cellar,
        commands: investigates('pass'),
        horror: 0,
      },
      {
        case: 'a successful investigation there, after one',
        watcher: 'investigate',
        at: study,
        commands: investigates('pass'),
        horror: 1,
      },
      {
        case: 'a successful investigation there, after a passed revelation test',
        watcher: 'investigate',
        at: study,
        commands: omen('pass'),
        horror: 0,
      },
      {
        case: 'a success by 2 there, after one by 1',
        watcher: 'byTwo',
        at: study,
        commands: investigates('pass', 1),
        horror: 0,
      },
      {
        case: 'a success by 2 there, after one by 2',
        watcher: 'byTwo',
        at: study,
        commands: investigates('pass', 2),
        horror: 1,
      },
      {
        case: 'a success by 2 there, after one with no margin, as a threshold counts only when confirmed',
        watcher: 'byTwo',
        at: study,
        commands: investigates('pass'),
        horror: 0,
      },
    ] as const)(
      'a watcher for $case deals alice $horror horror',
      ({ watcher: kind, at, commands, horror }) => {
        const { context, state } = watched(watcherCards[kind], at);

        const after = stateAfter(context, state, ...commands);

        expect(tokensOf(after, alice).horror).toBe(horror);
      },
    );
    it.each([
      { watcher: 'byTwo', at: study, asks: ['pass'] },
      { watcher: 'byTwo', at: cellar, asks: undefined },
      { watcher: 'any', at: study, asks: undefined },
    ] as const)(
      "asks alice's investigation for its margin $asks with the $watcher watcher there or in the cellar ($at)",
      ({ watcher: kind, at, asks }) => {
        const { context, state } = watched(watcherCards[kind], at);

        const asked = stateAfter(context, state, { type: 'Investigate', investigatorId: alice });

        expect(boardView(context, asked).decisions[0]?.asksMargin).toEqual(asks);
      },
    );
  });

  describe('an ability after you succeed by 1 or more, in your threat area', () => {
    const bob = investigatorId('bob');
    const study = instanceId('study');
    const curse = instanceId('curse');
    /** Like Cursed Luck: "Forced – After you succeed at a skill test by 1 or more: Discard it." */
    const curseCard = blankTreachery('curse', {
      abilities: [afterYouSucceed({ by: 1 }, discardSelf())],
    });
    /** Alice, with the curse in her threat area, and bob in the study (2 clues), on alice's turn. */
    const cursedAlice = () =>
      PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study', { clues: fixed(2) }), { revealed: true })
          .withInvestigator(alice, { locationId: study })
          .withInvestigator(bob, { locationId: study })
          .withCard(curse, curseCard, threatAreaOf(alice))
          .withTurnOf(alice),
      );

    it.each<{ ends: string; result: SkillTestResult; discarded: boolean }>([
      { ends: 'passed by 1', result: { succeededBy: 1 }, discarded: true },
      { ends: 'passed by 0', result: { succeededBy: 0 }, discarded: false },
      { ends: 'failed', result: 'fail', discarded: false },
    ])(
      'discards the curse when alice’s investigation is $ends: $discarded',
      ({ result, discarded }) => {
        const table = cursedAlice();

        table.investigate(alice, { result: 'open' });
        table.resolveTest(result);

        expect(table.state.cards[curse]?.zone.kind === 'encounterDiscard').toBe(discarded);
      },
    );

    it('asks alice’s investigation for its margin, as the curse in her threat area counts it', () => {
      const table = cursedAlice();

      table.investigate(alice, { result: 'open' });

      expect(table.board.decisions[0]?.asksMargin).toEqual(['pass']);
    });

    it('doesn’t ask bob’s investigation beside alice for its margin, as her curse hears only her tests', () => {
      const table = cursedAlice();
      table.endTurn(alice);
      table.startTurn(bob);

      table.investigate(bob, { result: 'open' });

      expect(table.board.decisions[0]?.asksMargin).toBeUndefined();
    });

    it('keeps the curse when bob, beside alice in the study, succeeds by 2', () => {
      const table = cursedAlice();
      table.endTurn(alice);
      table.startTurn(bob);

      table.investigate(bob, { result: 'open' });
      table.resolveTest({ succeededBy: 2 });

      expect(table.state.cards[curse]?.zone).toEqual(threatAreaOf(alice));
    });
  });

  describe('abilities after an investigator there fails a test of one skill', () => {
    const bob = investigatorId('bob');
    const park = instanceId('park');
    const hall = instanceId('hall');
    const omen = instanceId('omen');
    /** "Forced – After you fail a [willpower] test while at the park: Take 1 direct horror." Its shroud is 2. */
    const parkCard = blankLocation('park', {
      shroud: 2,
      clues: fixed(1),
      abilities: [afterYouFail('willpower', direct(takeHorror(1)))],
    });
    /** "Revelation – Test willpower (3). If you fail, take 1 damage." */
    const omenCard = blankTreachery('omen', {
      abilities: [whenRevealed(skillTest('willpower', 3, { onFail: [takeDamage(1)] }))],
    });
    /** Alice on her turn at `place` and bob in the park, the omen on top of the encounter deck. */
    const aliceAtPlace = (place: InstanceId) =>
      PlayTable.start(
        newGame()
          .withLocation(park, parkCard, { revealed: true })
          .withLocation(hall, blankLocation('hall'), { revealed: true })
          .withInvestigator(alice, { locationId: place })
          .withInvestigator(bob, { locationId: park })
          .withCard(omen, omenCard, encounterDeck)
          .withTurnOf(alice),
      );
    const drawTheOmen = (table: PlayTable, result: 'pass' | 'fail') => {
      table.drawEncounterCard(alice);
      table.resolveRevelation(omen);
      table.resolveTest(result);
    };
    const horrors = (table: PlayTable) => table.board.perInvestigator('horror');

    it('deals alice in the park 1 horror after she fails the omen’s willpower test, before its damage', () => {
      const table = aliceAtPlace(park);

      drawTheOmen(table, 'fail');

      expect(horrors(table)).toEqual({ alice: 1, bob: 0 });
      expect(table.board.perInvestigator('damage')).toEqual({ alice: 0, bob: 0 });
      expect(pendingIds(table.state)).toEqual(['wounds:omen:alice']);
    });

    it('deals nobody horror after alice passes the omen’s willpower test in the park', () => {
      const table = aliceAtPlace(park);

      drawTheOmen(table, 'pass');

      expect(horrors(table)).toEqual({ alice: 0, bob: 0 });
    });

    it('deals nobody horror after alice fails the omen’s willpower test in the hall, bob in the park', () => {
      const table = aliceAtPlace(hall);

      drawTheOmen(table, 'fail');

      expect(horrors(table)).toEqual({ alice: 0, bob: 0 });
    });

    it.each<{
      punished: SkillName;
      action: 'fight' | 'evade';
      /** The skill alice tests: the action's own, or the one a card has her use instead. */
      tested: SkillName;
      horror: number;
    }>([
      { punished: 'agility', action: 'evade', tested: 'agility', horror: 1 },
      { punished: 'agility', action: 'evade', tested: 'willpower', horror: 0 },
      { punished: 'willpower', action: 'fight', tested: 'combat', horror: 0 },
      { punished: 'willpower', action: 'fight', tested: 'willpower', horror: 1 },
    ])(
      'deals alice $horror horror where $punished tests are punished after she fails to $action the foe with $tested',
      ({ punished, action, tested, horror }) => {
        const foe = instanceId('foe');
        const punishingPark = blankLocation('punishing_park', {
          abilities: [afterYouFail(punished, direct(takeHorror(1)))],
        });
        const table = PlayTable.start(
          newGame()
            .withLocation(park, punishingPark, { revealed: true })
            .withInvestigator(alice, { locationId: park })
            .withCard(foe, blankEnemy('foe'), engagedWith(alice))
            .withTurnOf(alice),
        );

        table[action](alice, foe, { result: 'open' });
        table.resolveTest('fail', { skill: tested });

        expect(horrors(table)).toEqual({ alice: horror });
      },
    );

    it('deals nobody horror after alice fails to investigate the park, an intellect test', () => {
      const table = aliceAtPlace(park);

      table.investigate(alice, { result: 'fail' });

      expect(horrors(table)).toEqual({ alice: 0, bob: 0 });
    });
  });

  describe('abilities when an investigation does not succeed by enough', () => {
    const vault = instanceId('vault');
    /**
     * "Forced – When you investigate the vault and do not succeed by at least 2: Before resolving
     * any other effects from this skill test, flip 1 of the clues on the vault to its doom side."
     */
    const vaultCard = blankLocation('vault', {
      abilities: [...whenInvestigatedWithoutSucceedingBy(2, flipCluesToDoom(self(), 1))],
    });
    /** Alice in the vault, which holds 2 clues, on her turn. */
    const aliceInTheVault = () =>
      PlayTable.start(
        newGame()
          .withLocation(vault, vaultCard, { revealed: true, clues: 2 })
          .withInvestigator(alice, { locationId: vault })
          .withTurnOf(alice),
      );

    it.each([
      { result: 'fail', vaultClues: 1, vaultDoom: 1, aliceClues: 0 },
      { result: 'pass', vaultClues: 1, vaultDoom: 0, aliceClues: 1 },
      { result: { succeededBy: 0 }, vaultClues: 0, vaultDoom: 1, aliceClues: 1 },
      { result: { succeededBy: 1 }, vaultClues: 0, vaultDoom: 1, aliceClues: 1 },
      { result: { succeededBy: 2 }, vaultClues: 1, vaultDoom: 0, aliceClues: 1 },
    ] satisfies { result: SkillTestResult; [key: string]: unknown }[])(
      'leaves $vaultClues clues and $vaultDoom doom on the vault when alice investigates it: $result',
      ({ result, vaultClues, vaultDoom, aliceClues }) => {
        const table = aliceInTheVault();

        table.investigate(alice, { result });

        expect(cluesAndDoomOn(table.state, vault)).toEqual({
          clue: vaultClues,
          doom: vaultDoom,
        });
        expect(tokensOf(table.state, alice).clue).toBe(aliceClues);
      },
    );

    it("asks alice's investigation of the vault for the margin it passed by", () => {
      const table = aliceInTheVault();

      table.investigate(alice, { result: 'open' });

      expect(table.board.decisions[0]?.asksMargin).toEqual(['pass']);
    });
  });

  describe('abilities after an engagement or a clue discovery', () => {
    const lurker = instanceId('lurker');
    const bob = investigatorId('bob');
    /** An enemy that deals 1 horror to whoever it becomes engaged with. */
    const lurkerCard = blankEnemy('lurker', { abilities: [afterEngaging(direct(takeHorror(1)))] });

    // Bob is in the hall only when the lurker starts engaged with him, so the spawn needs no choice.
    it.each<{ name: string; zone: Zone; bobInHall: boolean; command: Command }>([
      {
        name: 'spawns engaged with her',
        zone: setAside,
        bobInHall: false,
        command: { type: 'SpawnEnemy', enemyId: lurker, at: hall },
      },
      {
        name: 'is taken over from bob by her',
        zone: engagedWith(bob),
        bobInHall: true,
        command: { type: 'EngageEnemy', enemyId: lurker, investigatorId: alice },
      },
    ])('deals alice 1 horror when the lurker $name', ({ zone, bobInHall, command }) => {
      const { context, state } = newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withInvestigator(bob, bobInHall ? { locationId: hall } : {})
        .withCard(lurker, lurkerCard, zone)
        .withTurnOf(alice)
        .start();

      const after = stateAfter(context, state, command);

      expect(tokensOf(after, alice).horror).toBe(1);
      expect(tokensOf(after, bob).horror).toBe(0);
    });

    it('opens no window for an enemy engaged at setup', () => {
      const { state } = newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withCard(lurker, lurkerCard, atLocation(hall))
        .start();

      expect(state.cards[lurker]?.zone).toEqual(engagedWith(alice));
      expect(tokensOf(state, alice).horror).toBe(0);
    });

    it('places 1 doom on the location alice discovers a clue at', () => {
      const shrine = instanceId('shrine');
      /** A shrine with 2 clues; after a clue is discovered there, 1 doom goes on it. */
      const shrineCard = blankLocation('shrine', {
        clues: fixed(2),
        abilities: [afterDiscoveringClues(placeDoomOnSelf(1))],
      });
      const { context, state } = newGame()
        .withLocation(shrine, shrineCard, { revealed: true })
        .withInvestigator(alice, { locationId: shrine })
        .withTurnOf(alice)
        .start();

      const after = stateAfter(
        context,
        state,
        { type: 'Investigate', investigatorId: alice },
        answer('investigate:alice', 'pass'),
      );

      expect(after.cards[shrine]?.tokens).toEqual({ clue: 1, doom: 1 });
    });

    it.each<{ discovered: number; doom: number }>([
      { discovered: 1, doom: 1 },
      { discovered: 2, doom: 2 },
    ])(
      'spends the $discovered clues alice discovers at the hilltop and places $doom doom on it',
      ({ discovered, doom }) => {
        const hilltop = instanceId('hilltop');
        /** "After you discover 1 or more clues here: spend those clues", 1 doom here per clue. */
        const hilltopCard = blankLocation('hilltop', {
          clues: fixed(3),
          abilities: [
            afterDiscoveringClues(
              timesValueOf(cluesJustDiscovered(), spendClues(1), placeDoomOnSelf(1)),
            ),
          ],
        });
        const { context, state } = newGame()
          .withLocation(hilltop, hilltopCard, { revealed: true })
          .withInvestigator(alice, { locationId: hilltop })
          .start();

        const after = stateAfter(context, state, {
          type: 'DiscoverClues',
          investigatorId: alice,
          locationId: hilltop,
          amount: discovered,
        });

        expect(tokensOf(after, alice).clue ?? 0).toBe(0);
        expect(after.cards[hilltop]?.tokens).toEqual({ clue: 3 - discovered, doom });
      },
    );

    it.each<{ taken: number; spent: number }>([
      { taken: 0, spent: 2 },
      { taken: 1, spent: 1 },
      { taken: 2, spent: 0 },
    ])(
      'spends $spent of the 2 clues alice discovers at the hilltop once a card took $taken of them first',
      ({ taken, spent }) => {
        const hilltop = instanceId('hilltop');
        /** "Spend those clues", 1 doom here per clue spent, after an effect that takes `taken`. */
        const hilltopCard = blankLocation('hilltop', {
          clues: fixed(3),
          abilities: [
            afterDiscoveringClues(
              ...(taken > 0 ? [spendClues(taken)] : []),
              timesTheLeastOf(
                [cluesJustDiscovered(), statOf(you(), 'clue')],
                spendClues(1),
                placeDoomOnSelf(1),
              ),
            ),
          ],
        });
        const { context, state } = newGame()
          .withLocation(hilltop, hilltopCard, { revealed: true })
          .withInvestigator(alice, { locationId: hilltop })
          .start();

        const after = stateAfter(context, state, {
          type: 'DiscoverClues',
          investigatorId: alice,
          locationId: hilltop,
          amount: 2,
        });

        expect(tokensOf(after, alice).clue ?? 0).toBe(0);
        expect(after.cards[hilltop]?.tokens).toEqual({
          clue: 1,
          ...(spent > 0 && { doom: spent }),
        });
      },
    );

    it('places no doom on the hilltop for the least of no quantities', () => {
      const hilltop = instanceId('hilltop');
      /** "After you discover clues here", 1 doom per point of the least of nothing. */
      const hilltopCard = blankLocation('hilltop', {
        clues: fixed(3),
        abilities: [afterDiscoveringClues(timesTheLeastOf([], placeDoomOnSelf(1)))],
      });
      const { context, state } = newGame()
        .withLocation(hilltop, hilltopCard, { revealed: true })
        .withInvestigator(alice, { locationId: hilltop })
        .start();

      const after = stateAfter(context, state, {
        type: 'DiscoverClues',
        investigatorId: alice,
        locationId: hilltop,
        amount: 1,
      });

      expect(after.cards[hilltop]?.tokens).toEqual({ clue: 2 });
    });

    it.each<{ discovered: number; count: string; quantity: Quantity; removed: number }>([
      { discovered: 1, count: 'the clues discovered', quantity: cluesJustDiscovered(), removed: 1 },
      { discovered: 2, count: 'the clues discovered', quantity: cluesJustDiscovered(), removed: 2 },
      {
        discovered: 2,
        count: 'the doom on the hilltop',
        quantity: tokensOn(self(), 'doom'),
        removed: 0,
      },
    ])(
      'removes $removed different set-aside omens at random, as many as $count, after alice discovers $discovered clues at the hilltop',
      ({ discovered, quantity, removed }) => {
        const hilltop = instanceId('hilltop');
        const omenCard = blankTreachery('omen');
        /** "After you discover clues here: remove that many random set-aside cards from the game." */
        const hilltopCard = blankLocation('hilltop', {
          clues: fixed(3),
          abilities: [
            afterDiscoveringClues(
              onChosen(randomCards(eachInZone(setAside), quantity), move(thatCard(), outOfGame)),
            ),
          ],
        });
        const { context, state } = newGame()
          .withLocation(hilltop, hilltopCard, { revealed: true })
          .withInvestigator(alice, { locationId: hilltop })
          .withCard(instanceId('first_omen'), omenCard, setAside)
          .withCard(instanceId('second_omen'), omenCard, setAside)
          .withCard(instanceId('third_omen'), omenCard, setAside)
          .start();

        const after = stateAfter(context, state, {
          type: 'DiscoverClues',
          investigatorId: alice,
          locationId: hilltop,
          amount: discovered,
        });

        expect(cardsInZone(after, outOfGame)).toHaveLength(removed);
      },
    );
  });

  describe('abilities as an enemy attacks', () => {
    const lurker = instanceId('lurker');
    /** An enemy whose attack deals 1 damage, and 1 horror as it begins. */
    const lurkerCard = blankEnemy('lurker', {
      damage: 1,
      abilities: [whenAttacking(direct(takeHorror(1)))],
    });
    /** Alice in the hall, engaged with the lurker, on her turn. */
    const aliceWithLurker = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(lurker, lurkerCard, engagedWith(alice))
      .withTurnOf(alice);

    it.each<{ name: string; commands: Command[] }>([
      {
        name: 'in the enemy phase',
        commands: [
          { type: 'EndTurn', investigatorId: alice },
          { type: 'NextPhase' },
          answer('enemyAttack:lurker:alice', 'attack'),
        ],
      },
      {
        name: 'when a card makes it attack',
        commands: [
          { type: 'EnemyAttacks', enemyId: lurker, investigatorId: alice },
          answer('cardAttack:lurker:alice', 'attack'),
        ],
      },
    ])('deals alice the ability’s horror before the attack’s damage $name', ({ commands }) => {
      const { context, state } = aliceWithLurker.start();

      const { events } = runFrom(context, state, commands);

      const woundsThenAttack = events.flatMap((event) => {
        if (event.type === 'EnemyAttacked') return ['attacked'];
        return event.type === 'TokensChanged' && 'investigatorId' in event ? [event.token] : [];
      });
      expect(woundsThenAttack).toEqual(['horror', 'damage', 'attacked']);
    });

    it('resolves nothing when alice cancels the attack', () => {
      const { context, state } = aliceWithLurker.start();

      const after = stateAfter(
        context,
        state,
        { type: 'EndTurn', investigatorId: alice },
        { type: 'NextPhase' },
        answer('enemyAttack:lurker:alice', 'skip'),
      );

      expect(tokensOf(after, alice)).toMatchObject({ damage: 0, horror: 0 });
    });
  });

  describe('abilities after an enemy deals damage from its attack', () => {
    const viper = instanceId('viper');
    const guardDog = instanceId('guard_dog');
    /** An enemy whose attack deals 1 damage and 1 horror, and then puts 1 doom on itself. */
    const viperCard = blankEnemy('viper', {
      damage: 1,
      horror: 1,
      abilities: [afterDealingAttackDamage(placeDoomOnSelf(1))],
    });

    it.each<{ name: string; attack: ResolveDecision; doom: 0 | 1 }>([
      { name: 'its damage on alice', attack: answer('cardAttack:viper:alice', 'attack'), doom: 1 },
      {
        name: 'its damage on alice’s Guard Dog',
        attack: {
          ...answer('cardAttack:viper:alice', 'attack'),
          amounts: { damage: 0, horror: 1 },
          assets: [{ cardId: guardDog, damage: 1, horror: 0 }],
        },
        doom: 1,
      },
      {
        name: 'its damage prevented, only its horror on alice',
        attack: {
          ...answer('cardAttack:viper:alice', 'attack'),
          amounts: { damage: 0, horror: 1 },
        },
        doom: 0,
      },
      {
        name: 'the attack cancelled',
        attack: answer('cardAttack:viper:alice', 'skip'),
        doom: 0,
      },
    ])('puts $doom doom on the viper with $name', ({ attack, doom }) => {
      const { context, state } = newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withCard(viper, viperCard, engagedWith(alice))
        .withCard(guardDog, blankPlayerAsset('guard_dog', { health: fixed(3) }), playAreaOf(alice))
        .start();

      const after = stateAfter(
        context,
        state,
        { type: 'EnemyAttacks', enemyId: viper, investigatorId: alice },
        attack,
      );

      expect(after.cards[viper]?.tokens.doom ?? 0).toBe(doom);
    });
  });

  describe('abilities after an enemy attack', () => {
    const ghast = instanceId('ghast');
    /** An enemy whose attack deals 1 damage, and 1 horror after it. */
    const ghastCard = blankEnemy('ghast', {
      damage: 1,
      abilities: [afterAttacking(direct(takeHorror(1)))],
    });

    it.each<{ name: string; commands: Command[] }>([
      {
        name: 'in the enemy phase',
        commands: [
          { type: 'EndTurn', investigatorId: alice },
          { type: 'NextPhase' },
          answer('enemyAttack:ghast:alice', 'attack'),
        ],
      },
      {
        name: 'outside it (an attack of opportunity)',
        commands: [
          {
            type: 'DealEnemyAttack',
            kind: 'attackOfOpportunity',
            enemyId: ghast,
            investigatorId: alice,
            damage: 1,
            horror: 0,
          },
        ],
      },
    ])('deals alice 1 horror after the ghast attacks her $name', ({ commands }) => {
      const { context, state } = newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withCard(ghast, ghastCard, engagedWith(alice))
        .withTurnOf(alice)
        .start();

      const after = stateAfter(context, state, ...commands);

      expect(tokensOf(after, alice).damage).toBe(1);
      expect(tokensOf(after, alice).horror).toBe(1);
    });

    it('exhausts the ghast in the enemy phase only after its ability has resolved', () => {
      const { context, state } = newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withCard(ghast, ghastCard, engagedWith(alice))
        .withTurnOf(alice)
        .start();
      const enemyPhase = stateAfter(
        context,
        state,
        { type: 'EndTurn', investigatorId: alice },
        { type: 'NextPhase' },
      );

      const { events } = execute(context, enemyPhase, answer('enemyAttack:ghast:alice', 'attack'));

      expect(events.map((event) => event.type)).toEqual([
        'DecisionResolved',
        'PhaseStepsChanged',
        'TokensChanged', // the attack's damage
        'EnemyAttacked',
        'TokensChanged', // the ability's horror
        'ExhaustChanged',
      ]);
    });

    it('drops the ability for an investigator the attack defeated', () => {
      const { context, state } = newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withInvestigator(alice, { locationId: hall, health: 1 })
        .withCard(ghast, ghastCard, engagedWith(alice))
        .withTurnOf(alice)
        .start();

      const after = stateAfter(context, state, {
        type: 'DealEnemyAttack',
        kind: 'cardAttack',
        enemyId: ghast,
        investigatorId: alice,
        damage: 1,
        horror: 0,
      });

      expect(requireInvestigator(after, alice).status).not.toBe('active');
      expect(tokensOf(after, alice).horror).toBe(0);
    });
  });

  describe('abilities after an enemy is evaded', () => {
    const shade = instanceId('shade');
    /** "After this enemy is evaded: you take 1 horror." */
    const shadeCard = blankEnemy('shade', { abilities: [afterEvaded(direct(takeHorror(1)))] });
    /** Alice in the hall, engaged with the shade, on her turn. */
    const engagedTable = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(shade, shadeCard, engagedWith(alice))
      .withTurnOf(alice);

    it.each([
      { result: 'pass', horror: 1 },
      { result: 'fail', horror: 0 },
    ])('deals alice $horror horror for a $result of her evasion', ({ result, horror }) => {
      const { context, state } = engagedTable.start();

      const after = stateAfter(
        context,
        state,
        { type: 'Evade', investigatorId: alice, enemyId: shade },
        answer('evade:alice:shade', result),
      );

      expect(tokensOf(after, alice).horror).toBe(horror);
    });

    it('fires for an exhausted enemy evaded by a card effect', () => {
      const { context, state } = engagedTable.start();

      const after = stateAfter(
        context,
        state,
        { type: 'ExhaustCard', cardId: shade },
        { type: 'EvadeEnemy', enemyId: shade, investigatorId: alice },
      );

      expect(tokensOf(after, alice).horror).toBe(1);
    });

    it('adds an enemy to the victory display once it is exhausted and disengaged', () => {
      const mortician = instanceId('mortician');
      /** "After this enemy is evaded: add it to the victory display" (Ruth Turner). */
      const morticianCard = blankEnemy('mortician', {
        abilities: [afterEvaded(move(self(), victoryDisplay))],
      });
      const { context, state } = newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withCard(mortician, morticianCard, engagedWith(alice))
        .withTurnOf(alice)
        .start();
      const asked = stateAfter(context, state, {
        type: 'Evade',
        investigatorId: alice,
        enemyId: mortician,
      });

      const { state: after, events } = execute(
        context,
        asked,
        answer('evade:alice:mortician', 'pass'),
      );

      expect(after.cards[mortician]?.zone).toEqual(victoryDisplay);
      const types = events.map((e) => e.type);
      expect(types.slice(types.indexOf('ExhaustChanged'))).toEqual([
        'ExhaustChanged',
        'EnemyDisengaged',
        'EnemyEvaded',
        // Leaving play readies it again (RR "Leaves Play").
        'ExhaustChanged',
        'CardMoved',
        'SkillTestEnded',
      ]);
    });
  });

  describe('abilities when an enemy is defeated', () => {
    const wailingSpawn = instanceId('wailing_spawn');
    const bob = investigatorId('bob');
    const carol = investigatorId('carol');
    const cellar = instanceId('cellar');
    /**
     * "When this enemy is defeated: each investigator at this location takes 1 horror" (like Goat
     * Spawn). Aloof, so it can start unengaged in the hall.
     */
    const wailingSpawnCard = blankEnemy('wailing_spawn', {
      keywords: [{ name: 'aloof' }],
      abilities: [whenDefeated(direct(takeHorror(1, eachInvestigator({ at: itsLocation() }))))],
    });

    // Alice and bob are in the hall with the wailing spawn, carol is in the cellar.
    it.each<{ name: string; zone: Zone; command: Command }>([
      {
        name: 'unengaged, by a card effect',
        zone: atLocation(hall),
        command: { type: 'DefeatEnemy', enemyId: wailingSpawn },
      },
      {
        name: 'engaged with alice, by damage',
        zone: engagedWith(alice),
        command: dealDamageTo(wailingSpawn, 1),
      },
    ])(
      'deals 1 horror to each investigator in the hall when it is defeated $name',
      ({ zone, command }) => {
        const { context, state } = newGame()
          .withLocation(hall, blankLocation('hall'), { revealed: true })
          .withLocation(cellar, blankLocation('cellar'), { revealed: true })
          .withInvestigator(alice, { locationId: hall })
          .withInvestigator(bob, { locationId: hall })
          .withInvestigator(carol, { locationId: cellar })
          .withCard(wailingSpawn, wailingSpawnCard, zone)
          .withTurnOf(alice)
          .start();

        const after = stateAfter(context, state, command);

        expect(after.cards[wailingSpawn]?.zone).toEqual({ kind: 'encounterDiscard' });
        expect(tokensOf(after, alice).horror).toBe(1);
        expect(tokensOf(after, bob).horror).toBe(1);
        expect(tokensOf(after, carol).horror).toBe(0);
      },
    );
  });

  describe('abilities after an enemy at their location leaves play', () => {
    const ruins = instanceId('ruins');
    const ghoul = instanceId('ghoul');
    const curse = instanceId('curse');
    /** "Forced – After an enemy in the ruins leaves play: Place 1 doom on the ruins." */
    const ruinsCard = blankLocation('ruins', {
      abilities: [afterAnEnemyHereLeavesPlay(placeDoomOnSelf(1))],
    });

    // Alice is in the ruins, the cellar next door is empty.
    it.each<{ name: string; card: InstanceId; zone: Zone; command: Command; doom: number }>([
      {
        name: 'an enemy in the ruins is defeated',
        card: ghoul,
        zone: atLocation(ruins),
        command: { type: 'DefeatEnemy', enemyId: ghoul },
        doom: 1,
      },
      {
        name: 'an enemy engaged with alice is set aside',
        card: ghoul,
        zone: engagedWith(alice),
        command: { type: 'MoveCard', cardId: ghoul, to: setAside },
        doom: 1,
      },
      {
        name: 'an enemy in the ruins is discarded',
        card: ghoul,
        zone: atLocation(ruins),
        command: { type: 'MoveCard', cardId: ghoul, to: encounterDiscard },
        doom: 1,
      },
      {
        name: 'an enemy in the cellar is defeated',
        card: ghoul,
        zone: atLocation(cellar),
        command: { type: 'DefeatEnemy', enemyId: ghoul },
        doom: 0,
      },
      {
        name: 'a treachery attached to the ruins is discarded',
        card: curse,
        zone: attachedTo(ruins),
        command: { type: 'MoveCard', cardId: curse, to: encounterDiscard },
        doom: 0,
      },
      {
        name: 'an enemy moves from the ruins to the cellar',
        card: ghoul,
        zone: atLocation(ruins),
        command: { type: 'MoveCard', cardId: ghoul, to: atLocation(cellar) },
        doom: 0,
      },
    ])('places $doom doom on the ruins when $name', ({ card, zone, command, doom }) => {
      const { context, state } = newGame()
        .withLocation(ruins, ruinsCard, { revealed: true })
        .withLocation(cellar, blankLocation('cellar'), { revealed: true })
        .withInvestigator(alice, { locationId: ruins })
        .withCard(
          card,
          card === curse
            ? blankTreachery('curse')
            : blankEnemy('ghoul', { keywords: [{ name: 'aloof' }] }),
          zone,
        )
        .withTurnOf(alice)
        .start();

      const after = stateAfter(context, state, command);

      expect(after.cards[ruins]?.tokens.doom ?? 0).toBe(doom);
    });
  });

  describe('an act that resets its deck to act 1 when a relic leaves play', () => {
    const relic = instanceId('relic');
    const lantern = instanceId('lantern');
    const act1 = instanceId('act1');
    const act2 = instanceId('act2');
    /** "If the relic leaves play, reset the act deck to act 1a." */
    const act2Card = blankAct('act2', {
      stage: { number: 2 },
      abilities: [
        {
          window: { on: 'leftPlay', of: 'currentActOrAgenda', filter: { name: 'relic' } },
          effects: [resetStageDeck('act', onlyCopy(cardCode('act1')))],
        },
      ],
    });

    it.each<{ name: string; command: Command; act: InstanceId }>([
      {
        name: 'alice discards the relic she controls',
        command: { type: 'MoveCard', cardId: relic, to: encounterDiscard },
        act: act1,
      },
      {
        name: 'the relic goes from alice to the hall',
        command: { type: 'MoveCard', cardId: relic, to: atLocation(hall) },
        act: act2,
      },
      {
        name: 'alice discards her lantern',
        command: { type: 'MoveCard', cardId: lantern, to: encounterDiscard },
        act: act2,
      },
    ])('has $act current once $name', ({ command, act }) => {
      const { context, state } = newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withAct(act1, blankAct('act1'))
        .withAct(act2, act2Card)
        .withCard(relic, blankAsset('relic'), playAreaOf(alice))
        .withCard(lantern, blankAsset('lantern'), playAreaOf(alice))
        .start();
      const atAct2 = stateAfter(context, state, { type: 'Advance', deck: 'act' });

      expect(currentCard(stateAfter(context, atAct2, command), 'act')?.id).toBe(act);
    });
  });

  describe('putting a revealed card back on a deck', () => {
    const aliceDraws: Command = { type: 'DrawCard', investigatorId: alice, from: encounterDeck };

    it.each([
      { end: 'bottom', deck: [instanceId('other_card'), instanceId('returning')] },
      { end: 'top', deck: [instanceId('returning'), instanceId('other_card')] },
    ] as const)(
      'places it on the $end of the encounter deck instead of the discard',
      ({ end, deck }) => {
        /** "Revelation – Place Returning on the top / bottom of the encounter deck." */
        const returningCard = blankTreachery('returning', {
          abilities: [whenRevealed(move(self(), encounterDeck, end))],
        });
        const { context, state } = newGame()
          .withLocation(hall, blankLocation('hall'), { revealed: true })
          .withInvestigator(alice, { locationId: hall })
          .withCard(instanceId('returning'), returningCard, { kind: 'encounterDeck' })
          .withCard(instanceId('other_card'), blankTreachery('other'), { kind: 'encounterDeck' })
          .start();

        const after = stateAfter(context, state, aliceDraws, resolveRevelation('returning'));

        expect(cardsInZone(after, { kind: 'encounterDeck' })).toEqual(deck);
        expect(cardsInZone(after, { kind: 'encounterDiscard' })).toEqual([]);
      },
    );
  });

  describe('discarding from the top of the encounter deck', () => {
    /** "Revelation – Discard the top 3 cards of the encounter deck." */
    const outOfThisWorldCard = blankTreachery('out_of_this_world', {
      abilities: [whenRevealed(discardEncounterTop(3))],
    });
    const aliceDraws: Command = { type: 'DrawCard', investigatorId: alice, from: encounterDeck };

    /** Alice in the hall with Out of This World on top of the encounter deck, `others` below it. */
    const outOfThisWorldOn = (others: readonly string[]) =>
      others.reduce(
        (game, id) => game.withCard(instanceId(id), blankTreachery(id), { kind: 'encounterDeck' }),
        newGame()
          .withLocation(hall, blankLocation('hall'), { revealed: true })
          .withInvestigator(alice, { locationId: hall })
          .withCard(instanceId('out_of_this_world'), outOfThisWorldCard, {
            kind: 'encounterDeck',
          }),
      );

    it('discards the top 3 one by one onto the discard, below Out of This World', () => {
      const { context, state } = outOfThisWorldOn([
        'first_card',
        'second_card',
        'third_card',
        'fourth_card',
      ]).start();

      const after = stateAfter(context, state, aliceDraws, resolveRevelation('out_of_this_world'));

      expect(cardsInZone(after, { kind: 'encounterDeck' })).toEqual([instanceId('fourth_card')]);
      expect(cardsInZone(after, { kind: 'encounterDiscard' })).toEqual([
        instanceId('out_of_this_world'),
        instanceId('third_card'),
        instanceId('second_card'),
        instanceId('first_card'),
      ]);
    });

    it('discards the 2 left, then the empty deck takes the discard back once the card resolved', () => {
      const { context, state } = outOfThisWorldOn(['first_card', 'second_card']).start();

      const { state: after, events } = runFrom(context, state, [
        aliceDraws,
        resolveRevelation('out_of_this_world'),
      ]);

      expect(events.filter((event) => event.type === 'DeckShuffled')).toHaveLength(1);
      expect([...cardsInZone(after, { kind: 'encounterDeck' })].sort()).toEqual([
        instanceId('first_card'),
        instanceId('out_of_this_world'),
        instanceId('second_card'),
      ]);
      expect(cardsInZone(after, { kind: 'encounterDiscard' })).toEqual([]);
    });
  });

  describe('tests that cost something for each point failed', () => {
    const graspingHands = instanceId('grasping_hands');
    const rottingRemains = instanceId('rotting_remains');
    /** "Revelation – Test agility (3). Take 1 damage for each point you fail by." */
    const graspingHandsCard = blankTreachery('grasping_hands', {
      abilities: [
        whenRevealed(skillTest('agility', 3, { onFail: [forEachPoint(direct(takeDamage(1)))] })),
      ],
    });
    /** "Revelation – Test willpower (3). Take 1 horror for each point you fail by." */
    const rottingRemainsCard = blankTreachery('rotting_remains', {
      abilities: [
        whenRevealed(skillTest('willpower', 3, { onFail: [forEachPoint(direct(takeHorror(1)))] })),
      ],
    });
    /** Alice in the hall, with Grasping Hands on top of the encounter deck and Rotting Remains below. */
    const treacheryTable = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(graspingHands, graspingHandsCard, { kind: 'encounterDeck' })
      .withCard(rottingRemains, rottingRemainsCard, { kind: 'encounterDeck' });
    const aliceDraws: Command = { type: 'DrawCard', investigatorId: alice, from: encounterDeck };

    it.each([
      { case: 'a fail with no margin, the default 1,', answered: undefined, damage: 1 },
      { case: 'a fail by 3', answered: 3, damage: 3 },
      { case: 'a fail by 0', answered: 0, damage: 0 },
    ])('$case deals $damage damage', ({ answered, damage }) => {
      const { context, state: started } = treacheryTable.start();
      const drawn = stateAfter(context, started, aliceDraws, resolveRevelation('grasping_hands'));

      const { state, events } = execute(context, drawn, {
        ...answer('test:grasping_hands', 'fail'),
        ...(answered === undefined ? {} : { margin: answered }),
      });

      expect(tokensOf(state, alice).damage).toBe(damage);
      expect(events.find((event) => event.type === 'SkillTestResolved')).toMatchObject({
        outcome: 'fail',
        margin: damage,
      });
    });

    describe('outcomes that change with the margin', () => {
      /**
       * "Test willpower (3). If you fail, take 2 horror (if you fail by 4 or more, take 3 horror
       * instead). If you succeed by 2 or more, gain 1 clue."
       */
      const locustsCard = blankTreachery('locusts', {
        abilities: [
          whenRevealed(
            skillTest('willpower', 3, {
              onPass: [byMargin({ 2: [gainClues(1)] })],
              onFail: [byMargin({ 0: [direct(takeHorror(2))], 4: [direct(takeHorror(3))] })],
            }),
          ),
        ],
      });
      const locustsDrawn = () => {
        const { context, state } = newGame()
          .withLocation(hall, blankLocation('hall'), { revealed: true })
          .withInvestigator(alice, { locationId: hall })
          .withCard(instanceId('locusts'), locustsCard, { kind: 'encounterDeck' })
          .start();
        return {
          context,
          drawn: stateAfter(context, state, aliceDraws, resolveRevelation('locusts')),
        };
      };

      it.each([
        { outcome: 'fail', by: 'no margin', margin: undefined, horror: 2, clues: 0 },
        { outcome: 'fail', by: '3', margin: 3, horror: 2, clues: 0 },
        { outcome: 'fail', by: '4', margin: 4, horror: 3, clues: 0 },
        { outcome: 'fail', by: '6', margin: 6, horror: 3, clues: 0 },
        { outcome: 'pass', by: 'no margin', margin: undefined, horror: 0, clues: 0 },
        { outcome: 'pass', by: '1', margin: 1, horror: 0, clues: 0 },
        { outcome: 'pass', by: '2', margin: 2, horror: 0, clues: 1 },
      ] as const)(
        'a $outcome by $by gives $horror horror and $clues clues',
        ({ outcome, margin, horror, clues }) => {
          const { context, drawn } = locustsDrawn();

          const { state } = execute(context, drawn, {
            ...answer('test:locusts', outcome),
            ...(margin === undefined ? {} : { margin }),
          });

          expect(tokensOf(state, alice)).toMatchObject({ horror, clue: clues });
        },
      );

      it('discards one encounter card for each point failed by', () => {
        /** "Test willpower (3). For each point you fail by, discard the top card of the encounter deck." */
        const witchingCard = blankTreachery('witching', {
          abilities: [
            whenRevealed(
              skillTest('willpower', 3, { onFail: [forEachPoint(discardEncounterTop(1))] }),
            ),
          ],
        });
        const { context, state: started } = newGame()
          .withLocation(hall, blankLocation('hall'), { revealed: true })
          .withInvestigator(alice, { locationId: hall })
          .withCard(instanceId('witching'), witchingCard, { kind: 'encounterDeck' })
          .withCard(instanceId('second_card'), blankTreachery('second'), { kind: 'encounterDeck' })
          .withCard(instanceId('third_card'), blankTreachery('third'), { kind: 'encounterDeck' })
          .withCard(instanceId('fourth_card'), blankTreachery('fourth'), { kind: 'encounterDeck' })
          .start();
        const drawn = stateAfter(context, started, aliceDraws, resolveRevelation('witching'));

        const { state } = execute(context, drawn, {
          ...answer('test:witching', 'fail'),
          margin: 2,
        });

        expect(cardsInZone(state, { kind: 'encounterDeck' })).toEqual([instanceId('fourth_card')]);
      });

      it.each([
        { effect: 'place 1 doom', perPoint: placeDoomOnAgenda(1), before: 0, after: 2 },
        {
          effect: 'remove all doom',
          perPoint: removeTokens('currentAgenda', 'doom', 'all'),
          before: 3,
          after: 0,
        },
      ])(
        '$effect on the agenda for each point failed by 2: $before doom becomes $after',
        ({ perPoint, before, after }) => {
          /** "Test willpower (3). For each point you fail by, <effect> on the current agenda." */
          const omenCard = blankTreachery('omen', {
            abilities: [
              whenRevealed(skillTest('willpower', 3, { onFail: [forEachPoint(perPoint)] })),
            ],
          });
          const agenda = instanceId('agenda');
          const { context, state: started } = newGame()
            .withCard(
              agenda,
              blankAgenda('agenda', fixed(9)),
              { kind: 'agendaDeck' },
              {
                faceUp: true,
                tokens: { doom: before },
              },
            )
            .withLocation(hall, blankLocation('hall'), { revealed: true })
            .withInvestigator(alice, { locationId: hall })
            .withCard(instanceId('omen'), omenCard, { kind: 'encounterDeck' })
            .start();
          const drawn = stateAfter(context, started, aliceDraws, resolveRevelation('omen'));

          const { state } = execute(context, drawn, { ...answer('test:omen', 'fail'), margin: 2 });

          expect(state.cards[agenda]?.tokens.doom ?? 0).toBe(after);
        },
      );

      it('gives a pass for each point it succeeds by too', () => {
        /** "Test agility (2). For each point you succeed by, gain 1 clue." */
        const windfallCard = blankTreachery('windfall', {
          abilities: [
            whenRevealed(skillTest('agility', 2, { onPass: [forEachPoint(gainClues(1))] })),
          ],
        });
        const { context, state: started } = newGame()
          .withLocation(hall, blankLocation('hall'), { revealed: true })
          .withInvestigator(alice, { locationId: hall })
          .withCard(instanceId('windfall'), windfallCard, { kind: 'encounterDeck' })
          .start();
        const drawn = stateAfter(context, started, aliceDraws, resolveRevelation('windfall'));

        const { state } = execute(context, drawn, {
          ...answer('test:windfall', 'pass'),
          margin: 3,
        });

        expect(tokensOf(state, alice).clue).toBe(3);
      });

      describe('with effects next to the margin entry and one per point in its tier', () => {
        /**
         * "Test willpower (3). If you fail, take 1 damage. If you fail by 2 or more, also take 1
         * horror for each point you fail by."
         */
        const gnawingCard = blankTreachery('gnawing', {
          abilities: [
            whenRevealed(
              skillTest('willpower', 3, {
                onFail: [
                  direct(takeDamage(1)),
                  byMargin({ 2: [forEachPoint(direct(takeHorror(1)))] }),
                ],
              }),
            ),
          ],
        });

        it.each([
          { margin: 1, damage: 1, horror: 0 },
          { margin: 3, damage: 1, horror: 3 },
        ])(
          'a fail by $margin gives $damage damage and $horror horror',
          ({ margin, damage, horror }) => {
            const { context, state: started } = newGame()
              .withLocation(hall, blankLocation('hall'), { revealed: true })
              .withInvestigator(alice, { locationId: hall })
              .withCard(instanceId('gnawing'), gnawingCard, { kind: 'encounterDeck' })
              .start();
            const drawn = stateAfter(context, started, aliceDraws, resolveRevelation('gnawing'));

            const { state } = execute(context, drawn, {
              ...answer('test:gnawing', 'fail'),
              margin,
            });

            expect(tokensOf(state, alice)).toMatchObject({ damage, horror });
          },
        );
      });

      it.each([
        { entry: 'ForEachPoint', command: { type: 'ForEachPoint', commands: [] } },
        { entry: 'ByMargin', command: { type: 'ByMargin', tiers: [] } },
      ] as const)(
        'rejects a $entry outside a test, where no answer gives a margin',
        ({ command }) => {
          const { context, state } = newGame()
            .withLocation(hall, blankLocation('hall'), { revealed: true })
            .withInvestigator(alice, { locationId: hall })
            .start();

          expect(rejectionFrom(context, state, command)).toEqual({ code: 'marginOutsideTest' });
        },
      );
    });

    it('deals a fail by 3 as one wound of 3, not three of 1 (Rules Reference, "For each")', () => {
      const { context, state: started } = treacheryTable.start();
      const drawn = stateAfter(context, started, aliceDraws, resolveRevelation('grasping_hands'));

      const { events } = execute(context, drawn, {
        ...answer('test:grasping_hands', 'fail'),
        margin: 3,
      });

      expect(
        events.filter((event) => event.type === 'TokensChanged' && 'investigatorId' in event),
      ).toHaveLength(1);
    });

    it('deals damage and horror together as one effect of each, times the margin', () => {
      /** "Revelation – Test willpower (3). For each point you fail by, take 1 damage and 1 horror." */
      const woundingCard = blankTreachery('wounding', {
        abilities: [
          whenRevealed(
            skillTest('willpower', 3, {
              onFail: [forEachPoint(direct(takeDamageAndHorror({ damage: 1, horror: 1 })))],
            }),
          ),
        ],
      });
      const { context, state: started } = newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withCard(instanceId('wounding'), woundingCard, { kind: 'encounterDeck' })
        .start();
      const drawn = stateAfter(context, started, aliceDraws, resolveRevelation('wounding'));

      const { state } = execute(context, drawn, { ...answer('test:wounding', 'fail'), margin: 2 });

      expect(tokensOf(state, alice)).toMatchObject({ damage: 2, horror: 2 });
    });

    it('deals horror for a card that names it', () => {
      const { context, state: started } = treacheryTable.start();
      const secondDraw = stateAfter(
        context,
        started,
        aliceDraws,
        resolveRevelation('grasping_hands'),
        answer('test:grasping_hands', 'pass'),
        aliceDraws,
        resolveRevelation('rotting_remains'),
      );

      const { state } = execute(context, secondDraw, {
        ...answer('test:rotting_remains', 'fail'),
        margin: 2,
      });

      expect(tokensOf(state, alice).horror).toBe(2);
    });

    it('deals nothing on a pass', () => {
      const { context, state: started } = treacheryTable.start();
      const drawn = stateAfter(context, started, aliceDraws, resolveRevelation('grasping_hands'));

      const { state } = execute(context, drawn, answer('test:grasping_hands', 'pass'));

      expect(tokensOf(state, alice).damage).toBe(0);
    });

    it.each([
      { clues: 3, margin: 2, kept: 1, placed: 2 },
      { clues: 1, margin: 3, kept: 0, placed: 1 },
    ])(
      "places $placed of alice's $clues clues on the hall for a fail by $margin",
      ({ clues, margin, kept, placed }) => {
        /** "Revelation – Test intellect (4). For each point you fail by, place 1 of your clues on your location." */
        const losingTrailCard = blankTreachery('losing_trail', {
          abilities: [
            whenRevealed(skillTest('intellect', 4, { onFail: [forEachPoint(placeYourClues(1))] })),
          ],
        });
        const { context, state: started } = newGame()
          .withLocation(hall, blankLocation('hall'), { revealed: true, clues: 0 })
          .withInvestigator(alice, { locationId: hall, tokens: { clue: clues } })
          .withCard(instanceId('losing_trail'), losingTrailCard, { kind: 'encounterDeck' })
          .start();
        const drawn = stateAfter(context, started, aliceDraws, resolveRevelation('losing_trail'));

        const { state } = execute(context, drawn, {
          ...answer('test:losing_trail', 'fail'),
          margin,
        });

        expect(tokensOf(state, alice).clue).toBe(kept);
        expect(state.cards[hall]?.tokens.clue).toBe(placed);
      },
    );
  });

  describe('a treachery that spawns the set-aside stalker engaged with its drawer (spawnEnemyEngagedWith)', () => {
    const bob = investigatorId('bob');
    const stalker = instanceId('stalker');
    const aliceDraws: Command = { type: 'DrawCard', investigatorId: alice, from: encounterDeck };
    const ambushCard = blankTreachery('ambush', {
      abilities: [whenRevealed(spawnEnemyEngagedWith(setAsideCopy(cardCode('stalker'))))],
    });

    it.each<{ name: string; stalkerCard: CardStats }>([
      { name: 'a plain stalker', stalkerCard: blankEnemy('stalker') },
      {
        name: 'a stalker whose spawn instruction names the cellar',
        stalkerCard: blankEnemy('stalker', {
          spawnAt: [
            {
              kind: 'location',
              select: {
                ref: 'pick',
                among: { ref: 'eachInPlay', typeCode: 'location', name: 'cellar' },
                chooser: 'you',
              },
            },
          ],
        }),
      },
    ])(
      'engages alice, who drew it, in the hall with bob there too, without asking: $name',
      ({ stalkerCard }) => {
        const { context, state: started } = newGame()
          .withLocation(hall, blankLocation('hall'), { revealed: true })
          .withLocation(cellar, blankLocation('cellar'), { revealed: true })
          .withInvestigator(alice, { locationId: hall })
          .withInvestigator(bob, { locationId: hall })
          .withCard(stalker, stalkerCard, { kind: 'setAside' })
          .withCard(instanceId('ambush'), ambushCard, { kind: 'encounterDeck' })
          .start();

        const state = stateAfter(context, started, aliceDraws, resolveRevelation('ambush'));

        expect(state.pending).toEqual([]);
        expect(state.cards[stalker]?.zone).toEqual({ kind: 'engaged', investigatorId: alice });
      },
    );
  });

  describe('reverse-side abilities', () => {
    const priest = instanceId('priest');
    const priestCard = blankEnemy('priest');
    const lantern = instanceId('lantern');
    /** The reverse side of last_stand_act: reveal the cellar, then the set-aside priest spawns there. */
    const lastStandAct = blankAct('last_stand_act', {
      abilities: [
        whenAdvanced(
          revealLocation(onlyCopy(cardCode('cellar'))),
          spawnEnemyAt(onlyCopy(cardCode('priest')), onlyCopy(cardCode('cellar'))),
        ),
      ],
    });

    it('places doom on the advancing agenda, which is still current', () => {
      const doomedAgenda = blankAgenda('doomed_agenda', fixed(3), {
        abilities: [whenAdvanced(placeDoomOnAgenda(1))],
      });
      const { context, state: started } = newGame()
        .withAgenda(agenda1, doomedAgenda)
        .withAgenda(agenda2, secondAgendaCard)
        .start();

      const { state } = execute(context, started, { type: 'Advance', deck: 'agenda' });

      // The advanced agenda has left the game since, keeping the doom it got while current.
      expect(state.cards[agenda1]?.tokens.doom).toBe(1);
      expect(state.cards[agenda2]?.tokens.doom).toBeUndefined();
      expect(state.agenda.current).toBe(agenda2);
    });

    it.each<{ where: string; box: Zone; spawnsAt: Zone }>([
      { where: 'at the cellar', box: atLocation(cellar), spawnsAt: atLocation(cellar) },
      {
        where: "in alice's play area, so it spawns in the hall, engaged with her",
        box: { kind: 'playArea', investigatorId: alice },
        spawnsAt: { kind: 'engaged', investigatorId: alice },
      },
      { where: 'out of the game', box: outOfGame, spawnsAt: { kind: 'setAside' } },
    ])(
      "spawns the set-aside priest at the lantern's location when the lantern is $where (locationOf)",
      ({ box, spawnsAt }) => {
        const lanternAct = blankAct('lantern_act', {
          abilities: [
            whenAdvanced(
              spawnEnemyAt(
                setAsideCopy(cardCode('priest')),
                locationOf(onlyCopy(cardCode('lantern'))),
              ),
            ),
          ],
        });
        const { context, state: started } = newGame()
          .withAct(act1, lanternAct)
          .withAct(act2, secondActCard)
          .withLocation(hall, blankLocation('hall'), { revealed: true })
          .withLocation(cellar, blankLocation('cellar'), { revealed: true })
          .withCard(priest, priestCard, { kind: 'setAside' })
          .withCard(lantern, blankAsset('lantern'), box)
          .withInvestigator(alice, { locationId: hall })
          .start();

        const { state } = execute(context, started, { type: 'Advance', deck: 'act' });

        expect(state.cards[priest]?.zone).toEqual(spawnsAt);
      },
    );

    it("spawns the set-aside priest at the lead investigator's location, alice's cellar, engaged with her (locationOf(lead()))", () => {
      const leadAct = blankAct('lead_act', {
        abilities: [
          whenAdvanced(spawnEnemyAt(setAsideCopy(cardCode('priest')), locationOf(lead()))),
        ],
      });
      const { context, state: started } = newGame()
        .withAct(act1, leadAct)
        .withAct(act2, secondActCard)
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withLocation(cellar, blankLocation('cellar'), { revealed: true })
        .withCard(priest, priestCard, { kind: 'setAside' })
        .withInvestigator(alice, { locationId: cellar })
        .withInvestigator(investigatorId('bob'), { locationId: hall })
        .start();

      const { state } = execute(context, started, { type: 'Advance', deck: 'act' });

      expect(state.meta.leadInvestigator).toBe(alice);
      expect(state.cards[priest]?.zone).toEqual({ kind: 'engaged', investigatorId: alice });
    });

    it('reveals a location and spawns a set-aside enemy there, each named by its code', () => {
      const { context, state: started } = newGame()
        .withAct(act1, lastStandAct)
        .withAct(act2, secondActCard)
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withLocation(cellar, blankLocation('cellar'))
        .withCard(priest, priestCard, { kind: 'setAside' })
        .withInvestigator(alice, { locationId: hall })
        .start();

      const { state } = execute(context, started, { type: 'Advance', deck: 'act' });

      expect(state.cards[cellar]?.faceUp).toBe(true);
      expect(state.cards[priest]?.zone).toEqual(atLocation(cellar));
      expect(state.act.current).toBe(act2);
    });

    it('puts a set-aside location onto the map, next to the hall, and spawns each set-aside Cultist there', () => {
      const shrine = instanceId('shrine');
      const cultist = instanceId('cultist');
      const fanatic = instanceId('fanatic');
      const elder = instanceId('elder');
      const main = mapId('main');
      const shrineAct = blankAct('shrine_act', {
        abilities: [
          whenAdvanced(
            ...putLocationIntoPlay(cardCode('shrine'), main, {
              at: { column: 3, row: 0 },
              connectedTo: [cardCode('hall')],
            }),
            spawnEnemyAt(
              eachInZone(setAside, { trait: trait('Cultist'), typeCode: 'enemy' }),
              onlyCopy(cardCode('shrine')),
            ),
          ),
        ],
      });
      const cultistTrait = { traits: [trait('Cultist')] };
      const { context, state: started } = newGame()
        .withAct(act1, shrineAct)
        .withAct(act2, secondActCard)
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withCard(shrine, blankLocation('shrine'), { kind: 'setAside' })
        .withCard(cultist, blankEnemy('cultist', cultistTrait), { kind: 'setAside' })
        .withCard(fanatic, blankEnemy('fanatic', cultistTrait), { kind: 'setAside' })
        .withCard(elder, blankEnemy('elder', { traits: [trait('Ancient One')] }), {
          kind: 'setAside',
        })
        .withInvestigator(alice, { locationId: hall })
        .start();

      const { state } = execute(context, started, { type: 'Advance', deck: 'act' });

      expect(state.cards[shrine]).toMatchObject({
        zone: { kind: 'location', mapId: main },
        faceUp: false,
      });
      expect(state.board.maps[main]?.layout[shrine]).toEqual({ column: 3, row: 0 });
      expect(neighbours(context, state, hall)).toEqual([shrine]);
      expect(state.cards[cultist]?.zone).toEqual(atLocation(shrine));
      expect(state.cards[fanatic]?.zone).toEqual(atLocation(shrine));
      expect(state.cards[elder]?.zone).toEqual({ kind: 'setAside' });
    });

    it('spawns nobody when no Cultist enemy is set aside', () => {
      const emptyAct = blankAct('empty_act', {
        abilities: [
          whenAdvanced(
            spawnEnemyAt(
              eachInZone(setAside, { trait: trait('Cultist'), typeCode: 'enemy' }),
              onlyCopy(cardCode('hall')),
            ),
          ),
        ],
      });
      const { context, state: started } = newGame()
        .withAct(act1, emptyAct)
        .withAct(act2, secondActCard)
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withCard(instanceId('shrine'), blankLocation('shrine', { traits: [trait('Cultist')] }), {
          kind: 'setAside',
        })
        .withCard(instanceId('elder'), blankEnemy('elder', { traits: [trait('Ancient One')] }), {
          kind: 'setAside',
        })
        .start();

      const { state } = execute(context, started, { type: 'Advance', deck: 'act' });

      expect(state.act.current).toBe(act2);
      expect(state.cards[instanceId('shrine')]?.zone).toEqual({ kind: 'setAside' });
      expect(state.cards[instanceId('elder')]?.zone).toEqual({ kind: 'setAside' });
    });

    it('puts a set-aside card into play at a location', () => {
      const lanternAct = blankAct('lantern_act', {
        abilities: [
          whenAdvanced(
            move(setAsideCopy(cardCode('lantern')), atLocation(onlyCopy(cardCode('hall')))),
          ),
        ],
      });
      const { context, state: started } = newGame()
        .withAct(act1, lanternAct)
        .withAct(act2, secondActCard)
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withCard(lantern, blankAsset('lantern'), { kind: 'setAside' })
        .start();

      const { state } = execute(context, started, { type: 'Advance', deck: 'act' });

      expect(state.cards[lantern]?.zone).toEqual(atLocation(hall));
    });

    /** What `lastStandAct` records when the priest it spawns is not in the game exactly once. */
    const priestSpawnSkipped = {
      type: 'AbilityEffectSkipped',
      cardId: act1,
      effect: 'SpawnEnemy',
      missing: [cardCode('priest')],
    };

    it('skips an effect naming a code the game lacks and records it for the players', () => {
      const { context, state: started } = newGame()
        .withAct(act1, lastStandAct)
        .withAct(act2, secondActCard)
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withLocation(cellar, blankLocation('cellar'))
        .start();

      const { events, state } = execute(context, started, { type: 'Advance', deck: 'act' });

      expect(state.cards[cellar]?.faceUp).toBe(true);
      expect(events.filter((event) => event.type === 'AbilityEffectSkipped')).toEqual([
        priestSpawnSkipped,
      ]);
      expect(state.act.current).toBe(act2);
    });

    it('skips an effect naming a code the game holds twice and records it for the players', () => {
      const { context, state: started } = newGame()
        .withAct(act1, lastStandAct)
        .withAct(act2, secondActCard)
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withLocation(cellar, blankLocation('cellar'))
        .withCard(priest, priestCard, { kind: 'setAside' })
        .withCard(instanceId('second_priest'), priestCard, { kind: 'setAside' })
        .start();

      const { events, state } = execute(context, started, { type: 'Advance', deck: 'act' });

      expect(state.cards[priest]?.zone).toEqual({ kind: 'setAside' });
      expect(events.filter((event) => event.type === 'AbilityEffectSkipped')).toEqual([
        priestSpawnSkipped,
      ]);
    });
  });

  describe('reverse sides that open a new area', () => {
    const attic = instanceId('attic');
    const atticCard = blankLocation('attic');
    const bob = investigatorId('bob');
    const lantern = instanceId('lantern');
    const aloofGhoul = instanceId('aloof_ghoul');
    const hallCard = blankLocation('hall');
    /** Aloof, so it waits in the hall without engaging anyone. */
    const aloofGhoulCard = blankEnemy('aloof_ghoul', { keywords: [{ name: 'aloof' }] });
    /** The attic as a map of its own, the way a scenario declares an area set aside at setup. */
    const atticStep: AddMapStep = {
      kind: 'addMap',
      mapId: mapId('upstairs'),
      name: 'Upstairs',
      locations: [{ code: cardCode('attic'), at: { column: 0, row: 0 } }],
    };
    /**
     * The reverse side of moving_act: the attic's map comes into play, the enemies in the hall
     * are discarded, each investigator moves to the attic, and the hall leaves the game.
     */
    const movingAct = blankAct('moving_act', {
      abilities: [
        whenAdvanced(
          ...putMapIntoPlay(atticStep),
          discardEachEnemy({ at: onlyCopy(cardCode('hall')) }),
          moveTo(onlyCopy(cardCode('attic')), eachInvestigator()),
          move(onlyCopy(cardCode('hall')), outOfGame),
        ),
      ],
    });
    /**
     * Alice and bob in the hall, with an aloof ghoul at the hall, a ghoul engaged with bob and one
     * in the cellar next door; a lantern lies in the hall. The attic is set aside.
     */
    const movingTable = newGame()
      .withAct(act1, movingAct)
      .withAct(act2, secondActCard)
      .withLocation(hall, hallCard, { revealed: true })
      .withLocation(cellar, blankLocation('cellar'), { revealed: true })
      .withConnection(hall, cellar)
      .withCard(attic, atticCard, { kind: 'setAside' })
      .withInvestigator(alice, { locationId: hall })
      .withInvestigator(bob, { locationId: hall })
      .withCard(aloofGhoul, aloofGhoulCard, atLocation(hall), { faceUp: true })
      .withCard(instanceId('bobs_ghoul'), ghoulCard, { kind: 'engaged', investigatorId: bob })
      .withCard(instanceId('cellar_ghoul'), ghoulCard, atLocation(cellar), { faceUp: true })
      .withCard(lantern, blankAsset('lantern'), atLocation(hall));

    it('puts the set-aside area into play as a map of its own', () => {
      const { context, state: started } = movingTable.start();

      const { state } = execute(context, started, { type: 'Advance', deck: 'act' });

      expect(state.board.maps[mapId('upstairs')]?.name).toBe('Upstairs');
      expect(state.cards[attic]?.zone).toEqual({ kind: 'location', mapId: mapId('upstairs') });
      expect(state.board.maps[mapId('upstairs')]?.layout).toEqual({
        [attic]: { column: 0, row: 0 },
      });
      expect(checkInvariants(state)).toEqual([]);
    });

    it('writes a map step as an AddMap of the only copies, then a reveal per face-up location', () => {
      const landing = cardCode('landing');
      const step: AddMapStep = {
        kind: 'addMap',
        mapId: mapId('upstairs'),
        name: 'Upstairs',
        locations: [
          { code: landing, faceUp: true },
          { code: cardCode('attic'), at: { column: 1, row: 0 } },
        ],
        connections: [{ from: landing, to: cardCode('attic') }],
      };

      expect(putMapIntoPlay(step)).toEqual([
        {
          type: 'AddMap',
          mapId: mapId('upstairs'),
          map: {
            name: 'Upstairs',
            visible: true,
            connections: [
              { from: onlyCopy(landing), to: onlyCopy(cardCode('attic')), oneWay: false },
            ],
          },
          locations: [
            { id: onlyCopy(landing), at: undefined },
            { id: onlyCopy(cardCode('attic')), at: { column: 1, row: 0 } },
          ],
        },
        { type: 'RevealLocation', locationId: onlyCopy(landing) },
      ]);
    });

    it('discards each enemy in the hall, the engaged one too, but no other card there', () => {
      const { context, state: started } = movingTable.start();

      const { state } = execute(context, started, { type: 'Advance', deck: 'act' });

      expect(state.cards[aloofGhoul]?.zone).toEqual({ kind: 'encounterDiscard' });
      expect(state.cards[instanceId('bobs_ghoul')]?.zone).toEqual({ kind: 'encounterDiscard' });
      expect(state.cards[instanceId('cellar_ghoul')]?.zone).toEqual(atLocation(cellar));
      expect(state.cards[lantern]?.zone).toEqual(atLocation(hall));
    });

    it('moves each investigator to the attic and removes the hall from the game', () => {
      const { context, state: started } = movingTable.start();

      const { state } = execute(context, started, { type: 'Advance', deck: 'act' });

      expect(state.investigators.map((inv) => [inv.id, inv.locationId])).toEqual([
        [alice, attic],
        [bob, attic],
      ]);
      expect(state.cards[hall]?.zone).toEqual({ kind: 'outOfGame' });
    });

    it('moves each investigator in player order, starting with the lead', () => {
      const { context, state: started } = movingTable.start();
      const bobLeads = { ...started, meta: { ...started.meta, leadInvestigator: bob } };

      const { events } = execute(context, bobLeads, { type: 'Advance', deck: 'act' });

      expect(
        events.flatMap((event) =>
          event.type === 'InvestigatorMoved' ? [event.investigatorId] : [],
        ),
      ).toEqual([bob, alice]);
    });

    it('leaves a defeated investigator where they were', () => {
      const carol = investigatorId('carol');
      const { context, state: started } = movingTable
        .withInvestigator(carol, { locationId: hall, status: 'defeated' })
        .start();

      const { state } = execute(context, started, { type: 'Advance', deck: 'act' });

      expect(state.investigators.find((inv) => inv.id === carol)?.locationId).toBe(hall);
    });

    it('skips discarding the enemies when the location they are at is not there exactly once', () => {
      const { context, state: started } = movingTable
        .withCard(instanceId('second_hall'), hallCard, { kind: 'setAside' })
        .start();

      const { events, state } = execute(context, started, { type: 'Advance', deck: 'act' });

      expect(state.cards[aloofGhoul]?.zone).toEqual(atLocation(hall));
      expect(events.filter((event) => event.type === 'AbilityEffectSkipped')).toContainEqual({
        type: 'AbilityEffectSkipped',
        cardId: act1,
        effect: 'MoveCard',
        missing: [cardCode('hall')],
      });
    });

    it('skips the map when the game holds one of its locations twice', () => {
      const { context, state: started } = movingTable
        .withCard(instanceId('second_attic'), atticCard, { kind: 'setAside' })
        .start();

      const { events, state } = execute(context, started, { type: 'Advance', deck: 'act' });

      expect(state.board.maps[mapId('upstairs')]).toBeUndefined();
      expect(events.filter((event) => event.type === 'AbilityEffectSkipped')).toContainEqual({
        type: 'AbilityEffectSkipped',
        cardId: act1,
        effect: 'AddMap',
        missing: [cardCode('attic')],
      });
    });
  });

  describe('reverse sides that draw for the lead investigator', () => {
    const bob = investigatorId('bob');
    const topTreachery = instanceId('top_treachery');
    const hiddenGhoul = instanceId('hidden_ghoul');
    const hiddenGhoulCard = blankEnemy('hidden_ghoul');
    /** "Shuffle the encounter discard pile into the deck, then discard until an enemy is discarded; the lead draws it." */
    const drawingAct = blankAct('drawing_act', {
      abilities: [
        whenAdvanced(shuffleEncounterDiscard(), drawDiscardingUntil({ typeCode: 'enemy' }, lead())),
      ],
    });
    /** Alice and bob in the hall; alice leads unless a test makes bob the lead. */
    const drawingTable = newGame()
      .withAct(act1, drawingAct)
      .withAct(act2, secondActCard)
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withInvestigator(bob, { locationId: hall });

    it('makes the lead draw the first enemy, the cards above it discarded', () => {
      const { context, state: started } = drawingTable
        .withCard(topTreachery, blankTreachery('top_treachery'), { kind: 'encounterDeck' })
        .withCard(hiddenGhoul, hiddenGhoulCard, { kind: 'encounterDeck' })
        // A card below keeps the deck from running out, which would shuffle the discard back in.
        .withCard(instanceId('bottom_treachery'), blankTreachery('bottom_treachery'), {
          kind: 'encounterDeck',
        })
        .start();
      const bobLeads = { ...started, meta: { ...started.meta, leadInvestigator: bob } };

      const { state } = execute(context, bobLeads, { type: 'Advance', deck: 'act' });

      expect(state.cards[hiddenGhoul]?.zone).toEqual({ kind: 'engaged', investigatorId: bob });
      expect(state.cards[topTreachery]?.zone).toEqual({ kind: 'encounterDiscard' });
    });

    it('shuffles the discard in first, so an enemy discarded earlier can be drawn', () => {
      const { context, state: started } = drawingTable
        .withCard(hiddenGhoul, hiddenGhoulCard, { kind: 'encounterDiscard' })
        .start();
      const bobLeads = { ...started, meta: { ...started.meta, leadInvestigator: bob } };

      const { state } = execute(context, bobLeads, { type: 'Advance', deck: 'act' });

      expect(state.cards[hiddenGhoul]?.zone).toEqual({ kind: 'engaged', investigatorId: bob });
    });

    it('draws nothing once the lead has left the scenario', () => {
      const { context, state: started } = drawingTable
        .withCard(hiddenGhoul, hiddenGhoulCard, { kind: 'encounterDeck' })
        .withCard(instanceId('bottom_treachery'), blankTreachery('bottom_treachery'), {
          kind: 'encounterDeck',
        })
        .withInvestigator(investigatorId('carol'), { status: 'defeated' })
        .start();
      const carolLeftAsLead = {
        ...started,
        meta: { ...started.meta, leadInvestigator: investigatorId('carol') },
      };

      const { state } = execute(context, carolLeftAsLead, { type: 'Advance', deck: 'act' });

      expect(state.cards[hiddenGhoul]?.zone).toEqual({ kind: 'encounterDeck' });
    });

    it('draws and discards nothing when no enemy is left', () => {
      const { context, state: started } = drawingTable
        .withCard(topTreachery, blankTreachery('top_treachery'), { kind: 'encounterDeck' })
        .start();

      const { state } = execute(context, started, { type: 'Advance', deck: 'act' });

      expect(state.cards[topTreachery]?.zone).toEqual({ kind: 'encounterDeck' });
      expect(state.act.current).toBe(act2);
    });
  });

  it('resolves the forced effects a forced effect triggers within the same command', () => {
    /** The cellar's revelation places 1 doom on the agenda; the first act's reverse side reveals it. */
    const doomingCellar = blankLocation('cellar', {
      clues: perInvestigator(2),
      abilities: [whenRevealed(placeDoomOnAgenda(1))],
    });
    const revealingAct = blankAct('revealing_act', {
      abilities: [whenAdvanced(revealLocation(onlyCopy(cardCode('cellar'))))],
    });
    const { context, state: started } = newGame()
      .withAgenda(agenda1, firstAgendaCard)
      .withAct(act1, revealingAct)
      .withAct(act2, secondActCard)
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(cellar, doomingCellar)
      .withInvestigator(alice, { locationId: hall })
      .start();

    const { state } = execute(context, started, { type: 'Advance', deck: 'act' });

    expect(state.cards[cellar]?.faceUp).toBe(true);
    expect(state.cards[agenda1]?.tokens.doom).toBe(1);
  });
});

describe('objectives on the current agenda and act', () => {
  const priest = instanceId('priest');
  const cultist = instanceId('cultist');
  const priestCard = blankEnemy('priest');
  /** "If the priest is defeated, advance." */
  const priestObjectiveAct = blankAct('priest_objective_act', {
    abilities: [whenEnemyDefeated(priestCard.code, advanceAct())],
  });
  /** "If the priest is defeated, place 1 doom on the agenda." */
  const priestObjectiveAgenda = blankAgenda('priest_objective_agenda', fixed(3), {
    abilities: [whenEnemyDefeated(priestCard.code, placeDoomOnAgenda(1))],
  });
  /** Alice in the hall with the priest and a cultist; the current act has the priest objective. */
  const objectiveTable = newGame()
    .withAgenda(agenda1, firstAgendaCard)
    .withAct(act1, priestObjectiveAct)
    .withAct(act2, secondActCard)
    .withLocation(hall, blankLocation('hall'), { revealed: true })
    .withCard(priest, priestCard, atLocation(hall), { faceUp: true })
    .withCard(cultist, blankEnemy('cultist'), atLocation(hall), { faceUp: true })
    .withInvestigator(alice, { locationId: hall });

  it('advances the current act when the enemy it names is defeated', () => {
    const { context, state: started } = objectiveTable.start();

    const { state } = execute(context, started, { type: 'DefeatEnemy', enemyId: priest });

    expect(state.act.current).toBe(act2);
  });

  it('does nothing when another enemy is defeated', () => {
    const { context, state: started } = objectiveTable.start();

    const { state } = execute(context, started, { type: 'DefeatEnemy', enemyId: cultist });

    expect(state.act.current).toBe(act1);
  });

  it('fires for the current agenda too', () => {
    const { context, state: started } = newGame()
      .withAgenda(agenda1, priestObjectiveAgenda)
      .withAct(act1, firstActCard)
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withCard(priest, priestCard, atLocation(hall), { faceUp: true })
      .withInvestigator(alice, { locationId: hall })
      .start();

    const { state } = execute(context, started, { type: 'DefeatEnemy', enemyId: priest });

    expect(state.cards[agenda1]?.tokens.doom).toBe(1);
  });

  it('does not fire for an act that is not current yet', () => {
    const { context, state: started } = newGame()
      .withAgenda(agenda1, firstAgendaCard)
      .withAct(act1, firstActCard)
      .withAct(act2, priestObjectiveAct)
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withCard(priest, priestCard, atLocation(hall), { faceUp: true })
      .withInvestigator(alice, { locationId: hall })
      .start();

    const { state } = execute(context, started, { type: 'DefeatEnemy', enemyId: priest });

    expect(state.act.current).toBe(act1);
  });

  it('still hears its front as its reverse side defeats the cultist, a clue on the hall for each defeat, but advances only once', () => {
    /**
     * "Forced – When an enemy is defeated: Advance this agenda" and "… place 1 clue on the hall",
     * and on its reverse side "Defeat the cultist", like A Light in the Fog's agenda 2, whose back
     * captures everyone.
     */
    const advancesOnDefeatAgenda = blankAgenda('advances_on_defeat', fixed(3), {
      abilities: [
        whenEnemyDefeated({ typeCode: 'enemy' }, placeCluesOn(onlyCopy(cardCode('hall')), 1)),
        whenEnemyDefeated({ typeCode: 'enemy' }, advanceAgenda()),
        whenAdvanced(defeatEnemy(onlyCopy(cardCode('cultist')))),
      ],
    });
    const agenda3 = instanceId('agenda3');
    const { context, state: started } = newGame()
      .withAgenda(agenda1, advancesOnDefeatAgenda)
      .withAgenda(agenda2, secondAgendaCard)
      .withAgenda(agenda3, blankAgenda('third_agenda', fixed(7), { stage: { number: 3 } }))
      .withAct(act1, firstActCard)
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withCard(priest, priestCard, atLocation(hall), { faceUp: true })
      .withCard(cultist, blankEnemy('cultist'), atLocation(hall), { faceUp: true })
      .withInvestigator(alice, { locationId: hall })
      .start();

    const { state } = execute(context, started, { type: 'DefeatEnemy', enemyId: priest });

    expect(state.cards[cultist]?.zone).toEqual({ kind: 'encounterDiscard' });
    expect(state.cards[hall]?.tokens.clue).toBe(2);
    expect(state.agenda.current).toBe(agenda2);
  });
});

describe('a window scoped and filtered on its event', () => {
  const ghoul = instanceId('ghoul');
  const rat = instanceId('rat');
  /** "After a [[Ghoul]] enemy is defeated, place 1 doom on the agenda." */
  const ghoulWatchAgenda = blankAgenda('ghoul_watch_agenda', fixed(3), {
    abilities: [
      {
        window: { on: 'defeated', of: 'currentActOrAgenda', filter: { trait: trait('Ghoul') } },
        effects: [placeDoomOnAgenda(1)],
      },
    ],
  });
  /** The agenda watches for Ghouls; a ghoul and a rat are in the hall with alice. */
  const watchedHall = newGame()
    .withAgenda(agenda1, ghoulWatchAgenda)
    .withAct(act1, firstActCard)
    .withLocation(hall, blankLocation('hall'), { revealed: true })
    .withCard(ghoul, blankEnemy('ghoul', { traits: [trait('Ghoul')] }), atLocation(hall), {
      faceUp: true,
    })
    .withCard(rat, blankEnemy('rat', { traits: [trait('Creature')] }), atLocation(hall), {
      faceUp: true,
    })
    .withInvestigator(alice, { locationId: hall });

  it.each([
    { defeated: ghoul, doom: 1 },
    { defeated: rat, doom: 0 },
  ])('places $doom doom when $defeated is defeated', ({ defeated, doom }) => {
    const { context, state: started } = watchedHall.start();

    const { state } = execute(context, started, { type: 'DefeatEnemy', enemyId: defeated });

    expect(state.cards[agenda1]?.tokens.doom ?? 0).toBe(doom);
  });
});

describe('objectives on the clues left on a location', () => {
  /** "If the cellar is revealed with no clues on it, advance": the condition of both windows. */
  const cellarCleared = thereAre(
    eachInPlay({ name: 'cellar', revealed: true, holding: { token: 'clue', max: 0 } }),
    { min: 1 },
  );
  /** Act 2 checks the cellar as it turns up and after each clue discovered. */
  const clearingAct = blankAct('clearing_act', {
    stage: { number: 2 },
    abilities: [
      { window: { on: 'becameCurrent' }, condition: cellarCleared, effects: [advanceAct()] },
      {
        window: { on: 'cluesDiscovered', of: 'currentActOrAgenda' },
        condition: cellarCleared,
        effects: [advanceAct()],
      },
    ],
  });
  const act3 = instanceId('act3');
  /** Alice in the cellar, holding the clues given; act 1 is current, the clearing act next. */
  const clearingTable = (cellarOptions: { revealed: boolean; clues?: number }) =>
    newGame()
      .withAgenda(agenda1, firstAgendaCard)
      .withAct(act1, firstActCard)
      .withAct(act2, clearingAct)
      .withAct(act3, blankAct('third_act', { stage: { number: 3 } }))
      .withLocation(cellar, cellarCard, cellarOptions)
      .withInvestigator(alice, { locationId: cellar })
      .start();

  it.each<{ cellar: string; options: { revealed: boolean; clues?: number }; act: InstanceId }>([
    { cellar: 'revealed with no clues', options: { revealed: true, clues: 0 }, act: act3 },
    { cellar: 'revealed with 1 clue', options: { revealed: true, clues: 1 }, act: act2 },
    { cellar: 'unrevealed', options: { revealed: false }, act: act2 },
  ])(
    'as the clearing act turns up with the cellar $cellar, $act is current',
    ({ options, act }) => {
      const { context, state } = clearingTable(options);

      const advanced = execute(context, state, advanceAct()).state;

      expect(advanced.act.current).toBe(act);
    },
  );

  it.each<{ discovered: number; act: InstanceId }>([
    { discovered: 1, act: act2 },
    { discovered: 2, act: act3 },
  ])(
    'with the cellar revealed with 2 clues, alice discovering $discovered leaves $act current',
    ({ discovered, act }) => {
      const { context, state } = clearingTable({ revealed: true, clues: 2 });
      const clearing = execute(context, state, advanceAct()).state;

      const after = execute(context, clearing, {
        type: 'DiscoverClues',
        investigatorId: alice,
        locationId: cellar,
        amount: discovered,
      }).state;

      expect(after.act.current).toBe(act);
    },
  );
});

describe('objectives on entering a location', () => {
  const attic = instanceId('attic');
  const cellarCode = cardCode('cellar');
  /** "If an investigator enters the cellar, advance." */
  const cellarObjectiveAct = blankAct('cellar_objective_act', {
    abilities: [whenAnInvestigatorEnters(cellarCode, advanceAct())],
  });
  /** "If an investigator enters the cellar, place 1 doom on the agenda." */
  const cellarObjectiveAgenda = blankAgenda('cellar_objective_agenda', fixed(3), {
    abilities: [whenAnInvestigatorEnters(cellarCode, placeDoomOnAgenda(1))],
  });
  /**
   * Alice in the hall, connected to the cellar (revealed if `cellarRevealed`) and the revealed
   * attic; `agenda` and `act` are current, the second act comes next.
   */
  const enteringTable = ({
    agenda,
    act,
    cellarRevealed,
  }: {
    agenda: CardStats;
    act: CardStats;
    cellarRevealed: boolean;
  }) =>
    newGame()
      .withAgenda(agenda1, agenda)
      .withAct(act1, act)
      .withAct(act2, secondActCard)
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(cellar, blankLocation('cellar'), { revealed: cellarRevealed })
      .withLocation(attic, blankLocation('attic'), { revealed: true })
      .withConnection(hall, cellar)
      .withConnection(hall, attic)
      .withInvestigator(alice, { locationId: hall });

  it.each([
    { to: cellar, cellarRevealed: true, act: act2, outcome: 'advances' },
    { to: cellar, cellarRevealed: false, act: act2, outcome: 'advances' },
    { to: attic, cellarRevealed: true, act: act1, outcome: 'stays' },
  ])(
    '$outcome when alice moves to the $to (cellar revealed: $cellarRevealed)',
    ({ to, cellarRevealed, act }) => {
      const { context, state: started } = enteringTable({
        agenda: firstAgendaCard,
        act: cellarObjectiveAct,
        cellarRevealed,
      }).start();

      const { state } = execute(context, started, {
        type: 'MoveInvestigator',
        investigatorId: alice,
        to,
      });

      expect(state.act.current).toBe(act);
    },
  );

  it('fires for the current agenda too', () => {
    const { context, state: started } = enteringTable({
      agenda: cellarObjectiveAgenda,
      act: firstActCard,
      cellarRevealed: true,
    }).start();

    const { state } = execute(context, started, {
      type: 'MoveInvestigator',
      investigatorId: alice,
      to: cellar,
    });

    expect(state.cards[agenda1]?.tokens.doom).toBe(1);
  });
});

describe('objectives on each investigator being at a location', () => {
  const bob = investigatorId('bob');
  const cellarCode = cardCode('cellar');
  /** "If each undefeated investigator is in the cellar, advance." */
  const allInTheCellarAct = blankAct('all_in_the_cellar_act', {
    abilities: whenEachInvestigatorIsAt(cellarCode, advanceAct()),
  });
  /** Alice in the cellar, bob in the hall next to it; the act's objective is current. */
  const aliceInTheCellarBobInTheHall = () =>
    newGame()
      .withAgenda(agenda1, firstAgendaCard)
      .withAct(act1, allInTheCellarAct)
      .withAct(act2, secondActCard)
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(cellar, blankLocation('cellar'), { revealed: true })
      .withConnection(hall, cellar)
      .withInvestigator(alice, { locationId: cellar })
      .withInvestigator(bob, { locationId: hall })
      .start();

  it.each<{ name: string; command: Command; act: typeof act1 }>([
    {
      name: 'advances when bob joins alice in the cellar',
      command: { type: 'MoveInvestigator', investigatorId: bob, to: cellar },
      act: act2,
    },
    {
      name: 'stays when alice leaves the cellar to bob in the hall',
      command: { type: 'MoveInvestigator', investigatorId: alice, to: hall },
      act: act1,
    },
    {
      name: 'advances when bob, the only one away, resigns',
      command: { type: 'Resign', investigatorId: bob, immediately: true },
      act: act2,
    },
    {
      name: 'advances when bob, the only one away, is defeated',
      command: { type: 'DefeatInvestigator', investigatorId: bob },
      act: act2,
    },
    {
      name: 'stays when alice, in the cellar, is defeated with bob still away',
      command: { type: 'DefeatInvestigator', investigatorId: alice },
      act: act1,
    },
  ])('$name', ({ command, act }) => {
    const { context, state: started } = aliceInTheCellarBobInTheHall();

    const { state } = execute(context, started, command);

    expect(state.act.current).toBe(act);
  });

  it('stays when alice, alone in the game and in the hall, is defeated: the scenario ends instead', () => {
    const { context, state: started } = newGame()
      .withAgenda(agenda1, firstAgendaCard)
      .withAct(act1, allInTheCellarAct)
      .withAct(act2, secondActCard)
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(cellar, blankLocation('cellar'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .start();

    const { state } = execute(context, started, {
      type: 'DefeatInvestigator',
      investigatorId: alice,
    });

    expect(state.act.current).toBe(act1);
  });

  it('stays when alice and bob, both in the hall, are defeated by one effect: the scenario ends instead', () => {
    /** "When this agenda advances, each investigator is defeated." */
    const defeatingAgenda = blankAgenda('defeating_agenda', fixed(3), {
      abilities: [whenAdvanced(defeatEachInvestigator())],
    });
    const { context, state: started } = newGame()
      .withAgenda(agenda1, defeatingAgenda)
      .withAgenda(agenda2, secondAgendaCard)
      .withAct(act1, allInTheCellarAct)
      .withAct(act2, secondActCard)
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(cellar, blankLocation('cellar'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withInvestigator(bob, { locationId: hall })
      .start();

    const { state } = execute(context, started, { type: 'Advance', deck: 'agenda' });

    expect(state.act.current).toBe(act1);
  });
});

describe('objectives on each undefeated investigator having resigned', () => {
  const bob = investigatorId('bob');
  const carol = investigatorId('carol');
  const escaped = resolutionId('escaped');
  /** "If each undefeated investigator has resigned, advance." Its back reads "(→escaped)". */
  const escapeAct = blankAct('escape_act', {
    abilities: [
      whenEachUndefeatedInvestigatorResigned(advanceAct()),
      whenAdvanced(endScenario(escaped)),
    ],
  });
  /** "When this agenda advances, each investigator who has not resigned is defeated." */
  const defeatingAgenda = blankAgenda('defeating_agenda', fixed(3), {
    abilities: [whenAdvanced(defeatEachInvestigator())],
  });
  /** Alice, bob and carol in the hall, the escape act current and the only act left. */
  const aliceBobAndCarolInTheHall = () =>
    newGame()
      .withAgenda(agenda1, defeatingAgenda)
      .withAgenda(agenda2, secondAgendaCard)
      .withAct(act1, escapeAct)
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withInvestigator(bob, { locationId: hall })
      .withInvestigator(carol, { locationId: hall })
      .start();
  const resign = (investigator: InvestigatorId): Command => ({
    type: 'Resign',
    investigatorId: investigator,
    immediately: true,
  });
  const defeat = (investigator: InvestigatorId): Command => ({
    type: 'DefeatInvestigator',
    investigatorId: investigator,
  });
  const advanceAgenda: Command = { type: 'Advance', deck: 'agenda' };

  it.each<{ name: string; commands: Command[]; ended: boolean; resolution?: ResolutionId }>([
    {
      name: 'goes on while alice is still in after bob and carol resigned',
      commands: [resign(bob), resign(carol)],
      ended: false,
    },
    {
      name: 'advances and ends with its back as alice resigns last',
      commands: [resign(bob), resign(carol), resign(alice)],
      ended: true,
      resolution: escaped,
    },
    {
      name: 'advances and ends with its back as alice, the last, is defeated after the others resigned',
      commands: [resign(bob), resign(carol), defeat(alice)],
      ended: true,
      resolution: escaped,
    },
    {
      name: 'advances once as the agenda defeats alice and bob together after carol resigned',
      commands: [resign(carol), advanceAgenda],
      ended: true,
      resolution: escaped,
    },
    {
      name: 'ends without a resolution as all three are defeated',
      commands: [defeat(bob), defeat(carol), defeat(alice)],
      ended: true,
    },
  ])('$name', ({ commands, ended, resolution }) => {
    const { context, state: started } = aliceBobAndCarolInTheHall();

    const state = stateAfter(context, started, ...commands);

    expect(state.meta.ended ?? false).toBe(ended);
    expect(state.meta.resolution).toBe(resolution);
  });
});

describe('a card effect that kills investigators', () => {
  const bob = investigatorId('bob');
  /** "When this agenda advances, each investigator is killed." */
  const killingAgenda = blankAgenda('killing_agenda', fixed(3), {
    abilities: [whenAdvanced(killInvestigator(eachInvestigator()))],
  });

  it('defeats alice and bob, each defeat marked as a kill', () => {
    const { context, state: started } = newGame()
      .withAgenda(agenda1, killingAgenda)
      .withAgenda(agenda2, secondAgendaCard)
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withInvestigator(bob, { locationId: hall })
      .start();

    const { state } = execute(context, started, { type: 'Advance', deck: 'agenda' });

    expect(state.investigators.map(({ status, defeat }) => ({ status, defeat }))).toEqual([
      { status: 'defeated', defeat: { cause: 'cardEffect', killed: true } },
      { status: 'defeated', defeat: { cause: 'cardEffect', killed: true } },
    ]);
  });
});

describe("a pick the lead makes on an act's reverse side", () => {
  const bob = investigatorId('bob');
  const storyAsset = instanceId('story_asset');
  /** "Put the set-aside story asset into play under any investigator's control." */
  const handingOverAct = blankAct('handing_over_act', {
    abilities: [
      whenAdvanced(move(setAsideCopy(cardCode('story_asset')), playAreaOf(anyInvestigator()))),
    ],
  });

  it('asks the lead, alice, and puts the asset in the play area of bob, whom she picks', () => {
    const { context, state: started } = newGame()
      .withAgenda(agenda1, firstAgendaCard)
      .withAct(act1, handingOverAct)
      .withAct(act2, secondActCard)
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withInvestigator(bob, { locationId: hall })
      .withCard(storyAsset, blankAsset('story_asset'), setAside)
      .start();

    const asked = stateAfter(context, started, { type: 'Advance', deck: 'act' });
    const state = stateAfter(context, asked, answer('pick:act1', bob));

    expect(asked.pending).toMatchObject([{ decider: { kind: 'lead' } }]);
    expect(state.cards[storyAsset]?.zone).toEqual(playAreaOf(bob));
  });
});

describe('an ability whose “you” may be nobody (whoeverResolvesIt)', () => {
  const bob = investigatorId('bob');
  const shrine = instanceId('shrine');
  /** "Forced – When the shrine is revealed: Gain 1 resource", next to the hall and unrevealed. */
  const shrineNextToHall = newGame()
    .withLocation(
      shrine,
      blankLocation('shrine', { abilities: [whenRevealed(gainResources(1, whoeverResolvesIt()))] }),
      { revealed: false },
    )
    .withLocation(hall, blankLocation('hall'), { revealed: true })
    .withConnection(hall, shrine)
    .withInvestigator(alice, { locationId: hall, tokens: { resource: 0 } });
  const aliceAndBob = shrineNextToHall.withInvestigator(bob, {
    locationId: hall,
    tokens: { resource: 0 },
  });

  it('is resolved by bob without asking when he reveals the shrine', () => {
    const table = PlayTable.start(aliceAndBob);

    table.moveTo(bob, shrine, { free: true });

    expect(table.state.pending).toEqual([]);
    expect(table.board.perInvestigator('resources')).toEqual({ alice: 0, bob: 1 });
  });

  it('asks the lead who resolves it when nobody revealed the shrine, and gives bob, whom she picks, the resource', () => {
    const table = PlayTable.start(aliceAndBob);

    table.play(revealLocation(shrine));
    const [asked] = table.state.pending;
    table.play(answer('pick:shrine', bob));

    expect(asked).toMatchObject({ kind: 'chooseInvestigator', decider: { kind: 'lead' } });
    expect(asked?.options.map(({ id }) => id)).toEqual(['alice', 'bob']);
    expect(table.board.perInvestigator('resources')).toEqual({ alice: 0, bob: 1 });
  });

  it('is resolved by alice without asking when she plays alone', () => {
    const table = PlayTable.start(shrineNextToHall);

    table.play(revealLocation(shrine));

    expect(table.state.pending).toEqual([]);
    expect(table.board.perInvestigator('resources')).toEqual({ alice: 1 });
  });
});

describe('a reverse side about the investigator who made the act advance (advanceActByYou)', () => {
  const bob = investigatorId('bob');
  const vault = instanceId('vault');
  const secondAct = instanceId('second_act');
  /**
   * "After an investigator enters the vault, advance." Its reverse side: "The investigator who just
   * entered the vault must test [willpower] (4)."
   */
  const intoTheVault = blankAct('into_the_vault', {
    abilities: [
      whenAnInvestigatorEnters(cardCode('vault'), advanceActByYou()),
      whenAdvanced(onChosen(whoeverResolvesIt(), skillTest('willpower', 4))),
    ],
  });
  /** Alice in the hall next to `ofVault`, with the act that waits for someone to enter it. */
  const hallAndVault = (ofVault: CardStats) =>
    newGame()
      .withAgenda(agenda1, firstAgendaCard)
      .withAct(instanceId('first_act'), intoTheVault)
      .withAct(secondAct, secondActCard)
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(vault, ofVault, { revealed: true })
      .withConnection(hall, vault)
      .withInvestigator(alice, { locationId: hall });
  const quietVault = blankLocation('vault');

  it('has bob, who entered the vault, take the test without asking who does', () => {
    const table = PlayTable.start(
      hallAndVault(quietVault).withInvestigator(bob, { locationId: hall }),
    );

    table.moveTo(bob, vault, { free: true });

    expect(table.state.pending).toMatchObject([
      { decider: { kind: 'investigator', investigatorId: bob }, skillTest: { difficulty: 4 } },
    ]);
  });

  it('asks the lead who takes the test when the act advanced by hand, and gives it to bob, whom she picks', () => {
    const table = PlayTable.start(
      hallAndVault(quietVault).withInvestigator(bob, { locationId: hall }),
    );

    table.play({ type: 'Advance', deck: 'act' });
    const [asked] = table.state.pending;
    table.play(answer('pick:first_act', bob));

    expect(asked).toMatchObject({ kind: 'chooseInvestigator', decider: { kind: 'lead' } });
    expect(table.state.pending).toMatchObject([
      { decider: { kind: 'investigator', investigatorId: bob }, skillTest: { difficulty: 4 } },
    ]);
  });

  it('gives alice the test without asking who takes it when she plays alone and the act advanced by hand', () => {
    const table = PlayTable.start(hallAndVault(quietVault));

    table.play({ type: 'Advance', deck: 'act' });

    expect(table.state.pending).toMatchObject([
      { decider: { kind: 'investigator', investigatorId: alice }, skillTest: { difficulty: 4 } },
    ]);
  });

  it('advances without a test once the vault defeated bob as he entered it', () => {
    const deadlyVault = blankLocation('vault', {
      abilities: [afterEntering({ type: 'DefeatInvestigator', investigatorId: you() })],
    });
    const table = PlayTable.start(
      hallAndVault(deadlyVault).withInvestigator(bob, { locationId: hall }),
    );

    table.moveTo(bob, vault, { free: true });

    expect(table.state.pending).toEqual([]);
    expect(table.state.act.current).toBe(secondAct);
  });
});

describe('objectives on the victory display', () => {
  const cultist = trait('Cultist');
  const newcomer = instanceId('newcomer');
  /** "If there are 2 unique Cultist enemies in the victory display, advance." */
  const twoCultistsAct = blankAct('two_cultists_act', {
    abilities: [
      whenVictoryDisplayHolds(
        eachInZone({ kind: 'victoryDisplay' }, { trait: cultist, unique: true }),
        2,
        advanceAct(),
      ),
    ],
  });
  /**
   * Alice in the hall with `newcomer`, an enemy worth 1 victory; one unique Cultist is in the
   * victory display already, and act 1 waits for two.
   */
  const displayTable = (newcomerCard: CardStats) =>
    newGame()
      .withAgenda(agenda1, firstAgendaCard)
      .withAct(act1, twoCultistsAct)
      .withAct(act2, secondActCard)
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withCard(
        instanceId('first_cultist'),
        blankEnemy('first_cultist', { traits: [cultist], unique: true, victory: 1 }),
        victoryDisplay,
      )
      .withCard(newcomer, newcomerCard, atLocation(hall), { faceUp: true })
      .withInvestigator(alice, { locationId: hall });

  it.each([
    {
      newcomer: 'a unique Cultist',
      card: blankEnemy('unique_cultist', { traits: [cultist], unique: true, victory: 1 }),
      act: act2,
    },
    {
      newcomer: 'a Cultist that is not unique',
      card: blankEnemy('plain_cultist', { traits: [cultist], victory: 1 }),
      act: act1,
    },
    {
      newcomer: 'a unique Monster',
      card: blankEnemy('unique_monster', { traits: [trait('Monster')], unique: true, victory: 1 }),
      act: act1,
    },
  ])('with $newcomer defeated, the act is $act', ({ card, act }) => {
    const { context, state: started } = displayTable(card).start();

    const { state } = execute(context, started, { type: 'DefeatEnemy', enemyId: newcomer });

    expect(state.cards[newcomer]?.zone).toEqual(victoryDisplay);
    expect(state.act.current).toBe(act);
  });

  it('advances when a unique Cultist is put into the victory display without a defeat (by an effect such as a Parley)', () => {
    const { context, state: started } = displayTable(
      blankEnemy('unique_cultist', { traits: [cultist], unique: true, victory: 1 }),
    ).start();

    const { state } = execute(context, started, {
      type: 'MoveCard',
      cardId: newcomer,
      to: victoryDisplay,
    });

    expect(state.act.current).toBe(act2);
  });
});

describe('objectives on the victory display and beneath the act', () => {
  const elite = trait('Elite');
  const suspect = instanceId('suspect');
  const eliteSuspect = blankEnemy('elite_suspect', { traits: [elite], victory: 1 });
  /** "If there are 2 Elite enemies in the victory display and/or under the act, advance." */
  const displayOrBeneathAct = blankAct('display_or_beneath_act', {
    abilities: [
      whenVictoryDisplayHolds(
        eachInZone([{ kind: 'victoryDisplay' }, { kind: 'beneath', hostId: { ref: 'self' } }], {
          trait: elite,
        }),
        2,
        advanceAct(),
      ),
    ],
  });
  /** The same objective on the victory display alone. */
  const displayOnlyAct = blankAct('display_only_act', {
    abilities: [
      whenVictoryDisplayHolds(
        eachInZone({ kind: 'victoryDisplay' }, { trait: elite }),
        2,
        advanceAct(),
      ),
    ],
  });
  /**
   * Alice in the hall with an Elite suspect there; one Elite enemy is in the victory display
   * already, and act 1 (`firstAct`) waits for two.
   */
  const suspectTable = (firstAct: CardStats) =>
    newGame()
      .withAgenda(agenda1, firstAgendaCard)
      .withAct(act1, firstAct)
      .withAct(act2, secondActCard)
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withCard(instanceId('defeated_elite'), eliteSuspect, victoryDisplay)
      .withCard(suspect, eliteSuspect, atLocation(hall), { faceUp: true })
      .withInvestigator(alice, { locationId: hall });

  it.each([
    { objective: 'the display and beneath the act', act: displayOrBeneathAct, current: act2 },
    { objective: 'the display alone', act: displayOnlyAct, current: act1 },
  ])(
    'counting $objective, a suspect placed beneath the act leaves act $current current',
    ({ act, current }) => {
      const { context, state: started } = suspectTable(act).start();

      const { state } = execute(context, started, {
        type: 'MoveCard',
        cardId: suspect,
        to: { kind: 'beneath', hostId: act1 },
      });

      expect(state.act.current).toBe(current);
    },
  );

  it('does not count a card beneath a location', () => {
    const { context, state: started } = suspectTable(displayOrBeneathAct).start();

    const { state } = execute(context, started, {
      type: 'MoveCard',
      cardId: suspect,
      to: { kind: 'beneath', hostId: hall },
    });

    expect(state.act.current).toBe(act1);
  });
});

describe("objectives on a card's own tokens", () => {
  /** "If there are 2 clues on this Act, advance." */
  const twoClueAct = blankAct('two_clue_act', {
    abilities: [whenTokensOnSelf('clue', fixed(2), advanceAct())],
  });
  /** Alice in the hall; the current act holds `clues` clues and advances at 2. */
  const actWithClues = (clues: number) =>
    newGame()
      .withAgenda(agenda1, firstAgendaCard)
      .withCard(act1, twoClueAct, { kind: 'actDeck' }, { faceUp: true, tokens: { clue: clues } })
      .withAct(act2, secondActCard)
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall });
  const placeClueOnAct: Command = placeCluesOn(act1, 1);

  it.each([
    { clues: 1, current: act2, outcome: 'advances' },
    { clues: 0, current: act1, outcome: 'stays' },
  ])('$outcome when a clue is placed on the act holding $clues', ({ clues, current }) => {
    const { context, state: started } = actWithClues(clues).start();

    const { state } = execute(context, started, placeClueOnAct);

    expect(state.act.current).toBe(current);
  });

  it('advances when a clue is moved onto the act holding 1, as when one is placed', () => {
    const cultist = instanceId('cultist');
    const { context, state: started } = actWithClues(1)
      .withCard(cultist, blankEnemy('cultist'), atLocation(hall), { tokens: { clue: 1 } })
      .start();

    const { state } = execute(context, started, moveTokens(cultist, 'clue', 1, act1));

    expect(state.act.current).toBe(act2);
  });

  it('does not fire for a clue put on by hand, a correction', () => {
    const { context, state: started } = actWithClues(1).start();

    const { state } = execute(context, started, {
      type: 'ManualAdjust',
      adjustment: { kind: 'tokens', cardId: act1, token: 'clue', delta: 1 },
    });

    expect(state.act.current).toBe(act1);
  });
});

describe("objectives on another card's tokens", () => {
  const witness = instanceId('witness');
  const bystander = instanceId('bystander');
  const witnessCard = blankAsset('witness');
  /** "If there are 2 clues on the Witness: You must remove them and immediately advance." */
  const witnessAct = blankAct('witness_act', {
    abilities: [
      whenTokensOn(
        witnessCard.code,
        'clue',
        fixed(2),
        removeTokens(onlyCopy(witnessCard.code), 'clue', 'all'),
        advanceAct(),
      ),
    ],
  });
  /** Alice in the hall with the witness and another bystander; the witness act is current. */
  const witnessTable = ({
    witnessClues,
    bystanderClues,
  }: {
    witnessClues: number;
    bystanderClues: number;
  }) =>
    newGame()
      .withAgenda(agenda1, firstAgendaCard)
      .withAct(act1, witnessAct)
      .withAct(act2, secondActCard)
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(witness, witnessCard, atLocation(hall), { tokens: { clue: witnessClues } })
      .withCard(bystander, blankAsset('bystander'), atLocation(hall), {
        tokens: { clue: bystanderClues },
      });

  it.each([
    { witnessClues: 1, current: act2, left: 0, outcome: 'removes them and advances' },
    { witnessClues: 0, current: act1, left: 1, outcome: 'stays' },
  ])(
    '$outcome when a clue is placed on the witness holding $witnessClues',
    ({ witnessClues, current, left }) => {
      const { context, state: started } = witnessTable({ witnessClues, bystanderClues: 0 }).start();

      const { state } = execute(context, started, placeCluesOn(witness, 1));

      expect(state.act.current).toBe(current);
      expect(state.cards[witness]?.tokens.clue ?? 0).toBe(left);
    },
  );

  it('stays when the clue is placed on another card, however many it holds', () => {
    const { context, state: started } = witnessTable({
      witnessClues: 2,
      bystanderClues: 1,
    }).start();

    const { state } = execute(context, started, placeCluesOn(bystander, 1));

    expect(state.act.current).toBe(act1);
  });
});

describe('abilities with a condition on the current act', () => {
  const bob = investigatorId('bob');
  const trappedAct = blankAct('trapped_act');
  const finalAct = blankAct('final_act');
  /** "If it is the trapped act, (→R3)." */
  const trappedAgenda = blankAgenda('trapped_agenda', fixed(3), {
    abilities: [duringAct([trappedAct.code], whenAdvanced(endScenario(resolutionId('R3'))))],
  });
  /** Alice and bob in the hall, with the trapped agenda current. */
  const trappedTable = newGame()
    .withAgenda(agenda1, trappedAgenda)
    .withAgenda(agenda2, secondAgendaCard)
    .withLocation(hall, blankLocation('hall'), { revealed: true })
    .withInvestigator(alice, { locationId: hall })
    .withInvestigator(bob, { locationId: hall });

  it('fires while its act is current', () => {
    const { context, state: started } = trappedTable.withAct(act1, trappedAct).start();

    const { state } = execute(context, started, { type: 'Advance', deck: 'agenda' });

    expect(state.meta).toMatchObject({ ended: true, resolution: resolutionId('R3') });
  });

  it('does not fire while another act is current', () => {
    const { context, state: started } = trappedTable.withAct(act1, finalAct).start();

    const { state } = execute(context, started, { type: 'Advance', deck: 'agenda' });

    expect(state.meta.ended).toBeUndefined();
    expect(state.agenda.current).toBe(agenda2);
  });
});

describe('a choice for the lead investigator', () => {
  const bob = investigatorId('bob');
  /** "The lead investigator must decide: burn the house (→R1), or leave it standing and take 1 horror." */
  const finalAct = blankAct('final_act', {
    abilities: [
      whenAdvanced(
        leadDecides(decisionId('burn_or_spare'), 'Burn the house?', [
          { id: 'burn', label: 'Burn it', effects: [endScenario(resolutionId('R1'))] },
          {
            id: 'spare',
            label: 'Leave it',
            effects: [direct(takeHorror(1, { ref: 'lead' }))],
          },
        ]),
      ),
    ],
  });
  /** Alice, the lead, and bob in the hall, with the final act current. */
  const finalTable = newGame()
    .withAct(act1, finalAct)
    .withAct(act2, secondActCard)
    .withLocation(hall, blankLocation('hall'), { revealed: true })
    .withInvestigator(alice, { locationId: hall })
    .withInvestigator(bob, { locationId: hall });

  it('asks the lead once the card has advanced', () => {
    const { context, state: started } = finalTable.start();

    const { state } = execute(context, started, { type: 'Advance', deck: 'act' });

    expect(state.pending).toMatchObject([
      {
        id: decisionId('burn_or_spare'),
        prompt: 'Burn the house?',
        decider: { kind: 'lead' },
        options: [{ id: 'burn' }, { id: 'spare' }],
      },
    ]);
  });

  it.each([
    { optionId: 'burn', ended: true, aliceHorror: 0 },
    { optionId: 'spare', ended: undefined, aliceHorror: 1 },
  ])('runs the effects of the answer $optionId', ({ optionId, ended, aliceHorror }) => {
    const { context, state: started } = finalTable.start();
    const asked = stateAfter(context, started, { type: 'Advance', deck: 'act' });

    const state = stateAfter(context, asked, answer('burn_or_spare', optionId));

    expect(state.meta.ended).toBe(ended);
    expect(tokensOf(state, alice).horror).toBe(aliceHorror);
    expect(state.pending).toEqual([]);
  });
});

describe('a choice for the investigator who drew the card', () => {
  const bob = investigatorId('bob');
  const offer = instanceId('offer');
  /**
   * The drawer chooses: draw 2 and 2 doom, or 2 horror (like Offer of Power). The draw is done at
   * the table, so its option only places the doom.
   */
  const offerCard = blankTreachery('offer', {
    abilities: [
      whenRevealed(
        youMustEither(decisionId('offer'), 'Draw or take horror?', [
          { id: 'draw', label: 'Draw 2 cards, 2 doom', effects: [placeDoomOnAgenda(2)] },
          { id: 'horror', label: 'Take 2 horror', effects: [direct(takeHorror(2))] },
        ]),
      ),
    ],
  });
  /** Alice, the lead, and bob in the hall; bob draws the offer. */
  const offerTable = newGame()
    .withAgenda(agenda1, firstAgendaCard)
    .withLocation(hall, blankLocation('hall'), { revealed: true })
    .withInvestigator(alice, { locationId: hall })
    .withInvestigator(bob, { locationId: hall })
    .withCard(offer, offerCard, { kind: 'encounterDeck' });
  const bobDraws: Command = { type: 'DrawCard', investigatorId: bob, from: encounterDeck };

  it('asks the drawer, not the lead', () => {
    const { context, state: started } = offerTable.start();

    const { state } = runFrom(context, started, [bobDraws, resolveRevelation('offer')]);

    expect(state.pending).toMatchObject([
      {
        id: decisionId('offer'),
        decider: { kind: 'investigator', investigatorId: bob },
        options: [{ id: 'draw' }, { id: 'horror' }],
      },
    ]);
  });

  it.each([
    { optionId: 'draw', agendaDoom: 2, bobHorror: 0 },
    { optionId: 'horror', agendaDoom: undefined, bobHorror: 2 },
  ])('runs the effects of the answer $optionId', ({ optionId, agendaDoom, bobHorror }) => {
    const { context, state: started } = offerTable.start();
    const asked = stateAfter(context, started, bobDraws, resolveRevelation('offer'));

    const state = stateAfter(context, asked, answer('offer', optionId));

    expect(state.cards[agenda1]?.tokens.doom).toBe(agendaDoom);
    expect(tokensOf(state, bob).horror).toBe(bobHorror);
    expect(tokensOf(state, alice).horror).toBe(0);
  });
});

describe('a choice whose options are offered only while their condition holds', () => {
  const rebirth = instanceId('rebirth');
  /** The drawer takes 2 damage or 2 horror, whichever they have more of (like Ashen Rebirth). */
  const rebirthCard = blankTreachery('rebirth', {
    abilities: [
      whenRevealed(
        youMustEither(decisionId('rebirth'), 'Damage or horror?', [
          {
            id: 'damage',
            label: 'Take 2 damage',
            when: atLeast(statOf(you(), 'damage'), statOf(you(), 'horror')),
            effects: [direct(takeDamage(2))],
          },
          {
            id: 'horror',
            label: 'Take 2 horror',
            when: atLeast(statOf(you(), 'horror'), statOf(you(), 'damage')),
            effects: [direct(takeHorror(2))],
          },
        ]),
      ),
    ],
  });
  const aliceDraws: Command = { type: 'DrawCard', investigatorId: alice, from: encounterDeck };

  it.each([
    { damage: 2, horror: 1, damageAfter: 4, horrorAfter: 1 },
    { damage: 0, horror: 1, damageAfter: 0, horrorAfter: 3 },
  ])(
    'with $damage damage and $horror horror alice takes the one she has more of, unasked',
    ({ damage, horror, damageAfter, horrorAfter }) => {
      const { context, state: started } = newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withInvestigator(alice, {
          locationId: hall,
          health: 9,
          sanity: 9,
          tokens: { damage, horror },
        })
        .withCard(rebirth, rebirthCard, { kind: 'encounterDeck' })
        .start();

      const state = stateAfter(context, started, aliceDraws, resolveRevelation('rebirth'));

      expect(state.pending).toEqual([]);
      expect(tokensOf(state, alice)).toMatchObject({ damage: damageAfter, horror: horrorAfter });
    },
  );

  it('asks alice with as much damage as horror which she takes', () => {
    const { context, state: started } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, {
        locationId: hall,
        health: 9,
        sanity: 9,
        tokens: { damage: 1, horror: 1 },
      })
      .withCard(rebirth, rebirthCard, { kind: 'encounterDeck' })
      .start();

    const state = stateAfter(context, started, aliceDraws, resolveRevelation('rebirth'));

    expect(state.pending).toMatchObject([
      { id: decisionId('rebirth'), options: [{ id: 'damage' }, { id: 'horror' }] },
    ]);
  });
  it('resolves the effects of the one option left in turn: the second relic is picked from what the first left set aside', () => {
    const idol = instanceId('idol');
    const mask = instanceId('mask');
    const pickARelic = { ref: 'pick', among: eachInZone(setAside), chooser: 'you' } as const;
    /** One option, which always holds: "Move a set-aside relic to the victory display. Repeat this." */
    const relicCard = blankTreachery('relics', {
      abilities: [
        whenRevealed(
          youMustEither(decisionId('relics'), 'Take the relics?', [
            {
              id: 'take',
              label: 'Take them',
              when: atLeast(statOf(you(), 'horror'), statOf(you(), 'damage')),
              effects: [move(pickARelic, victoryDisplay), move(pickARelic, victoryDisplay)],
            },
          ]),
        ),
      ],
    });
    const { context, state: started } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(instanceId('relics'), relicCard, { kind: 'encounterDeck' })
      .withCard(idol, blankTreachery('idol'), setAside)
      .withCard(mask, blankTreachery('mask'), setAside)
      .start();

    const asked = stateAfter(context, started, aliceDraws, resolveRevelation('relics'));
    expect(asked.pending).toMatchObject([{ options: [{ target: idol }, { target: mask }] }]);

    const state = stateAfter(context, asked, answer('pick:relics', 'idol'));
    expect(state.pending).toEqual([]);
    expect(state.cards[idol]?.zone).toEqual(victoryDisplay);
    expect(state.cards[mask]?.zone).toEqual(victoryDisplay);
  });

  it('does nothing when no option holds', () => {
    /** One option, for an investigator with at least as many clues as resources. */
    const clueCard = blankTreachery('clue_check', {
      abilities: [
        whenRevealed(
          youMustEither(decisionId('clue_check'), 'Take horror?', [
            {
              id: 'horror',
              label: 'Take 2 horror',
              when: atLeast(statOf(you(), 'clue'), statOf(you(), 'resource')),
              effects: [direct(takeHorror(2))],
            },
          ]),
        ),
      ],
    });
    const { context, state: started } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall, tokens: { clue: 0, resource: 3 } })
      .withCard(instanceId('clue_check'), clueCard, { kind: 'encounterDeck' })
      .start();

    const state = stateAfter(context, started, aliceDraws, resolveRevelation('clue_check'));

    expect(state.pending).toEqual([]);
    expect(tokensOf(state, alice).horror).toBe(0);
  });
});

describe('a choice without the options that cannot be resolved', () => {
  const shadow = instanceId('shadow');
  /** The drawer must either spend 1 clue or take 2 damage (like Hunting Shadow). */
  const shadowCard = blankTreachery('shadow', {
    abilities: [
      whenRevealed(
        youMustEither(decisionId('shadow'), 'Spend a clue or take damage?', [
          { id: 'clue', label: 'Spend 1 clue', effects: [spendClues(1)] },
          { id: 'damage', label: 'Take 2 damage', effects: [direct(takeDamage(2))] },
        ]),
      ),
    ],
  });

  it.each([
    { clues: 1, options: [{ id: 'clue' }, { id: 'damage' }] },
    { clues: 0, options: [{ id: 'damage' }] },
  ])(
    'offers alice with $clues clues only the options that can be resolved',
    ({ clues, options }) => {
      const { context, state: started } = newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withInvestigator(alice, { locationId: hall, tokens: { clue: clues } })
        .withCard(shadow, shadowCard, { kind: 'encounterDeck' })
        .start();

      const { state } = runFrom(context, started, [
        { type: 'DrawCard', investigatorId: alice, from: encounterDeck },
        resolveRevelation('shadow'),
      ]);

      expect(state.pending).toMatchObject([{ id: decisionId('shadow'), options }]);
    },
  );

  it('asks nothing when alice can resolve no option', () => {
    const drained = instanceId('drained');
    /** "You must either spend 1 clue or spend 1 resource." */
    const drainedCard = blankTreachery('drained', {
      abilities: [
        whenRevealed(
          youMustEither(decisionId('drained'), 'Spend a clue or a resource?', [
            { id: 'clue', label: 'Spend 1 clue', effects: [spendClues(1)] },
            {
              id: 'resource',
              label: 'Spend 1 resource',
              effects: [
                {
                  type: 'AdjustInvestigator',
                  investigatorId: { ref: 'windowInvestigator' },
                  token: 'resource',
                  delta: -1,
                },
              ],
            },
          ]),
        ),
      ],
    });
    const { context, state: started } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall, tokens: { clue: 0, resource: 0 } })
      .withCard(drained, drainedCard, { kind: 'encounterDeck' })
      .start();

    const state = stateAfter(
      context,
      started,
      { type: 'DrawCard', investigatorId: alice, from: encounterDeck },
      resolveRevelation('drained'),
    );

    expect(state.pending).toEqual([]);
    expect(tokensOf(state, alice)).toMatchObject({ clue: 0, resource: 0 });
  });

  it('spends the clue alice chose to spend', () => {
    const { context, state: started } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall, tokens: { clue: 1 } })
      .withCard(shadow, shadowCard, { kind: 'encounterDeck' })
      .start();
    const asked = stateAfter(
      context,
      started,
      { type: 'DrawCard', investigatorId: alice, from: encounterDeck },
      resolveRevelation('shadow'),
    );

    const state = stateAfter(context, asked, answer('shadow', 'clue'));

    expect(tokensOf(state, alice)).toMatchObject({ clue: 0, damage: 0 });
  });

  it('asks with all options after a failed test on entering, as the graveyard does', () => {
    const graveyard = instanceId('graveyard');
    const rivertown = instanceId('rivertown');
    /** "After you enter: test willpower (3); if you fail, you must either take 2 horror or move to Rivertown." */
    const graveyardCard = blankLocation('graveyard', {
      abilities: [
        afterEntering(
          skillTest('willpower', 3, {
            onFail: [
              youMustEither(decisionId('graveyard'), 'Horror or Rivertown?', [
                { id: 'horror', label: 'Take 2 horror', effects: [direct(takeHorror(2))] },
                {
                  id: 'move',
                  label: 'Move to Rivertown',
                  effects: [moveTo(onlyCopy(cardCode('rivertown')))],
                },
              ]),
            ],
          }),
        ),
      ],
    });
    const { context, state: started } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(graveyard, graveyardCard, { revealed: true })
      .withLocation(rivertown, blankLocation('rivertown'), { revealed: true })
      .withConnection(hall, graveyard)
      .withInvestigator(alice, { locationId: hall })
      .withTurnOf(alice)
      .start();
    const failed = stateAfter(
      context,
      started,
      { type: 'MoveInvestigator', investigatorId: alice, to: graveyard },
      answer('test:graveyard', 'fail'),
    );

    const state = stateAfter(context, failed, answer('graveyard', 'move'));

    expect(requireInvestigator(state, alice)).toMatchObject({ locationId: rivertown });
    expect(tokensOf(state, alice)).toMatchObject({ horror: 0 });
  });
});

describe('doom on the nearest Cultist enemy, or a search for one', () => {
  const attic = instanceId('attic');
  const chanting = instanceId('chanting');
  /**
   * "Revelation – Place 2 doom on the nearest Cultist enemy. If there are no Cultist enemies in
   * play, search the encounter deck and discard pile for a Cultist enemy and draw it. Shuffle the
   * encounter deck."
   */
  const chantingCard = blankTreachery('chanting', {
    abilities: [
      whenRevealed(placeDoomOn(nearestEnemy({ trait: trait('Cultist') }), 2)),
      ifThereAre(
        eachEnemy({ trait: trait('Cultist') }),
        { max: 0 },
        whenRevealed(searchAndDraw({ trait: trait('Cultist'), typeCode: 'enemy' })),
      ),
      whenRevealed(shuffleEncounterDeck()),
    ],
  });
  const cultistCard = blankEnemy('cultist', { name: 'Cultist', traits: [trait('Cultist')] });
  const monsterCard = blankEnemy('monster', { name: 'Monster', traits: [trait('Monster')] });
  /** Alice in the hall; the cellar is 1 connection away, the attic 2 (hall – cellar – attic). */
  const houseTable = newGame()
    .withLocation(hall, blankLocation('hall'), { revealed: true })
    .withLocation(cellar, blankLocation('cellar'), { revealed: true })
    .withLocation(attic, blankLocation('attic'), { revealed: true })
    .withConnection(hall, cellar)
    .withConnection(cellar, attic)
    .withInvestigator(alice, { locationId: hall })
    .withCard(chanting, chantingCard, { kind: 'encounterDeck' });
  const aliceDraws: Command = { type: 'DrawCard', investigatorId: alice, from: encounterDeck };

  it('places 2 doom on the cultist in the cellar, not on the one in the attic or the nearer monster', () => {
    const { context, state } = houseTable
      .withCard(instanceId('far_cultist'), cultistCard, atLocation(attic))
      .withCard(instanceId('near_cultist'), cultistCard, atLocation(cellar))
      .withCard(instanceId('monster'), monsterCard, atLocation(hall))
      .start();

    const after = stateAfter(context, state, aliceDraws, resolveRevelation('chanting'));

    expect(after.cards[instanceId('near_cultist')]?.tokens.doom).toBe(2);
    expect(after.cards[instanceId('far_cultist')]?.tokens.doom).toBeUndefined();
    expect(after.cards[instanceId('monster')]?.tokens.doom).toBeUndefined();
  });

  it('counts a cultist engaged with alice as at her location', () => {
    const { context, state } = houseTable
      .withCard(instanceId('near_cultist'), cultistCard, atLocation(cellar))
      .withCard(instanceId('engaged_cultist'), cultistCard, engagedWith(alice))
      .start();

    const after = stateAfter(context, state, aliceDraws, resolveRevelation('chanting'));

    expect(after.cards[instanceId('engaged_cultist')]?.tokens.doom).toBe(2);
    expect(after.cards[instanceId('near_cultist')]?.tokens.doom).toBeUndefined();
  });

  it('counts a one-way connection from alice: the cultist she can reach in 1 gets the doom', () => {
    const garden = instanceId('garden');
    const { context, state } = houseTable
      .withLocation(garden, blankLocation('garden'), { revealed: true })
      .withConnection(hall, garden, { oneWay: true })
      .withCard(instanceId('garden_cultist'), cultistCard, atLocation(garden))
      .withCard(instanceId('attic_cultist'), cultistCard, atLocation(attic))
      .start();

    const after = stateAfter(context, state, aliceDraws, resolveRevelation('chanting'));

    expect(after.cards[instanceId('garden_cultist')]?.tokens.doom).toBe(2);
    expect(after.cards[instanceId('attic_cultist')]?.tokens.doom).toBeUndefined();
  });

  it('lets the lead investigator pick between two cultists equally near', () => {
    const { context, state } = houseTable
      .withLocation(instanceId('garden'), blankLocation('garden'), { revealed: true })
      .withConnection(hall, instanceId('garden'))
      .withCard(instanceId('cellar_cultist'), cultistCard, atLocation(cellar))
      .withCard(instanceId('garden_cultist'), cultistCard, atLocation(instanceId('garden')))
      .start();
    const asked = stateAfter(context, state, aliceDraws, resolveRevelation('chanting'));

    const after = stateAfter(context, asked, answer('pick:chanting', 'garden_cultist'));

    expect(asked.pending).toMatchObject([
      {
        kind: 'chooseCard',
        decider: { kind: 'lead' },
        options: [{ id: 'cellar_cultist' }, { id: 'garden_cultist' }],
      },
    ]);
    expect(asked.pending.map((decision) => describeDecision(context, asked, decision))).toEqual([
      'Which enemy does chanting affect? Cultist (cellar) / Cultist (garden) [chooseCard]',
    ]);
    expect(after.cards[instanceId('garden_cultist')]?.tokens.doom).toBe(2);
    expect(after.cards[instanceId('cellar_cultist')]?.tokens.doom).toBeUndefined();
  });

  it('places the doom on a cultist with no path to alice when no other cultist is in play', () => {
    const shed = instanceId('shed');
    const { context, state } = houseTable
      .withLocation(shed, blankLocation('shed'), { revealed: true })
      .withCard(instanceId('shed_cultist'), cultistCard, atLocation(shed))
      .start();

    const after = stateAfter(context, state, aliceDraws, resolveRevelation('chanting'));

    expect(after.cards[instanceId('shed_cultist')]?.tokens.doom).toBe(2);
  });

  it('prefers a cultist alice can reach over one with no path to her', () => {
    const shed = instanceId('shed');
    const { context, state } = houseTable
      .withLocation(shed, blankLocation('shed'), { revealed: true })
      .withCard(instanceId('shed_cultist'), cultistCard, atLocation(shed))
      .withCard(instanceId('attic_cultist'), cultistCard, atLocation(attic))
      .start();

    const after = stateAfter(context, state, aliceDraws, resolveRevelation('chanting'));

    expect(after.cards[instanceId('attic_cultist')]?.tokens.doom).toBe(2);
    expect(after.cards[instanceId('shed_cultist')]?.tokens.doom).toBeUndefined();
  });

  it('places no doom and finds nothing without a cultist in the game, but shuffles the deck', () => {
    const { context, state } = houseTable
      .withCard(instanceId('monster'), monsterCard, atLocation(cellar))
      .withCard(instanceId('deck_card'), blankTreachery('deck_card'), { kind: 'encounterDeck' })
      .start();

    const { state: after, events } = runFrom(context, state, [
      aliceDraws,
      resolveRevelation('chanting'),
    ]);

    const draws = events.filter((event) => event.type === 'EncounterCardDrawn');
    expect(draws.map((event) => event.cardId)).toEqual([chanting]);
    expect(after.cards[instanceId('monster')]?.tokens.doom).toBeUndefined();
    expect(events).toContainEqual(
      expect.objectContaining({ type: 'DeckShuffled', zone: { kind: 'encounterDeck' } }),
    );
  });

  it.each([
    { where: 'the encounter discard', zone: { kind: 'encounterDiscard' } as const },
    { where: 'the encounter deck', zone: { kind: 'encounterDeck' } as const },
  ])('draws a cultist from $where when none is in play, then shuffles the deck', ({ zone }) => {
    const { context, state } = houseTable
      .withCard(instanceId('top_card'), blankTreachery('top_card'), { kind: 'encounterDeck' })
      .withCard(instanceId('hidden_cultist'), cultistCard, zone)
      .start();

    const { state: after, events } = runFrom(context, state, [
      aliceDraws,
      resolveRevelation('chanting'),
    ]);

    // The cultist is drawn and placed, the deck shuffled, and only then is the chanting discarded.
    expect(
      events
        .filter((event) => event.type === 'EncounterCardDrawn' || event.type === 'DeckShuffled')
        .map((event) => (event.type === 'DeckShuffled' ? 'shuffled' : event.cardId)),
    ).toEqual([chanting, instanceId('hidden_cultist'), 'shuffled']);
    expect(after.cards[instanceId('hidden_cultist')]?.zone).toEqual(engagedWith(alice));
    const lastChange = events.filter((event) => event.type !== 'StepResumed').at(-1);
    expect(lastChange).toMatchObject({ type: 'CardMoved', cardId: chanting });
  });

  it('searches for nothing while a cultist is in play', () => {
    const { context, state } = houseTable
      .withCard(instanceId('far_cultist'), cultistCard, atLocation(attic))
      .withCard(instanceId('hidden_cultist'), cultistCard, { kind: 'encounterDeck' })
      .start();

    const { state: after, events } = runFrom(context, state, [
      aliceDraws,
      resolveRevelation('chanting'),
    ]);

    const draws = events.filter((event) => event.type === 'EncounterCardDrawn');
    expect(draws.map((event) => event.cardId)).toEqual([chanting]);
    expect(after.cards[instanceId('hidden_cultist')]?.zone).toEqual({ kind: 'encounterDeck' });
    expect(after.cards[instanceId('far_cultist')]?.tokens.doom).toBe(2);
  });
});

describe('each unengaged Ghoul enemy moving towards a location', () => {
  const parlor = instanceId('parlor');
  const hallGhoul = instanceId('hall_ghoul');
  const cellarGhoul = instanceId('cellar_ghoul');
  const engagedGhoul = instanceId('engaged_ghoul');
  const cellarRat = instanceId('cellar_rat');
  /** "Each unengaged Ghoul enemy moves 1 location towards the Parlor", here as a revelation. */
  const callCard = blankTreachery('call', {
    abilities: [
      whenRevealed(
        moveEnemyTowards(
          eachEnemy({ trait: trait('Ghoul'), unengaged: true }),
          onlyCopy(cardCode('parlor')),
        ),
      ),
    ],
  });
  const ghoulTraitCard = blankEnemy('trait_ghoul', { traits: [trait('Ghoul')] });
  const aloofGhoulCard = blankEnemy('aloof_ghoul', {
    traits: [trait('Ghoul')],
    keywords: [{ name: 'aloof' }],
  });
  const ratCard = blankEnemy('rat', { traits: [trait('Creature')] });

  it('moves the unengaged ghouls one location each, but not the engaged one or the rat', () => {
    /** Alice in the hall; the parlor is 1 connection from the hall, 2 from the cellar (cellar – hall – parlor). */
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(cellar, blankLocation('cellar'), { revealed: true })
      .withLocation(parlor, blankLocation('parlor'), { revealed: true })
      .withConnection(cellar, hall)
      .withConnection(hall, parlor)
      .withInvestigator(alice, { locationId: hall })
      .withCard(instanceId('call'), callCard, { kind: 'encounterDeck' })
      .withCard(hallGhoul, aloofGhoulCard, atLocation(hall))
      .withCard(cellarGhoul, ghoulTraitCard, atLocation(cellar))
      .withCard(engagedGhoul, ghoulTraitCard, engagedWith(alice))
      .withCard(cellarRat, ratCard, atLocation(cellar))
      .start();

    const after = stateAfter(
      context,
      state,
      { type: 'DrawCard', investigatorId: alice, from: encounterDeck },
      resolveRevelation('call'),
    );

    expect(after.cards[hallGhoul]?.zone).toEqual(atLocation(parlor));
    // Arriving ready at alice's location, it engages her.
    expect(after.cards[cellarGhoul]?.zone).toEqual(engagedWith(alice));
    expect(after.cards[engagedGhoul]?.zone).toEqual(engagedWith(alice));
    expect(after.cards[cellarRat]?.zone).toEqual(atLocation(cellar));
  });
});

describe('an effect on each enemy it repeats for', () => {
  /** "For each Ghoul enemy, place 1 doom on that enemy", here as a revelation. */
  const markedCard = blankTreachery('marked', {
    abilities: [forEachEnemy({ trait: trait('Ghoul') }, whenRevealed(placeDoomOn(thatCard(), 1)))],
  });

  it('places 1 doom on each ghoul and none on the rat', () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(instanceId('marked'), markedCard, { kind: 'encounterDeck' })
      .withCard(
        instanceId('hall_ghoul'),
        blankEnemy('hall_ghoul', { traits: [trait('Ghoul')] }),
        atLocation(hall),
      )
      .withCard(
        instanceId('engaged_ghoul'),
        blankEnemy('engaged_ghoul', { traits: [trait('Ghoul')] }),
        engagedWith(alice),
      )
      .withCard(
        instanceId('rat'),
        blankEnemy('rat', { traits: [trait('Creature')] }),
        atLocation(hall),
      )
      .start();

    const after = stateAfter(
      context,
      state,
      { type: 'DrawCard', investigatorId: alice, from: encounterDeck },
      resolveRevelation('marked'),
    );

    expect(after.cards[instanceId('hall_ghoul')]?.tokens.doom).toBe(1);
    expect(after.cards[instanceId('engaged_ghoul')]?.tokens.doom).toBe(1);
    expect(after.cards[instanceId('rat')]?.tokens.doom).toBeUndefined();
  });
});

describe('an effect repeated for each Ghoul enemy in the Hall or Parlor', () => {
  const parlor = instanceId('parlor');
  const omen = instanceId('omen');
  /** "Place 1 doom on the agenda for each Ghoul enemy in the Hall or Parlor", here as a revelation. */
  const omenCard = blankTreachery('omen', {
    abilities: [
      forEachEnemy(
        { trait: trait('Ghoul'), at: [onlyCopy(cardCode('hall')), onlyCopy(cardCode('parlor'))] },
        whenRevealed(placeDoomOnAgenda(1)),
      ),
    ],
  });
  const ghoulTraitCard = blankEnemy('trait_ghoul', { traits: [trait('Ghoul')] });
  const ratCard = blankEnemy('rat', { traits: [trait('Creature')] });
  /** Alice in the hall, with the parlor and the cellar next to it; the first agenda without doom. */
  const house = newGame()
    .withAgenda(agenda1, firstAgendaCard)
    .withLocation(hall, blankLocation('hall'), { revealed: true })
    .withLocation(cellar, blankLocation('cellar'), { revealed: true })
    .withLocation(parlor, blankLocation('parlor'), { revealed: true })
    .withConnection(cellar, hall)
    .withConnection(hall, parlor)
    .withInvestigator(alice, { locationId: hall })
    .withCard(omen, omenCard, { kind: 'encounterDeck' });
  const aliceDraws: Command = { type: 'DrawCard', investigatorId: alice, from: encounterDeck };

  it('places 2 doom for the ghoul engaged with alice in the hall and the one in the parlor', () => {
    const { context, state } = house
      .withCard(instanceId('engaged_ghoul'), ghoulTraitCard, engagedWith(alice))
      .withCard(instanceId('parlor_ghoul'), ghoulTraitCard, atLocation(parlor))
      .withCard(instanceId('cellar_ghoul'), ghoulTraitCard, atLocation(cellar))
      .withCard(instanceId('parlor_rat'), ratCard, atLocation(parlor))
      .start();

    const after = stateAfter(context, state, aliceDraws, resolveRevelation('omen'));

    expect(after.cards[agenda1]?.tokens.doom).toBe(2);
  });

  it('places no doom when the only ghoul is in the cellar', () => {
    const { context, state } = house
      .withCard(instanceId('cellar_ghoul'), ghoulTraitCard, atLocation(cellar))
      .start();

    const after = stateAfter(context, state, aliceDraws, resolveRevelation('omen'));

    expect(after.cards[agenda1]?.tokens.doom).toBeUndefined();
  });
});

describe('an effect repeated for each investigator', () => {
  const bob = investigatorId('bob');
  /** "Each investigator must test willpower (4). Each investigator who fails takes 1 horror." */
  const testingAgenda = blankAgenda('testing_agenda', fixed(3), {
    abilities: [
      forEachInvestigator(
        whenAdvanced(skillTest('willpower', 4, { onFail: [direct(takeHorror(1))] })),
      ),
    ],
  });
  const { context, state: started } = newGame()
    .withAgenda(agenda1, testingAgenda)
    .withAgenda(agenda2, secondAgendaCard)
    .withLocation(hall, blankLocation('hall'), { revealed: true })
    .withInvestigator(alice, { locationId: hall })
    .withInvestigator(bob, { locationId: hall })
    .start();

  it('asks alice, then bob, to test as the agenda advances; only bob, who fails, takes horror', () => {
    const advanced = stateAfter(context, started, { type: 'Advance', deck: 'agenda' });
    const aliceTested = stateAfter(context, advanced, answer('test:agenda1', 'pass'));

    const state = stateAfter(context, aliceTested, answer('test:agenda1', 'fail'));

    expect(advanced.pending).toMatchObject([{ decider: { investigatorId: alice } }]);
    expect(aliceTested.pending).toMatchObject([{ decider: { investigatorId: bob } }]);
    expect(state.investigators.map((inv) => heldTokens(inv, 'horror'))).toEqual([0, 1]);
  });

  it('asks bob first while he is the lead investigator, as player order begins with the lead', () => {
    const bobLeads = { ...started, meta: { ...started.meta, leadInvestigator: bob } };

    const advanced = stateAfter(context, bobLeads, { type: 'Advance', deck: 'agenda' });

    expect(advanced.pending).toMatchObject([{ decider: { investigatorId: bob } }]);
  });
});

describe('a ready enemy that gains doom after the last clue is discovered from a Haunted location, wherever it is', () => {
  const crypt = instanceId('crypt');
  const garden = instanceId('garden');
  const watcher = instanceId('watcher');
  /** "Forced – After the last clue is discovered from a [[Haunted]] location, if this enemy is ready: Place 1 doom on it." */
  const watcherCard = blankEnemy('watcher', {
    abilities: [
      ifCondition(
        thisIsReady(),
        afterTheLastClueIsDiscovered({ trait: trait('Haunted') }, placeDoomOnSelf(1)),
      ),
    ],
  });

  it.each([
    { clues: 2, from: 'the Haunted crypt', at: crypt, watcherIs: 'ready', doom: 1 },
    { clues: 1, from: 'the Haunted crypt', at: crypt, watcherIs: 'ready', doom: 0 },
    { clues: 2, from: 'the garden, not Haunted', at: garden, watcherIs: 'ready', doom: 0 },
    { clues: 2, from: 'the Haunted crypt', at: crypt, watcherIs: 'exhausted', doom: 0 },
  ])(
    'puts $doom doom on the $watcherIs watcher in the hall after alice discovers $clues of the 2 clues of $from',
    ({ clues, at, watcherIs, doom }) => {
      const table = PlayTable.start(
        newGame()
          .withLocation(hall, blankLocation('hall'), { revealed: true })
          .withLocation(crypt, blankLocation('crypt', { traits: [trait('Haunted')] }), {
            revealed: true,
            clues: 2,
          })
          .withLocation(garden, blankLocation('garden'), { revealed: true, clues: 2 })
          .withInvestigator(alice, { locationId: at })
          .withCard(watcher, watcherCard, atLocation(hall))
          .withTurnOf(alice),
      );
      if (watcherIs === 'exhausted') table.play({ type: 'ExhaustCard', cardId: watcher });

      table.play({ type: 'DiscoverClues', investigatorId: alice, locationId: at, amount: clues });

      expect(table.state.cards[watcher]?.tokens.doom ?? 0).toBe(doom);
    },
  );

  /** Alice in the Haunted crypt with 2 clues, two ready watchers in the crypt and the hall. */
  const twoWatchers = () =>
    PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withLocation(crypt, blankLocation('crypt', { traits: [trait('Haunted')] }), {
          revealed: true,
          clues: 2,
        })
        .withInvestigator(alice, { locationId: crypt })
        .withCard(watcher, watcherCard, atLocation(hall))
        .withCard(instanceId('second_watcher'), watcherCard, atLocation(crypt))
        .withTurnOf(alice),
    );
  /** The doom on the watcher and on the second one. */
  const doomOnEach = ({ state }: PlayTable) => ({
    watcher: state.cards[watcher]?.tokens.doom ?? 0,
    secondWatcher: state.cards[instanceId('second_watcher')]?.tokens.doom ?? 0,
  });

  it('puts 1 doom on each of two ready watchers after alice discovers both clues of the crypt', () => {
    const table = twoWatchers();

    table.play({ type: 'DiscoverClues', investigatorId: alice, locationId: crypt, amount: 2 });

    expect(doomOnEach(table)).toEqual({ watcher: 1, secondWatcher: 1 });
  });

  it('puts none on them when a card takes both clues off the crypt, which discovers none', () => {
    const table = twoWatchers();

    table.play({
      type: 'MoveTokens',
      token: 'clue',
      amount: 2,
      from: { card: crypt },
      to: 'pool',
    });

    expect(table.state.cards[crypt]?.tokens.clue ?? 0).toBe(0);
    expect(doomOnEach(table)).toEqual({ watcher: 0, secondWatcher: 0 });
  });
});

describe('a reaction the investigator may use or pass', () => {
  const bob = investigatorId('bob');
  /** "[reaction] After you discover 1 or more clues at this location: Gain 1 resource. (Limit once per round.)" */
  const bankCard = blankLocation('bank', {
    clues: fixed(3),
    abilities: [reaction(afterDiscoveringClues(gainResources(1)), { per: 'round' })],
  });
  const bank = instanceId('bank');
  const aliceDiscovers: Command = {
    type: 'DiscoverClues',
    investigatorId: alice,
    locationId: bank,
    amount: 1,
  };
  const bankTable = () =>
    newGame()
      .withLocation(bank, bankCard, { revealed: true })
      .withInvestigator(alice, { locationId: bank, tokens: { resource: 0 } })
      .withInvestigator(bob, { locationId: bank })
      .withTurnOf(alice)
      .start();

  it("asks alice, who discovered the clue, to use the bank's reaction or pass", () => {
    const { context, state } = bankTable();

    const asked = stateAfter(context, state, aliceDiscovers);

    expect(asked.pending).toMatchObject([
      {
        id: 'reaction:bank:0',
        prompt: 'decision.reaction',
        subject: bank,
        decider: { kind: 'investigator', investigatorId: alice },
        options: [{ id: 'use' }, { id: 'pass' }],
      },
    ]);
  });

  it.each([
    { answered: 'use', resources: 1 },
    { answered: 'pass', resources: 0 },
  ])('gives alice $resources resources when she answers $answered', ({ answered, resources }) => {
    const { context, state } = bankTable();
    const asked = stateAfter(context, state, aliceDiscovers);

    const after = stateAfter(context, asked, answer('reaction:bank:0', answered));

    expect(tokensOf(after, alice).resource).toBe(resources);
    expect(after.pending).toEqual([]);
  });

  it.each([
    { who: 'alice again, this round', discoverer: alice, endsRound: false, asked: [] },
    { who: 'bob, this round', discoverer: bob, endsRound: false, asked: ['reaction:bank:0'] },
    { who: 'alice, next round', discoverer: alice, endsRound: true, asked: ['reaction:bank:0'] },
  ])('offers it to $who after alice used it once: $asked', ({ discoverer, endsRound, asked }) => {
    const { context, state } = bankTable();
    const used = stateAfter(context, state, aliceDiscovers, answer('reaction:bank:0', 'use'));
    const later = endsRound
      ? { ...used, meta: { ...used.meta, round: used.meta.round + 1 } }
      : used;

    const after = stateAfter(context, later, {
      type: 'DiscoverClues',
      investigatorId: discoverer,
      locationId: bank,
      amount: 1,
    });

    expect(after.pending.map((decision) => decision.id)).toEqual(asked);
  });

  it('offers it to alice again after she passed', () => {
    const { context, state } = bankTable();
    const passed = stateAfter(context, state, aliceDiscovers, answer('reaction:bank:0', 'pass'));

    const after = stateAfter(context, passed, aliceDiscovers);

    expect(after.pending.map((decision) => decision.id)).toEqual(['reaction:bank:0']);
  });

  it('resolves a forced ability on the same discovery before it asks about the reaction', () => {
    /** "[reaction] After you discover clues here: Gain 1 resource." and "Forced – After you discover clues here: Take 1 horror." */
    const cursedBankCard = blankLocation('cursed_bank', {
      clues: fixed(3),
      abilities: [
        reaction(afterDiscoveringClues(gainResources(1))),
        afterDiscoveringClues(direct(takeHorror(1))),
      ],
    });
    const { context, state } = newGame()
      .withLocation(bank, cursedBankCard, { revealed: true })
      .withInvestigator(alice, { locationId: bank })
      .withTurnOf(alice)
      .start();

    const asked = stateAfter(context, state, aliceDiscovers);

    expect(tokensOf(asked, alice).horror).toBe(1);
    expect(asked.pending.map((decision) => decision.id)).toEqual(['reaction:bank:0']);
  });

  it.each([
    { where: 'at the vault', locationId: instanceId('vault'), asked: ['reaction:vault:0'] },
    { where: 'in the hall', locationId: hall, asked: [] },
  ])(
    'offers the vault reaction at the end of her turn to alice $where: $asked',
    ({ locationId, asked }) => {
      /** "[reaction] At the end of your turn: Gain 1 resource." */
      const vaultCard = blankLocation('vault', {
        abilities: [reaction(atEndOfTurn(gainResources(1)))],
      });
      const { context, state } = newGame()
        .withLocation(instanceId('vault'), vaultCard, { revealed: true })
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withInvestigator(alice, { locationId })
        .withTurnOf(alice)
        .start();

      const after = stateAfter(context, state, { type: 'EndTurn', investigatorId: alice });

      expect(after.pending.map((decision) => decision.id)).toEqual(asked);
    },
  );

  it('rejects a second use by alice in the same round', () => {
    const { context, state } = bankTable();
    const useBank: Command = {
      type: 'UseAbility',
      cardId: bank,
      investigatorId: alice,
      ability: 0,
    };
    const used = stateAfter(context, state, useBank);

    expect(rejectionFrom(context, used, useBank)).toEqual({
      code: 'abilityLimitReached',
      cardId: bank,
      ability: 0,
      investigatorId: alice,
    });
  });
});

describe('an effect on an investigator the window investigator picks', () => {
  const bob = investigatorId('bob');
  const carol = investigatorId('carol');
  /** "Forced – After you discover clues here: Heal 1 horror from an investigator at this location." */
  const chapelCard = blankLocation('chapel', {
    clues: fixed(3),
    abilities: [afterDiscoveringClues(heal('horror', 1, anInvestigator({ at: thisLocation() })))],
  });
  const chapel = instanceId('chapel');
  const aliceDiscovers: Command = {
    type: 'DiscoverClues',
    investigatorId: alice,
    locationId: chapel,
    amount: 1,
  };

  it('asks alice to pick between herself and bob, who both have horror, leaving carol away out', () => {
    const { context, state } = newGame()
      .withLocation(chapel, chapelCard, { revealed: true })
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: chapel, sanity: 6, tokens: { horror: 1 } })
      .withInvestigator(bob, { locationId: chapel, sanity: 6, tokens: { horror: 1 } })
      .withInvestigator(carol, { locationId: hall, sanity: 6, tokens: { horror: 1 } })
      .withTurnOf(alice)
      .start();

    const asked = stateAfter(context, state, aliceDiscovers);

    expect(asked.pending).toMatchObject([
      {
        id: 'pick:chapel',
        kind: 'chooseInvestigator',
        decider: { kind: 'investigator', investigatorId: alice },
      },
    ]);
    expect(asked.pending[0]?.options.map((option) => option.id)).toEqual(['alice', 'bob']);
  });

  it('heals alice without asking when bob there has no horror to heal', () => {
    const { context, state } = newGame()
      .withLocation(chapel, chapelCard, { revealed: true })
      .withInvestigator(alice, { locationId: chapel, sanity: 6, tokens: { horror: 1 } })
      .withInvestigator(bob, { locationId: chapel, sanity: 6 })
      .withTurnOf(alice)
      .start();

    const after = stateAfter(context, state, aliceDiscovers);

    expect(tokensOf(after, alice).horror).toBe(0);
    expect(after.pending).toEqual([]);
  });

  it('heals bob when alice picks him', () => {
    const { context, state } = newGame()
      .withLocation(chapel, chapelCard, { revealed: true })
      .withInvestigator(alice, { locationId: chapel, sanity: 6, tokens: { horror: 1 } })
      .withInvestigator(bob, { locationId: chapel, sanity: 6, tokens: { horror: 1 } })
      .withTurnOf(alice)
      .start();

    const after = stateAfter(context, state, aliceDiscovers, answer('pick:chapel', 'bob'));

    expect(tokensOf(after, alice).horror).toBe(1);
    expect(tokensOf(after, bob).horror).toBe(0);
  });

  it('heals alice without asking when she is the only one there', () => {
    const { context, state } = newGame()
      .withLocation(chapel, chapelCard, { revealed: true })
      .withInvestigator(alice, { locationId: chapel, sanity: 6, tokens: { horror: 1 } })
      .withTurnOf(alice)
      .start();

    const after = stateAfter(context, state, aliceDiscovers);

    expect(tokensOf(after, alice).horror).toBe(0);
    expect(after.pending).toEqual([]);
  });
});

describe('a search for 1 copy per investigator', () => {
  const bob = investigatorId('bob');
  /** "Revelation – Take 1 horror." */
  const omenCard = blankTreachery('omen', {
    name: 'Omen',
    abilities: [whenRevealed(direct(takeHorror(1)))],
  });
  /** "The lead investigator searches the encounter deck and discard pile for 1 [per_investigator] copies of Omen and draws them." */
  const searchingAgenda = blankAgenda('searching_agenda', fixed(3), {
    abilities: [whenAdvanced(searchAndDrawCopies(omenCard.code, perInvestigator(1), lead()))],
  });
  const searchTable = newGame()
    .withAgenda(agenda1, searchingAgenda)
    .withAgenda(agenda2, secondAgendaCard)
    .withLocation(hall, blankLocation('hall'), { revealed: true })
    .withInvestigator(alice, { locationId: hall })
    .withCard(instanceId('deck_omen'), omenCard, { kind: 'encounterDeck' })
    .withCard(instanceId('discard_omen'), omenCard, { kind: 'encounterDiscard' })
    .withCard(instanceId('last_omen'), omenCard, { kind: 'encounterDiscard' });

  it('has alice, the lead, draw the copy in the deck first, then the first one in the discard', () => {
    const { context, state: started } = searchTable
      .withInvestigator(bob, { locationId: hall })
      .start();

    const advanced = stateAfter(context, started, { type: 'Advance', deck: 'agenda' });
    const firstResolved = stateAfter(context, advanced, resolveRevelation('deck_omen'));
    const state = stateAfter(context, firstResolved, resolveRevelation('discard_omen'));

    expect(advanced.pending).toMatchObject([
      { id: 'revelation:deck_omen', decider: { investigatorId: alice } },
    ]);
    expect(firstResolved.pending).toMatchObject([{ id: 'revelation:discard_omen' }]);
    expect(state.pending).toEqual([]);
  });

  it('draws one copy for alice alone', () => {
    const { context, state: started } = searchTable.start();

    const advanced = stateAfter(context, started, { type: 'Advance', deck: 'agenda' });
    const state = stateAfter(context, advanced, resolveRevelation('deck_omen'));

    expect(state.pending).toEqual([]);
    expect(tokensOf(state, alice).horror).toBe(1);
  });
});

describe('a card drawn again in the same chain', () => {
  /** "Revelation – Take 1 horror." */
  const omenCard = blankTreachery('omen', {
    name: 'Omen',
    abilities: [whenRevealed(direct(takeHorror(1)))],
  });
  /** An agenda whose reverse side draws an Omen from the discard pile twice. */
  const twiceDrawingAgenda = blankAgenda('twice_drawing_agenda', fixed(3), {
    abilities: [
      whenAdvanced(
        drawCard(encounterDiscard, { match: { name: 'Omen' }, who: lead() }),
        drawCard(encounterDiscard, { match: { name: 'Omen' }, who: lead() }),
      ),
    ],
  });

  it('asks again for the cancelled Omen the second draw takes back out of the discard', () => {
    const { context, state: started } = newGame()
      .withAgenda(agenda1, twiceDrawingAgenda)
      .withAgenda(agenda2, secondAgendaCard)
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      // A card in the deck, so the deck isn't refilled from the discard as the game starts.
      .withCard(instanceId('deck_card'), blankTreachery('deck_card'), { kind: 'encounterDeck' })
      .withCard(instanceId('only_omen'), omenCard, { kind: 'encounterDiscard' })
      .start();
    const advanced = stateAfter(context, started, { type: 'Advance', deck: 'agenda' });

    const state = stateAfter(context, advanced, cancelRevelation('only_omen'));

    expect(state.pending).toMatchObject([{ id: 'revelation:only_omen' }]);
    expect(state.cards[instanceId('only_omen')]?.zone).toEqual({ kind: 'resolving' });
  });
});

describe('a chain after the scenario ended', () => {
  const elder = instanceId('elder');
  /**
   * "(→R1), and the elder is defeated" on its reverse side, beside an objective "If the elder is
   * defeated, (→R2)" (Sluice Control's success, Queen of Ash).
   */
  const floodingAgenda = blankAgenda('flooding', fixed(3), {
    abilities: [
      whenAdvanced(endScenario(resolutionId('R1')), defeatEnemy(onlyCopy(cardCode('elder')))),
      whenEnemyDefeated(cardCode('elder'), endScenario(resolutionId('R2'))),
    ],
  });

  it('still defeats the elder, but its objective does not end the scenario a second time', () => {
    const { context, state: started } = newGame()
      .withAgenda(agenda1, floodingAgenda)
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(elder, blankEnemy('elder', { keywords: [{ name: 'aloof' }] }), atLocation(hall))
      .start();

    const { state, events } = execute(context, started, { type: 'Advance', deck: 'agenda' });

    expect(events.filter((event) => event.type === 'ScenarioEnded')).toEqual([
      { type: 'ScenarioEnded', resolution: resolutionId('R1') },
    ]);
    expect(state.cards[elder]?.zone).toEqual({ kind: 'encounterDiscard' });
  });
});

describe("a card test's outcomes, resolved after the answer", () => {
  const bob = investigatorId('bob');
  const swoop = instanceId('swoop');
  /** "Test agility (4). If you fail, take 1 horror. Then each investigator takes 1 horror." */
  const swoopCard = blankTreachery('swoop', {
    abilities: [
      whenRevealed(
        skillTest('agility', 4, {
          onFail: [direct(takeHorror(1)), direct(takeHorror(1, { ref: 'eachInvestigator' }))],
        }),
      ),
    ],
  });
  /** "Test willpower (3). If you fail, each investigator takes 1 horror." */
  const screamCard = blankTreachery('scream', {
    abilities: [
      whenRevealed(
        skillTest('willpower', 3, { onFail: [direct(takeHorror(1, { ref: 'eachInvestigator' }))] }),
      ),
    ],
  });
  /** Alice and Bob in the hall. */
  const hallTable = newGame()
    .withLocation(hall, blankLocation('hall'), { revealed: true })
    .withInvestigator(alice, { locationId: hall })
    .withInvestigator(bob, { locationId: hall });
  const aliceDraws: Command = { type: 'DrawCard', investigatorId: alice, from: encounterDeck };

  it('accepts the fail when its first horror defeats alice, and still gives bob 1 horror', () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall, sanity: 6, tokens: { horror: 5 } })
      .withInvestigator(bob, { locationId: hall, sanity: 6 })
      .withCard(swoop, swoopCard, { kind: 'encounterDeck' })
      .start();
    const asked = stateAfter(context, state, aliceDraws, resolveRevelation('swoop'));

    const after = stateAfter(context, asked, answer('test:swoop', 'fail'));

    expect(requireInvestigator(after, alice)).toMatchObject({ status: 'defeated' });
    expect(tokensOf(after, alice)).toMatchObject({ horror: 6 });
    expect(tokensOf(after, bob).horror).toBe(1);
  });

  it('repeats an outcome on each investigator for that outcome only', () => {
    const { context, state } = hallTable
      .withCard(instanceId('scream'), screamCard, { kind: 'encounterDeck' })
      .start();
    const asked = stateAfter(context, state, aliceDraws, resolveRevelation('scream'));
    expect(asked.pending.map((decision) => decision.id)).toEqual(['test:scream']);

    const after = stateAfter(context, asked, answer('test:scream', 'fail'));

    expect(tokensOf(after, alice).horror).toBe(1);
    expect(tokensOf(after, bob).horror).toBe(1);
  });
});

describe('a location chosen once for several effects (onChosen)', () => {
  const shrine = instanceId('shrine');
  const crypt = instanceId('crypt');
  const bob = investigatorId('bob');
  /** "Choose a location with at least 1 investigator. Place 1 doom on it. Each investigator there takes 1 horror." */
  const omenCard = blankTreachery('omen', {
    abilities: [
      whenRevealed(
        onChosen(
          aLocation({ investigators: { min: 1 } }),
          placeDoomOn(thatCard(), 1),
          takeHorror(1, eachInvestigator({ at: thatCard() })),
        ),
      ),
    ],
  });
  /** Alice in the hall, bob in the shrine, nobody in the crypt; alice drew the omen. */
  const omenDrawn = () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withLocation(shrine, blankLocation('shrine'), { revealed: true })
        .withLocation(crypt, blankLocation('crypt'), { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withInvestigator(bob, { locationId: shrine })
        .withCard(instanceId('omen'), omenCard, encounterDeck),
    );
    table.drawEncounterCard(alice);
    table.resolveRevelation(instanceId('omen'));
    return table;
  };

  it('asks alice, its drawer, once, among the hall and the shrine where investigators are', () => {
    const table = omenDrawn();

    expect(table.state.pending).toMatchObject([
      {
        id: decisionId('pick:omen'),
        decider: { kind: 'investigator', investigatorId: alice },
        options: [{ id: hall }, { id: shrine }],
      },
    ]);
  });

  it('puts the doom and the horror both where alice chose: the shrine and bob', () => {
    const table = omenDrawn();

    table.answer(instanceId('omen'), 'shrine');
    table.takeWounds(bob);

    expect(table.state.pending).toEqual([]);
    expect(table.state.cards[shrine]?.tokens.doom).toBe(1);
    expect([tokensOf(table.state, alice).horror, tokensOf(table.state, bob).horror]).toEqual([
      0, 1,
    ]);
  });

  it('puts the doom and the horror on the hall, which the seeded game picks at random, asking nobody', () => {
    const randomOmen = blankTreachery('random_omen', {
      abilities: [
        whenRevealed(
          onChosen(
            randomCard(eachInPlay({ typeCode: 'location', investigators: { min: 1 } })),
            placeDoomOn(thatCard(), 1),
            takeHorror(1, eachInvestigator({ at: thatCard() })),
          ),
        ),
      ],
    });
    const table = PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withLocation(shrine, blankLocation('shrine'), { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withInvestigator(bob, { locationId: shrine })
        .withCard(instanceId('random_omen'), randomOmen, encounterDeck),
    );

    table.drawEncounterCard(alice);
    table.resolveRevelation(instanceId('random_omen'));
    table.takeWounds(alice);

    expect(table.state.pending).toEqual([]);
    expect([table.state.cards[hall]?.tokens.doom, table.state.cards[shrine]?.tokens.doom]).toEqual([
      1,
      undefined,
    ]);
    expect([tokensOf(table.state, alice).horror, tokensOf(table.state, bob).horror]).toEqual([
      1, 0,
    ]);
  });

  it('reads the state each effect before it left: the test counts the doom just placed, 2 + 1', () => {
    const cultist = instanceId('cultist');
    /** "+1 fight for each doom on it." */
    const doomFedCultist = blankEnemy('doom_fed_cultist', {
      fight: 2,
      modifiers: [{ value: 'fight', of: 'self', by: { per: tokensOn(self(), 'doom'), by: 1 } }],
    });
    /** "Place 1 doom on the nearest enemy and test [willpower] (X), where X is its fight." */
    const shadowCard = blankTreachery('shadow', {
      abilities: [
        whenRevealed(
          onChosen(
            nearestEnemy(),
            placeDoomOn(thatCard(), 1),
            skillTest('willpower', 0, {
              difficultyChanges: [plusDifficultyPer(enemyValueOf(thatCard(), 'fight'))],
            }),
          ),
        ),
      ],
    });
    const table = PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withCard(cultist, doomFedCultist, atLocation(hall))
        .withCard(instanceId('shadow'), shadowCard, encounterDeck),
    );

    table.drawEncounterCard(alice);
    table.resolveRevelation(instanceId('shadow'));

    expect(table.state.cards[cultist]?.tokens.doom).toBe(1);
    expect(table.state.pending).toMatchObject([
      { skillTest: { skill: 'willpower', difficulty: 3 } },
    ]);
  });

  it('asks nothing when only one location qualifies: alice and bob share the hall', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withLocation(shrine, blankLocation('shrine'), { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withInvestigator(bob, { locationId: hall })
        .withCard(instanceId('omen'), omenCard, encounterDeck),
    );

    table.drawEncounterCard(alice);
    table.resolveRevelation(instanceId('omen'));
    table.takeWounds(alice);
    table.takeWounds(bob);

    expect(table.state.pending).toEqual([]);
    expect(table.state.cards[hall]?.tokens.doom).toBe(1);
    expect([tokensOf(table.state, alice).horror, tokensOf(table.state, bob).horror]).toEqual([
      1, 1,
    ]);
  });

  it('does nothing when no location holds the investigators it asks for', () => {
    const lonelyOmen = blankTreachery('lonely_omen', {
      abilities: [
        whenRevealed(
          onChosen(aLocation({ investigators: { min: 2 } }), placeDoomOn(thatCard(), 1)),
        ),
      ],
    });
    const table = PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withLocation(shrine, blankLocation('shrine'), { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withInvestigator(bob, { locationId: shrine })
        .withCard(instanceId('lonely_omen'), lonelyOmen, encounterDeck),
    );

    table.drawEncounterCard(alice);
    table.resolveRevelation(instanceId('lonely_omen'));

    expect(table.state.pending).toEqual([]);
    expect([table.state.cards[hall]?.tokens.doom, table.state.cards[shrine]?.tokens.doom]).toEqual([
      undefined,
      undefined,
    ]);
  });
});

describe('a picked card the effect neither moves to nor attaches', () => {
  const shrine = instanceId('shrine');
  const lantern = instanceId('lantern');
  const relic = instanceId('relic');
  const aliceDraws: Command = { type: 'DrawCard', investigatorId: alice, from: encounterDeck };

  it.each([
    {
      among: eachInPlay({ typeCode: 'location' }),
      kind: 'chooseLocation',
      prompt: 'decision.chooseLocationFor',
      options: [{ id: hall }, { id: shrine }],
    },
    {
      among: eachInPlay({ typeCode: 'asset' }),
      kind: 'chooseCard',
      prompt: 'decision.chooseCardFor',
      options: [{ id: lantern }, { id: relic }],
    },
  ])('asks $prompt for doom on one of them', ({ among, kind, prompt, options }) => {
    const omen = blankTreachery('omen', {
      abilities: [whenRevealed(placeDoomOn({ ref: 'pick', among, chooser: 'you' }, 1))],
    });
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(shrine, blankLocation('shrine'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(lantern, blankAsset('lantern'), playAreaOf(alice))
      .withCard(relic, blankAsset('relic'), playAreaOf(alice))
      .withCard(instanceId('omen'), omen, { kind: 'encounterDeck' })
      .start();

    const asked = stateAfter(context, state, aliceDraws, resolveRevelation('omen'));

    expect(asked.pending).toMatchObject([{ id: decisionId('pick:omen'), kind, prompt, options }]);
  });
});

describe('a picked card put on an end of the exploration deck', () => {
  const ruins = instanceId('ruins');
  const swamp = instanceId('swamp');
  const deck = scenarioDeck(explorationDeck);

  it.each<{ end: 'top' | 'bottom'; prompt: string; after: InstanceId[] }>([
    { end: 'top', prompt: 'decision.chooseCardForDeckTop', after: [swamp, ruins] },
    { end: 'bottom', prompt: 'decision.chooseCardForDeckBottom', after: [ruins, swamp] },
  ])('asks alice $prompt and puts the swamp on the $end', ({ end, prompt, after }) => {
    const among = eachInZone(deck, { top: 2 });
    const map = blankTreachery('map', {
      abilities: [whenRevealed(move({ ref: 'pick', among, chooser: 'you' }, deck, end))],
    });
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withScenarioDecks([explorationDeck])
      .withCard(ruins, blankLocation('ruins'), deck)
      .withCard(swamp, blankLocation('swamp'), deck)
      .withCard(instanceId('map'), map, { kind: 'encounterDeck' })
      .start();

    const asked = stateAfter(
      context,
      state,
      { type: 'DrawCard', investigatorId: alice, from: encounterDeck },
      resolveRevelation('map'),
    );

    expect(asked.pending).toMatchObject([
      { kind: 'chooseCard', prompt, options: [{ target: ruins }, { target: swamp }] },
    ]);
    const placed = stateAfter(context, asked, answer('pick:map', swamp));
    expect(placed.order[zoneKey(deck)]).toEqual(after);
  });
});

describe('a pick that leaves out closed locations for those who must move there (openFor)', () => {
  const crypt = instanceId('crypt');
  const shrine = instanceId('shrine');
  const rat = instanceId('rat');
  /** "Investigators cannot enter attached location." */
  const caveIn = blankTreachery('cave_in', {
    restrictions: [{ cannot: 'moveInto', of: 'host' }],
  });
  /** "Enemies cannot move into attached location." */
  const barricade = blankTreachery('barricade', {
    restrictions: [{ cannot: 'enemiesMoveInto', of: 'host' }],
  });
  /**
   * "Revelation – Remove your location from the game. Move each enemy and investigator there to a
   * connecting location."
   */
  const collapse = blankTreachery('collapse', {
    abilities: [
      whenRevealed({
        type: 'RemoveLocation',
        locationId: yourLocation(),
        moveTo: {
          ref: 'pick',
          among: eachInPlay({ typeCode: 'location', connectedTo: yourLocation() }),
          openFor: yourLocation(),
          chooser: 'lead',
        },
      }),
    ],
  });

  /**
   * Where the lead may send alice and the rat engaged with her, as the hall next to the crypt and
   * the shrine collapses with `closing` attached to these: the only place, or the options asked.
   */
  const placesOffered = (closing: { crypt?: CardStats; shrine?: CardStats }) => {
    let game = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(crypt, blankLocation('crypt'), { revealed: true })
      .withLocation(shrine, blankLocation('shrine'), { revealed: true })
      .withConnection(hall, crypt)
      .withConnection(hall, shrine)
      .withInvestigator(alice, { locationId: hall })
      .withCard(rat, blankEnemy('rat'), engagedWith(alice))
      .withCard(instanceId('collapse'), collapse, encounterDeck);
    if (closing.crypt)
      game = game.withCard(instanceId('on_crypt'), closing.crypt, attachedTo(crypt));
    if (closing.shrine)
      game = game.withCard(instanceId('on_shrine'), closing.shrine, attachedTo(shrine));
    const { context, state } = game.start();
    const after = stateAfter(
      context,
      state,
      { type: 'DrawCard', investigatorId: alice, from: encounterDeck },
      resolveRevelation('collapse'),
    );
    const asked = after.pending[0];
    return asked === undefined
      ? [requireInvestigator(after, alice).locationId]
      : asked.options.map(({ id }) => id);
  };

  it.each([
    { closed: 'nothing is closed', closing: {}, places: [crypt, shrine] },
    {
      closed: 'the crypt is closed to investigators',
      closing: { crypt: caveIn },
      places: [shrine],
    },
    { closed: 'the crypt is closed to enemies', closing: { crypt: barricade }, places: [shrine] },
    {
      closed: 'both are closed to investigators',
      closing: { crypt: caveIn, shrine: caveIn },
      places: [crypt, shrine],
    },
    {
      closed: 'the crypt is closed to investigators and the shrine to enemies',
      closing: { crypt: caveIn, shrine: barricade },
      places: [shrine],
    },
  ])('moves alice and the rat to one of $places when $closed', ({ closing, places }) => {
    expect(placesOffered(closing)).toEqual(places);
  });
});

describe("disengaging and moving after a card's test", () => {
  const wings = instanceId('wings');
  const square = instanceId('square');
  const market = instanceId('market');
  const monster = instanceId('monster');
  const nightgaunt = instanceId('nightgaunt');
  const bob = investigatorId('bob');
  /**
   * "Test agility (4). If you fail, take 1 horror. Then, disengage with each non-Nightgaunt enemy
   * engaged with you and move to a Central location." A disengaged enemy engages whoever is still
   * at its location once the move is done.
   */
  const wingsCard = blankTreachery('wings', {
    abilities: [
      whenRevealed(
        skillTest('agility', 4, { onFail: [direct(takeHorror(1))] }),
        disengageFromEachEnemy({ withoutTrait: trait('Nightgaunt') }),
        moveTo(locationWith({ trait: trait('Central') })),
        engageReadyEnemies(),
      ),
    ],
  });
  const centralCard = (code: string) => blankLocation(code, { traits: [trait('Central')] });
  const monsterCard = blankEnemy('monster', { traits: [trait('Monster')] });
  const nightgauntCard = blankEnemy('nightgaunt', { traits: [trait('Nightgaunt')] });
  const aliceDraws: Command = { type: 'DrawCard', investigatorId: alice, from: encounterDeck };

  it('leaves the monster in the hall after the answer, and the nightgaunt moves with alice', () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(square, centralCard('square'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(monster, monsterCard, engagedWith(alice))
      .withCard(nightgaunt, nightgauntCard, engagedWith(alice))
      .withCard(wings, wingsCard, { kind: 'encounterDeck' })
      .start();
    const asked = stateAfter(context, state, aliceDraws, resolveRevelation('wings'));
    expect(asked.cards[monster]?.zone).toEqual(engagedWith(alice));

    const after = stateAfter(context, asked, answer('test:wings', 'pass'));

    expect(after.cards[monster]?.zone).toEqual(atLocation(hall));
    expect(after.cards[nightgaunt]?.zone).toEqual(engagedWith(alice));
    expect(requireInvestigator(after, alice).locationId).toBe(square);
  });

  it("hands alice's monster to bob, who stays in the hall, and keeps bob's own monster on him", () => {
    const bobsMonster = instanceId('bobs_monster');
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(square, centralCard('square'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withInvestigator(bob, { locationId: hall })
      .withCard(monster, monsterCard, engagedWith(alice))
      .withCard(bobsMonster, monsterCard, engagedWith(bob))
      .withCard(wings, wingsCard, { kind: 'encounterDeck' })
      .start();

    const after = stateAfter(
      context,
      state,
      aliceDraws,
      resolveRevelation('wings'),
      answer('test:wings', 'pass'),
    );

    expect(after.cards[monster]?.zone).toEqual(engagedWith(bob));
    expect(after.cards[bobsMonster]?.zone).toEqual(engagedWith(bob));
    expect(requireInvestigator(after, alice).locationId).toBe(square);
  });

  it('does nothing after the test for alice when its horror defeats her', () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(square, centralCard('square'), { revealed: true })
      .withInvestigator(alice, { locationId: hall, sanity: 6, tokens: { horror: 5 } })
      .withCard(monster, monsterCard, engagedWith(alice))
      .withCard(wings, wingsCard, { kind: 'encounterDeck' })
      .start();

    const after = stateAfter(
      context,
      state,
      aliceDraws,
      resolveRevelation('wings'),
      answer('test:wings', 'fail'),
    );

    expect(requireInvestigator(after, alice)).toMatchObject({
      status: 'defeated',
      locationId: hall,
    });
    expect(after.cards[monster]?.zone).toEqual(atLocation(hall));
    expect(after.pending).toEqual([]);
  });

  it('lets alice pick between two Central locations', () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(square, centralCard('square'), { revealed: true })
      .withLocation(market, centralCard('market'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(wings, wingsCard, { kind: 'encounterDeck' })
      .start();
    const asked = stateAfter(
      context,
      state,
      aliceDraws,
      resolveRevelation('wings'),
      answer('test:wings', 'pass'),
    );
    expect(asked.pending).toMatchObject([
      {
        id: decisionId('pick:wings'),
        kind: 'chooseLocation',
        decider: { kind: 'investigator', investigatorId: alice },
        options: [{ id: square }, { id: market }],
      },
    ]);

    const after = stateAfter(context, asked, answer('pick:wings', market));

    expect(requireInvestigator(after, alice).locationId).toBe(market);
  });

  it('moves alice from her Central hall to the square, leaving out her own location', () => {
    const { context, state } = newGame()
      .withLocation(hall, centralCard('hall'), { revealed: true })
      .withLocation(square, centralCard('square'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(wings, wingsCard, { kind: 'encounterDeck' })
      .start();

    const after = stateAfter(
      context,
      state,
      aliceDraws,
      resolveRevelation('wings'),
      answer('test:wings', 'pass'),
    );

    expect(after.pending).toEqual([]);
    expect(requireInvestigator(after, alice).locationId).toBe(square);
  });

  it('leaves alice in her Central hall when there is no other, and the monster engages her again', () => {
    const { context, state } = newGame()
      .withLocation(hall, centralCard('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(monster, monsterCard, engagedWith(alice))
      .withCard(wings, wingsCard, { kind: 'encounterDeck' })
      .start();

    const after = stateAfter(
      context,
      state,
      aliceDraws,
      resolveRevelation('wings'),
      answer('test:wings', 'pass'),
    );

    expect(after.pending).toEqual([]);
    expect(requireInvestigator(after, alice).locationId).toBe(hall);
    expect(after.cards[monster]?.zone).toEqual(engagedWith(alice));
  });
});

describe('a card that gains surge without clues', () => {
  const falseTrail = instanceId('false_trail');
  const nextCard = instanceId('next_card');
  const aliceDraws: Command = { type: 'DrawCard', investigatorId: alice, from: encounterDeck };
  /** "It gains surge", and nothing else. */
  const gainerAbilities = { abilities: [whenRevealed(gainSurge())] };
  /** "If you have no clues, it gains surge. If you have 1 or more clues, test intellect (4)." */
  const falseTrailCard = blankTreachery('false_trail', {
    abilities: [
      ifYouHave('clue', { max: 0 }, whenRevealed(gainSurge())),
      ifYouHave('clue', { min: 1 }, whenRevealed(skillTest('intellect', 4))),
    ],
  });

  it.each([
    { clues: 0, drawn: [falseTrail, nextCard], pending: [] },
    { clues: 1, drawn: [falseTrail], pending: [{ id: decisionId('test:false_trail') }] },
  ])('draws $drawn for alice with $clues clues', ({ clues, drawn, pending }) => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall, tokens: { clue: clues } })
      .withCard(falseTrail, falseTrailCard, { kind: 'encounterDeck' })
      .withCard(nextCard, blankTreachery('next_card'), { kind: 'encounterDeck' })
      .start();

    const { state: after, events } = runFrom(context, state, [
      aliceDraws,
      resolveRevelation('false_trail'),
    ]);

    const draws = events.filter((event) => event.type === 'EncounterCardDrawn');
    expect(draws.map((event) => event.cardId)).toEqual(drawn);
    expect(after.pending).toMatchObject(pending);
  });

  it('places the card before the surge draw', () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall, tokens: { clue: 0 } })
      .withCard(falseTrail, falseTrailCard, { kind: 'encounterDeck' })
      .withCard(nextCard, blankTreachery('next_card'), { kind: 'encounterDeck' })
      .withCard(instanceId('untouched'), blankTreachery('untouched'), { kind: 'encounterDeck' })
      .start();

    const after = stateAfter(context, state, aliceDraws, resolveRevelation('false_trail'));

    expect(after.order[zoneKey({ kind: 'encounterDiscard' })]).toEqual([nextCard, falseTrail]);
  });

  it('keeps no surge for the next draw of the card', () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall, tokens: { clue: 0 } })
      .withCard(falseTrail, falseTrailCard, { kind: 'encounterDeck' })
      .withCard(nextCard, blankTreachery('next_card'), { kind: 'encounterDeck' })
      .withCard(instanceId('untouched'), blankTreachery('untouched'), { kind: 'encounterDeck' })
      .start();
    const surged = stateAfter(
      context,
      state,
      aliceDraws,
      resolveRevelation('false_trail'),
      { type: 'MoveCard', cardId: falseTrail, to: { kind: 'encounterDeck' }, index: 0 },
      { type: 'AdjustInvestigator', investigatorId: alice, token: 'clue', delta: 1 },
    );

    const { events } = runFrom(context, surged, [aliceDraws, resolveRevelation('false_trail')]);

    const draws = events.filter((event) => event.type === 'EncounterCardDrawn');
    expect(draws.map((event) => event.cardId)).toEqual([falseTrail]);
  });

  it('surges once the test that follows the gained surge is answered', () => {
    const asking = instanceId('asking_trail');
    const askingCard = blankTreachery('asking_trail', {
      abilities: [whenRevealed(gainSurge(), skillTest('intellect', 4))],
    });
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(asking, askingCard, { kind: 'encounterDeck' })
      .withCard(nextCard, blankTreachery('next_card'), { kind: 'encounterDeck' })
      .withCard(instanceId('untouched'), blankTreachery('untouched'), { kind: 'encounterDeck' })
      .start();
    const asked = stateAfter(context, state, aliceDraws, resolveRevelation('asking_trail'));

    const { events } = execute(context, asked, answer('test:asking_trail', 'pass'));

    const draws = events.filter((event) => event.type === 'EncounterCardDrawn');
    expect(draws.map((event) => event.cardId)).toEqual([nextCard]);
  });

  it('surges when the revelation puts the card into a threat area after gaining surge', () => {
    const clinging = instanceId('clinging_trail');
    const clingingCard = blankTreachery('clinging_trail', {
      abilities: [whenRevealed(gainSurge(), putIntoThreatArea())],
    });
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(clinging, clingingCard, { kind: 'encounterDeck' })
      .withCard(nextCard, blankTreachery('next_card'), { kind: 'encounterDeck' })
      .withCard(instanceId('untouched'), blankTreachery('untouched'), { kind: 'encounterDeck' })
      .start();

    const { state: after, events } = runFrom(context, state, [
      aliceDraws,
      resolveRevelation('clinging_trail'),
    ]);

    const draws = events.filter((event) => event.type === 'EncounterCardDrawn');
    expect(draws.map((event) => event.cardId)).toEqual([clinging, nextCard]);
    expect(after.cards[clinging]?.zone).toEqual(threatAreaOf(alice));
  });

  it('draws nothing more for a drawer the card defeated', () => {
    const deadly = instanceId('deadly_trail');
    const deadlyCard = blankTreachery('deadly_trail', {
      abilities: [whenRevealed(gainSurge(), direct(takeDamage(1)))],
    });
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall, health: 1 })
      .withInvestigator(investigatorId('bob'), { locationId: hall })
      .withCard(deadly, deadlyCard, { kind: 'encounterDeck' })
      .withCard(nextCard, blankTreachery('next_card'), { kind: 'encounterDeck' })
      .start();

    const { events } = runFrom(context, state, [aliceDraws, resolveRevelation('deadly_trail')]);

    const draws = events.filter((event) => event.type === 'EncounterCardDrawn');
    expect(draws.map((event) => event.cardId)).toEqual([deadly]);
  });

  it('draws a lone gainer once, like printed surge, with no other card to draw', () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(instanceId('lone_gainer'), blankTreachery('lone_gainer', gainerAbilities), {
        kind: 'encounterDeck',
      })
      .start();

    const { state: after, events } = runFrom(context, state, [
      aliceDraws,
      resolveRevelation('lone_gainer'),
    ]);

    const draws = events.filter((event) => event.type === 'EncounterCardDrawn');
    expect(draws.map((event) => event.cardId)).toEqual([instanceId('lone_gainer')]);
    expect(after.pending).toEqual([]);
  });

  it('asks again for each card a chain of gainers draws, so the chain waits for the players', () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(instanceId('first_gainer'), blankTreachery('first_gainer', gainerAbilities), {
        kind: 'encounterDeck',
      })
      .withCard(instanceId('second_gainer'), blankTreachery('second_gainer', gainerAbilities), {
        kind: 'encounterDeck',
      })
      .start();

    const after = stateAfter(
      context,
      state,
      aliceDraws,
      resolveRevelation('first_gainer'),
      resolveRevelation('second_gainer'),
    );

    expect(after.pending.map((decision) => decision.id)).toEqual(['revelation:first_gainer']);
  });

  it('draws only once more for a card with printed surge that also gains it', () => {
    const doubled = instanceId('doubled_trail');
    const doubledCard = blankTreachery('doubled_trail', {
      keywords: [{ name: 'surge' }],
      abilities: [whenRevealed(gainSurge())],
    });
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(doubled, doubledCard, { kind: 'encounterDeck' })
      .withCard(nextCard, blankTreachery('next_card'), { kind: 'encounterDeck' })
      .withCard(instanceId('untouched'), blankTreachery('untouched'), { kind: 'encounterDeck' })
      .start();

    const { events } = runFrom(context, state, [aliceDraws, resolveRevelation('doubled_trail')]);

    const draws = events.filter((event) => event.type === 'EncounterCardDrawn');
    expect(draws.map((event) => event.cardId)).toEqual([doubled, nextCard]);
  });

  it('fires no "if you have" ability in a window that names no investigator', () => {
    const omen = instanceId('clueless_omen');
    const omenCard = blankTreachery('clueless_omen', {
      abilities: [ifYouHave('clue', { max: 0 }, atEndOfRound(discardSelf()))],
    });
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall, tokens: { clue: 0 } })
      .withCard(omen, omenCard, atLocation(hall))
      .withTurnOf(alice)
      .start();

    // The enemy and upkeep phases end round 1.
    const after = stateAfter(
      context,
      state,
      { type: 'EndTurn', investigatorId: alice },
      { type: 'NextPhase' },
      { type: 'NextPhase' },
    );

    expect(after.cards[omen]?.zone).toEqual(atLocation(hall));
  });

  it('rejects surge for a card that is not resolving', () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(falseTrail, falseTrailCard, { kind: 'encounterDeck' })
      .start();

    expect(rejectionFrom(context, state, { type: 'GainSurge', cardId: falseTrail })).toEqual({
      code: 'notResolving',
      cardId: falseTrail,
    });
  });
});

describe('enemies that heal or ready themselves', () => {
  const bob = investigatorId('bob');
  const nextPhase: Command = { type: 'NextPhase' };

  it('heals 2 damage from an enemy at the end of the round, as the Relentless Dark Young does', () => {
    const regrowing = instanceId('regrowing_horror');
    /** "At the end of the round: heal 2 damage from it." */
    const regrowingCard = blankEnemy('regrowing_horror', {
      health: fixed(5),
      abilities: [atEndOfRound(healEnemy(self(), 2))],
    });
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(cellar, blankLocation('cellar'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(regrowing, regrowingCard, atLocation(cellar), { tokens: { damage: 3 } })
      .withTurnOf(alice)
      .start();

    const after = stateAfter(
      context,
      state,
      { type: 'EndTurn', investigatorId: alice },
      nextPhase,
      nextPhase,
    );

    expect(after.cards[regrowing]?.tokens).toEqual({ damage: 1 });
  });

  it('heals 1 damage from an enemy after it attacks, as "Wolf-Man" Drew does', () => {
    const howling = instanceId('howling_brute');
    /** "When it attacks: heal 1 damage from it." */
    const howlingCard = blankEnemy('howling_brute', {
      health: fixed(4),
      damage: 1,
      abilities: [afterAttacking(healEnemy(self(), 1))],
    });
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(howling, howlingCard, engagedWith(alice), { tokens: { damage: 2 } })
      .withTurnOf(alice)
      .start();

    const after = stateAfter(context, state, {
      type: 'DealEnemyAttack',
      kind: 'cardAttack',
      enemyId: howling,
      investigatorId: alice,
      damage: 1,
      horror: 0,
    });

    expect(after.cards[howling]?.tokens).toEqual({ damage: 1 });
  });

  it.each([
    { turnOf: alice, exhaustedBefore: true },
    { turnOf: bob, exhaustedBefore: true },
    { turnOf: alice, exhaustedBefore: false },
  ])(
    'readies an enemy at the end of $turnOf’s turn (exhausted before: $exhaustedBefore), as Umôrdhoth does',
    ({ turnOf, exhaustedBefore }) => {
      const restless = instanceId('restless_titan');
      /** "At the end of each investigator's turn: ready it." */
      const restlessCard = blankEnemy('restless_titan', {
        abilities: [atEndOfEachTurn(readyCard(self()))],
      });
      const { context, state } = newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withLocation(cellar, blankLocation('cellar'), { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withInvestigator(bob, { locationId: hall })
        .withCard(restless, restlessCard, atLocation(cellar))
        .withTurnOf(turnOf)
        .start();
      const before = exhaustedBefore
        ? stateAfter(context, state, { type: 'ExhaustCard', cardId: restless })
        : state;

      const after = stateAfter(context, before, { type: 'EndTurn', investigatorId: turnOf });

      expect(before.cards[restless]?.exhausted).toBe(exhaustedBefore);
      expect(after.cards[restless]?.exhausted).toBe(false);
    },
  );
});

describe('effects on each investigator', () => {
  const bob = investigatorId('bob');
  const carol = investigatorId('carol');
  /** "Each investigator is defeated." */
  const defeatAllAgenda = blankAgenda('defeat_all_agenda', fixed(3), {
    abilities: [whenAdvanced(defeatEachInvestigator())],
  });
  /** "Each investigator takes 1 horror." */
  const horrorForAllAgenda = blankAgenda('horror_for_all_agenda', fixed(3), {
    abilities: [whenAdvanced(direct(takeHorror(1, { ref: 'eachInvestigator' })))],
  });
  /** One horror defeats an investigator with this sanity. */
  const frail = 1;
  const sturdy = 5;
  /** The hall and the first act; each test adds its agenda first, then alice, the lead. */
  const hallTable = newGame()
    .withAct(act1, firstActCard)
    .withLocation(hall, blankLocation('hall'), { revealed: true });

  it('defeats everyone at once: nobody is asked for a new lead, and the scenario ends', () => {
    const { context, state: started } = hallTable
      .withAgenda(agenda1, defeatAllAgenda)
      .withAgenda(agenda2, secondAgendaCard)
      .withInvestigator(alice, { locationId: hall })
      .withInvestigator(bob, { locationId: hall })
      .withInvestigator(carol, { locationId: hall })
      .start();

    const { state, events } = execute(context, started, { type: 'Advance', deck: 'agenda' });

    expect(state.investigators.map((inv) => inv.status)).toEqual([
      'defeated',
      'defeated',
      'defeated',
    ]);
    expect(state.meta.ended).toBe(true);
    expect(state.meta.resolution).toBeUndefined();
    expect(state.pending).toEqual([]);
    expect(events.map((event) => event.type)).not.toContain('LeadInvestigatorChanged');
  });

  it('asks for a new lead among those left once the effect has hit everyone', () => {
    const { context, state: started } = hallTable
      .withAgenda(agenda1, horrorForAllAgenda)
      .withAgenda(agenda2, secondAgendaCard)
      .withInvestigator(alice, { locationId: hall, sanity: frail })
      .withInvestigator(bob, { locationId: hall, sanity: sturdy })
      .withInvestigator(carol, { locationId: hall, sanity: sturdy })
      .start();

    const { state } = execute(context, started, { type: 'Advance', deck: 'agenda' });

    expect(state.investigators.map((inv) => heldTokens(inv, 'horror'))).toEqual([1, 1, 1]);
    expect(state.pending.map((decision) => decision.options.map((option) => option.id))).toEqual([
      [bob, carol],
    ]);
  });

  it('tests each investigator in turn, the next one after the answer', () => {
    /** "Each investigator tests willpower (3)." */
    const testForAllAgenda = blankAgenda('test_for_all_agenda', fixed(3), {
      abilities: [
        whenAdvanced({
          type: 'TestSkill',
          investigatorId: { ref: 'eachInvestigator' },
          cardId: { ref: 'self' },
          test: { skill: 'willpower', difficulty: 3 },
          onPass: [],
          onFail: [],
        }),
      ],
    });
    const { context, state: started } = hallTable
      .withAgenda(agenda1, testForAllAgenda)
      .withAgenda(agenda2, secondAgendaCard)
      .withInvestigator(alice, { locationId: hall })
      .withInvestigator(bob, { locationId: hall })
      .start();

    const aliceAsked = stateAfter(context, started, { type: 'Advance', deck: 'agenda' });
    const bobAsked = stateAfter(context, aliceAsked, answer('test:agenda1', 'pass'));
    const done = stateAfter(context, bobAsked, answer('test:agenda1', 'pass'));

    expect(aliceAsked.pending.map((decision) => decision.decider)).toEqual([
      { kind: 'investigator', investigatorId: alice },
    ]);
    expect(bobAsked.pending.map((decision) => decision.decider)).toEqual([
      { kind: 'investigator', investigatorId: bob },
    ]);
    expect(done.agenda.current).toBe(agenda2);
  });

  it('makes the only investigator left the lead, without a question', () => {
    const { context, state: started } = hallTable
      .withAgenda(agenda1, horrorForAllAgenda)
      .withAgenda(agenda2, secondAgendaCard)
      .withInvestigator(alice, { locationId: hall, sanity: frail })
      .withInvestigator(bob, { locationId: hall, sanity: frail })
      .withInvestigator(carol, { locationId: hall, sanity: sturdy })
      .start();

    const { state } = execute(context, started, { type: 'Advance', deck: 'agenda' });

    expect(state.meta.leadInvestigator).toBe(carol);
    expect(state.pending).toEqual([]);
  });
});

describe('trigger bus failures', () => {
  /** The cellar's revelation reveals the second act, which is no location. */
  const misreadCellar = blankLocation('cellar', {
    abilities: [whenRevealed(revealLocation(onlyCopy(cardCode('second_act'))))],
  });
  /** Alice in the revealed hall next to the unrevealed cellar; the first act's reverse side runs `effects`. */
  const failingTable = (...effects: AbilityEffect[]) =>
    newGame()
      .withAgenda(agenda1, firstAgendaCard)
      .withAct(act1, blankAct('failing_act', { abilities: [whenAdvanced(...effects)] }))
      .withAct(act2, secondActCard)
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(cellar, misreadCellar)
      .withInvestigator(alice, { locationId: hall });

  it('advances an act whose reverse side advances it again only once, as it is already advancing', () => {
    const { context, state: started } = failingTable(advanceAct()).start();

    const { state } = execute(context, started, { type: 'Advance', deck: 'act' });

    expect(state.act.current).toBe(act2);
  });

  it('rejects the originating command when a forced effect is invalid, naming its reason', () => {
    const { context, state } = failingTable(
      revealLocation(onlyCopy(cardCode('second_act'))),
    ).start();

    const rejection = rejectionFrom(context, state, { type: 'Advance', deck: 'act' });

    expect(rejection).toEqual({
      code: 'triggeredCommandRejected',
      command: 'RevealLocation',
      reason: { code: 'notALocation', cardId: act2 },
    });
  });

  it('reports the innermost rejected forced effect of a nested chain', () => {
    const { context, state } = failingTable(revealLocation(onlyCopy(cardCode('cellar')))).start();

    const rejection = rejectionFrom(context, state, { type: 'Advance', deck: 'act' });

    expect(rejection).toEqual({
      code: 'triggeredCommandRejected',
      command: 'RevealLocation',
      reason: { code: 'notALocation', cardId: act2 },
    });
  });
});

describe("a card's reveal of a location that is face up already", () => {
  it('reveals nothing and still resolves the rest of the act, the 1 doom it places on the agenda', () => {
    // As when the players flipped the hall by hand before the act's reverse side reveals it.
    const { context, state } = newGame()
      .withAgenda(agenda1, firstAgendaCard)
      .withAct(
        act1,
        blankAct('revealing_act', {
          abilities: [
            whenAdvanced(revealLocation(onlyCopy(cardCode('hall'))), placeDoomOnAgenda(1)),
          ],
        }),
      )
      .withAct(act2, secondActCard)
      .withLocation(hall, blankLocation('hall', { clues: fixed(2) }), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .start();

    const next = stateAfter(context, state, { type: 'Advance', deck: 'act' });

    expect(next.act.current).toBe(act2);
    // No second set of clues.
    expect(next.cards[hall]?.tokens).toEqual(state.cards[hall]?.tokens);
    expect(next.cards[agenda1]?.tokens.doom).toBe(1);
  });
});

describe('trigger bus loop guard', () => {
  /**
   * The first act's reverse side places `actDoom` doom on the agenda, one
   * effect each, then reveals the cellar, whose revelation places
   * `cellarDoom` more: `actDoom + 1 + cellarDoom` forced effects in one chain.
   */
  const chainTable = (actDoom: number, cellarDoom: number) =>
    newGame()
      .withAgenda(agenda1, firstAgendaCard)
      .withAct(
        act1,
        blankAct('dooming_act', {
          abilities: [
            whenAdvanced(
              ...Array.from({ length: actDoom }, () => placeDoomOnAgenda(1)),
              revealLocation(onlyCopy(cardCode('cellar'))),
            ),
          ],
        }),
      )
      .withAct(act2, secondActCard)
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(
        cellar,
        blankLocation('cellar', {
          abilities: [
            whenRevealed(...Array.from({ length: cellarDoom }, () => placeDoomOnAgenda(1))),
          ],
        }),
      )
      .withInvestigator(alice, { locationId: hall });

  it.each([
    { name: 'only the reveal', actDoom: 0, cellarDoom: 0, doom: undefined },
    { name: 'a short chain', actDoom: 5, cellarDoom: 5, doom: 10 },
    {
      name: 'a chain of exactly the limit',
      actDoom: MAX_TRIGGERED_COMMANDS - 6,
      cellarDoom: 5,
      doom: MAX_TRIGGERED_COMMANDS - 1,
    },
  ])('finishes $name within the guard', ({ actDoom, cellarDoom, doom }) => {
    const { context, state: started } = chainTable(actDoom, cellarDoom).start();

    const { state } = execute(context, started, { type: 'Advance', deck: 'act' });

    expect(state.cards[agenda1]?.tokens.doom).toBe(doom);
    expect(checkInvariants(state)).toEqual([]);
  });

  it('rejects a chain one past the limit, counted over every card it reaches, and leaves the state unchanged', () => {
    const { context, state } = chainTable(MAX_TRIGGERED_COMMANDS - 5, 5).start();
    const snapshot = structuredClone(state);

    const rejection = rejectionFrom(context, state, { type: 'Advance', deck: 'act' });

    expect(rejection).toEqual({ code: 'triggerLoop', limit: MAX_TRIGGERED_COMMANDS });
    expect(state).toEqual(snapshot);
  });
});

describe('abilities of a card attached to a set-aside enemy, when the enemy enters play', () => {
  const devourer = instanceId('devourer');
  const vault = instanceId('vault');
  /** Like the Vault of Earthly Demise: 1 resource on itself for each act in the act deck. */
  const vaultCard = blankTreachery('vault', {
    abilities: [
      whenEntersPlay(forEachCard(eachInZone({ kind: 'actDeck' }), placeResourcesOnSelf(1))),
    ],
  });

  function withVault(devourerZone: Zone) {
    return newGame()
      .withAct(act1, firstActCard)
      .withAct(act2, secondActCard)
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(cellar, blankLocation('cellar'), { revealed: true })
      .withInvestigator(alice, { locationId: cellar })
      .withCard(devourer, blankEnemy('devourer'), devourerZone)
      .withCard(vault, vaultCard, attachedTo(devourer))
      .start();
  }

  it('places 1 resource on the vault for each of the 2 acts when the devourer spawns', () => {
    const { context, state } = withVault(setAside);

    const after = stateAfter(context, state, { type: 'SpawnEnemy', enemyId: devourer, at: hall });

    expect(after.cards[vault]?.tokens.resource).toBe(2);
  });

  it('places nothing when the devourer, already in play, moves to the cellar', () => {
    const { context, state } = withVault(atLocation(hall));

    const after = stateAfter(context, state, { type: 'MoveEnemy', enemyId: devourer, to: cellar });

    expect(after.cards[devourer]?.zone).toEqual(engagedWith(alice));
    expect(after.cards[vault]?.tokens.resource).toBeUndefined();
  });
});

describe('repeating effects for each card of a list', () => {
  const topEnemy = instanceId('top_enemy');
  const secondEnemy = instanceId('second_enemy');
  const thirdEnemy = instanceId('third_enemy');
  /** Like Into the Darkness: each of the top 2 discarded cards spawns at the hall as the act advances. */
  const markingAct = blankAct('marking_act', {
    abilities: [
      whenAdvanced(
        forEachCard(
          eachInZone(encounterDiscard, { first: fixed(2) }),
          spawnEnemyAt(thatCard(), onlyCopy(cardCode('hall'))),
        ),
      ),
    ],
  });

  it('spawns each of the top 2 discarded enemies, each named as that card', () => {
    const { context, state } = newGame()
      .withAct(act1, markingAct)
      .withAct(act2, secondActCard)
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(topEnemy, blankEnemy('top_enemy'), encounterDiscard)
      .withCard(secondEnemy, blankEnemy('second_enemy'), encounterDiscard)
      .withCard(thirdEnemy, blankEnemy('third_enemy'), encounterDiscard)
      .start();

    const after = stateAfter(context, state, { type: 'Advance', deck: 'act' });

    expect(after.cards[topEnemy]?.zone).toEqual(engagedWith(alice));
    expect(after.cards[secondEnemy]?.zone).toEqual(engagedWith(alice));
    expect(after.cards[thirdEnemy]?.zone).toEqual(encounterDiscard);
  });
});

describe('each investigator holding a number of tokens', () => {
  const bob = investigatorId('bob');
  const carol = investigatorId('carol');
  const scare = instanceId('scare');
  /** "Each investigator with 2 or more clues takes 1 horror." */
  const scareCard = blankTreachery('scare', {
    abilities: [
      whenRevealed(takeHorror(1, eachInvestigator({ holding: { token: 'clue', min: 2 } }))),
    ],
  });

  it('gives horror to bob with 2 clues and carol with 3, not alice with 1', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withCard(scare, scareCard, encounterDeck)
        .withInvestigator(alice, { locationId: hall, tokens: { clue: 1 } })
        .withInvestigator(bob, { locationId: hall, tokens: { clue: 2 } })
        .withInvestigator(carol, { locationId: hall, tokens: { clue: 3 } })
        .withTurnOf(alice),
    );

    table.drawEncounterCard(alice);
    table.resolveRevelation(scare);
    table.takeWounds(bob);
    table.takeWounds(carol);

    expect(table.board.perInvestigator('horror')).toEqual({ alice: 0, bob: 1, carol: 1 });
  });
});

describe('each investigator with a card in their threat area', () => {
  const bob = investigatorId('bob');
  const carol = investigatorId('carol');
  const venom = instanceId('venom');
  const bobsPoison = instanceId('bobs_poison');
  const carolsCurse = instanceId('carols_curse');
  /** "Each investigator who is poisoned takes 1 damage." */
  const venomCard = blankTreachery('venom', {
    abilities: [
      whenRevealed(takeDamage(1, eachInvestigator({ threatenedBy: { code: cardCode('poison') } }))),
    ],
  });

  it('damages bob with a Poison in his threat area, not carol with a Curse or alice with none', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withCard(venom, venomCard, encounterDeck)
        .withInvestigator(alice, { locationId: hall })
        .withInvestigator(bob, { locationId: hall })
        .withInvestigator(carol, { locationId: hall })
        .withCard(bobsPoison, blankTreachery('poison'), threatAreaOf(bob))
        .withCard(carolsCurse, blankTreachery('curse'), threatAreaOf(carol))
        .withTurnOf(alice),
    );

    table.drawEncounterCard(alice);
    table.resolveRevelation(venom);
    table.takeWounds(bob);

    expect(table.board.perInvestigator('damage')).toEqual({ alice: 0, bob: 1, carol: 0 });
  });
});

describe('each other investigator at a location with a trait', () => {
  const bob = investigatorId('bob');
  const carol = investigatorId('carol');
  const ruins = instanceId('ruins');
  const volley = instanceId('volley');
  /** "Take 1 horror. Each other investigator at an [[Ancient]] location takes 1 horror too." */
  const volleyCard = blankTreachery('volley', {
    abilities: [
      whenRevealed(takeHorror(1)),
      forEachInvestigator(whenRevealed(takeHorror(1)), {
        others: true,
        atLocationWith: { trait: trait('Ancient') },
      }),
    ],
  });

  it('frightens alice once in the Ancient ruins, bob there too, and not carol in the plain hall', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withLocation(ruins, blankLocation('ruins', { traits: [trait('Ancient')] }), {
          revealed: true,
        })
        .withCard(volley, volleyCard, encounterDeck)
        .withInvestigator(alice, { locationId: ruins })
        .withInvestigator(bob, { locationId: ruins })
        .withInvestigator(carol, { locationId: hall })
        .withTurnOf(alice),
    );

    table.drawEncounterCard(alice);
    table.resolveRevelation(volley);
    table.takeWounds(alice);
    table.takeWounds(bob);

    expect(table.board.perInvestigator('horror')).toEqual({ alice: 1, bob: 1, carol: 0 });
  });
});

describe('each investigator at the same location as an enemy', () => {
  const bob = investigatorId('bob');
  const carol = investigatorId('carol');
  const glen = instanceId('glen');
  const heath = instanceId('heath');
  const roaming = instanceId('roaming_brood');
  const hunting = instanceId('hunting_brood');
  const quake = instanceId('quake');
  const broodCard = blankEnemy('brood');
  /** "Each investigator at the same location as a Brood takes 1 damage." */
  const quakeCard = blankTreachery('quake', {
    abilities: [
      whenRevealed(takeDamage(1, eachInvestigator({ withEnemy: { code: cardCode('brood') } }))),
    ],
  });

  it('hurts alice beside an unengaged Brood and bob engaged with one, not carol in the plain hall', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withLocation(glen, blankLocation('glen'), { revealed: true })
        .withLocation(heath, blankLocation('heath'), { revealed: true })
        .withCard(quake, quakeCard, encounterDeck)
        .withInvestigator(alice, { locationId: glen })
        .withInvestigator(bob, { locationId: heath })
        .withInvestigator(carol, { locationId: hall })
        .withCard(roaming, broodCard, atLocation(glen))
        .withCard(hunting, broodCard, engagedWith(bob))
        .withTurnOf(alice),
    );

    table.drawEncounterCard(alice);
    table.resolveRevelation(quake);
    table.takeWounds(alice);
    table.takeWounds(bob);

    expect(table.board.perInvestigator('damage')).toEqual({ alice: 1, bob: 1, carol: 0 });
  });
});

describe('abilities after an enemy is defeated at their location', () => {
  const study = instanceId('study');
  const cellar = instanceId('cellar');
  const watcher = instanceId('watcher');
  const victim = instanceId('victim');
  /** "After a [[Monster]] enemy is defeated at this enemy's location: add it to the victory display." */
  const watcherCard = blankEnemy('watcher', {
    keywords: [{ name: 'aloof' }],
    abilities: [afterEnemyDefeatedHere({ trait: trait('Monster') }, move(self(), victoryDisplay))],
  });
  /**
   * Alice in the study on her turn, the victim with those traits engaged with her, the watcher
   * where `watcherIn` puts it.
   */
  const watched = (victimTraits: readonly string[], watcherIn: Zone) =>
    PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withLocation(cellar, blankLocation('cellar'), { revealed: true })
        .withInvestigator(alice, { locationId: study })
        .withCard(watcher, watcherCard, watcherIn)
        .withCard(
          victim,
          blankEnemy('victim', { traits: victimTraits.map(trait), health: fixed(1) }),
          engagedWith(alice),
        )
        .withTurnOf(alice),
    );

  it.each([
    {
      victim: 'a Monster',
      where: 'at its location',
      traits: ['Monster'],
      watcherIn: atLocation(study),
      outcome: 'joins the victory display',
    },
    {
      victim: 'a Monster',
      where: 'while it is engaged with alice',
      traits: ['Monster'],
      watcherIn: engagedWith(alice),
      outcome: 'joins the victory display',
    },
    {
      victim: 'a Humanoid',
      where: 'at its location',
      traits: ['Humanoid'],
      watcherIn: atLocation(study),
      outcome: 'stays',
    },
    {
      victim: 'a Monster',
      where: 'at another location',
      traits: ['Monster'],
      watcherIn: atLocation(cellar),
      outcome: 'stays',
    },
  ])('the watcher $outcome when alice defeats $victim $where', ({ traits, watcherIn, outcome }) => {
    const table = watched(traits, watcherIn);

    table.fight(alice, victim, { damage: 1 });

    expect(table.state.cards[watcher]?.zone.kind === 'victoryDisplay').toBe(
      outcome === 'joins the victory display',
    );
  });

  it('the watcher joins the victory display when a card effect defeats a Monster at its location', () => {
    const table = watched(['Monster'], atLocation(study));

    table.play({ type: 'DefeatEnemy', enemyId: victim });

    expect(table.state.cards[watcher]?.zone).toEqual(victoryDisplay);
  });
});

describe('a reaction after you defeat or evade a Serpent at its location, once per phase for the group', () => {
  const bob = investigatorId('bob');
  const carol = investigatorId('carol');
  const temple = instanceId('temple');
  const jungle = instanceId('jungle');
  const viper = instanceId('viper');
  const cobra = instanceId('cobra');
  const ghoul = instanceId('ghoul');
  const serpentCard = blankEnemy('serpent', { traits: [trait('Serpent')], health: fixed(1) });
  /** "[reaction] After you defeat or evade a [[Serpent]] enemy here: Gain 1 resource. (Group limit once per phase.)" */
  const templeCard = blankLocation('temple', {
    abilities: [
      reaction(afterYouDefeatOrEvadeHere({ trait: trait('Serpent') }, gainResources(1)), {
        per: 'phase',
        group: true,
      }),
    ],
  });
  /** Alice, on her turn, and bob in the temple with a viper and a ghoul, carol in the jungle with a cobra. */
  const atTheTemple = () =>
    PlayTable.start(
      newGame()
        .withLocation(temple, templeCard, { revealed: true })
        .withLocation(jungle, blankLocation('jungle'), { revealed: true })
        .withInvestigator(alice, { locationId: temple, tokens: { resource: 0 } })
        .withInvestigator(bob, { locationId: temple, tokens: { resource: 0 } })
        .withInvestigator(carol, { locationId: jungle, tokens: { resource: 0 } })
        .withCard(viper, serpentCard, engagedWith(alice))
        .withCard(ghoul, blankEnemy('ghoul', { health: fixed(1) }), engagedWith(alice))
        .withCard(cobra, serpentCard, engagedWith(carol))
        .withTurnOf(alice),
    );
  /** The investigators asked about the temple's reaction now. */
  const asked = ({ state }: PlayTable) =>
    state.pending
      .filter(({ id }) => id === 'reaction:temple:0')
      .map(({ decider }) => (decider.kind === 'investigator' ? decider.investigatorId : 'group'));

  it.each<{ does: string; act: (table: PlayTable) => void; who: InvestigatorId[] }>([
    { does: 'defeats the viper in a fight', act: (t) => t.fight(alice, viper), who: [alice] },
    { does: 'evades the viper', act: (t) => t.evade(alice, viper), who: [alice] },
    { does: 'defeats the ghoul in a fight', act: (t) => t.fight(alice, ghoul), who: [] },
    { does: 'evades the ghoul', act: (t) => t.evade(alice, ghoul), who: [] },
  ])('asks $who, not bob, after alice $does', ({ act, who }) => {
    const table = atTheTemple();

    act(table);

    expect(asked(table)).toEqual(who);
  });

  it('asks alice and, after she passes, bob when an effect of no known investigator defeats the viper', () => {
    const table = atTheTemple();

    table.play({ type: 'DefeatEnemy', enemyId: viper });
    expect(asked(table)).toEqual([alice]);
    table.answerOnly('pass reaction');
    expect(asked(table)).toEqual([bob]);
    table.answerOnly('use reaction');

    expect(table.board.perInvestigator('resources')).toEqual({ alice: 0, bob: 1, carol: 0 });
    expect(asked(table)).toEqual([]);
  });

  it('does not ask bob any more once alice used it for that defeat', () => {
    const table = atTheTemple();
    table.play({ type: 'DefeatEnemy', enemyId: viper });

    table.answerOnly('use reaction');

    expect(asked(table)).toEqual([]);
    expect(table.board.perInvestigator('resources')).toEqual({ alice: 1, bob: 0, carol: 0 });
  });

  it('asks nobody after carol’s cobra is defeated in the jungle', () => {
    const table = atTheTemple();

    table.play({ type: 'DefeatEnemy', enemyId: cobra });

    expect(asked(table)).toEqual([]);
  });

  it('is used up for an evasion too once alice used it for a defeat this phase', () => {
    const table = atTheTemple();
    table.play({ type: 'MoveCard', cardId: cobra, to: engagedWith(alice) });
    table.fight(alice, viper);
    table.answerOnly('use reaction');

    table.evade(alice, cobra);

    expect(asked(table)).toEqual([]);
  });
});

describe('a forced ability after you draw the card itself', () => {
  it('has alice draw the two adders in the victory display after she drew a third and it spawned', () => {
    const hill = instanceId('hill');
    const adderCard = blankEnemy('adder', {
      abilities: [afterDrawingThis(drawEachCopyFrom(victoryDisplay, cardCode('adder')))],
    });
    const table = PlayTable.start(
      newGame()
        .withLocation(hill, blankLocation('hill'), { revealed: true })
        .withInvestigator(alice, { locationId: hill })
        .withCard(instanceId('drawn_adder'), adderCard, encounterDeck)
        .withCard(instanceId('bottom_rats'), blankEnemy('rats'), encounterDeck)
        .withCard(instanceId('first_adder'), adderCard, victoryDisplay)
        .withCard(instanceId('second_adder'), adderCard, victoryDisplay)
        .withTurnOf(alice),
    );

    table.drawEncounterCard(alice);

    expect(idsIn(table.state, engagedWith(alice))).toEqual([
      'drawn_adder',
      'first_adder',
      'second_adder',
    ]);
    expect(idsIn(table.state, encounterDeck)).toEqual(['bottom_rats']);
  });
});

describe('a reaction after you draw a Hex card, at your location, once per phase for the group', () => {
  const bob = investigatorId('bob');
  const hill = instanceId('hill');
  const curse = instanceId('curse');
  const otherCurse = instanceId('other_curse');
  const rats = instanceId('rats');
  const witch = instanceId('witch');
  /** Below the cards a test draws, so the deck never empties and takes the discard pile back in. */
  const bottomRats = instanceId('bottom_rats');
  /** "[reaction] After you draw a [[Hex]] card: Gain 1 resource. (Group limit once per phase.)" */
  const hillCard = blankLocation('hill', {
    abilities: [
      reaction(afterYouDraw({ trait: trait('Hex') }, gainResources(1)), {
        per: 'phase',
        group: true,
      }),
    ],
  });
  /** "Revelation – Take 1 direct horror." */
  const curseCard = blankTreachery('curse', {
    traits: [trait('Hex')],
    abilities: [whenRevealed(direct(takeHorror(1)))],
  });
  const ratsCard = blankTreachery('rats');
  /** "Revelation – Take 1 direct damage." */
  const bitingRatsCard = blankTreachery('biting_rats', {
    abilities: [whenRevealed(direct(takeDamage(1)))],
  });
  const flood = instanceId('flood');
  /** "Revelation – Move to the hall." */
  const floodCard = blankTreachery('flood', {
    abilities: [whenRevealed(moveTo(onlyCopy(cardCode('hall'))))],
  });
  const witchCard = blankEnemy('witch', { traits: [trait('Hex')] });
  const hexWeakness = blankTreachery('hex_weakness', { traits: [trait('Hex')] });
  /** Alice, on her turn, on the hill and bob in the hall, with `deck` as the encounter deck, top first. */
  const onTheHill = (deck: readonly (readonly [InstanceId, CardStats])[], onHill = hillCard) =>
    PlayTable.start(
      [...deck, [bottomRats, ratsCard] as const].reduce(
        (game, [id, card]) => game.withCard(id, card, encounterDeck),
        newGame()
          .withLocation(hill, onHill, { revealed: true })
          .withLocation(hall, blankLocation('hall'), { revealed: true })
          .withInvestigator(alice, { locationId: hill, tokens: { resource: 0 } })
          .withInvestigator(bob, { locationId: hall, tokens: { resource: 0 } })
          .withCardData(hexWeakness)
          .withTurnOf(alice),
      ),
    );

  it('asks alice once the curse’s horror is dealt and the curse discarded, and gives her the resource', () => {
    const table = onTheHill([[curse, curseCard]]);

    table.drawEncounterCard(alice);
    expect(pendingIds(table.state)).toEqual(['revelation:curse']);
    table.resolveRevelation(curse);

    expect(pendingIds(table.state)).toEqual(['reaction:hill:0']);
    expect(table.board.perInvestigator('horror')).toMatchObject({ alice: 1 });
    expect(table.state.cards[curse]?.zone).toEqual(encounterDiscard);
    table.answerOnly('use reaction');
    expect(table.board.perInvestigator('resources')).toEqual({ alice: 1, bob: 0 });
  });

  it('asks alice once a Hex enemy she draws has spawned engaged with her', () => {
    const table = onTheHill([[witch, witchCard]]);

    table.drawEncounterCard(alice);

    expect(pendingIds(table.state)).toEqual(['reaction:hill:0']);
    expect(table.state.cards[witch]?.zone).toEqual(engagedWith(alice));
  });

  it.each<{ surge: string; surgingCurse: CardStats }>([
    {
      surge: 'printed',
      surgingCurse: blankTreachery('surging_curse', {
        traits: [trait('Hex')],
        keywords: [{ name: 'surge' }],
        abilities: [whenRevealed(direct(takeHorror(1)))],
      }),
    },
    {
      surge: 'gained',
      surgingCurse: blankTreachery('surging_curse', {
        traits: [trait('Hex')],
        abilities: [whenRevealed(gainSurge())],
      }),
    },
  ])('asks alice once the $surge surge of the curse has drawn the rats', ({ surgingCurse }) => {
    const table = onTheHill([
      [curse, surgingCurse],
      [rats, bitingRatsCard],
    ]);

    table.drawEncounterCard(alice);
    table.resolveRevelation(curse);
    expect(pendingIds(table.state)).toEqual(['revelation:rats']);
    table.resolveRevelation(rats);

    expect(pendingIds(table.state)).toEqual(['reaction:hill:0']);
    expect(table.state.cards[rats]?.zone).toEqual(encounterDiscard);
  });

  it('asks nobody once the card the surge drew has moved alice to the hall', () => {
    const surgingHex = blankTreachery('surging_hex', {
      traits: [trait('Hex')],
      keywords: [{ name: 'surge' }],
    });
    const table = onTheHill([
      [curse, surgingHex],
      [flood, floodCard],
    ]);

    table.drawEncounterCard(alice);
    table.resolveRevelation(flood);

    expect(requireInvestigator(table.state, alice).locationId).toBe(hall);
    expect(pendingIds(table.state)).toEqual([]);
  });

  it('asks alice once the horror that follows with “Then” is dealt', () => {
    const hillThatDraws = {
      ...hillCard,
      actions: [
        parleyAction({ effects: [drawTopEncounterCards(1, { then: [direct(takeHorror(1))] })] }),
      ],
    };
    const table = onTheHill([[witch, witchCard]], hillThatDraws);

    table.useCardAction(alice, hill);

    expect(pendingIds(table.state)).toEqual(['reaction:hill:0']);
    expect(table.board.perInvestigator('horror')).toMatchObject({ alice: 1 });
  });

  /** The hill with "[action] Parley. Draw the top 2 cards of the encounter deck. Then, take 1 direct horror." */
  const hillDrawingTwo = {
    ...hillCard,
    actions: [
      parleyAction({ effects: [drawTopEncounterCards(2, { then: [direct(takeHorror(1))] })] }),
    ],
  };

  it('asks alice about the witch, the first of 2 cards drawn together, once the rats and the “Then” are resolved', () => {
    const table = onTheHill(
      [
        [witch, witchCard],
        [rats, ratsCard],
      ],
      hillDrawingTwo,
    );

    table.useCardAction(alice, hill);
    table.answerOnly('witch');

    expect(pendingIds(table.state)).toEqual(['reaction:hill:0']);
    expect(table.state.cards[rats]?.zone).toEqual(encounterDiscard);
    expect(table.board.perInvestigator('horror')).toMatchObject({ alice: 1 });
  });

  it('asks alice about the witch, the first of 2 cards drawn together, once the rats’ own question is answered', () => {
    const table = onTheHill(
      [
        [witch, witchCard],
        [rats, bitingRatsCard],
      ],
      hillDrawingTwo,
    );

    table.useCardAction(alice, hill);
    table.answerOnly('witch');
    expect(pendingIds(table.state)).toEqual(['revelation:rats']);
    table.resolveRevelation(rats);

    expect(pendingIds(table.state)).toEqual(['reaction:hill:0']);
    expect(table.board.perInvestigator('damage')).toMatchObject({ alice: 1 });
  });

  it('asks alice about the curse, the first of 2 cards drawn together, only once the rats after its revelation are resolved', () => {
    const table = onTheHill(
      [
        [curse, curseCard],
        [rats, bitingRatsCard],
      ],
      hillDrawingTwo,
    );

    table.useCardAction(alice, hill);
    table.answerOnly('curse');
    table.resolveRevelation(curse);
    expect(pendingIds(table.state)).toEqual(['revelation:rats']);
    table.resolveRevelation(rats);

    expect(pendingIds(table.state)).toEqual(['reaction:hill:0']);
    expect(table.board.perInvestigator('damage')).toMatchObject({ alice: 1 });
  });

  it.each<{ drawer: InvestigatorId; taker: InvestigatorId; asks: string[] }>([
    { drawer: bob, taker: alice, asks: ['reaction:hill:0'] },
    { drawer: alice, taker: bob, asks: [] },
  ])('asks $asks once $taker takes the curse over from $drawer', ({ drawer, taker, asks }) => {
    const table = onTheHill([[curse, curseCard]]);

    table.drawEncounterCard(drawer);
    table.play(changeDrawer(curse, taker));
    table.resolveRevelation(curse);

    expect(pendingIds(table.state)).toEqual(asks);
  });

  it('asks nobody once the revelation of a Hex has ended the scenario', () => {
    const endingCurse = blankTreachery('ending_curse', {
      traits: [trait('Hex')],
      abilities: [whenRevealed(endScenario(resolutionId('R1')))],
    });
    const table = onTheHill([[curse, endingCurse]]);

    table.drawEncounterCard(alice);
    table.resolveRevelation(curse);

    expect(table.state.meta.ended).toBe(true);
    expect(pendingIds(table.state)).toEqual([]);
  });

  it('asks alice once a Hex weakness she draws is resolved', () => {
    const table = onTheHill([]);

    table.play({ type: 'DrawWeakness', investigatorId: alice, code: hexWeakness.code });

    expect(pendingIds(table.state)).toEqual(['reaction:hill:0']);
  });

  it('asks nobody when alice draws the rats, without the trait', () => {
    const table = onTheHill([[rats, ratsCard]]);

    table.drawEncounterCard(alice);

    expect(pendingIds(table.state)).toEqual([]);
  });

  it('asks nobody when bob, in the hall, draws the curse', () => {
    const table = onTheHill([[curse, curseCard]]);

    table.drawEncounterCard(bob);
    table.resolveRevelation(curse);

    expect(pendingIds(table.state)).toEqual([]);
  });

  it('asks alice nothing for a second curse in the phase she used it', () => {
    const table = onTheHill([
      [curse, curseCard],
      [otherCurse, curseCard],
    ]);
    table.drawEncounterCard(alice);
    table.resolveRevelation(curse);
    table.answerOnly('use reaction');

    table.drawEncounterCard(alice);
    table.resolveRevelation(otherCurse);

    expect(table.state.cards[otherCurse]?.zone).toEqual(encounterDiscard);
    expect(pendingIds(table.state)).toEqual([]);
  });
});

describe('spawning at the location farthest from all investigators', () => {
  const bob = investigatorId('bob');
  const parlor = instanceId('parlor');
  const attic = instanceId('attic');
  const study = instanceId('study');
  const garden = instanceId('garden');
  const summons = instanceId('summons');
  const ghoul = instanceId('ghoul');
  /** "Spawn the set-aside ghoul at the location farthest from all investigators." */
  const summonsCard = blankTreachery('summons', {
    abilities: [
      whenRevealed(
        spawnEnemyAt(setAsideCopy(cardCode('ghoul')), locationFarthestFromAllInvestigators()),
      ),
    ],
  });
  /** Parlor – hall – cellar – attic – study – garden, the ghoul set aside. */
  const house = () =>
    newGame()
      .withLocation(parlor, blankLocation('parlor'), { revealed: true })
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(cellar, blankLocation('cellar'), { revealed: true })
      .withLocation(attic, blankLocation('attic'), { revealed: true })
      .withLocation(study, blankLocation('study'), { revealed: true })
      .withLocation(garden, blankLocation('garden'), { revealed: true })
      .withConnection(parlor, hall)
      .withConnection(hall, cellar)
      .withConnection(cellar, attic)
      .withConnection(attic, study)
      .withConnection(study, garden)
      .withCard(ghoul, blankEnemy('ghoul'), setAside);

  it('spawns in the attic, 2 from both, not in the garden, farthest from alice but where bob stands', () => {
    const table = PlayTable.start(
      house()
        .withCard(summons, summonsCard, encounterDeck)
        .withInvestigator(alice, { locationId: hall })
        .withInvestigator(bob, { locationId: garden })
        .withTurnOf(alice),
    );

    table.drawEncounterCard(alice);
    table.resolveRevelation(summons);

    expect(table.state.cards[ghoul]?.zone).toEqual(atLocation(attic));
  });

  it('asks the lead, alice, between the parlor and the garden, each 2 from the nearer of alice in the cellar and bob in the attic', () => {
    const table = PlayTable.start(
      house()
        .withCard(summons, summonsCard, encounterDeck)
        .withInvestigator(alice, { locationId: cellar })
        .withInvestigator(bob, { locationId: attic })
        .withTurnOf(bob),
    );
    table.drawEncounterCard(bob);
    table.resolveRevelation(summons);

    expect(table.state.pending.map(({ decider }) => decider)).toEqual([{ kind: 'lead' }]);

    table.answer(summons, 'garden');

    expect(table.state.cards[ghoul]?.zone).toEqual(atLocation(garden));
  });

  it('spawns in the attic, 2 from both, not in a vault with no way to it', () => {
    const vault = instanceId('vault');
    const table = PlayTable.start(
      house()
        .withCard(summons, summonsCard, encounterDeck)
        .withLocation(vault, blankLocation('vault'), { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withInvestigator(bob, { locationId: garden })
        .withTurnOf(alice),
    );

    table.drawEncounterCard(alice);
    table.resolveRevelation(summons);

    expect(table.state.cards[ghoul]?.zone).toEqual(atLocation(attic));
  });

  it('asks the lead between the hall without exits, where everyone stands, and a vault with no way to it', () => {
    const vault = instanceId('vault');
    const table = PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withLocation(vault, blankLocation('vault'), { revealed: true })
        .withCard(ghoul, blankEnemy('ghoul'), setAside)
        .withCard(summons, summonsCard, encounterDeck)
        .withInvestigator(alice, { locationId: hall })
        .withInvestigator(bob, { locationId: hall })
        .withTurnOf(bob),
    );

    table.drawEncounterCard(bob);
    table.resolveRevelation(summons);

    expect(table.state.pending).toMatchObject([
      { decider: { kind: 'lead' }, options: [{ target: hall }, { target: vault }] },
    ]);
  });

  it('attaches the curse to a ghoul in a vault with no way to it when it is the only ghoul', () => {
    const vault = instanceId('vault');
    const curse = instanceId('curse');
    const vaultGhoul = instanceId('vault_ghoul');
    /** "Attach to the ghoul farthest from all investigators." */
    const curseCard = blankTreachery('curse', {
      abilities: [whenRevealed(attachTo(enemyFarthestFromAllInvestigators({ name: 'Ghoul' })))],
    });
    const table = PlayTable.start(
      house()
        .withLocation(vault, blankLocation('vault'), { revealed: true })
        .withCard(curse, curseCard, encounterDeck)
        .withCard(vaultGhoul, blankEnemy('vault_ghoul', { name: 'Ghoul' }), atLocation(vault))
        .withInvestigator(alice, { locationId: hall })
        .withTurnOf(alice),
    );

    table.drawEncounterCard(alice);
    table.resolveRevelation(curse);

    expect(table.state.cards[curse]?.zone).toEqual(attachedTo(vaultGhoul));
  });

  it('attaches the curse to the cellar ghoul, 2 from alice in the parlor, not to the study ghoul next to bob in the garden', () => {
    const curse = instanceId('curse');
    const cellarGhoul = instanceId('cellar_ghoul');
    const studyGhoul = instanceId('study_ghoul');
    /** "Attach to the ghoul farthest from all investigators." */
    const curseCard = blankTreachery('curse', {
      abilities: [whenRevealed(attachTo(enemyFarthestFromAllInvestigators({ name: 'Ghoul' })))],
    });
    const table = PlayTable.start(
      house()
        .withCard(curse, curseCard, encounterDeck)
        .withCard(cellarGhoul, blankEnemy('cellar_ghoul', { name: 'Ghoul' }), atLocation(cellar))
        .withCard(studyGhoul, blankEnemy('study_ghoul', { name: 'Ghoul' }), atLocation(study))
        .withInvestigator(alice, { locationId: parlor })
        .withInvestigator(bob, { locationId: garden })
        .withTurnOf(alice),
    );

    table.drawEncounterCard(alice);
    table.resolveRevelation(curse);

    expect(table.state.cards[curse]?.zone).toEqual(attachedTo(cellarGhoul));
  });
});

describe('spawning the enemy in pursuit with the highest evade', () => {
  const bob = investigatorId('bob');
  const parlor = instanceId('parlor');
  const howl = instanceId('howl');
  const hound = instanceId('hound');
  const ghoul = instanceId('ghoul');
  const swiftGhoul = instanceId('swift_ghoul');
  /** "Find the enemy in pursuit with the highest evade value, and spawn it at the Parlor." */
  const howlCard = blankTreachery('howl', {
    abilities: [
      whenRevealed(
        spawnEnemyAt(
          enemyWithHighest('evade', eachInZone(pursuit, { typeCode: 'enemy' })),
          onlyCopy(cardCode('parlor')),
        ),
      ),
    ],
  });
  /** Alice draws in the hall, the parlor next to it, bob in the cellar. */
  const house = () =>
    newGame()
      .withLocation(parlor, blankLocation('parlor'), { revealed: true })
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(cellar, blankLocation('cellar'), { revealed: true })
      .withConnection(parlor, hall)
      .withCard(howl, howlCard, encounterDeck)
      .withInvestigator(alice, { locationId: hall })
      .withInvestigator(bob, { locationId: cellar })
      .withTurnOf(alice);

  it('spawns the hound, evade 4, with its 2 damage, not the ghoul with evade 2 or the swift ghoul with evade 5 at the cellar', () => {
    const table = PlayTable.start(
      house()
        .withCard(hound, blankEnemy('hound', { evade: 4, health: fixed(5) }), pursuit, {
          tokens: { damage: 2 },
        })
        .withCard(ghoul, blankEnemy('ghoul', { evade: 2 }), pursuit)
        .withCard(swiftGhoul, blankEnemy('swift_ghoul', { evade: 5 }), atLocation(cellar)),
    );

    table.drawEncounterCard(alice);
    table.resolveRevelation(howl);

    expect(table.state.cards[hound]?.zone).toEqual(atLocation(parlor));
    expect(table.state.cards[hound]?.tokens.damage).toBe(2);
    expect(table.state.cards[ghoul]?.zone).toEqual(pursuit);
  });

  it('asks the lead, alice, between the hound and the ghoul, both evade 3', () => {
    const table = PlayTable.start(
      house()
        .withCard(hound, blankEnemy('hound', { evade: 3 }), pursuit)
        .withCard(ghoul, blankEnemy('ghoul', { evade: 3 }), pursuit),
    );

    table.drawEncounterCard(alice);
    table.resolveRevelation(howl);

    expect(table.state.pending.map(({ decider }) => decider)).toEqual([{ kind: 'lead' }]);

    table.answer(howl, 'ghoul');

    expect(table.state.cards[ghoul]?.zone).toEqual(atLocation(parlor));
    expect(table.state.cards[hound]?.zone).toEqual(pursuit);
  });

  it('spawns nothing with no enemy in pursuit', () => {
    const table = PlayTable.start(house().withCard(ghoul, blankEnemy('ghoul'), setAside));

    table.drawEncounterCard(alice);
    table.resolveRevelation(howl);

    expect(table.state.cards[ghoul]?.zone).toEqual(setAside);
    expect(table.state.pending).toEqual([]);
  });
});

describe('moving an enemy into the pursuit area', () => {
  const ghoul = instanceId('ghoul');
  const curse = instanceId('curse');
  const ghoulCard = blankEnemy('ghoul', { health: fixed(5) });
  /** The hall and alice in the cellar, the ghoul with 2 damage `from` there. */
  const table = (from: Zone) =>
    newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(cellar, blankLocation('cellar'), { revealed: true })
      .withInvestigator(alice, { locationId: cellar })
      .withCard(ghoul, ghoulCard, from, { tokens: { damage: 2 } });

  it.each<{ from: Zone; place: string }>([
    { from: atLocation(hall), place: 'from the hall, leaving play' },
    { from: setAside, place: 'from set aside, out of play already' },
  ])('keeps its 2 damage moved $place', ({ from }) => {
    const { context, state: started } = table(from).start();

    const { state } = execute(context, started, move(ghoul, pursuit));

    expect(state.cards[ghoul]).toMatchObject({ zone: pursuit, tokens: { damage: 2 } });
  });

  it('keeps the curse attached to the ghoul moved from the hall, where set aside would discard it', () => {
    const { context, state: started } = table(atLocation(hall))
      .withCard(curse, blankTreachery('curse'), attachedTo(ghoul))
      .start();

    const { state } = execute(context, started, move(ghoul, pursuit));

    expect(state.cards[curse]?.zone).toEqual(attachedTo(ghoul));
  });
});

describe('the revealed cellar, holding 2 clues, leaving play', () => {
  const main = mapId('main');
  /** Alice alone in the hall, the cellar revealed with its 2 clues per investigator. */
  const table = () =>
    newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(cellar, cellarCard, { revealed: true })
      .withInvestigator(alice, { locationId: hall });

  it.each<{ to: Zone; where: string; revealed: boolean }>([
    { to: setAside, where: 'set aside', revealed: false },
    { to: scenarioDeck(explorationDeck), where: 'put into the exploration deck', revealed: false },
    { to: encounterDeck, where: 'put into the encounter deck', revealed: false },
    { to: victoryDisplay, where: 'added to the victory display', revealed: true },
  ])('is revealed: $revealed once $where', ({ to, revealed }) => {
    const { context, state: started } = table().start();

    const { state } = execute(context, started, move(cellar, to));

    expect(state.cards[cellar]).toMatchObject({ zone: to, faceUp: revealed, tokens: {} });
  });

  it('gets its 2 clues again when it is set aside, put back into play and revealed', () => {
    const { context, state: started } = table().start();

    const state = stateAfter(
      context,
      started,
      move(cellar, setAside),
      { type: 'PutLocationIntoPlay', locationId: cellar, mapId: main },
      revealLocation(cellar),
    );

    expect(state.cards[cellar]).toMatchObject({ faceUp: true, tokens: { clue: 2 } });
  });
});

describe('an act that leaves behind each investigator not in the hall', () => {
  const bob = investigatorId('bob');
  /** "Each investigator who is not in the hall is defeated. Each surviving investigator loses each of their clues." */
  const leavingAct = blankAct('leaving_act', {
    abilities: [
      whenAdvanced(
        defeatEachInvestigator({ notAt: onlyCopy(cardCode('hall')) }),
        loseClues('all', eachInvestigator()),
      ),
    ],
  });

  it('defeats bob in the cellar and takes all 3 clues of alice, who is in the hall', () => {
    const { context, state: started } = newGame()
      .withAct(act1, leavingAct)
      .withAct(act2, secondActCard)
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(cellar, blankLocation('cellar'), { revealed: true })
      .withInvestigator(alice, { locationId: hall, tokens: { clue: 3 } })
      .withInvestigator(bob, { locationId: cellar })
      .start();

    const { state } = execute(context, started, { type: 'Advance', deck: 'act' });

    expect(state.investigators).toMatchObject([
      { id: alice, status: 'active' },
      { id: bob, status: 'defeated' },
    ]);
    expect(heldTokens(requireInvestigator(state, alice), 'clue')).toBe(0);
  });
});

describe('an act that has the lead choose an investigator to be the lookout', () => {
  const bob = investigatorId('bob');
  /** "Choose an investigator to be the lookout. If the lookout has a clue, they take 1 horror." */
  const lookoutAct = blankAct('lookout_act', {
    abilities: [
      whenAdvanced(
        onChosen(
          anyInvestigator(),
          youMustEither(decisionId('lookout'), 'lookout.prompt', [
            {
              id: 'seen',
              label: 'lookout.seen',
              when: { kind: 'valueOf', value: statOf(you(), 'clue'), min: 1 },
              effects: [takeHorror(1)],
            },
          ]),
        ),
      ),
    ],
  });

  it('offers bob, whom it would do nothing to, beside alice, who has a clue', () => {
    const table = PlayTable.start(
      newGame()
        .withAct(act1, lookoutAct)
        .withAct(act2, secondActCard)
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withInvestigator(alice, { locationId: hall, tokens: { clue: 1 } })
        .withInvestigator(bob, { locationId: hall }),
    );

    table.play({ type: 'Advance', deck: 'act' });
    const [asked] = table.state.pending;
    table.play(answer(asked?.id ?? '', bob));

    expect(asked).toMatchObject({ options: [{ target: alice }, { target: bob }] });
    expect(table.board.perInvestigator('horror')).toEqual({ alice: 0, bob: 0 });
  });
});

describe('an act that puts a random set-aside location into play', () => {
  const attic = instanceId('attic');
  const main = mapId('main');
  /** "Draw a random set-aside location, put it into play, and place each investigator at that location." */
  const movingAct = blankAct('moving_act', {
    abilities: [
      whenAdvanced(
        onChosen(
          randomCard(eachInZone(setAside, { typeCode: 'location' })),
          ...putLocationIntoPlay(thatCard(), main, { at: { column: 3, row: 0 } }),
          moveTo(thatCard(), eachInvestigator()),
        ),
      ),
    ],
  });

  it('puts the attic, the only one set aside, onto the map next to the hall and moves alice there', () => {
    const { context, state: started } = newGame()
      .withAct(act1, movingAct)
      .withAct(act2, secondActCard)
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withCard(attic, blankLocation('attic'), setAside)
      .withInvestigator(alice, { locationId: hall })
      .start();

    const { state } = execute(context, started, { type: 'Advance', deck: 'act' });

    expect(state.cards[attic]?.zone).toEqual({ kind: 'location', mapId: main });
    expect(state.board.maps[main]?.layout[attic]).toEqual({ column: 3, row: 0 });
    expect(requireInvestigator(state, alice).locationId).toBe(attic);
  });
});

describe('an act that spawns the set-aside ghoul at the location in the middle of the map', () => {
  const ghoul = instanceId('ghoul');
  const main = mapId('main');
  const middle = { column: 3, row: 3 };
  /** "Spawn the set-aside ghoul at the location in the middle of the map." */
  const spawningAct = blankAct('spawning_act', {
    abilities: [
      whenAdvanced(
        spawnEnemyAt(
          setAsideCopy(cardCode('ghoul')),
          anyLocation({ onCell: { mapId: main, cell: middle } }),
        ),
      ),
    ],
  });
  /** Alice in the hall, top left; the cellar lies on `cellarAt`. */
  const house = (cellarAt: GridCell) =>
    newGame()
      .withAct(act1, spawningAct)
      .withAct(act2, secondActCard)
      .withLocation(hall, blankLocation('hall'), { revealed: true, at: { column: 0, row: 0 } })
      .withLocation(cellar, blankLocation('cellar'), { revealed: true, at: cellarAt })
      .withCard(ghoul, blankEnemy('ghoul'), setAside)
      .withInvestigator(alice, { locationId: hall });

  it('spawns the ghoul in the cellar, which lies in the middle, without asking', () => {
    const { context, state: started } = house(middle).start();

    const { state } = execute(context, started, { type: 'Advance', deck: 'act' });

    expect(state.pending).toEqual([]);
    expect(state.cards[ghoul]?.zone).toEqual(atLocation(cellar));
  });

  it('leaves the ghoul set aside with the cellar right of the middle', () => {
    const rightOfMiddle = { column: 6, row: 3 };
    const { context, state: started } = house(rightOfMiddle).start();

    const { state } = execute(context, started, { type: 'Advance', deck: 'act' });

    expect(state.cards[ghoul]?.zone).toEqual(setAside);
  });
});

describe('a location that adds 1 doom to each placement of doom on a cultist there', () => {
  const temple = instanceId('doom_temple');
  const street = instanceId('quiet_street');
  const enemy = instanceId('enemy_in_the_temple_or_street');
  /** "Forced - After 1 or more doom is placed on a [[Cultist]] enemy here: Place 1 additional doom on that enemy." */
  const doomTemple = blankLocation('doom_temple', {
    abilities: [
      afterTokensPlacedHere(
        'doom',
        { typeCode: 'enemy', trait: trait('Cultist') },
        placeAdditionalDoomOn(thatCard(), 1),
      ),
    ],
  });
  const cultist = blankEnemy('acolyte', { traits: [trait('Cultist')], health: fixed(3) });
  const ghoulStats = blankEnemy('ghoul', { traits: [trait('Ghoul')], health: fixed(3) });
  /** Alice in the temple, the street beside it, and the enemy with `stats` at `zone`. */
  const withEnemy = (stats: typeof cultist, zone: Zone) =>
    newGame()
      .withLocation(temple, doomTemple, { revealed: true })
      .withLocation(street, blankLocation('quiet_street'), { revealed: true })
      .withInvestigator(alice, { locationId: temple })
      .withCard(enemy, stats, zone)
      .start();

  type Placed = {
    enemy: string;
    stats: typeof cultist;
    zone: Zone;
    placements: number[];
    doom: number;
  };
  it.each<Placed>([
    {
      enemy: 'a cultist in the temple',
      stats: cultist,
      zone: atLocation(temple),
      placements: [1],
      doom: 2,
    },
    {
      enemy: 'a cultist in the temple',
      stats: cultist,
      zone: atLocation(temple),
      placements: [2],
      doom: 3,
    },
    {
      enemy: 'a cultist in the temple',
      stats: cultist,
      zone: atLocation(temple),
      placements: [1, 1],
      doom: 4,
    },
    {
      enemy: 'a cultist engaged with alice in the temple',
      stats: cultist,
      zone: engagedWith(alice),
      placements: [1],
      doom: 2,
    },
    {
      enemy: 'a cultist on the street',
      stats: cultist,
      zone: atLocation(street),
      placements: [1],
      doom: 1,
    },
    {
      enemy: 'a ghoul in the temple',
      stats: ghoulStats,
      zone: atLocation(temple),
      placements: [1],
      doom: 1,
    },
  ])(
    'leaves $doom doom on $enemy after doom placements of $placements',
    ({ stats, zone, placements, doom }) => {
      const { context, state: started } = withEnemy(stats, zone);

      const state = stateAfter(
        context,
        started,
        ...placements.map((amount) => placeDoomOn(enemy, amount)),
      );

      expect(state.cards[enemy]?.tokens.doom ?? 0).toBe(doom);
    },
  );

  it('adds nothing to doom placed on the temple itself', () => {
    const { context, state: started } = withEnemy(cultist, atLocation(temple));

    const state = stateAfter(context, started, placeDoomOn(temple, 1));

    expect(state.cards[temple]?.tokens.doom ?? 0).toBe(1);
    expect(state.cards[enemy]?.tokens.doom ?? 0).toBe(0);
  });

  it('adds nothing to doom the players put on the cultist as a correction', () => {
    const { context, state: started } = withEnemy(cultist, atLocation(temple));

    const { state } = execute(context, started, {
      type: 'ManualAdjust',
      adjustment: { kind: 'tokens', cardId: enemy, token: 'doom', delta: 1 },
    });

    expect(state.cards[enemy]?.tokens.doom ?? 0).toBe(1);
  });

  it('leaves 2 doom on a cultist that places 1 doom on itself as it spawns in the temple', () => {
    /** "Forced - After this enemy enters play: Place 1 doom on it." */
    const doomBringer = blankEnemy('doom_bringer', {
      traits: [trait('Cultist')],
      health: fixed(3),
      abilities: [whenEntersPlay(placeDoomOnSelf(1))],
    });
    const { context, state: started } = withEnemy(doomBringer, setAside);

    const state = stateAfter(context, started, { type: 'SpawnEnemy', enemyId: enemy, at: temple });

    expect(state.cards[enemy]?.tokens.doom ?? 0).toBe(2);
  });
});

describe('an agenda that takes a resource after the third doom is placed on it', () => {
  /** "Forced - After the third doom is placed on this agenda: Place 1 resource on it." */
  const countingAgenda = blankAgenda('counting_agenda', fixed(9), {
    abilities: [afterNthTokenPlaced('doom', 3, placeResourcesOnSelf(1))],
  });
  const table = () => newGame().withAgenda(agenda1, countingAgenda).start();
  const doomPlaced = (amount: number): Command => placeTokens(agenda1, 'doom', amount);

  type Placements = { placements: number[]; resources: number };
  it.each<Placements>([
    { placements: [1, 1], resources: 0 },
    { placements: [2, 1], resources: 1 },
    { placements: [2, 2], resources: 1 },
    { placements: [3], resources: 1 },
    { placements: [3, 1], resources: 1 },
  ])(
    'holds $resources resources after doom placements of $placements',
    ({ placements, resources }) => {
      const { context, state: started } = table();

      const state = stateAfter(context, started, ...placements.map(doomPlaced));

      expect(state.cards[agenda1]?.tokens.resource ?? 0).toBe(resources);
    },
  );

  it('takes no resource for its third doom while an ability also asks for a hall in play, with none', () => {
    /** "… If the hall is in play: Place 1 resource on it." */
    const hallCountingAgenda = blankAgenda('hall_counting_agenda', fixed(9), {
      abilities: [
        ifCondition(
          thereAre(eachInPlay({ code: cardCode('hall') }), { min: 1 }),
          afterNthTokenPlaced('doom', 3, placeResourcesOnSelf(1)),
        ),
      ],
    });
    const { context, state: started } = newGame().withAgenda(agenda1, hallCountingAgenda).start();

    const state = stateAfter(context, started, doomPlaced(3));

    expect(state.cards[agenda1]?.tokens.resource).toBeUndefined();
  });

  it('takes a resource for its third doom with the hall the ability also asks for in play', () => {
    const hallCountingAgenda = blankAgenda('hall_counting_agenda', fixed(9), {
      abilities: [
        ifCondition(
          thereAre(eachInPlay({ code: cardCode('hall') }), { min: 1 }),
          afterNthTokenPlaced('doom', 3, placeResourcesOnSelf(1)),
        ),
      ],
    });
    const { context, state: started } = newGame()
      .withAgenda(agenda1, hallCountingAgenda)
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .start();

    const state = stateAfter(context, started, doomPlaced(3), doomPlaced(1));

    expect(state.cards[agenda1]?.tokens.resource).toBe(1);
  });

  it('takes a second resource when a doom is removed from its 3 and placed again', () => {
    const { context, state: started } = table();

    const state = stateAfter(
      context,
      started,
      doomPlaced(3),
      removeTokens(agenda1, 'doom', 1),
      doomPlaced(1),
    );

    expect(state.cards[agenda1]?.tokens.resource).toBe(2);
  });
});

describe('the investigator nearest to a card taking control of a set-aside story asset', () => {
  const bob = investigatorId('bob');
  const attic = instanceId('attic');
  const study = instanceId('study');
  const idol = instanceId('idol');
  const guide = instanceId('guide');
  const omen = instanceId('omen');
  /** "The investigator nearest to the idol takes control of the set-aside guide." */
  const omenCard = blankTreachery('omen', {
    abilities: [
      whenRevealed(
        move(
          setAsideCopy(cardCode('guide')),
          playAreaOf(investigatorNearestTo(onlyCopy(cardCode('idol')))),
        ),
      ),
    ],
  });
  /** Hall – cellar – attic – study, the omen on top of the encounter deck, the guide set aside. */
  const house = () =>
    newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(cellar, blankLocation('cellar'), { revealed: true })
      .withLocation(attic, blankLocation('attic'), { revealed: true })
      .withLocation(study, blankLocation('study'), { revealed: true })
      .withConnection(hall, cellar)
      .withConnection(cellar, attic)
      .withConnection(attic, study)
      .withCard(omen, omenCard, encounterDeck)
      .withCard(guide, blankAsset('guide'), setAside);

  it('hands the guide to bob in the attic, 1 from the idol in the study, not to alice in the hall, 3 from it', () => {
    const table = PlayTable.start(
      house()
        .withCard(idol, blankAsset('idol'), atLocation(study))
        .withInvestigator(alice, { locationId: hall })
        .withInvestigator(bob, { locationId: attic })
        .withTurnOf(alice),
    );

    table.drawEncounterCard(alice);
    table.resolveRevelation(omen);

    expect(table.state.cards[guide]?.zone).toEqual({ kind: 'playArea', investigatorId: bob });
  });

  it('asks the lead, alice, between alice in the hall and bob in the attic while the idol lies set aside, at no location', () => {
    const table = PlayTable.start(
      house()
        .withCard(idol, blankAsset('idol'), setAside)
        .withInvestigator(alice, { locationId: hall })
        .withInvestigator(bob, { locationId: attic })
        .withTurnOf(bob),
    );
    table.drawEncounterCard(bob);
    table.resolveRevelation(omen);

    expect(table.state.pending.map(({ decider }) => decider)).toEqual([{ kind: 'lead' }]);

    table.answer(omen, 'alice');

    expect(table.state.cards[guide]?.zone).toEqual({ kind: 'playArea', investigatorId: alice });
  });
});

describe('attaching to the farthest enemy, then an effect on that enemy', () => {
  const attic = instanceId('attic');
  const mask = instanceId('mask');
  const cellarGhoul = instanceId('cellar_ghoul');
  const atticGhoul = instanceId('attic_ghoul');
  /** "Attach to the farthest Ghoul enemy and place 1 doom on that enemy." */
  const maskCard = blankTreachery('mask', {
    abilities: [
      whenRevealed(attachTo(farthestEnemy({ trait: trait('Ghoul') })), placeDoomOn(host(), 1)),
    ],
  });
  const ghoulCard = blankEnemy('ghoul', { traits: [trait('Ghoul')] });
  /** Hall – cellar – attic in a row, alice in the hall on her turn, the mask on the encounter deck. */
  const hallCellarAttic = () =>
    newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(cellar, blankLocation('cellar'), { revealed: true })
      .withLocation(attic, blankLocation('attic'), { revealed: true })
      .withConnection(hall, cellar)
      .withConnection(cellar, attic)
      .withInvestigator(alice, { locationId: hall })
      .withCard(mask, maskCard, encounterDeck)
      .withTurnOf(alice);

  it('attaches to the ghoul in the attic, 2 away, and places the doom on it', () => {
    const table = PlayTable.start(
      hallCellarAttic()
        .withCard(cellarGhoul, ghoulCard, atLocation(cellar))
        .withCard(atticGhoul, ghoulCard, atLocation(attic)),
    );

    table.drawEncounterCard(alice);
    table.resolveRevelation(mask);

    expect(table.state.cards[mask]?.zone).toEqual(attachedTo(atticGhoul));
    expect(table.state.cards[atticGhoul]?.tokens.doom).toBe(1);
    expect(table.state.cards[cellarGhoul]?.tokens.doom).toBeUndefined();
  });

  it('asks the lead, not bob who drew the mask, between two ghouls equally far', () => {
    const bob = investigatorId('bob');
    const firstAtticGhoul = instanceId('first_attic_ghoul');
    const secondAtticGhoul = instanceId('second_attic_ghoul');
    const table = PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withLocation(cellar, blankLocation('cellar'), { revealed: true })
        .withLocation(attic, blankLocation('attic'), { revealed: true })
        .withConnection(hall, cellar)
        .withConnection(cellar, attic)
        .withInvestigator(alice, { locationId: cellar })
        .withInvestigator(bob, { locationId: hall })
        .withCard(mask, maskCard, encounterDeck)
        .withCard(
          firstAtticGhoul,
          blankEnemy('first_attic_ghoul', { traits: [trait('Ghoul')] }),
          atLocation(attic),
        )
        .withCard(
          secondAtticGhoul,
          blankEnemy('second_attic_ghoul', { traits: [trait('Ghoul')] }),
          atLocation(attic),
        )
        .withTurnOf(bob),
    );
    table.drawEncounterCard(bob);
    table.resolveRevelation(mask);

    expect(table.state.pending.map(({ decider }) => decider)).toEqual([{ kind: 'lead' }]);

    table.answer(mask, 'second_attic_ghoul');

    expect(table.state.cards[mask]?.zone).toEqual(attachedTo(secondAtticGhoul));
    expect(table.state.cards[secondAtticGhoul]?.tokens.doom).toBe(1);
    expect(table.state.cards[firstAtticGhoul]?.tokens.doom).toBeUndefined();
  });

  it('attaches to the attic ghoul, not to a ghoul in a vault with no way there', () => {
    const vault = instanceId('vault');
    const vaultGhoul = instanceId('vault_ghoul');
    const table = PlayTable.start(
      hallCellarAttic()
        .withLocation(vault, blankLocation('vault'), { revealed: true })
        .withCard(atticGhoul, ghoulCard, atLocation(attic))
        .withCard(vaultGhoul, ghoulCard, atLocation(vault)),
    );

    table.drawEncounterCard(alice);
    table.resolveRevelation(mask);

    expect(table.state.cards[mask]?.zone).toEqual(attachedTo(atticGhoul));
  });

  it('attaches to a ghoul in a vault with no way there when it is the only ghoul', () => {
    const vault = instanceId('vault');
    const vaultGhoul = instanceId('vault_ghoul');
    const table = PlayTable.start(
      hallCellarAttic()
        .withLocation(vault, blankLocation('vault'), { revealed: true })
        .withCard(vaultGhoul, ghoulCard, atLocation(vault)),
    );

    table.drawEncounterCard(alice);
    table.resolveRevelation(mask);

    expect(table.state.cards[mask]?.zone).toEqual(attachedTo(vaultGhoul));
  });

  it('asks the lead between a ghoul in the hall with alice and one in a vault with no way there', () => {
    const vault = instanceId('vault');
    const vaultGhoul = instanceId('vault_ghoul');
    const hallGhoul = instanceId('hall_ghoul');
    const table = PlayTable.start(
      hallCellarAttic()
        .withLocation(vault, blankLocation('vault'), { revealed: true })
        .withCard(hallGhoul, ghoulCard, atLocation(hall))
        .withCard(vaultGhoul, ghoulCard, atLocation(vault)),
    );

    table.drawEncounterCard(alice);
    table.resolveRevelation(mask);

    expect(table.state.pending).toMatchObject([
      { decider: { kind: 'lead' }, options: [{ target: hallGhoul }, { target: vaultGhoul }] },
    ]);
  });

  it('attaches to nothing and places no doom when no ghoul is in play', () => {
    const table = PlayTable.start(hallCellarAttic());

    table.drawEncounterCard(alice);
    table.resolveRevelation(mask);

    // Discarded, then shuffled back into the empty encounter deck.
    expect(table.state.cards[mask]?.zone).toEqual(encounterDeck);
    expect(table.events.filter((event) => event.type === 'TokensChanged')).toEqual([]);
  });
});

describe('abilities after you spawn an enemy', () => {
  const bob = investigatorId('bob');
  const study = instanceId('study');
  const cellar = instanceId('cellar');
  const attic = instanceId('attic');
  const stalker = instanceId('stalker');
  /** "Spawn – Any empty location. Forced – After you spawn this enemy: take 1 horror." */
  const stalkerCard = blankEnemy('stalker', {
    keywords: [{ name: 'spawn', detail: 'Any empty location' }],
    abilities: [whenEntersPlay(direct(takeHorror(1)))],
  });
  /** Alice and bob in the study, the stalker on top of the encounter deck, `empty` locations next door. */
  const stalkerOnTop = (empty: readonly InstanceId[]) =>
    PlayTable.start(
      empty.reduce(
        (game, location) =>
          game
            .withLocation(location, blankLocation(location), { revealed: true })
            .withConnection(study, location),
        newGame()
          .withLocation(study, blankLocation('study'), { revealed: true })
          .withInvestigator(alice, { locationId: study })
          .withInvestigator(bob, { locationId: study })
          .withCard(stalker, stalkerCard, encounterDeck)
          .withTurnOf(alice),
      ),
    );

  it('names bob, who drew it, when it spawns at the only empty location', () => {
    const table = stalkerOnTop([cellar]);

    table.drawEncounterCard(bob);

    expect(table.board.perInvestigator('horror')).toEqual({ alice: 0, bob: 1 });
  });

  it('still names bob once he picks one of two empty locations for it', () => {
    const table = stalkerOnTop([cellar, attic]);

    table.drawEncounterCard(bob);
    table.answer(stalker, 'attic', { for: bob });

    expect(table.board.perInvestigator('horror')).toEqual({ alice: 0, bob: 1 });
  });
});

describe('an enemy moving toward the nearer of two locations', () => {
  const dock = instanceId('dock');
  const river = instanceId('river');
  const path = instanceId('path');
  const attic = instanceId('attic');
  const walker = instanceId('walker');
  /** "Forced – At the end of the enemy phase: this enemy moves once toward River or Path." */
  const walkerCard = blankEnemy('walker', {
    abilities: [
      atEndOfPhase(
        'enemy',
        moveEnemyTowards(self(), nearestToIt({ name: ['river', 'path'] }), { forced: true }),
      ),
    ],
  });
  /**
   * River – dock – hall – path in a row, the walker at `start`, alice alone in the attic on her
   * turn; `inPlay` names which of the river and the path are in the game.
   */
  const walkerAt = (
    start: InstanceId,
    { inPlay = ['river', 'path'] }: { inPlay?: readonly ('river' | 'path')[] } = {},
  ) => {
    let builder = newGame()
      .withLocation(dock, blankLocation('dock'), { revealed: true })
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(attic, blankLocation('attic'), { revealed: true })
      .withConnection(dock, hall)
      .withInvestigator(alice, { locationId: attic })
      .withCard(walker, walkerCard, atLocation(start))
      .withTurnOf(alice);
    if (inPlay.includes('river')) {
      builder = builder
        .withLocation(river, blankLocation('river'), { revealed: true })
        .withConnection(river, dock);
    }
    if (inPlay.includes('path')) {
      builder = builder
        .withLocation(path, blankLocation('path'), { revealed: true })
        .withConnection(hall, path);
    }
    return PlayTable.start(builder);
  };
  /** Alice ends her turn, and the phases run on to the end of the enemy phase. */
  const endEnemyPhase = (table: PlayTable) => {
    table.endTurn(alice);
    while (table.state.meta.phase !== 'enemy') table.nextPhase();
    table.nextPhase();
  };

  it.each([
    { start: dock, from: 'the dock', to: 'the river, 1 away', end: river },
    { start: hall, from: 'the hall', to: 'the path, 1 away', end: path },
    { start: river, from: 'the river', to: 'nowhere, already there', end: river },
  ])('moves the walker from $from to $to', ({ start, end }) => {
    const table = walkerAt(start);

    endEnemyPhase(table);

    expect(table.state.cards[walker]?.zone).toEqual(atLocation(end));
  });

  it('heads for the river, 2 away, while the path is out of play', () => {
    const table = walkerAt(hall, { inPlay: ['river'] });

    endEnemyPhase(table);

    expect(table.state.cards[walker]?.zone).toEqual(atLocation(dock));
  });

  it('stays at the hall while neither the river nor the path is in play', () => {
    const table = walkerAt(hall, { inPlay: [] });

    endEnemyPhase(table);

    expect(table.state.cards[walker]?.zone).toEqual(atLocation(hall));
  });
});

describe('a card in play when the agenda advances', () => {
  const omen = instanceId('omen');
  /** A treachery that discards itself when the agenda advances. */
  const omenCard = blankTreachery('omen', { abilities: [whenTheAgendaAdvances(discardSelf())] });
  /** The omen attached to the hall, with two agendas and two acts. */
  const omenOnTheHall = newGame()
    .withLocation(hall, blankLocation('hall'), { revealed: true })
    .withInvestigator(alice, { locationId: hall })
    .withAgenda(instanceId('first_agenda'), blankAgenda('first_agenda', fixed(6)))
    .withAgenda(instanceId('second_agenda'), blankAgenda('second_agenda', fixed(6)))
    .withAct(instanceId('first_act'), blankAct('first_act'))
    .withAct(instanceId('second_act'), blankAct('second_act'))
    .withCard(omen, omenCard, attachedTo(hall));

  it.each<{ deck: 'agenda' | 'act'; zone: Zone }>([
    { deck: 'agenda', zone: { kind: 'encounterDiscard' } },
    { deck: 'act', zone: attachedTo(hall) },
  ])('leaves the omen in $zone.kind when the $deck advances', ({ deck, zone }) => {
    const { context, state } = omenOnTheHall.start();

    const after = stateAfter(context, state, { type: 'Advance', deck });

    expect(after.cards[omen]?.zone).toEqual(zone);
  });

  it('discards the omen before the agenda’s reverse side gives alice 1 horror', () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withAgenda(
        instanceId('first_agenda'),
        blankAgenda('first_agenda', fixed(6), {
          abilities: [whenAdvanced(direct(takeHorror(1, eachInvestigator())))],
        }),
      )
      .withAgenda(instanceId('second_agenda'), blankAgenda('second_agenda', fixed(6)))
      .withCard(omen, omenCard, attachedTo(hall))
      .start();

    const { events } = runFrom(context, state, [{ type: 'Advance', deck: 'agenda' }]);

    const omenDiscarded = events.findIndex(
      (event) => event.type === 'CardMoved' && event.cardId === omen,
    );
    const aliceHorror = events.findIndex(
      (event) => event.type === 'TokensChanged' && 'investigatorId' in event,
    );
    expect(omenDiscarded).toBeGreaterThan(-1);
    expect(omenDiscarded).toBeLessThan(aliceHorror);
  });
});

describe('a hub that deals 1 horror per clue on the far location for a move between them', () => {
  const hub = instanceId('hub');
  const farShore = instanceId('far_shore');
  const plainField = instanceId('plain_field');
  /** "Forced - After you move from the hub to a [[Faraway]] location, or vice versa: Take 1 horror for each clue on that [[Faraway]] location." */
  const hubStats = blankLocation('hub', {
    abilities: [
      afterYouMoveBetweenThisAnd(
        { trait: trait('Faraway') },
        amountForEach(tokensOn(thatCard(), 'clue'), direct(takeHorror(1))),
      ),
    ],
  });
  /**
   * Alice at `start`; the hub connected to the far shore, a [[Faraway]] location with
   * `cluesOnTheShore` clues, and to a plain field with 2 clues; the shore and the field connected.
   */
  const aliceAt = (start: typeof hub, cluesOnTheShore: number) =>
    newGame()
      .withLocation(hub, hubStats, { revealed: true })
      .withLocation(farShore, blankLocation('far_shore', { traits: [trait('Faraway')] }), {
        revealed: true,
        clues: cluesOnTheShore,
      })
      .withLocation(plainField, blankLocation('plain_field'), { revealed: true, clues: 2 })
      .withConnection(hub, farShore)
      .withConnection(hub, plainField)
      .withConnection(farShore, plainField)
      .withInvestigator(alice, { locationId: start })
      .withTurnOf(alice)
      .start();

  type Moved = {
    move: string;
    from: typeof hub;
    to: typeof hub;
    cluesOnTheShore: number;
    horror: number;
  };
  it.each<Moved>([
    { move: 'the hub to the far shore', from: hub, to: farShore, cluesOnTheShore: 2, horror: 2 },
    { move: 'the far shore to the hub', from: farShore, to: hub, cluesOnTheShore: 3, horror: 3 },
    { move: 'the hub to the far shore', from: hub, to: farShore, cluesOnTheShore: 0, horror: 0 },
    {
      move: 'the hub to the plain field',
      from: hub,
      to: plainField,
      cluesOnTheShore: 2,
      horror: 0,
    },
    {
      move: 'the plain field to the far shore',
      from: plainField,
      to: farShore,
      cluesOnTheShore: 2,
      horror: 0,
    },
  ])(
    'deals alice $horror horror for a move from $move with $cluesOnTheShore clues on the far shore',
    ({ from, to, cluesOnTheShore, horror }) => {
      const { context, state } = aliceAt(from, cluesOnTheShore);

      const after = stateAfter(context, state, {
        type: 'MoveInvestigator',
        investigatorId: alice,
        to,
      });

      expect(tokensOf(after, alice).horror).toBe(horror);
    },
  );
});

describe('an agenda that takes the clues a defeated Suspect carried', () => {
  const street = instanceId('street');
  const suspect = instanceId('suspect');
  /** "If you defeat a [[Suspect]] enemy: Take control of each clue on that enemy." */
  const suspicionAgenda = blankAgenda('suspicion', fixed(6), {
    abilities: [
      {
        window: { on: 'defeated', of: 'currentActOrAgenda', filter: { trait: trait('Suspect') } },
        effects: [timesValueOf(tokensItCarried('clue'), gainClues(1))],
      },
    ],
  });
  /** Alice in the street on her turn, with no clues; the suspect there, engaged with her, carries 2. */
  const suspectInTheStreet = () =>
    PlayTable.start(
      newGame()
        .withAgenda(agenda1, suspicionAgenda)
        .withAct(act1, firstActCard)
        .withLocation(street, blankLocation('street'), { revealed: true })
        .withInvestigator(alice, { locationId: street, tokens: { clue: 0 } })
        .withCard(
          suspect,
          blankEnemy('suspect', { traits: [trait('Suspect')], health: fixed(1) }),
          engagedWith(alice),
          { tokens: { clue: 2 } },
        )
        .withTurnOf(alice),
    );

  it('gives alice the 2 clues of the suspect she defeats in a fight', () => {
    const table = suspectInTheStreet();

    table.fight(alice, suspect);

    expect(table.board.perInvestigator('clues')).toEqual({ alice: 2 });
    expect(table.state.cards[suspect]?.tokens).toEqual({});
  });

  it('gives nobody the clues when a card effect defeats the suspect, as no one defeated it', () => {
    const table = suspectInTheStreet();

    table.play({ type: 'DefeatEnemy', enemyId: suspect });

    expect(table.board.perInvestigator('clues')).toEqual({ alice: 0 });
  });
});

describe("a threat area card's forced abilities after its holder moves or enters (afterYouMove, afterYouEnter)", () => {
  const hall = instanceId('hall');
  const study = instanceId('study');
  const dread = instanceId('dread');
  const lurker = instanceId('lurker');
  const bob = investigatorId('bob');

  /** Alice and bob in the hall, a Lurker in the study, `dreadCard` in alice's threat area. */
  const atTheHall = (dreadCard: CardStats) =>
    newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(study, blankLocation('study'), { revealed: true })
      .withConnection(hall, study)
      .withInvestigator(alice, { locationId: hall })
      .withInvestigator(bob, { locationId: hall })
      .withCard(lurker, blankEnemy('lurker'), { kind: 'atLocation', locationId: study })
      .withCard(dread, dreadCard, threatAreaOf(alice));

  it.each([
    { mover: alice, aliceHorror: 1 },
    { mover: bob, aliceHorror: 0 },
  ])(
    'gives alice $aliceHorror horror from the Dread in her threat area as $mover moves to the study',
    ({ mover, aliceHorror }) => {
      const dreadCard = blankTreachery('dread', {
        abilities: [afterYouMove(direct(takeHorror(1)))],
      });
      const table = PlayTable.start(atTheHall(dreadCard).withTurnOf(mover));

      table.moveTo(mover, study);

      expect([alice, bob].map((id) => table.board.investigator(id).horror)).toEqual([
        aliceHorror,
        0,
      ]);
    },
  );

  it.each([
    { after: 'moving', ability: afterYouMove, horror: 0 },
    { after: 'entering', ability: afterYouEnter, horror: 1 },
  ])(
    'gives alice $horror horror from a Dread heard after $after as she swaps places with the Lurker, which enters but is no move',
    ({ ability, horror }) => {
      const dreadCard = blankTreachery('dread', { abilities: [ability(direct(takeHorror(1)))] });
      const table = PlayTable.start(atTheHall(dreadCard).withTurnOf(alice));

      table.play({ type: 'SwapPlaces', investigatorId: alice, enemyId: lurker });

      expect(table.board.investigator(alice).horror).toBe(horror);
    },
  );
});
