// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  optionId,
  atLocation,
  blankAct,
  blankEnemy,
  blankPlayerAsset,
  blankTreachery,
  byName,
  decisionId,
  fixed,
  attachedTo,
  blankLocation,
  cosmosDeck,
  scenarioDeck,
  engagedWith,
  instanceId,
  investigatorId,
  newGame,
  threatAreaOf,
  trait,
  PlayTable,
  byMargin,
  forEachPoint,
  gainClues,
  perInvestigator,
  skillTest,
  skillTestOfEither,
  takeDividedWounds,
  cardsInYourHand,
  whenRevealed,
  zoneOf,
  takeDamage,
  takeHorror,
  putAssetIntoPlay,
  placeBreachesOn,
  thisLocation,
  whenEntersLocation,
} from '@arkham/engine';
import { toCardCode } from '@arkham/carddata';
import { initI18n } from '../i18n';
import { DecisionDialog } from './DecisionDialog';
import { actionsOn, PlayingOn } from '../state/gameActions.test_support';

const study = instanceId('study');
const ghoul = instanceId('ghoul');
const alder = investigatorId('alder');

/** Shows the first open decision of `table` in the dialog. */
const renderFirstDecision = (table: PlayTable, actions = actionsOn(table)) => {
  const [decision] = table.board.decisions;
  if (!decision) throw new Error('a decision is open');
  render(
    <PlayingOn table={table} actions={actions}>
      <DecisionDialog board={table.board} decision={decision} />
    </PlayingOn>,
  );
};

/**
 * The answers' rows (a button, or a skill test outcome's radio line), leaving out the skill
 * toggles, whose list sits in a section.
 */
const optionButtons = () =>
  screen
    .getAllByRole('listitem')
    .filter((item) => item.closest('section') === null)
    .map(
      (item) => item.querySelector(':scope > :is(button, label) > span:last-child')?.textContent,
    );

/** Taps the control named `name`: a skill test outcome's radio line, else a button. */
const tap = (name: string) =>
  fireEvent.click(screen.queryByRole('radio', { name }) ?? screen.getByRole('button', { name }));

/** The skill test outcome picked for Done, by its label. */
const pickedOutcome = () =>
  screen.queryByRole('radio', { checked: true })?.closest('label')?.querySelector('span:last-child')
    ?.textContent;

describe('DecisionDialog', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  /** Alder at the Study (shroud 2, one clue), on their turn. */
  const aldersTurnInTheStudy = () =>
    PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study', { name: 'Study', shroud: 2 }), {
          revealed: true,
          clues: 1,
        })
        .withInvestigator(alder, { name: 'Alder', locationId: study })
        .withTurnOf(alder),
    );

  it('asks for the result of an investigation with the test and who is tested, the Study beside it', () => {
    const table = aldersTurnInTheStudy();
    table.investigate(alder, { result: 'open' });

    renderFirstDecision(table);

    expect(screen.getByRole('button', { name: 'Read Study' })).toBeDefined();
    expect(screen.getByRole('heading').textContent).toBe('Investigate Study');
    expect(screen.getByText('Alder decides')).toBeDefined();
    expect(screen.getByText('Intellect test (2)')).toBeDefined();
    expect(optionButtons()).toEqual(['Passed', 'Failed']);
  });

  it('leaves the counters of who is tested to the table, which its lower control gives free', () => {
    const table = aldersTurnInTheStudy();
    table.investigate(alder, { result: 'open' });

    renderFirstDecision(table);

    expect(screen.getByRole('button', { name: 'Lower to reach the board' })).toBeDefined();
    expect(screen.queryByText('Resources')).toBeNull();
  });

  it('strikes the printed shroud and names the card that raises it', () => {
    const fog = instanceId('fog');
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study', { name: 'Study', shroud: 2 }), {
          revealed: true,
          clues: 1,
        })
        .withCard(
          fog,
          blankTreachery('fog', {
            name: 'Obscuring Fog',
            modifiers: [{ value: 'shroud', of: 'host', by: 2 }],
          }),
          attachedTo(study),
        )
        .withInvestigator(alder, { name: 'Alder', locationId: study })
        .withTurnOf(alder),
    );
    table.investigate(alder, { result: 'open' });

    renderFirstDecision(table);

    expect(screen.getByText('Intellect test (4)')).toBeDefined();
    const against = screen.getByRole('list', { name: 'Difficulty' });
    expect(against.textContent).toBe('Obscuring Fog +2');
    expect(against.parentElement?.querySelector('s')?.textContent).toBe('2');
    expect(against.parentElement?.querySelector('[data-change="hurts"]')?.textContent).toBe('4');
  });

  it("lists the card that lowers alder's intellect among the skill value's terms", () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study', { name: 'Study', shroud: 2 }), {
          revealed: true,
          clues: 1,
        })
        .withInvestigator(alder, {
          name: 'Alder',
          locationId: study,
          skills: { willpower: 1, intellect: 3, combat: 1, agility: 1 },
        })
        .withCard(
          instanceId('dread'),
          blankTreachery('dread', {
            name: 'Dread',
            modifiers: [{ value: 'intellect', of: 'threatArea', by: -1 }],
          }),
          threatAreaOf(alder),
        )
        .withTurnOf(alder),
    );
    table.investigate(alder, { result: 'open' });

    renderFirstDecision(table);

    const terms = within(screen.getByRole('list', { name: 'Skill value' })).getAllByRole(
      'listitem',
    );
    // The value that counts closes the list, the printed 3 struck before it.
    expect(terms.map((term) => term.textContent)).toEqual(['Intellect 3', 'Dread −1', '32']);
    expect(terms[2]?.querySelector('s')?.textContent).toBe('3');
    expect(terms[2]?.querySelector('data')?.dataset.change).toBe('hurts');
  });

  it.each([
    { answer: 'Passed', taps: ['Passed', 'Done'], clues: 1 },
    { answer: 'Failed', taps: ['Failed', 'Done'], clues: 0 },
  ])(
    'answering the investigation "$answer" (tapping $taps) finds $clues clues',
    ({ taps, clues }) => {
      const table = aldersTurnInTheStudy();
      table.investigate(alder, { result: 'open' });
      renderFirstDecision(table);

      for (const name of taps) tap(name);

      expect(table.board.decisions).toEqual([]);
      expect(table.board.investigator(alder)).toMatchObject({ clues });
    },
  );

  it('answers an option whose readable name differs from its id', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withInvestigator(alder, { locationId: study })
        .withCard(
          ghoul,
          blankEnemy('ghoul', { name: 'Ghoul', damage: 1, horror: 2 }),
          engagedWith(alder),
        )
        .withTurnOf(alder),
    );
    table.investigate(alder, { result: 'open' });
    renderFirstDecision(table);

    fireEvent.click(screen.getByRole('button', { name: 'Does not provoke' }));

    expect(table.board.investigator(alder)).toMatchObject({ damage: 0, horror: 0 });
    expect(table.board.decisions).toMatchObject([{ prompt: 'decision.investigate' }]);
    expect(screen.getByRole('heading').textContent).toBe('Attack of opportunity by Ghoul');
  });

  it('names the action that provoked an attack of opportunity', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study', { name: 'Study' }), { revealed: true })
        .withInvestigator(alder, { name: 'Alder', locationId: study })
        .withCard(ghoul, blankEnemy('ghoul', { name: 'Ghoul' }), engagedWith(alder))
        .withTurnOf(alder),
    );
    table.investigate(alder, { result: 'open' });

    renderFirstDecision(table);

    expect(screen.getByText('Alder investigates Study: Ghoul attacks first')).toBeDefined();
  });

  it('tells two copies of one enemy apart by their location', () => {
    const hallway = instanceId('hallway');
    const attic = instanceId('attic');
    const studyGhoul = instanceId('study_ghoul');
    const hallwayGhoul = instanceId('hallway_ghoul');
    /** Its breach on arrival is what makes the order of the two ghouls' steps worth asking. */
    const ghoulMinion = blankEnemy('ghoul_minion', {
      name: 'Ghoul Minion',
      keywords: [{ name: 'hunter' }],
      abilities: [whenEntersLocation(placeBreachesOn(thisLocation(), 1))],
    });
    /** Study - Hallway - Attic with Alder in the Attic: both hunting ghouls have a step to take. */
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study', { name: 'Study' }), { revealed: true })
        .withLocation(hallway, blankLocation('hallway', { name: 'Hallway' }), { revealed: true })
        .withLocation(attic, blankLocation('attic', { name: 'Attic' }), { revealed: true })
        .withConnection(study, hallway)
        .withConnection(hallway, attic)
        .withInvestigator(alder, { locationId: attic })
        .withCard(studyGhoul, ghoulMinion, atLocation(study))
        .withCard(hallwayGhoul, ghoulMinion, atLocation(hallway)),
    );
    table.play({ type: 'MoveHunters' });
    renderFirstDecision(table);
    expect(optionButtons()).toEqual(['Ghoul Minion (Study)', 'Ghoul Minion (Hallway)']);

    fireEvent.click(screen.getByRole('button', { name: 'Ghoul Minion (Hallway)' }));

    expect(zoneOf(table.state, hallwayGhoul)).toEqual(engagedWith(alder));
    expect(zoneOf(table.state, studyGhoul)).toEqual(atLocation(hallway));
  });

  describe('for a decision whose options are locations', () => {
    const hallway = instanceId('hallway');
    const attic = instanceId('attic');
    /** A Wraith that spawns at any empty location, with the Study and the Hallway empty. */
    const wraithToSpawn = () => {
      const wraith = instanceId('wraith');
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study', { name: 'Study' }), { revealed: true })
          .withLocation(hallway, blankLocation('hallway', { name: 'Hallway' }), { revealed: true })
          .withLocation(attic, blankLocation('attic', { name: 'Attic' }), { revealed: true })
          .withInvestigator(alder, { locationId: attic })
          .withCard(
            wraith,
            blankEnemy('wraith', {
              name: 'Wraith',
              keywords: [{ name: 'spawn', detail: 'Any empty location' }],
            }),
            { kind: 'setAside' },
          ),
      );
      table.play({ type: 'SpawnEnemy', enemyId: wraith });
      return table;
    };

    it('starts picking on the map from its footer', () => {
      const table = wraithToSpawn();
      const [decision] = table.board.decisions;
      if (!decision) throw new Error('the spawn is asked');
      const onPicking = vi.fn();
      render(
        <PlayingOn table={table}>
          <DecisionDialog
            board={table.board}
            decision={decision}
            picking={false}
            onPicking={onPicking}
          />
        </PlayingOn>,
      );

      fireEvent.click(screen.getByRole('button', { name: 'Pick on the map' }));

      expect(onPicking).toHaveBeenCalledWith(true);
    });

    it('is lowered while the players pick, and raising it stops picking', () => {
      const table = wraithToSpawn();
      const [decision] = table.board.decisions;
      if (!decision) throw new Error('the spawn is asked');
      const onPicking = vi.fn();
      render(
        <PlayingOn table={table}>
          <DecisionDialog
            board={table.board}
            decision={decision}
            picking={true}
            onPicking={onPicking}
          />
        </PlayingOn>,
      );
      expect(screen.getByRole('dialog').dataset['lowered']).toBe('true');

      fireEvent.click(screen.getByRole('button', { name: 'Raise the dialog' }));

      expect(onPicking).toHaveBeenCalledWith(false);
    });
  });

  it('offers the map for the side a location drawn from the Cosmos connects on', () => {
    const ingress = instanceId('cosmic_ingress');
    const table = PlayTable.start(
      newGame()
        .withLocation(ingress, blankLocation('cosmic_ingress'), {
          revealed: true,
          at: { column: 3, row: 3 },
        })
        .withInvestigator(alder, { locationId: ingress, tokens: { clue: 1 } })
        .withScenarioDecks([cosmosDeck])
        .withCard(
          instanceId('dancers_mist'),
          blankLocation('dancers_mist', {
            name: 'Dancer’s Mist',
            cosmos: {
              connect: 'right',
              otherwise: { connect: 'anyDirection', price: { pay: 'resource', amount: 2 } },
            },
          }),
          scenarioDeck(cosmosDeck),
        ),
    );
    table.play({ type: 'DrawFromCosmos', investigatorId: alder, deck: cosmosDeck, count: 1 });
    const [decision] = table.board.decisions;
    if (!decision) throw new Error('the side is asked');
    const onPicking = vi.fn();
    render(
      <PlayingOn table={table}>
        <DecisionDialog
          board={table.board}
          decision={decision}
          picking={false}
          onPicking={onPicking}
        />
      </PlayingOn>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Pick on the map' }));

    expect(onPicking).toHaveBeenCalledWith(true);
  });

  it('lays the cards drawn from the Cosmos out as a tray, the one blocked by the Palace going back', () => {
    const ingress = instanceId('cosmic_ingress');
    const table = PlayTable.start(
      newGame()
        .withLocation(ingress, blankLocation('cosmic_ingress'), {
          revealed: true,
          at: { column: 3, row: 3 },
        })
        .withLocation(instanceId('hideous_palace'), blankLocation('hideous_palace'), {
          revealed: true,
          at: { column: 3, row: 0 },
        })
        .withInvestigator(alder, { name: 'Alder', locationId: ingress, tokens: { clue: 2 } })
        .withScenarioDecks([cosmosDeck])
        .withCard(
          instanceId('dancers_mist'),
          blankLocation('dancers_mist', { name: 'Dancer’s Mist', cosmos: { connect: 'right' } }),
          scenarioDeck(cosmosDeck),
        )
        .withCard(
          instanceId('flight_into_oblivion'),
          blankLocation('flight_into_oblivion', {
            name: 'Flight into Oblivion',
            cosmos: { connect: 'above' },
          }),
          scenarioDeck(cosmosDeck),
        ),
    );
    table.play({ type: 'DrawFromCosmos', investigatorId: alder, deck: cosmosDeck, count: 2 });
    const [decision] = table.board.decisions;
    if (!decision) throw new Error('the drawn card is asked');
    render(
      <PlayingOn table={table}>
        <DecisionDialog board={table.board} decision={decision} picking={false} />
      </PlayingOn>,
    );

    const mist = screen.getByRole('button', { name: /Dancer’s Mist/ }).closest('li');
    const flight = screen.getByRole('button', { name: /Flight into Oblivion/ }).closest('li');
    expect(mist?.textContent).toContain('Can connect');
    expect(flight?.textContent).toContain("Can't connect: it goes back and Alder stays");
  });

  it('offers no map for a decision whose options are no locations', () => {
    const table = aldersTurnInTheStudy();
    table.investigate(alder, { result: 'open' });
    const [decision] = table.board.decisions;
    if (!decision) throw new Error('the test is asked');
    render(
      <PlayingOn table={table}>
        <DecisionDialog
          board={table.board}
          decision={decision}
          picking={false}
          onPicking={() => {}}
        />
      </PlayingOn>,
    );

    expect(screen.queryByRole('button', { name: 'Pick on the map' })).toBeNull();
  });

  describe('an act the investigators must advance as soon as they hold its clues', () => {
    const bea = investigatorId('bea');
    /**
     * An act advanced at once for 1 clue per investigator, 2 in all; alder and bea in the study,
     * bea holding 1 clue; alder gains 2, so they hold 3 and choose who pays.
     */
    const alderGainsTwoBesideBeasOne = () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study', { name: 'Study' }), { revealed: true })
          .withAct(
            instanceId('first_act'),
            blankAct('first_act', {
              advance: { kind: 'spendClues', clues: perInvestigator(1), atOnce: true },
            }),
          )
          .withAct(instanceId('second_act'), blankAct('second_act'))
          .withInvestigator(alder, { name: 'Alder', locationId: study })
          .withInvestigator(bea, { name: 'Bea', locationId: study, tokens: { clue: 1 } })
          .withTurnOf(alder),
      );
      table.play(gainClues(2, alder));
      return table;
    };

    it('asks who pays, then spends 1 of each and advances when the players split evenly', async () => {
      const table = alderGainsTwoBesideBeasOne();
      renderFirstDecision(table);

      fireEvent.click(screen.getByRole('button', { name: 'Spend the clues and advance the act' }));
      fireEvent.click(screen.getByRole('button', { name: 'Split evenly' }));
      fireEvent.click(screen.getByRole('button', { name: 'Pay' }));
      await Promise.resolve();

      expect([
        table.board.act?.name,
        table.board.investigator(alder).clues,
        table.board.investigator(bea).clues,
      ]).toEqual(['second_act', 1, 0]);
    });
  });

  describe('an act the investigators away from the camp may advance as the round ends', () => {
    const jungle = instanceId('jungle');
    const camp = instanceId('camp');
    const bea = investigatorId('bea');
    const cleo = investigatorId('cleo');
    const spendAwayFromCamp = decisionId('spend_away_from_camp');
    /**
     * An act that asks for 3 clues from outside the camp as the round ends; Alder and Bea hold 2
     * each in the jungle, Cleo 3 in the camp. The round has ended, so the lead is asked.
     */
    const roundEndedWithCleoInTheCamp = () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(jungle, blankLocation('jungle', { name: 'Jungle' }), { revealed: true })
          .withLocation(
            camp,
            blankLocation('camp', { name: 'Camp', traits: [trait('Campsite')] }),
            {
              revealed: true,
            },
          )
          .withAct(
            instanceId('first_act'),
            blankAct('first_act', {
              advance: {
                kind: 'spendCluesAtRoundEnd',
                decision: spendAwayFromCamp,
                clues: fixed(3),
                locationWith: { withoutTrait: trait('Campsite') },
              },
            }),
          )
          .withAct(instanceId('second_act'), blankAct('second_act'))
          .withInvestigator(alder, { name: 'Alder', locationId: jungle, tokens: { clue: 2 } })
          .withInvestigator(bea, { name: 'Bea', locationId: jungle, tokens: { clue: 2 } })
          .withInvestigator(cleo, { name: 'Cleo', locationId: camp, tokens: { clue: 3 } })
          .withTurnOf(alder),
      );
      table.endTurn(alder);
      table.startTurn(bea);
      table.endTurn(bea);
      table.startTurn(cleo);
      table.endTurn(cleo);
      table.nextPhase();
      table.nextPhase();
      return table;
    };

    it('asks only Alder and Bea who pays the 3 clues, not Cleo in the camp', () => {
      renderFirstDecision(roundEndedWithCleoInTheCamp());

      fireEvent.click(screen.getByRole('button', { name: 'Spend the clues and advance' }));

      const payers = screen.getAllByRole('list', { name: /^clues / });
      expect(payers.map((list) => list.getAttribute('aria-label'))).toEqual([
        'clues Alder holds',
        'clues Bea holds',
      ]);
    });
  });

  describe('with the chaos draw', () => {
    /** Alder (intellect 3) investigating the Study (shroud 2) with a bag of one -2 token. */
    const aldersInvestigationWithAMinusTwo = () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study', { name: 'Study', shroud: 2 }), {
            revealed: true,
            clues: 1,
          })
          .withInvestigator(alder, {
            name: 'Alder',
            locationId: study,
            skills: { willpower: 1, intellect: 3, combat: 1, agility: 1 },
          })
          .withChaosBag(['-2'])
          .withTurnOf(alder),
      );
      table.investigate(alder, { result: 'open' });
      return table;
    };
    it('picks the outcome the calculation works out after the draw, answering nothing before Done', () => {
      const table = aldersInvestigationWithAMinusTwo();
      const answered = vi.fn(async () => {});
      renderFirstDecision(table, { ...actionsOn(table), answer: answered });
      expect(pickedOutcome()).toBeUndefined();
      expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Done' }).disabled).toBe(true);

      fireEvent.click(screen.getByRole('button', { name: 'Draw a token' }));

      const result = screen.getByRole('region', { name: 'Result' });
      expect(within(result).getByRole('status').textContent).toBe('Failed 1 < 2 by 1');
      expect(pickedOutcome()).toBe('Failed');
      expect(answered).not.toHaveBeenCalled();
    });

    it('lets the draw re-pick an outcome the players picked before it', () => {
      renderFirstDecision(aldersInvestigationWithAMinusTwo());

      tap('Passed');
      fireEvent.click(screen.getByRole('button', { name: 'Draw a token' }));

      expect(pickedOutcome()).toBe('Failed');
    });

    it('answers nothing when the players pick the other outcome after the draw, until Done', () => {
      const table = aldersInvestigationWithAMinusTwo();
      const answered = vi.fn(async () => {});
      renderFirstDecision(table, { ...actionsOn(table), answer: answered });
      fireEvent.click(screen.getByRole('button', { name: 'Draw a token' }));

      tap('Passed');

      expect(pickedOutcome()).toBe('Passed');
      expect(answered).not.toHaveBeenCalled();
    });

    it("counts the players' modifier in", () => {
      renderFirstDecision(aldersInvestigationWithAMinusTwo());

      fireEvent.click(screen.getByRole('button', { name: 'Raise the Modifier' }));
      fireEvent.click(screen.getByRole('button', { name: 'Draw a token' }));

      expect(pickedOutcome()).toBe('Passed');
    });

    it("tests the decision's skill until the players switch to another, adding it, then dropping the first", () => {
      const table = aldersInvestigationWithAMinusTwo();
      const answered = vi.fn(async () => {});
      renderFirstDecision(table, { ...actionsOn(table), answer: answered });
      const pressed = () =>
        within(screen.getByRole('region', { name: 'Skills' }))
          .getAllByRole('button', { pressed: true })
          .map((skill) => skill.getAttribute('aria-label'));
      expect(pressed()).toEqual(['Intellect 3']);

      fireEvent.click(screen.getByRole('button', { name: 'Willpower 1' }));
      expect(pressed()).toEqual(['Willpower 1', 'Intellect 3']);
      fireEvent.click(screen.getByRole('button', { name: 'Intellect 3' }));
      fireEvent.click(screen.getByRole('button', { name: 'Draw a token' }));

      expect(pressed()).toEqual(['Willpower 1']);
      // Willpower 1 with the -2 is 0 against the shroud of 2, where intellect would fail by 1.
      tap('Done');
      expect(answered).toHaveBeenCalledWith('fail', {
        margin: 2,
        revealed: ['-2'],
        skill: 'willpower',
      });
    });

    it('leaves the test one of its own skill when the players only add a second one', () => {
      const table = aldersInvestigationWithAMinusTwo();
      const answered = vi.fn(async () => {});
      renderFirstDecision(table, { ...actionsOn(table), answer: answered });

      fireEvent.click(screen.getByRole('button', { name: 'Willpower 1' }));
      tap('Failed');
      tap('Done');

      expect(answered).toHaveBeenCalledWith('fail', {});
    });

    it.each([
      { answer: 'Failed', taps: ['Done'], sends: ['fail', { margin: 1, revealed: ['-2'] }] },
      {
        answer: 'Passed',
        taps: ['Passed', 'Done'],
        sends: ['pass', { amounts: { amount: 1 }, revealed: ['-2'] }],
      },
    ])('answering "$answer" after the draw sends $sends', ({ taps, sends }) => {
      const table = aldersInvestigationWithAMinusTwo();
      const answered = vi.fn(async () => {});
      renderFirstDecision(table, { ...actionsOn(table), answer: answered });

      fireEvent.click(screen.getByRole('button', { name: 'Draw a token' }));
      for (const name of taps) tap(name);

      expect(answered).toHaveBeenCalledWith(...sends);
    });

    it('asks how much the test failed by when the players answer Failed after a drawn tablet that deals 1 damage per point, though the draw suggested a pass', () => {
      const table = PlayTable.start(
        newGame()
          .withReferenceCard({
            easyStandard: {
              tablet: {
                modifier: 0,
                effectKey: 'tablet',
                effects: [{ timing: 'failed', effects: [forEachPoint(takeDamage(1))] }],
              },
            },
            hardExpert: {},
          })
          .withLocation(study, blankLocation('study', { name: 'Study', shroud: 2 }), {
            revealed: true,
            clues: 1,
          })
          .withInvestigator(alder, {
            name: 'Alder',
            locationId: study,
            skills: { willpower: 1, intellect: 3, combat: 1, agility: 1 },
          })
          .withChaosBag(['tablet'])
          .withTurnOf(alder),
      );
      table.investigate(alder, { result: 'open' });
      const answered = vi.fn(async () => {});
      renderFirstDecision(table, { ...actionsOn(table), answer: answered });

      fireEvent.click(screen.getByRole('button', { name: 'Draw a token' }));
      expect(pickedOutcome()).toBe('Passed');
      for (const name of ['Failed', 'Raise the Margin of failure', 'Done']) tap(name);

      expect(answered).toHaveBeenCalledWith('fail', { margin: 2, revealed: ['tablet'] });
    });

    describe('with only a cultist in the bag that hurts unless Alder passes by 1', () => {
      /** Alder's intellect 3 test against shroud 2, the cultist adding `modifier`. */
      function investigationWithTheCultist(modifier: number) {
        const table = PlayTable.start(
          newGame()
            .withReferenceCard({
              easyStandard: {
                cultist: {
                  modifier,
                  effectKey: 'cultist',
                  effects: [{ timing: 'failed', unlessPassedBy: 1, effects: [takeDamage(1)] }],
                },
              },
              hardExpert: {},
            })
            .withLocation(study, blankLocation('study', { name: 'Study', shroud: 2 }), {
              revealed: true,
              clues: 1,
            })
            .withInvestigator(alder, {
              name: 'Alder',
              locationId: study,
              skills: { willpower: 1, intellect: 3, combat: 1, agility: 1 },
            })
            .withChaosBag(['cultist'])
            .withTurnOf(alder),
        );
        table.investigate(alder, { result: 'open' });
        return table;
      }

      it('asks how much the test succeeded by when the players answer Passed, though the draw suggested a fail', () => {
        const table = investigationWithTheCultist(-4);
        const answered = vi.fn(async () => {});
        renderFirstDecision(table, { ...actionsOn(table), answer: answered });

        fireEvent.click(screen.getByRole('button', { name: 'Draw a token' }));
        expect(pickedOutcome()).toBe('Failed');
        for (const name of ['Passed', 'Raise the Margin of success', 'Done']) tap(name);

        expect(answered).toHaveBeenCalledWith('pass', {
          amounts: { amount: 1 },
          margin: 1,
          revealed: ['cultist'],
        });
      });

      it('asks for no margin when the players answer Failed, though the draw suggested a pass', () => {
        const table = investigationWithTheCultist(0);
        const answered = vi.fn(async () => {});
        renderFirstDecision(table, { ...actionsOn(table), answer: answered });

        fireEvent.click(screen.getByRole('button', { name: 'Draw a token' }));
        expect(pickedOutcome()).toBe('Passed');
        for (const name of ['Failed', 'Done']) tap(name);

        expect(answered).toHaveBeenCalledWith('fail', { revealed: ['cultist'] });
      });
    });

    it('returns a bless token drawn to its pool once the test is answered', async () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study', { shroud: 2 }), { revealed: true })
          .withInvestigator(alder, { locationId: study })
          .withChaosBag(['bless', '-2'])
          .withTurnOf(alder),
      );
      table.investigate(alder, { result: 'open' });
      renderFirstDecision(table);
      // The first token in the bag each time: the bless, then the -2 it makes the draw reveal.
      vi.spyOn(Math, 'random').mockReturnValue(0);

      fireEvent.click(screen.getByRole('button', { name: 'Draw a token' }));
      tap('Failed');
      tap('Done');

      await waitFor(() => expect(table.board.chaosBag).toEqual(['-2']));
    });

    it('offers no draw for the attack of opportunity an investigation provokes first', () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study'), { revealed: true })
          .withInvestigator(alder, { locationId: study })
          .withCard(ghoul, blankEnemy('ghoul', { name: 'Ghoul' }), engagedWith(alder))
          .withChaosBag(['-2'])
          .withTurnOf(alder),
      );
      table.investigate(alder, { result: 'open' });

      renderFirstDecision(table);

      expect(screen.getByRole('heading').textContent).toBe('Attack of opportunity by Ghoul');
      expect(screen.queryByRole('button', { name: 'Draw a token' })).toBeNull();
    });
  });

  describe('with counts', () => {
    it('picks a row with counts on tap and waits for Done, the attack picked from the start', () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study'), { revealed: true })
          .withInvestigator(alder, { locationId: study })
          .withCard(
            ghoul,
            blankEnemy('ghoul', { name: 'Ghoul', damage: 1, horror: 2 }),
            engagedWith(alder),
          )
          .withTurnOf(alder),
      );
      table.investigate(alder, { result: 'open' });
      renderFirstDecision(table);
      const attack = screen.getByRole('button', { name: 'Take the attack' });
      expect(attack.getAttribute('aria-pressed')).toBe('true');

      fireEvent.click(attack);

      expect(table.board.decisions).toMatchObject([{ prompt: 'decision.attackOfOpportunity' }]);
      expect(screen.getByText('from the game')).toBeDefined();
    });

    it('discovers as many clues as the players raise the count to, up to those on the location', () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study', { name: 'Study', shroud: 2 }), {
            revealed: true,
            clues: 2,
          })
          .withInvestigator(alder, { name: 'Alder', locationId: study })
          .withTurnOf(alder),
      );
      table.investigate(alder, { result: 'open' });
      renderFirstDecision(table);

      fireEvent.click(screen.getByRole('button', { name: 'Raise the Clues discovered' }));
      const raise = screen.getByRole<HTMLButtonElement>('button', {
        name: 'Raise the Clues discovered',
      });
      expect(raise.disabled).toBe(true);
      fireEvent.click(screen.getByRole('button', { name: 'Done' }));

      expect(table.board.investigator(alder)).toMatchObject({ clues: 2 });
    });

    it('deals the damage the players set for a passed fight', () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study'), { revealed: true })
          .withInvestigator(alder, { name: 'Alder', locationId: study })
          .withCard(
            ghoul,
            blankEnemy('ghoul', { name: 'Ghoul', health: fixed(3) }),
            engagedWith(alder),
          )
          .withTurnOf(alder),
      );
      table.fight(alder, ghoul, { result: 'open' });
      renderFirstDecision(table);

      fireEvent.click(screen.getByRole('button', { name: 'Raise the Damage dealt' }));
      fireEvent.click(screen.getByRole('button', { name: 'Done' }));

      expect(table.board.enemy(ghoul)).toMatchObject({ damage: 2 });
    });

    it('tests the picked skill against the cards in hand the drawer lowers from 5 to 4', () => {
      const visions = instanceId('visions');
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study'), { revealed: true })
          .withInvestigator(alder, { locationId: study })
          .withCard(
            visions,
            blankTreachery('visions', {
              name: 'Visions',
              abilities: [
                whenRevealed(
                  skillTestOfEither(
                    decisionId('visions_skill'),
                    ['willpower', 'intellect'],
                    cardsInYourHand,
                  ),
                ),
              ],
            }),
            { kind: 'encounterDeck' },
          ),
      );
      table.drawEncounterCard(alder);
      table.resolveRevelation(visions);
      renderFirstDecision(table);

      const intellect = screen.getByRole('button', { name: 'Intellect' });
      fireEvent.click(intellect);
      const intellectRow = intellect.closest('li');
      if (!intellectRow) throw new Error('the Intellect option is a list item');
      fireEvent.click(
        within(intellectRow).getByRole('button', {
          name: 'Lower the Cards in hand after committing',
        }),
      );
      fireEvent.click(screen.getByRole('button', { name: 'Done' }));

      expect(table.board.decisions).toMatchObject([
        { test: { skill: 'intellect', difficulty: 4 } },
      ]);
      expect(screen.queryByText('from the game')).toBeNull();
    });

    it("takes an attack of opportunity's damage and horror as the players lower them", () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study'), { revealed: true })
          .withInvestigator(alder, { locationId: study })
          .withCard(
            ghoul,
            blankEnemy('ghoul', { name: 'Ghoul', damage: 1, horror: 2 }),
            engagedWith(alder),
          )
          .withTurnOf(alder),
      );
      table.investigate(alder, { result: 'open' });
      renderFirstDecision(table);

      fireEvent.click(screen.getByRole('button', { name: 'Lower the Damage' }));
      fireEvent.click(screen.getByRole('button', { name: 'Lower the Horror' }));
      fireEvent.click(screen.getByRole('button', { name: 'Done' }));

      expect(table.board.investigator(alder)).toMatchObject({ damage: 0, horror: 1 });
    });

    it('keeps the damage at 1 while the horror takes the other 2 of the 3, then raises it once the horror is lowered', () => {
      const terror = instanceId('terror');
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study'), { revealed: true })
          .withInvestigator(alder, { locationId: study, health: 5, sanity: 5 })
          .withCard(
            terror,
            blankTreachery('terror', {
              name: 'Terror',
              abilities: [whenRevealed(takeDividedWounds(3))],
            }),
            { kind: 'encounterDeck' },
          )
          .withTurnOf(alder),
      );
      table.drawEncounterCard(alder);
      table.resolveRevelation(terror);
      renderFirstDecision(table);
      const raiseDamage = () =>
        screen.getByRole<HTMLButtonElement>('button', { name: 'Raise the Damage' });
      expect(raiseDamage().disabled).toBe(true);

      fireEvent.click(screen.getByRole('button', { name: 'Lower the Horror' }));
      fireEvent.click(raiseDamage());
      fireEvent.click(screen.getByRole('button', { name: 'Done' }));

      expect(table.board.investigator(alder)).toMatchObject({ damage: 2, horror: 1 });
    });
  });

  it.each([
    { taps: [], horror: 2, damage: 0 },
    { taps: ['Take 2 damage'], horror: 0, damage: 2 },
  ])(
    "answers a failed test's choice under its row (tapping $taps) with the fail in one Done",
    ({ taps, horror, damage }) => {
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study', { name: 'Graveyard' }), { revealed: true })
          .withInvestigator(alder, { name: 'Alder', locationId: study }),
      );
      table.play({
        type: 'TestSkill',
        investigatorId: alder,
        cardId: study,
        test: { skill: 'willpower', difficulty: 3 },
        onPass: [],
        onFail: [
          {
            type: 'RequestDecision',
            decision: {
              id: decisionId('graveyard_either'),
              kind: 'chooseOption',
              prompt: 'You must either',
              decider: { kind: 'investigator', investigatorId: alder },
              options: [
                {
                  id: optionId('horror'),
                  label: 'Take 2 horror',
                  commands: [takeHorror(2, alder)],
                },
                {
                  id: optionId('damage'),
                  label: 'Take 2 damage',
                  commands: [takeDamage(2, alder)],
                },
              ],
            },
          },
        ],
      });
      renderFirstDecision(table);

      tap('Failed');
      const choice = screen.getByRole('list', { name: 'You must either' });
      expect(within(choice).getByRole('button', { pressed: true }).textContent).toBe(
        'Take 2 horror',
      );
      for (const tap of taps) fireEvent.click(within(choice).getByRole('button', { name: tap }));
      fireEvent.click(screen.getByRole('button', { name: 'Done' }));

      expect(table.board.decisions).toEqual([]);
      expect(table.board.investigator(alder)).toMatchObject({ horror, damage });
    },
  );

  describe('a drawn enemy at a table that sees it before it spawns', () => {
    const bea = investigatorId('bea');
    /** Alder in the study and Bea in the hall; Alder draws the Ghoul Minion in round 1. */
    const ghoulMinionDrawnByAlder = () => {
      const hall = instanceId('hall');
      const table = PlayTable.start(
        newGame()
          .atTable()
          .withLocation(study, blankLocation('study', { name: 'Study' }), { revealed: true })
          .withLocation(hall, blankLocation('hall', { name: 'Hall' }), { revealed: true })
          .withInvestigator(alder, { name: 'Alder', locationId: study })
          .withInvestigator(bea, { name: 'Bea', locationId: hall })
          .withCard(ghoul, blankEnemy('Ghoul Minion'), { kind: 'encounterDeck' })
          .withTurnOf(alder),
      );
      table.drawEncounterCard(alder);
      return table;
    };

    it('names the enemy and whom it was drawn for, and offers it to Bea', () => {
      const table = ghoulMinionDrawnByAlder();

      renderFirstDecision(table);

      expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Ghoul Minion');
      expect(screen.getByText('Round 1, Investigation · drawn for Alder')).toBeDefined();
      expect(screen.getByRole('button', { name: 'Hand over to Bea' })).toBeDefined();
    });

    it('spawns the Ghoul Minion engaged with Alder on Done', () => {
      const table = ghoulMinionDrawnByAlder();
      renderFirstDecision(table);

      fireEvent.click(screen.getByRole('button', { name: 'Done' }));

      expect(table.board.enemy(ghoul).engagedWith).toBe(alder);
    });
  });

  describe('a test that costs 1 damage for each point failed, no token drawn in the app', () => {
    /** Alder draws "Test agility (3). Take 1 damage for each point you fail by." */
    const graspingHandsDrawn = () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study', { name: 'Study' }), { revealed: true })
          .withInvestigator(alder, { name: 'Alder', locationId: study })
          .withCard(
            instanceId('grasping_hands'),
            blankTreachery('Grasping Hands', {
              abilities: [
                whenRevealed(skillTest('agility', 3, { onFail: [forEachPoint(takeDamage(1))] })),
              ],
            }),
            { kind: 'encounterDeck' },
          )
          .withTurnOf(alder),
      );
      table.drawEncounterCard(alder);
      return table;
    };

    it.each([
      { tap: 'Resolve', tests: ['agility'] },
      { tap: 'Cancel revelation', tests: [] },
    ])(
      'asks first whether to resolve its revelation: $tap starts tests of $tests',
      ({ tap, tests }) => {
        const table = graspingHandsDrawn();
        renderFirstDecision(table);

        fireEvent.click(screen.getByRole('button', { name: tap }));

        expect(table.board.decisions.map(({ test }) => test?.skill)).toEqual(tests);
      },
    );

    it('offers no Done for its revelation, whose rows answer on their tap', () => {
      const table = graspingHandsDrawn();

      renderFirstDecision(table);

      expect(screen.queryByRole('button', { name: 'Done' })).toBeNull();
      expect(screen.getByRole('button', { name: 'Undo' })).toBeDefined();
    });

    it('offers Done for its test, whose Failed row asks the margin first', () => {
      const table = graspingHandsDrawn();
      table.resolveRevelation(byName('Grasping Hands'));

      renderFirstDecision(table);

      expect(screen.getByRole('button', { name: 'Done' })).toBeDefined();
    });

    it.each([
      { taps: ['Failed', 'Done'], asked: [1] },
      { taps: ['Raise the Margin of failure', 'Raise the Margin of failure', 'Done'], asked: [3] },
      { taps: ['Lower the Margin of failure', 'Done'], asked: [] },
    ])('asks how much it failed by: $taps asks alder to take $asked damage', ({ taps, asked }) => {
      const table = graspingHandsDrawn();
      table.resolveRevelation(byName('Grasping Hands'));
      renderFirstDecision(table);

      for (const name of taps) tap(name);

      const damageAlderIsAskedToTake = table.board.decisions.map(
        ({ counts }) => counts?.['take wounds']?.damage?.default,
      );
      expect(damageAlderIsAskedToTake).toEqual(asked);
    });

    it('lets the players lower the 3 damage it deals by what alder’s assets take', () => {
      const table = graspingHandsDrawn();
      table.resolveRevelation(byName('Grasping Hands'));
      table.resolveTest({ failedBy: 3 });
      renderFirstDecision(table);

      expect(screen.getByRole('heading').textContent).toBe('Damage and horror from Grasping Hands');
      fireEvent.click(screen.getByRole('button', { name: 'Lower the Damage' }));
      fireEvent.click(screen.getByRole('button', { name: 'Done' }));

      expect(table.board.investigator(alder).damage).toBe(2);
    });
  });

  describe('a failed test that deals only damage, with an ally', () => {
    /**
     * Alder, who controls the fake hound (3 health, 1 sanity), draws "Test agility (2). If you
     * fail, take 2 damage." and fails.
     */
    const finalMistakeFailed = () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study', { name: 'Study' }), { revealed: true })
          .withInvestigator(alder, { name: 'Alder', locationId: study })
          .withCardData(blankPlayerAsset('fake_hound', { health: fixed(3), sanity: 1 }))
          .withCard(
            instanceId('final_mistake'),
            blankTreachery('Final Mistake', {
              abilities: [whenRevealed(skillTest('agility', 2, { onFail: [takeDamage(2)] }))],
            }),
            { kind: 'encounterDeck' },
          )
          .withTurnOf(alder),
      );
      table.play(putAssetIntoPlay(alder, toCardCode('fake_hound')));
      table.drawEncounterCard(alder);
      table.resolveRevelation(byName('Final Mistake'));
      table.resolveTest({ failedBy: 1 });
      return table;
    };

    it('puts the 2 damage on the fake hound and closes the question', async () => {
      const table = finalMistakeFailed();
      renderFirstDecision(table);

      fireEvent.click(screen.getByRole('button', { name: 'Done' }));
      const placement = screen.getByRole('dialog', { name: 'Place the damage and horror' });
      const moreOnHound = within(placement).getByRole('button', {
        name: 'More damage on fake_hound',
      });
      fireEvent.click(moreOnHound);
      fireEvent.click(moreOnHound);
      fireEvent.click(within(placement).getByRole('button', { name: 'Done' }));

      await waitFor(() => expect(table.board.decisions).toEqual([]));
      expect(table.board.investigator(alder)).toMatchObject({ damage: 0, horror: 0 });
      const [hound] = table.board.cardsIn({ kind: 'playArea', investigatorId: alder });
      expect(hound && table.board.tokensOn(hound.id)).toEqual({ damage: 2 });
    });
  });

  describe('a test whose pass changes with its margin, no token drawn in the app', () => {
    /** Alder draws "Test agility (3). If you succeed by 2 or more, gain 1 clue." */
    const quickStepDrawn = () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('study', { name: 'Study' }), { revealed: true })
          .withInvestigator(alder, { name: 'Alder', locationId: study })
          .withCard(
            instanceId('quick_step'),
            blankTreachery('Quick Step', {
              abilities: [
                whenRevealed(
                  skillTest('agility', 3, { onPass: [byMargin({ 2: [gainClues(1)] })] }),
                ),
              ],
            }),
            { kind: 'encounterDeck' },
          )
          .withTurnOf(alder),
      );
      table.drawEncounterCard(alder);
      table.resolveRevelation(byName('Quick Step'));
      return table;
    };

    it.each([
      { taps: ['Passed', 'Done'], clues: 0 },
      { taps: ['Raise the Margin of success', 'Raise the Margin of success', 'Done'], clues: 1 },
    ])('asks how much it passed by: $taps gains $clues clues', ({ taps, clues }) => {
      const table = quickStepDrawn();
      renderFirstDecision(table);

      for (const name of taps) tap(name);

      expect(table.board.investigator(alder).clues).toBe(clues);
    });
  });

  it('takes back the step that raised it with Undo', () => {
    const table = aldersTurnInTheStudy();
    table.investigate(alder, { result: 'open' });
    const undone = vi.fn(async () => {});
    renderFirstDecision(table, { ...actionsOn(table), undo: undone });

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));

    expect(undone).toHaveBeenCalledOnce();
  });
});
