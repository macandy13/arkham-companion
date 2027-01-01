/**
 * The Gathering, played end to end: Roland Banks, Daisy Walker and Wendy
 * Adams, a fixed seed, twelve rounds to resolution 1. An integration narrative rather than a
 * rules test – it shows the engine features working together in a real
 * scenario (setup, the phase assistant, turns and actions, skill tests,
 * clues, undoing a mis-tapped move, act 1's reverse side, doom and the agenda, encounter draws and revelation
 * tests, spawn instructions, engagement, hunters, attacks, attacks of opportunity, upkeep, undoing a whole mythos phase,
 * a weakness drawn from a player deck, defeat, the reverse sides of agenda 2 and acts 2 and 3, a Parley taking control of a story asset, and
 * the end of the scenario) as one
 * session report: game-language steps on a `PlayTable`, phase by phase and
 * turn by turn, with the facts a player would check at the table asserted
 * where they happen.
 *
 * New rules are covered by their unit tests and the play tester; this story
 * grows only for a rule that changes how a whole game plays (coding
 * guidelines §3).
 *
 * The phase assistant (`nextPhase`) runs the steps of each phase, numbered as
 * in the Rules Reference (1.2 doom, 1.3 threshold check, 1.4 encounter draws,
 * 3.2 hunters, 3.3 attacks, 4.2 reset actions, 4.3 ready, 4.4 resources, 4.6
 * round end), and stops wherever the players have to answer; each "Next"
 * asserts where it stopped (round, phase and the step a decision or an
 * attack holds it at). The board is read back as structured data (enemies,
 * decisions, attacks due), with full-board snapshots only at setup and at the
 * end of round 7. Each investigation turn is started and ended explicitly, in the order the group
 * chooses; the engine counts off each action from the investigator's counter. Skill tests are resolved at the table: the engine asks for the
 * result (`skillTestResult`), and the comments say why it is a pass or fail.
 * What a failed revelation costs is card text, so the script applies it by hand.
 */
import { describe, expect, it } from 'vitest';
import {
  optionId,
  blankTreachery,
  byName,
  campaign,
  campaignId,
  cardCode,
  cardDbWith,
  cardName,
  enemyMatching,
  heldTokens,
  instanceId,
  investigatorId,
  mapId,
  PlayTable,
  replay,
  scenario,
  type ScenarioContext,
  suggestSkillTest,
  trait,
} from '@arkham/engine';
import { answer } from '@arkham/engine/test/utils';
import {
  BURN_THE_HOUSE_DECISION,
  GATHERING_CODES,
  CRYPT_CHILL_DECISION,
  THE_BARRIER_DECISION,
  WHATS_GOING_ON_DECISION,
  theGathering,
  theGatheringCards,
  nightOfTheZealot,
  theGatheringResolutions,
  MIDNIGHT_MASKS_CODES,
  theMidnightMasks,
  theMidnightMasksCardDefs,
} from '../index';
import { daisyWalker, rolandBanks, wendyAdams, zealotInvestigatorCards } from '../investigators';

/**
 * Amnesia, a basic weakness treachery in Wendy's deck. Stats entered by hand; it has no ability
 * the app resolves, so the players resolve its revelation, a discard from her hand, at the table.
 */
const amnesia = blankTreachery('01096', { name: cardName('Amnesia'), traits: [trait('Madness')] });

const ctx: ScenarioContext = {
  cards: cardDbWith(theGatheringCards, [...zealotInvestigatorCards, amnesia]),
  scenario: theGathering,
};
const roland = investigatorId('roland');
const daisy = investigatorId('daisy');
const wendy = investigatorId('wendy');
/** Roland, Daisy and Wendy in seat order. */
const zealotSeats = [
  { id: roland, code: rolandBanks.code },
  { id: daisy, code: daisyWalker.code },
  { id: wendy, code: wendyAdams.code },
];

const icyGhoul = 'Icy Ghoul';
const swarmOfRats = 'Swarm of Rats';
const ghoulMinion = 'Ghoul Minion';
const ravenousGhoul = 'Ravenous Ghoul';

describe('The Gathering end to end: Roland, Daisy and Wendy, seed 24', () => {
  it('plays from setup to resolution 1: act 1 opens the house, enemies spawn, hunt, attack and are defeated, Wendy is defeated, the ghouls rise, act 2 brings the Ghoul Priest and Lita Chantler, Roland takes control of Lita, and the Priest’s defeat lets the group burn the house', () => {
    // Setup
    const table = PlayTable.setUp(ctx, { investigators: zealotSeats, seed: 24 });

    expect(table.formatted()).toMatchInlineSnapshot(`
      "Round 0, setup phase
      Agenda: What's Going On?! – doom 0/3
      Act: Trapped – needs 6 clues
      Map Study:
        Study [01111#1] – revealed, 6 clues
          investigators: Roland Banks, Daisy Walker, Wendy Adams
          connects to: none
      Investigators:
        Roland Banks – Study; damage 0/9, horror 0/5, 0 clues, 5 resources, actions left 3; threat area: none
        Daisy Walker – Study; damage 0/5, horror 0/9, 0 clues, 5 resources, actions left 3; threat area: none
        Wendy Adams – Study; damage 0/7, horror 0/7, 0 clues, 5 resources, actions left 3; threat area: none
      Encounter deck: 26 cards; discard: 0 cards
      Set aside: 6 cards
      Victory display: none
      Pending decisions: none"
    `);
    // The seed fixes the encounter deck; the draws below follow this order.
    expect(table.board.namesIn({ kind: 'encounterDeck' }).slice(0, 12)).toEqual([
      ...['Icy Ghoul', 'Crypt Chill', 'Ancient Evils'],
      ...['Swarm of Rats', 'Ghoul Minion', 'Ancient Evils'],
      ...['Grasping Hands', 'Ghoul Minion', 'Flesh-Eater'],
      ...['Rotting Remains', 'Ravenous Ghoul', 'Frozen in Fear'],
    ]);

    // Round 1 – the first round has no mythos phase
    expect(table.nextPhase()).toEqual({ round: 1, phase: 'investigation' });

    // Round 1 – investigation: Roland's turn (intellect 3 against the Study's shroud 2)
    table.startTurn(roland);
    table.investigate(roland);
    table.investigate(roland);

    expect(table.board.turn).toBe(roland);
    expect(table.board.perInvestigator('actions')).toEqual({ roland: 1, daisy: 3, wendy: 3 });

    table.endTurn(roland);

    // Round 1 – investigation: Daisy's turn. She commits Deduction to her
    // investigation (intellect 5), which discovers 1 additional clue on a success.
    table.startTurn(daisy);
    table.investigate(daisy, { clues: 2 });
    table.endTurn(daisy);

    expect(table.board.perInvestigator('clues')).toEqual({ roland: 2, daisy: 2, wendy: 0 });

    // Round 1 – investigation: Wendy's turn
    table.startTurn(wendy);
    table.investigate(wendy);
    table.investigate(wendy);
    // Still in her turn, the Study's 6 clues pay act 1 (2 per investigator) –
    // advancing the act is no action. Its reverse side opens the house.
    table.spendCluesToAdvanceAct([
      [roland, 2],
      [daisy, 2],
      [wendy, 2],
    ]);

    expect(table.board.act?.name).toBe('The Barrier');
    expect(table.board.locationsOn(mapId('house'))).toEqual([
      'Hallway',
      'Attic',
      'Cellar',
      'Parlor',
    ]);
    expect(table.board.perInvestigator('at')).toEqual({
      roland: 'Hallway',
      daisy: 'Hallway',
      wendy: 'Hallway',
    });
    expect(table.board.perInvestigator('clues')).toEqual({ roland: 0, daisy: 0, wendy: 0 });
    expect(table.board.namesIn({ kind: 'outOfGame' })).toEqual(['Study', 'Trapped']);

    // Wendy plays a card and pays its cost of 2 from her 5 resources.
    table.playCard(wendy, 2);
    expect(table.board.investigator(wendy)).toMatchObject({ resources: 3 });

    table.endTurn(wendy);

    // Round 1 – enemy phase: no enemy is in play yet
    expect(table.nextPhase()).toEqual({ round: 1, phase: 'enemy' });

    expect(table.board.attacksDue).toEqual([]);

    // Round 1 – upkeep: 4.2 resets Roland's counter, 4.4 each investigator
    // draws a card (at the table) and gains a resource, 4.6 the round ends
    expect(table.nextPhase()).toEqual({ round: 1, phase: 'upkeep' });

    expect(table.board.perInvestigator('actions')).toEqual({ roland: 3, daisy: 3, wendy: 3 });
    expect(table.board.perInvestigator('resources')).toEqual({ roland: 6, daisy: 6, wendy: 4 });

    // Wendy's card for 4.4 is Amnesia, a weakness: it resolves as if drawn from the encounter
    // deck, and she resolves its revelation from her hand at the table. Then it goes back to her
    // discard pile, not to the encounter discard.
    const discardBefore = table.board.encounter.discard;
    table.play({ type: 'DrawWeakness', investigatorId: wendy, code: amnesia.code });

    expect(table.board.encounter.discard).toEqual(discardBefore);
    const wendysAmnesia = instanceId('wendy:weakness:1');
    expect(table.state.cards[wendysAmnesia]).toMatchObject({
      zone: { kind: 'outOfGame' },
      owner: wendy,
    });

    // Round 2 – mythos: 1.2 doom, 1.3 below the threshold, 1.4 Roland draws the
    // Icy Ghoul, which spawns in the Cellar, and Daisy draws Crypt Chill: its
    // revelation test stops the phase at Daisy's step 1.4 until the players enter the result.
    expect(table.nextPhase()).toEqual({ round: 2, phase: 'mythos', step: 'drawEncounterCard' });

    expect(table.board.enemies).toEqual([{ name: icyGhoul, at: 'Cellar', health: 4 }]);
    // A treachery asks first whether its revelation resolves, as a card such as Ward of
    // Protection could cancel it; nobody here holds one.
    expect(table.board.decisions).toEqual([
      {
        prompt: 'decision.revelation',
        kind: 'confirm',
        about: 'Crypt Chill',
        card: expect.objectContaining({ name: 'Crypt Chill' }),
        for: daisy,
        drawerChoices: [roland, wendy],
        options: ['resolve revelation', 'cancel revelation'],
        labels: {
          'resolve revelation': 'decision.resolveRevelation',
          'cancel revelation': 'decision.cancelRevelation',
        },
      },
    ]);
    table.resolveRevelation(byName('Crypt Chill'));
    expect(table.board.decisions).toEqual([
      {
        prompt: 'decision.cardTest',
        kind: 'skillTestResult',
        takesStepsByHand: true,
        about: 'Crypt Chill',
        card: expect.objectContaining({ name: 'Crypt Chill' }),
        for: daisy,
        test: { skill: 'willpower', difficulty: 4 },
        options: ['pass', 'fail'],
        labels: { pass: 'decision.pass', fail: 'decision.fail' },
        followUps: {
          fail: {
            prompt: 'scenario.theGathering.cryptChill.prompt',
            options: [
              'scenario.theGathering.cryptChill.asset',
              'scenario.theGathering.cryptChill.damage',
            ],
          },
        },
      },
    ]);
    // Crypt Chill is discarded only once its revelation has resolved.
    expect(table.board.namesIn({ kind: 'resolving' })).toEqual(['Crypt Chill']);
    expect(table.board.namesIn({ kind: 'encounterDiscard' })).toEqual([]);

    // Willpower 3 and a +1 token reach the difficulty of 4: Daisy passes.
    table.answer(byName('Crypt Chill'), 'pass');

    expect(table.board.namesIn({ kind: 'resolving' })).toEqual([]);
    expect(table.board.namesIn({ kind: 'encounterDiscard' })).toEqual(['Crypt Chill']);

    // 1.4 continues: Wendy draws Ancient Evils, 1 doom on the agenda. Its answer ends the
    // mythos phase's steps; the next "Next" moves on.
    expect(table.nextPhase()).toEqual({ round: 2, phase: 'mythos', step: 'drawEncounterCard' });
    table.resolveRevelation(byName('Ancient Evils'));

    expect(table.board.agenda).toMatchObject({ name: "What's Going On?!", doom: 2, threshold: 3 });
    expect(table.board.namesIn({ kind: 'encounterDiscard' })).toEqual([
      'Ancient Evils',
      'Crypt Chill',
    ]);

    // Round 2 – investigation: Roland's turn (the Attic's shroud is 1)
    expect(table.nextPhase()).toEqual({ round: 2, phase: 'investigation' });
    table.startTurn(roland);
    // The barrier on the unrevealed Parlor keeps everyone out until act 2 reveals it.
    expect(table.board.location(byName('Parlor')).forbidden).toEqual(['moveInto']);
    expect(() => table.moveTo(roland, byName('Parlor'))).toThrow(
      expect.objectContaining({ rejection: expect.objectContaining({ code: 'restricted' }) }),
    );
    // A mis-tapped move to the Cellar is taken back.
    table.moveTo(roland, byName('Cellar'));

    expect(table.board.perInvestigator('at')).toMatchObject({ roland: 'Cellar' });

    table.undo();

    expect(table.board.perInvestigator('at')).toMatchObject({ roland: 'Hallway' });

    // Entering the Attic costs him 1 horror.
    table.moveTo(roland, byName('Attic'));
    table.takeWounds(roland);
    expect(table.board.investigator(roland)).toMatchObject({ horror: 1 });
    table.investigate(roland);
    table.investigate(roland);
    table.endTurn(roland);

    // Round 2 – investigation: Wendy's turn (the group lets her go before Daisy)
    table.startTurn(wendy);
    // Entering the Cellar costs her 1 damage and engages the ready Icy Ghoul
    // waiting there, which is no action.
    table.moveTo(wendy, byName('Cellar'));
    table.takeWounds(wendy);
    expect(table.board.investigator(wendy)).toMatchObject({ damage: 1 });
    expect(table.board.enemy(byName(icyGhoul))).toMatchObject({ at: 'Cellar', engagedWith: wendy });
    table.endTurn(wendy);

    // Round 2 – investigation: Daisy's turn (intellect 5 against the Cellar's shroud 4)
    table.startTurn(daisy);
    table.moveTo(daisy, byName('Cellar'));
    table.takeWounds(daisy);
    table.investigate(daisy);
    table.endTurn(daisy);

    expect(table.board.perInvestigator('at')).toEqual({
      roland: 'Attic',
      daisy: 'Cellar',
      wendy: 'Cellar',
    });
    expect(table.board.location(byName('Attic')).clues).toBe(4);
    expect(table.board.location(byName('Cellar')).clues).toBe(5);

    // Round 2 – enemy phase: 3.2 no hunter, 3.3 the Icy Ghoul attacks Wendy
    expect(table.nextPhase()).toEqual({ round: 2, phase: 'enemy', step: 'enemiesAttack' });

    expect(table.board.attacksDue).toEqual([{ enemy: icyGhoul, investigator: wendy }]);

    table.resolveEnemyAttacks();

    expect(table.board.investigator(wendy)).toMatchObject({ damage: 3, horror: 1 });

    // Round 2 – upkeep
    expect(table.nextPhase()).toEqual({ round: 2, phase: 'upkeep' });

    // Round 3 – mythos: 1.2 brings the doom to the threshold, and the agenda
    // question comes at 1.3, the only regular moment the agenda can advance.
    expect(table.nextPhase()).toEqual({ round: 3, phase: 'mythos', step: 'checkDoomThreshold' });

    expect(table.board.agenda).toMatchObject({ name: "What's Going On?!", doom: 3, threshold: 3 });
    expect(table.board.decisions).toEqual([
      {
        prompt: 'decision.advanceAgenda',
        kind: 'confirm',
        about: "What's Going On?!",
        card: expect.objectContaining({ name: "What's Going On?!" }),
        options: ['yes', 'no', 'agenda held'],
        labels: { yes: 'decision.yes', no: 'decision.no', 'agenda held': 'decision.agendaHeld' },
      },
    ]);
    expect(table.board.enemies).toEqual([
      { name: icyGhoul, at: 'Cellar', health: 4, engagedWith: wendy },
    ]);

    // Nothing else can happen while the question is open.
    expect(() => table.nextPhase()).toThrow(
      expect.objectContaining({ rejection: expect.objectContaining({ code: 'decisionPending' }) }),
    );

    // The players answer yes. The reverse side lets the lead investigator choose.
    table.answer(byName("What's Going On?!"), 'yes');

    expect(table.board.decisions).toEqual([
      {
        prompt: 'scenario.theGathering.whatsGoingOn.prompt',
        kind: 'chooseOption',
        options: [
          'scenario.theGathering.whatsGoingOn.discard',
          'scenario.theGathering.whatsGoingOn.horror',
        ],
      },
    ]);

    // Roland, already shaken by the Attic, picks the random discard from each
    // hand, which the players do at the table; nobody takes horror.
    table.play(answer(WHATS_GOING_ON_DECISION, 'discard'));

    expect(table.board.investigator(roland)).toMatchObject({ horror: 1 });
    expect(table.board.agenda).toMatchObject({ name: 'Rise of the Ghouls', doom: 0, threshold: 7 });
    expect(table.board.decisions).toEqual([]);

    // 1.4: Roland draws the Swarm of Rats, Daisy a Ghoul Minion, Wendy Ancient Evils.
    expect(table.nextPhase()).toEqual({ round: 3, phase: 'mythos', step: 'drawEncounterCard' });
    table.resolveRevelation(byName('Ancient Evils'));

    expect(table.board.enemies).toEqual([
      { name: icyGhoul, at: 'Cellar', health: 4, engagedWith: wendy },
      { name: swarmOfRats, at: 'Attic', health: 1, engagedWith: roland },
      { name: ghoulMinion, at: 'Cellar', health: 2, engagedWith: daisy },
    ]);

    // Round 3 – investigation: Roland's turn (agility 2 plus a good chaos token against the rats' evade 3)
    expect(table.nextPhase()).toEqual({ round: 3, phase: 'investigation' });
    table.startTurn(roland);
    table.evade(roland, byName(swarmOfRats));
    table.moveTo(roland, byName('Hallway'));
    table.moveTo(roland, byName('Cellar'));
    table.takeWounds(roland);
    expect(table.board.investigator(roland)).toMatchObject({ damage: 1, horror: 1, actions: 0 });

    // The counter tells the players that a fourth action is beyond Roland's three.
    expect(() => table.adjustActions(roland, -1)).toThrow(
      expect.objectContaining({
        rejection: expect.objectContaining({ code: 'invalidActionAdjustment' }),
      }),
    );
    expect(table.board.investigator(roland).actions).toBe(0);

    table.endTurn(roland);

    // Round 3 – investigation: Daisy's turn (the minion's fight is 2)
    table.startTurn(daisy);
    // At 4 of 5 horror Roland cannot take another attack, so Daisy then hits the
    // Ghoul Minion engaged with him twice (combat 2 against 2: she commits her two
    // combat icons and the tokens are kind), which defeats it, then hits the
    // Ghoul Priest once (it has 5 health per investigator, 15).
    table.fight(daisy, byName(ghoulMinion), { result: 'open' });
    // The engine suggests the outcome: combat 2 against the minion's fight 2 passes
    // before any token, and the scenario's skull (-1 for each Ghoul at Daisy's
    // location: the minion and the Icy Ghoul in the Cellar) would make it fail.
    const fightTest = table.state.pending[0]!;
    expect(fightTest.suggestion).toMatchObject({ skill: 2, difficulty: 2, outcome: 'pass' });
    expect(
      suggestSkillTest(table.ctx, table.state, fightTest, { tokens: ['skull'] }),
    ).toMatchObject({ skill: 0, difficulty: 2, outcome: 'fail' });
    table.resolveTest('pass');
    table.fight(daisy, byName(ghoulMinion));
    table.endTurn(daisy);

    expect(table.board.namesIn({ kind: 'encounterDiscard' })[0]).toBe('Ghoul Minion');

    // Round 3 – investigation: Wendy's turn
    table.startTurn(wendy);
    table.fight(wendy, byName(icyGhoul));
    table.fight(wendy, byName(icyGhoul));
    table.endTurn(wendy);

    // Round 3 – enemy phase: the evaded rats are exhausted and stay; the Icy Ghoul attacks again
    expect(table.nextPhase()).toEqual({ round: 3, phase: 'enemy', step: 'enemiesAttack' });
    table.resolveEnemyAttacks();

    expect(table.board.investigator(wendy)).toMatchObject({ damage: 5, horror: 2 });

    // Round 3 – upkeep: 4.3 readies the rats; nobody is in the Attic, so they stay unengaged.
    expect(table.nextPhase()).toEqual({ round: 3, phase: 'upkeep' });

    expect(table.board.enemies).toEqual([
      { name: icyGhoul, at: 'Cellar', health: 4, engagedWith: wendy, damage: 2 },
      { name: swarmOfRats, at: 'Attic', health: 1 },
    ]);

    // Round 4 – mythos: Roland draws Grasping Hands, an agility (3) test
    expect(table.nextPhase()).toEqual({ round: 4, phase: 'mythos', step: 'drawEncounterCard' });
    table.resolveRevelation(byName('Grasping Hands'));
    expect(table.board.decisions).toEqual([
      {
        prompt: 'decision.cardTest',
        kind: 'skillTestResult',
        takesStepsByHand: true,
        about: 'Grasping Hands',
        card: expect.objectContaining({ name: 'Grasping Hands' }),
        for: roland,
        test: { skill: 'agility', difficulty: 3 },
        options: ['pass', 'fail'],
        asksMargin: ['fail'],
        labels: { pass: 'decision.pass', fail: 'decision.fail' },
      },
    ]);

    // With agility 2 he fails by 1, so he takes 1 damage.
    table.resolveTest({ failedBy: 1 });
    table.takeWounds(roland);
    expect(table.board.investigator(roland)).toMatchObject({ damage: 2 });
    // 1.4 continues: Daisy draws a Ghoul Minion, Wendy the Flesh-Eater.
    expect(table.nextPhase()).toEqual({ round: 4, phase: 'mythos' });

    expect(table.board.enemies).toEqual([
      { name: 'Flesh-Eater', at: 'Attic', health: 4 },
      { name: icyGhoul, at: 'Cellar', health: 4, engagedWith: wendy, damage: 2 },
      { name: swarmOfRats, at: 'Attic', health: 1 },
      { name: ghoulMinion, at: 'Cellar', health: 2, engagedWith: daisy },
    ]);

    // Round 4 – investigation: Roland's turn. He takes the Icy Ghoul over and
    // commits Vicious Blow to his attack: the players confirm 2 damage.
    expect(table.nextPhase()).toEqual({ round: 4, phase: 'investigation' });
    table.startTurn(roland);
    table.engage(roland, byName(icyGhoul));
    table.fight(roland, byName(icyGhoul), { damage: 2 });

    expect(table.board.namesIn({ kind: 'victoryDisplay' })).toEqual(['Icy Ghoul']);

    // His third action is the resource action.
    table.gainResources(roland, 1);
    table.endTurn(roland);

    // Round 4 – investigation: Daisy's turn. Her ability grants an additional
    // action for Tome abilities: she reads her Old Book of Lore with it, then
    // fights twice. The players count the extra action on and the book's off; the engine counts
    // the fights.
    table.startTurn(daisy);
    table.adjustActions(daisy, 1);
    table.adjustActions(daisy, -1);
    table.fight(daisy, byName(ghoulMinion));
    table.fight(daisy, byName(ghoulMinion));

    expect(table.board.investigator(daisy).actions).toBe(1);

    table.endTurn(daisy);

    // Round 4 – investigation: Wendy's turn
    table.startTurn(wendy);
    table.investigate(wendy);
    table.investigate(wendy);
    table.endTurn(wendy);

    expect(table.board.location(byName('Cellar')).clues).toBe(3);

    // Round 4 – enemy phase: with everyone in the Cellar the rats hunt them; nobody is attacked.
    expect(table.nextPhase()).toEqual({ round: 4, phase: 'enemy' });

    expect(table.board.attacksDue).toEqual([]);
    expect(table.board.agenda).toMatchObject({ name: 'Rise of the Ghouls', doom: 2, threshold: 7 });
    expect(table.board.enemies).toEqual([
      { name: 'Flesh-Eater', at: 'Attic', health: 4 },
      { name: swarmOfRats, at: 'Hallway', health: 1 },
    ]);

    // Round 4 – upkeep
    expect(table.nextPhase()).toEqual({ round: 4, phase: 'upkeep' });

    // Round 5 – mythos: Roland draws Rotting Remains, a willpower (3) test
    expect(table.nextPhase()).toEqual({ round: 5, phase: 'mythos', step: 'drawEncounterCard' });
    table.resolveRevelation(byName('Rotting Remains'));
    expect(table.board.decisions).toEqual([
      {
        prompt: 'decision.cardTest',
        kind: 'skillTestResult',
        takesStepsByHand: true,
        about: 'Rotting Remains',
        card: expect.objectContaining({ name: 'Rotting Remains' }),
        for: roland,
        test: { skill: 'willpower', difficulty: 3 },
        options: ['pass', 'fail'],
        asksMargin: ['fail'],
        labels: { pass: 'decision.pass', fail: 'decision.fail' },
      },
    ]);

    // With willpower 3 he passes and takes no horror.
    table.answer(byName('Rotting Remains'), 'pass');
    // 1.4 continues: Daisy draws the Ravenous Ghoul, Wendy Frozen in Fear.
    expect(table.nextPhase()).toEqual({ round: 5, phase: 'mythos', step: 'drawEncounterCard' });
    table.resolveRevelation(byName('Frozen in Fear'));

    expect(table.board.agenda).toMatchObject({ name: 'Rise of the Ghouls', doom: 3, threshold: 7 });
    expect(table.board.namesIn({ kind: 'threatArea', investigatorId: wendy })).toEqual([
      'Frozen in Fear',
    ]);

    // Round 5 – investigation: Roland's and Daisy's turns pass without actions
    expect(table.nextPhase()).toEqual({ round: 5, phase: 'investigation' });
    table.startTurn(roland);
    table.endTurn(roland);
    table.startTurn(daisy);
    table.endTurn(daisy);

    // The phase cannot end before Wendy has had her turn.
    expect(() => table.nextPhase()).toThrow(
      expect.objectContaining({ rejection: expect.objectContaining({ code: 'turnsNotTaken' }) }),
    );

    // Round 5 – investigation: Wendy's turn. At its end Frozen in Fear asks
    // for its willpower (3) test; she fails, so it stays.
    table.startTurn(wendy);
    table.investigate(wendy);
    table.endTurn(wendy);
    expect(table.board.decisions).toEqual([
      {
        prompt: 'decision.cardTest',
        kind: 'skillTestResult',
        takesStepsByHand: true,
        about: 'Frozen in Fear',
        card: expect.objectContaining({ name: 'Frozen in Fear' }),
        for: wendy,
        test: { skill: 'willpower', difficulty: 3 },
        options: ['pass', 'fail'],
        labels: { pass: 'decision.pass', fail: 'decision.fail' },
      },
    ]);
    table.answer(byName('Frozen in Fear'), 'fail');

    // Round 5 – enemy phase: 3.2 the rats reach the Cellar, where three investigators
    // are and none is their prey, so the engine asks whom they engage.
    expect(table.nextPhase()).toEqual({ round: 5, phase: 'enemy', step: 'huntersMove' });

    expect(table.board.decisions).toEqual([
      {
        prompt: 'decision.chooseEngagement',
        kind: 'chooseInvestigator',
        about: swarmOfRats,
        card: expect.objectContaining({ name: swarmOfRats }),
        options: ['Roland Banks', 'Daisy Walker', 'Wendy Adams'],
      },
    ]);
    expect(table.board.enemies).toEqual([
      { name: 'Flesh-Eater', at: 'Attic', health: 4 },
      { name: swarmOfRats, at: 'Cellar', health: 1 },
      { name: ravenousGhoul, at: 'Cellar', health: 3, engagedWith: daisy },
    ]);

    // The players choose Roland; 3.3 then lists both attacks in player order.
    table.answer(byName(swarmOfRats), 'Roland Banks');
    expect(table.nextPhase()).toEqual({ round: 5, phase: 'enemy', step: 'enemiesAttack' });

    expect(table.board.attacksDue).toEqual([
      { enemy: swarmOfRats, investigator: roland },
      { enemy: ravenousGhoul, investigator: daisy },
    ]);

    table.resolveEnemyAttacks();

    expect(table.board.investigator(roland)).toMatchObject({ damage: 3, horror: 1 });
    expect(table.board.investigator(daisy)).toMatchObject({ damage: 2, horror: 1 });

    // Round 5 – upkeep
    expect(table.nextPhase()).toEqual({ round: 5, phase: 'upkeep' });

    expect(table.board.perInvestigator('resources')).toEqual({ roland: 11, daisy: 10, wendy: 8 });

    // Round 6 – mythos: Roland draws Rotting Remains again and passes with willpower 3;
    // the Swarms of Rats Daisy and Wendy draw spawn engaged with them.
    expect(table.nextPhase()).toEqual({ round: 6, phase: 'mythos', step: 'drawEncounterCard' });
    table.resolveRevelation(byName('Rotting Remains'));
    expect(table.board.decisions).toEqual([
      {
        prompt: 'decision.cardTest',
        kind: 'skillTestResult',
        takesStepsByHand: true,
        about: 'Rotting Remains',
        card: expect.objectContaining({ name: 'Rotting Remains' }),
        for: roland,
        test: { skill: 'willpower', difficulty: 3 },
        options: ['pass', 'fail'],
        asksMargin: ['fail'],
        labels: { pass: 'decision.pass', fail: 'decision.fail' },
      },
    ]);
    table.answer(byName('Rotting Remains'), 'pass');
    // Answering only resolves the revelation; the paused phase goes on with the
    // next "Next", which runs Daisy's and Wendy's draws. That finishes the
    // mythos steps but stays in the phase, so the players see what was drawn
    // before the investigation phase begins.
    expect(table.nextPhase()).toEqual({ round: 6, phase: 'mythos' });

    expect(table.board.agenda).toMatchObject({ name: 'Rise of the Ghouls', doom: 4, threshold: 7 });
    expect(table.board.enemies).toEqual([
      { name: 'Flesh-Eater', at: 'Attic', health: 4 },
      { name: swarmOfRats, at: 'Cellar', health: 1, engagedWith: daisy },
      { name: swarmOfRats, at: 'Cellar', health: 1, engagedWith: roland },
      { name: swarmOfRats, at: 'Cellar', health: 1, engagedWith: wendy },
      { name: ravenousGhoul, at: 'Cellar', health: 3, engagedWith: daisy },
    ]);

    // Round 6 – investigation: each investigator defeats the rats engaged with them
    // (1 health); Roland then takes the Cellar's last 2 clues. By name alone the
    // table cannot tell the three Swarms of Rats apart, so each fight names the
    // swarm by the investigator it is engaged with.
    expect(table.nextPhase()).toEqual({ round: 6, phase: 'investigation' });
    table.startTurn(roland);

    expect(() => table.fight(roland, byName(swarmOfRats))).toThrow(/3 enemies match/);

    table.fight(roland, enemyMatching(byName(swarmOfRats), { engagedWith: roland }));
    table.investigate(roland);
    table.investigate(roland);
    table.endTurn(roland);
    // Daisy then fights the Ravenous Ghoul: the Cellar has no clues left, and
    // fighting is the one useful action that provokes no attack of opportunity.
    // With combat 2 against its fight 3 she misses twice.
    table.startTurn(daisy);
    table.fight(daisy, enemyMatching(byName(swarmOfRats), { engagedWith: daisy }));
    table.fight(daisy, byName(ravenousGhoul), { result: 'fail' });
    table.fight(daisy, byName(ravenousGhoul), { result: 'fail' });
    table.endTurn(daisy);
    table.startTurn(wendy);
    // Frozen in Fear in Wendy's threat area makes her first fight of the round cost 2.
    expect(table.board.actionCost(wendy, 'fight')).toBe(2);
    table.fight(wendy, enemyMatching(byName(swarmOfRats), { engagedWith: wendy }));
    expect(table.board.investigator(wendy).actions).toBe(1);
    table.endTurn(wendy);
    table.answer(byName('Frozen in Fear'), 'fail');

    // Round 6 – enemy phase and upkeep: only the Ravenous Ghoul is left to attack
    expect(table.nextPhase()).toEqual({ round: 6, phase: 'enemy', step: 'enemiesAttack' });

    expect(table.board.attacksDue).toEqual([{ enemy: ravenousGhoul, investigator: daisy }]);

    table.resolveEnemyAttacks();
    expect(table.nextPhase()).toEqual({ round: 6, phase: 'upkeep' });

    // Round 7 – mythos: one command, one undo group. Raising the doom and drawing
    // Grasping Hands, which asks whether its revelation resolves, are one chain, so taking the
    // command back removes all of it, and running it again gives the same events.
    const eventsBefore = table.events.length;
    expect(table.nextPhase()).toEqual({ round: 7, phase: 'mythos', step: 'drawEncounterCard' });
    const drawn = table.events.slice(eventsBefore);
    const graspingHandsAsks = [
      expect.objectContaining({
        prompt: 'decision.revelation',
        about: 'Grasping Hands',
        for: roland,
      }),
    ];

    expect(table.board.decisions).toEqual(graspingHandsAsks);

    table.undo();

    expect(table.board).toMatchObject({ round: 6, phase: 'upkeep' });
    expect(table.board.decisions).toEqual([]);

    expect(table.nextPhase()).toEqual({ round: 7, phase: 'mythos', step: 'drawEncounterCard' });

    expect(table.events.slice(eventsBefore)).toEqual(drawn);
    expect(table.board.agenda).toMatchObject({ name: 'Rise of the Ghouls', doom: 5, threshold: 7 });
    expect(table.board.decisions).toEqual(graspingHandsAsks);

    // Had Roland a card that cancels a revelation (Ward of Protection), he would cancel it here:
    // Grasping Hands goes to the discard pile without its test, and Daisy draws next. Taken
    // back, so the game goes on as drawn.
    table.cancelRevelation(byName('Grasping Hands'));

    expect(table.board.namesIn({ kind: 'encounterDiscard' })[0]).toBe('Grasping Hands');
    expect(table.board.decisions).toEqual([]);

    table.undo();

    expect(table.board.decisions).toEqual(graspingHandsAsks);

    table.resolveRevelation(byName('Grasping Hands'));
    expect(table.board.decisions).toEqual([
      {
        prompt: 'decision.cardTest',
        kind: 'skillTestResult',
        takesStepsByHand: true,
        about: 'Grasping Hands',
        card: expect.objectContaining({ name: 'Grasping Hands' }),
        for: roland,
        test: { skill: 'agility', difficulty: 3 },
        options: ['pass', 'fail'],
        asksMargin: ['fail'],
        labels: { pass: 'decision.pass', fail: 'decision.fail' },
      },
    ]);

    // Roland passes (agility 2 and a +1 token), so the Grasping Hands do nothing.
    table.answer(byName('Grasping Hands'), 'pass');
    // 1.4 continues: Daisy's Grasping Hands (agility 3, she passes), then Wendy
    // draws Dissonant Voices, which stays in play in her threat area.
    expect(table.nextPhase()).toEqual({ round: 7, phase: 'mythos', step: 'drawEncounterCard' });
    table.resolveRevelation(byName('Grasping Hands'));
    expect(table.board.decisions).toEqual([
      {
        prompt: 'decision.cardTest',
        kind: 'skillTestResult',
        takesStepsByHand: true,
        about: 'Grasping Hands',
        card: expect.objectContaining({ name: 'Grasping Hands' }),
        for: daisy,
        test: { skill: 'agility', difficulty: 3 },
        options: ['pass', 'fail'],
        asksMargin: ['fail'],
        labels: { pass: 'decision.pass', fail: 'decision.fail' },
      },
    ]);
    table.answer(byName('Grasping Hands'), 'pass');
    expect(table.nextPhase()).toEqual({ round: 7, phase: 'mythos', step: 'drawEncounterCard' });
    table.resolveRevelation(byName('Dissonant Voices'));

    expect(table.board.namesIn({ kind: 'threatArea', investigatorId: wendy })).toContain(
      'Dissonant Voices',
    );

    // Round 7 – investigation: Roland goes for the Attic's clues. Entering costs him 1 horror
    // and engages the Flesh-Eater (no action); he searches and takes the 9th clue the group needs.
    expect(table.nextPhase()).toEqual({ round: 7, phase: 'investigation' });
    table.startTurn(roland);
    table.moveTo(roland, byName('Hallway'));
    table.moveTo(roland, byName('Attic'));
    table.takeWounds(roland);
    expect(table.board.enemy(byName('Flesh-Eater'))).toMatchObject({
      at: 'Attic',
      engagedWith: roland,
    });
    table.investigate(roland, { result: 'open' });

    // Searching while engaged with the ready Flesh-Eater provokes its attack of
    // opportunity on Roland (1 damage, 2 horror). It comes before the search
    // itself, so there is no investigate test yet.
    expect(table.board.decisions).toEqual([
      {
        prompt: 'decision.attackOfOpportunity',
        kind: 'confirm',
        about: 'Flesh-Eater',
        card: expect.objectContaining({ name: 'Flesh-Eater' }),
        for: roland,
        options: ['attack', 'does not provoke'],
        labels: { attack: 'decision.attack', 'does not provoke': 'decision.doesNotProvoke' },
        counts: { attack: { damage: { default: 1, min: 0 }, horror: { default: 2, min: 0 } } },
        assignsWounds: ['attack'],
        provokedBy: { action: 'Investigate', card: 'Attic' },
      },
    ]);

    // At 2 of 5 sanity, Roland lets his Beat Cop (an ally the app does not
    // model) soak the 2 horror, so the players lower the horror to 0. Only
    // then does the search go ahead with its intellect test.
    table.takeAttackOfOpportunity(byName('Flesh-Eater'), { horror: 0 });

    expect(table.board.decisions).toEqual([
      {
        prompt: 'decision.investigate',
        kind: 'skillTestResult',
        takesStepsByHand: true,
        about: 'Attic',
        card: expect.objectContaining({ name: 'Attic' }),
        for: roland,
        test: { skill: 'intellect', difficulty: 1, action: 'investigate' },
        testSubject: table.board.location(byName('Attic')).id,
        action: 'investigate',
        options: ['pass', 'fail'],
        labels: { pass: 'decision.pass', fail: 'decision.fail' },
        // A pass discovers 1 clue unless a card finds more, up to the 4 clues on the Attic.
        counts: { pass: { amount: { default: 1, min: 1, max: 4 } } },
      },
    ]);

    table.resolveTest('pass', { for: roland });

    // The attack does not exhaust the Flesh-Eater, so it attacks again in the enemy phase.
    expect(table.board.investigator(roland)).toMatchObject({ damage: 4, horror: 2 });
    expect(table.board.enemy(byName('Flesh-Eater'))).toEqual({
      name: 'Flesh-Eater',
      at: 'Attic',
      health: 4,
      engagedWith: roland,
    });

    table.endTurn(roland);
    // Daisy, at 3 of 5 damage, evades the Ravenous Ghoul rather than risk its
    // next attack, then takes the resource action.
    table.startTurn(daisy);
    table.evade(daisy, byName(ravenousGhoul));

    expect(table.board.enemy(byName(ravenousGhoul))).toEqual({
      name: ravenousGhoul,
      at: 'Cellar',
      health: 3,
      exhausted: true,
    });

    table.gainResources(daisy, 1);
    table.endTurn(daisy);
    table.startTurn(wendy);
    table.endTurn(wendy);
    table.answer(byName('Frozen in Fear'), 'fail');

    // The Barrier needs 3 clues per investigator, 9 for three: the group holds them now.
    expect(table.board.perInvestigator('clues')).toEqual({ roland: 5, daisy: 1, wendy: 3 });
    expect(table.board.act?.name).toBe('The Barrier');

    // Round 7 – enemy phase: the exhausted Ravenous Ghoul does not attack, the Flesh-Eater does
    expect(table.nextPhase()).toEqual({ round: 7, phase: 'enemy', step: 'enemiesAttack' });

    expect(table.board.attacksDue).toEqual([{ enemy: 'Flesh-Eater', investigator: roland }]);

    table.resolveEnemyAttacks();
    // Upkeep readies the Ravenous Ghoul in the Cellar. Its prey is the lowest
    // remaining health, and Daisy and Wendy both have 2 left, so the players
    // choose: it goes back to Daisy.
    expect(table.nextPhase()).toEqual({ round: 7, phase: 'upkeep', step: 'readyExhausted' });
    expect(table.board.decisions).toEqual([
      {
        prompt: 'decision.chooseEngagement',
        kind: 'chooseInvestigator',
        about: ravenousGhoul,
        card: expect.objectContaining({ name: ravenousGhoul }),
        options: ['Daisy Walker', 'Wendy Adams'],
      },
    ]);
    table.answer(byName(ravenousGhoul), 'Daisy Walker');
    expect(table.nextPhase()).toEqual({ round: 7, phase: 'upkeep' });

    // The round has ended, and with it Dissonant Voices: it is back on top of the discard.
    expect(table.formatted()).toMatchInlineSnapshot(`
      "Round 7, upkeep phase
      Agenda: Rise of the Ghouls – doom 5/7
      Act: The Barrier – needs 9 clues held by investigators at Hallway when the round ends
      Map Study:
        no locations
      Map House:
        Hallway [01112#1] – revealed, 0 clues
          connects to: Attic, Cellar, Parlor
        Attic [01113#1] – revealed, 3 clues
          investigators: Roland Banks
          Flesh-Eater [01118#1] – engaged with Roland Banks
          connects to: Hallway
        Cellar [01114#1] – revealed, 0 clues
          investigators: Daisy Walker, Wendy Adams
          Ravenous Ghoul [01161#1] – engaged with Daisy Walker
          connects to: Hallway
        Parlor [01115#1] – unrevealed
          connects to: Hallway
      Investigators:
        Roland Banks – Attic; damage 5/9, horror 4/5, 5 clues, 13 resources, actions left 3; threat area: none
        Daisy Walker – Cellar; damage 3/5, horror 2/9, 1 clues, 13 resources, actions left 3; threat area: none
        Wendy Adams – Cellar; damage 5/7, horror 2/7, 3 clues, 10 resources, actions left 3; threat area: Frozen in Fear
      Encounter deck: 8 cards; discard: 14 cards, top: Dissonant Voices
      Set aside: 2 cards
      Victory display: Icy Ghoul
      Pending decisions: none"
    `);

    // Wendy's player card seals the elder sign: out of the bag while the card is in play.
    table.play({ type: 'SealChaosToken', token: 'elderSign', investigatorId: wendy });
    expect(table.board.sealedTokens).toEqual([{ token: 'elderSign', investigatorId: wendy }]);
    expect(table.board.chaosBag).not.toContain('elderSign');
    // Daisy's player card adds a bless token from its pool of 10.
    table.play({ type: 'ChangeChaosBag', token: 'bless', change: 'add', lasts: 'campaign' });
    expect(table.board.chaosBag).toContain('bless');
    expect(table.board.poolTokensLeft('bless')).toBe(9);

    // Round 8 – mythos: Roland draws Dissonant Voices and Daisy a Ghoul Minion;
    // Wendy fails her willpower test against Crypt Chill. She has no asset to
    // discard, so she answers that she takes 2 damage: 7 of 7, and she is
    // defeated. Her 3 clues go to the Cellar and Frozen in Fear is discarded.
    expect(table.nextPhase()).toEqual({ round: 8, phase: 'mythos', step: 'drawEncounterCard' });
    table.resolveRevelation(byName('Dissonant Voices'));
    expect(table.nextPhase()).toEqual({ round: 8, phase: 'mythos', step: 'drawEncounterCard' });
    table.resolveRevelation(byName('Crypt Chill'));
    expect(table.board.decisions).toEqual([
      {
        prompt: 'decision.cardTest',
        kind: 'skillTestResult',
        takesStepsByHand: true,
        about: 'Crypt Chill',
        card: expect.objectContaining({ name: 'Crypt Chill' }),
        for: wendy,
        test: { skill: 'willpower', difficulty: 4 },
        options: ['pass', 'fail'],
        labels: { pass: 'decision.pass', fail: 'decision.fail' },
        followUps: {
          fail: {
            prompt: 'scenario.theGathering.cryptChill.prompt',
            options: [
              'scenario.theGathering.cryptChill.asset',
              'scenario.theGathering.cryptChill.damage',
            ],
          },
        },
      },
    ]);
    // The app drew the bless and then the -2 for her: the bless goes back to its pool.
    const [cryptChillTest] = table.state.pending;
    table.play({
      type: 'ResolveDecision',
      decisionId: cryptChillTest!.id,
      optionId: optionId('fail'),
      revealed: ['bless', '-2'],
    });
    expect(table.board.chaosBag).not.toContain('bless');
    expect(table.board.poolTokensLeft('bless')).toBe(10);
    table.play(answer(CRYPT_CHILL_DECISION, 'damage'));
    table.takeWounds(wendy);

    expect(table.board.investigator(wendy).status).toBe('defeated');
    expect(table.board.perInvestigator('clues')).toEqual({ roland: 5, daisy: 1, wendy: 0 });
    expect(table.board.location(byName('Cellar')).clues).toBe(3);
    expect(table.board.namesIn({ kind: 'threatArea', investigatorId: wendy })).toEqual([]);
    // Her cards leave play with her, so the elder sign they sealed goes back into the bag.
    expect(table.board.sealedTokens).toEqual([]);
    expect(table.board.chaosBag).toContain('elderSign');
    // Frozen in Fear goes with her defeat, Crypt Chill once its revelation has resolved.
    expect(table.board.namesIn({ kind: 'encounterDiscard' }).slice(0, 2)).toEqual([
      'Crypt Chill',
      'Frozen in Fear',
    ]);

    // Round 8 – investigation: the phase goes on without Wendy. Roland empties his .38 Special
    // into the Flesh-Eater (2 damage a shot) and searches the Attic again.
    expect(table.nextPhase()).toEqual({ round: 8, phase: 'investigation' });
    table.startTurn(roland);
    table.fight(roland, byName('Flesh-Eater'), { damage: 2 });
    table.fight(roland, byName('Flesh-Eater'), { damage: 2 });
    table.investigate(roland);
    table.endTurn(roland);
    // Daisy, two damage from defeat, slips away from both ghouls and searches the Cellar.
    table.startTurn(daisy);
    table.evade(daisy, byName(ravenousGhoul));
    table.evade(daisy, byName(ghoulMinion));
    table.investigate(daisy);
    table.endTurn(daisy);

    expect(table.board.namesIn({ kind: 'victoryDisplay' })).toEqual(['Icy Ghoul', 'Flesh-Eater']);
    expect(table.board.perInvestigator('clues')).toEqual({ roland: 6, daisy: 2, wendy: 0 });

    // Round 8 – enemy phase and upkeep: both ghouls are exhausted, nobody is
    // attacked; readied in upkeep, they engage Daisy again in the Cellar.
    expect(table.nextPhase()).toEqual({ round: 8, phase: 'enemy' });
    expect(table.nextPhase()).toEqual({ round: 8, phase: 'upkeep' });

    // Round 9 – mythos: the 7th doom advances Rise of the Ghouls. Its reverse
    // side shuffles the discard back into the deck and turns cards over until
    // a Ghoul enemy comes up: six cards go to the discard before a Ghoul Minion,
    // which Roland, the lead investigator, draws.
    expect(table.nextPhase()).toEqual({ round: 9, phase: 'mythos', step: 'checkDoomThreshold' });
    expect(table.board.decisions).toEqual([
      {
        prompt: 'decision.advanceAgenda',
        kind: 'confirm',
        about: 'Rise of the Ghouls',
        card: expect.objectContaining({ name: 'Rise of the Ghouls' }),
        options: ['yes', 'no', 'agenda held'],
        labels: { yes: 'decision.yes', no: 'decision.no', 'agenda held': 'decision.agendaHeld' },
      },
    ]);
    table.answer(byName('Rise of the Ghouls'), 'yes');

    expect(table.board.agenda).toMatchObject({
      name: "They're Getting Out!",
      doom: 0,
      threshold: 10,
    });
    expect(table.board.namesIn({ kind: 'encounterDiscard' })).toEqual([
      'Grasping Hands',
      'Swarm of Rats',
      'Frozen in Fear',
      'Ancient Evils',
      'Swarm of Rats',
      'Grasping Hands',
    ]);
    expect(table.board.enemy(enemyMatching(byName(ghoulMinion), { engagedWith: roland }))).toEqual({
      name: ghoulMinion,
      at: 'Attic',
      health: 2,
      engagedWith: roland,
    });

    // 1.4: both draw Obscuring Fog, which attaches to the drawer's location
    // (+2 shroud) until that location is investigated successfully.
    expect(table.nextPhase()).toEqual({ round: 9, phase: 'mythos', step: 'drawEncounterCard' });
    table.resolveRevelation(byName('Obscuring Fog'));
    expect(table.nextPhase()).toEqual({ round: 9, phase: 'mythos', step: 'drawEncounterCard' });
    table.resolveRevelation(byName('Obscuring Fog'));
    expect(table.board.location(byName('Attic')).attachments).toEqual(['Obscuring Fog']);
    expect(table.board.location(byName('Cellar')).attachments).toEqual(['Obscuring Fog']);

    // Round 9 – investigation: The Barrier asks for the clues of the investigators
    // in the Hallway as the round ends. Roland shoots the new Ghoul Minion,
    // takes another Attic clue and walks to the Hallway; Daisy evades both
    // ghouls again and follows him.
    expect(table.nextPhase()).toEqual({ round: 9, phase: 'investigation' });
    table.startTurn(roland);
    table.fight(roland, enemyMatching(byName(ghoulMinion), { engagedWith: roland }), { damage: 2 });
    // The fog raises the Attic's shroud from 1 to 3; his successful search
    // clears it.
    table.investigate(roland, { result: 'open' });
    expect(table.board.decisions).toMatchObject([
      { about: 'Attic', test: { skill: 'intellect', difficulty: 3 } },
    ]);
    table.resolveTest('pass', { for: roland });
    expect(table.board.location(byName('Attic')).attachments).toBeUndefined();
    table.moveTo(roland, byName('Hallway'));
    table.endTurn(roland);
    table.startTurn(daisy);
    table.evade(daisy, byName(ghoulMinion));
    table.evade(daisy, byName(ravenousGhoul));
    table.moveTo(daisy, byName('Hallway'));
    table.endTurn(daisy);
    expect(table.nextPhase()).toEqual({ round: 9, phase: 'enemy' });

    // At the end of the enemy phase They're Getting Out! moves both evaded
    // ghouls from the Cellar towards the Parlor, into the Hallway. Readied in
    // upkeep 4.3, they engage: the players pick Roland for the Ghoul Minion, and
    // the Ravenous Ghoul takes its prey, Daisy (lowest remaining health).
    expect(table.nextPhase()).toEqual({ round: 9, phase: 'upkeep', step: 'readyExhausted' });
    expect(table.board.decisions).toMatchObject([
      { prompt: 'decision.chooseEngagement', about: ghoulMinion },
    ]);
    table.answer(byName(ghoulMinion), 'Roland Banks');

    // When the round ends, before They're Getting Out! places its doom at the end
    // of the round, Roland and Daisy, both in the Hallway, hold 9 clues, the 3 per
    // investigator act 2 asks for (Wendy still counts), so the act asks whether
    // they spend them.
    expect(table.nextPhase()).toEqual({ round: 9, phase: 'upkeep', step: 'endRound' });
    expect(table.board.agenda).toMatchObject({ name: "They're Getting Out!", doom: 0 });
    expect(table.board.act?.advance).toEqual({
      kind: 'spendCluesAtRoundEnd',
      held: 9,
      threshold: 9,
    });
    expect(table.board.decisions).toEqual([
      {
        prompt: 'decision.spendCluesAtRoundEnd',
        kind: 'chooseOption',
        options: ['spend clues', 'keep clues'],
        splitsClues: { 'spend clues': 9 },
        labels: { 'spend clues': 'decision.spendClues', 'keep clues': 'decision.keepClues' },
      },
    ]);

    // They spend them, Roland his 7 and Daisy her 2; the act's reverse side
    // reveals the Parlor (on the house map, unrevealed, since act 1), puts Lita
    // Chantler there and spawns the Ghoul Priest in the Hallway. Its prey
    // (highest combat) picks Roland (combat 4) over Daisy (combat 2).
    table.play(answer(THE_BARRIER_DECISION, 'spend'));

    expect(table.board.perInvestigator('clues')).toEqual({ roland: 0, daisy: 0, wendy: 0 });
    expect(table.board.act?.name).toBe('What Have You Done?');
    expect(table.board.location(byName('Parlor'))).toMatchObject({
      revealed: true,
      cards: ['Lita Chantler'],
    });
    expect(table.board.location(byName('Parlor')).forbidden).toBeUndefined();
    expect(table.board.enemies).toEqual([
      { name: 'Ghoul Priest', at: 'Hallway', health: 15, engagedWith: roland },
      { name: ghoulMinion, at: 'Hallway', health: 2, engagedWith: roland },
      { name: ravenousGhoul, at: 'Hallway', health: 3, engagedWith: daisy },
    ]);

    // The round ends: They're Getting Out! places 1 doom for each Ghoul enemy in
    // the Hallway or Parlor, the new Ghoul Priest and the two ghouls.
    expect(table.nextPhase()).toEqual({ round: 9, phase: 'upkeep' });
    expect(table.board.agenda).toMatchObject({ name: "They're Getting Out!", doom: 3 });

    // Round 10 – mythos: Roland draws Dissonant Voices, Daisy Rotting Remains
    // (willpower 3 against 3: she passes).
    expect(table.nextPhase()).toEqual({ round: 10, phase: 'mythos', step: 'drawEncounterCard' });
    table.resolveRevelation(byName('Dissonant Voices'));
    expect(table.nextPhase()).toEqual({ round: 10, phase: 'mythos', step: 'drawEncounterCard' });
    table.resolveRevelation(byName('Rotting Remains'));
    expect(table.board.decisions).toEqual([
      {
        prompt: 'decision.cardTest',
        kind: 'skillTestResult',
        takesStepsByHand: true,
        about: 'Rotting Remains',
        card: expect.objectContaining({ name: 'Rotting Remains' }),
        for: daisy,
        test: { skill: 'willpower', difficulty: 3 },
        options: ['pass', 'fail'],
        asksMargin: ['fail'],
        labels: { pass: 'decision.pass', fail: 'decision.fail' },
      },
    ]);
    table.answer(byName('Rotting Remains'), 'pass');
    expect(table.board.namesIn({ kind: 'threatArea', investigatorId: roland })).toEqual([
      'Dissonant Voices',
    ]);
    // Until the round ends, Roland can't play assets or events.
    expect(table.board.investigator(roland).forbidden).toEqual({ cards: ['play'] });

    expect(table.nextPhase()).toEqual({ round: 10, phase: 'investigation' });
    // Round 10 – investigation: Daisy goes first and fights.
    table.startTurn(daisy);
    table.fight(daisy, byName(ghoulMinion));
    table.fight(daisy, byName(ghoulMinion));
    table.fight(daisy, byName('Ghoul Priest'));
    table.endTurn(daisy);
    expect(table.board.namesIn({ kind: 'encounterDiscard' })).toContain(ghoulMinion);

    // Roland evades the Priest and goes to the Parlor, where he Parleys with Lita Chantler
    // (intellect 4) and takes control of her: she joins his play area and leaves the Parlor.
    table.startTurn(roland);
    table.evade(roland, byName('Ghoul Priest'));
    table.moveTo(roland, byName('Parlor'));
    table.useCardAction(roland, byName('Lita Chantler'));
    table.answer(byName('Lita Chantler'), 'pass');
    table.endTurn(roland);

    expect(table.board.investigator(roland).controls).toEqual(['Lita Chantler']);
    expect(table.board.location(byName('Parlor')).cards).toBeUndefined();
    expect(table.board.enemy(byName('Ghoul Priest'))).toEqual({
      name: 'Ghoul Priest',
      at: 'Hallway',
      health: 15,
      damage: 1,
      exhausted: true,
    });

    // Round 10 – enemy phase: the exhausted Priest does not attack; the Ravenous Ghoul attacks
    // Daisy (1 damage, 1 horror). At the end of the phase They're Getting Out! moves the unengaged
    // Priest towards the Parlor, into it; readied in the upkeep phase, it engages Roland there.
    expect(table.nextPhase()).toEqual({ round: 10, phase: 'enemy', step: 'enemiesAttack' });
    expect(table.board.attacksDue).toEqual([{ enemy: ravenousGhoul, investigator: daisy }]);
    table.resolveEnemyAttacks();
    expect(table.board.investigator(daisy)).toMatchObject({ damage: 4, horror: 3 });
    expect(table.nextPhase()).toEqual({ round: 10, phase: 'upkeep' });
    expect(table.board.enemies).toEqual([
      { name: 'Ghoul Priest', at: 'Parlor', health: 15, damage: 1, engagedWith: roland },
      { name: ravenousGhoul, at: 'Hallway', health: 3, engagedWith: daisy },
    ]);

    // The round has ended: the Priest in the Parlor and the Ravenous Ghoul in the Hallway add 2
    // doom, and Dissonant Voices has left Roland's threat area.
    expect(table.board.agenda).toMatchObject({ doom: 6 });
    expect(table.board.namesIn({ kind: 'threatArea', investigatorId: roland })).toEqual([]);

    // Round 11 – mythos: 1.2 places the agenda's seventh doom, 3 short of its threshold. Roland draws
    // Rotting Remains (willpower 3 against 3) and passes; Daisy draws Frozen in Fear.
    expect(table.nextPhase()).toEqual({ round: 11, phase: 'mythos', step: 'drawEncounterCard' });
    expect(table.board.agenda).toMatchObject({
      name: "They're Getting Out!",
      doom: 7,
      threshold: 10,
    });
    table.resolveRevelation(byName('Rotting Remains'));
    table.answer(byName('Rotting Remains'), 'pass');
    expect(table.nextPhase()).toEqual({ round: 11, phase: 'mythos', step: 'drawEncounterCard' });
    table.resolveRevelation(byName('Frozen in Fear'));
    expect(table.board.namesIn({ kind: 'threatArea', investigatorId: daisy })).toEqual([
      'Frozen in Fear',
    ]);

    // Round 11 – investigation: Roland shoots the Priest twice, each with a Vicious Blow and
    // Lita at his side (4 damage each: her +1 against a Monster, played by hand like her other
    // abilities), and evades it, so it cannot attack him: its attack (2 horror) would drive him
    // insane at 4 of 5. Daisy defeats the Ravenous Ghoul, whose next attack would defeat her: a
    // plain hit, which costs her 2 actions while she is frozen, then her Knife's 2 damage. She
    // shakes off Frozen in Fear at the end of her turn.
    expect(table.nextPhase()).toEqual({ round: 11, phase: 'investigation' });
    table.startTurn(roland);
    table.fight(roland, byName('Ghoul Priest'), { damage: 4 });
    table.fight(roland, byName('Ghoul Priest'), { damage: 4 });
    table.evade(roland, byName('Ghoul Priest'));
    table.endTurn(roland);
    table.startTurn(daisy);
    table.fight(daisy, byName(ravenousGhoul));
    table.fight(daisy, byName(ravenousGhoul), { damage: 2 });
    table.endTurn(daisy);
    table.answer(byName('Frozen in Fear'), 'pass');

    expect(table.board.namesIn({ kind: 'threatArea', investigatorId: daisy })).toEqual([]);
    expect(table.board.enemies).toEqual([
      { name: 'Ghoul Priest', at: 'Parlor', health: 15, damage: 9, exhausted: true },
    ]);

    // Round 11 – enemy and upkeep phases: nothing attacks. The Priest readies and engages Roland in
    // the Parlor, and as the round ends it adds the agenda's eighth doom.
    expect(table.nextPhase()).toEqual({ round: 11, phase: 'enemy' });
    expect(table.nextPhase()).toEqual({ round: 11, phase: 'upkeep' });
    expect(table.board.enemies).toEqual([
      { name: 'Ghoul Priest', at: 'Parlor', health: 15, damage: 9, engagedWith: roland },
    ]);
    expect(table.board.agenda).toMatchObject({ doom: 8 });

    // Round 12 – mythos: the ninth doom, one short of the threshold. Roland draws Dissonant Voices
    // again, Daisy a Ghoul Minion, which spawns engaged with her in the Hallway.
    expect(table.nextPhase()).toEqual({ round: 12, phase: 'mythos', step: 'drawEncounterCard' });
    table.resolveRevelation(byName('Dissonant Voices'));
    expect(table.nextPhase()).toEqual({ round: 12, phase: 'mythos' });
    expect(table.board.agenda).toMatchObject({ doom: 9 });
    expect(table.board.namesIn({ kind: 'threatArea', investigatorId: roland })).toEqual([
      'Dissonant Voices',
    ]);
    expect(table.board.enemy(byName(ghoulMinion))).toMatchObject({
      at: 'Hallway',
      engagedWith: daisy,
    });

    // Round 12 – investigation: Roland shoots the Priest twice more, his .45 Automatic's last
    // ammo, 4 damage each with a Vicious Blow and Lita: the second shot deals its fifteenth damage.
    // It goes to the victory display, which meets act 3's objective: the act advances by itself
    // and asks Roland, the lead, whether to burn the house.
    expect(table.nextPhase()).toEqual({ round: 12, phase: 'investigation' });
    table.startTurn(roland);
    table.fight(roland, byName('Ghoul Priest'), { damage: 4 });
    table.fight(roland, byName('Ghoul Priest'), { damage: 4 });

    expect(table.board.namesIn({ kind: 'victoryDisplay' })).toEqual([
      'Icy Ghoul',
      'Flesh-Eater',
      'Ghoul Priest',
    ]);
    expect(table.board.decisions).toEqual([
      {
        prompt: 'scenario.theGathering.burnTheHouse.prompt',
        kind: 'chooseOption',
        options: [
          'scenario.theGathering.burnTheHouse.burn',
          'scenario.theGathering.burnTheHouse.spare',
        ],
      },
    ]);
    expect(table.board.act?.name).toBe('What Have You Done?');

    // They burn it down: resolution 1. The game is over; only corrections remain.
    table.play(answer(BURN_THE_HOUSE_DECISION, 'burn'));

    expect(table.state.meta).toMatchObject({ ended: true, resolution: 'R1' });
    expect(() => table.endTurn(roland)).toThrow(
      expect.objectContaining({ rejection: expect.objectContaining({ code: 'scenarioEnded' }) }),
    );

    // What resolution 1 writes to the campaign log: the house burned down, Roland as the lead earns
    // Lita and suffers 1 mental trauma, and everyone earns the 4 victory points plus 2, Wendy too
    // although she was defeated. Defeated by damage, she suffers 1 physical trauma.
    const proposal = campaign.proposeResolution(ctx, table.state, theGatheringResolutions);
    const icyGhoulCode = cardCode('01119');
    const fleshEaterCode = cardCode('01118');
    const from = {
      printed: 2,
      victory: [
        { card: icyGhoulCode, points: 1 },
        { card: fleshEaterCode, points: 1 },
        { card: GATHERING_CODES.ghoulPriest, points: 2 },
      ],
      perCard: 0,
    };
    expect(proposal).toEqual([
      {
        kind: 'command',
        command: {
          type: 'RecordStory',
          key: 'houseStillStanding',
          value: { kind: 'flag', value: false },
        },
      },
      {
        kind: 'command',
        command: { type: 'EarnCard', code: rolandBanks.code, card: GATHERING_CODES.litaChantler },
      },
      { kind: 'byHand', textKey: 'scenario.theGathering.resolution.earnLita' },
      {
        kind: 'command',
        command: { type: 'AddTrauma', code: rolandBanks.code, kind: 'mental', amount: 1 },
      },
      { kind: 'command', command: { type: 'AwardXp', code: rolandBanks.code, amount: 6, from } },
      { kind: 'command', command: { type: 'AwardXp', code: daisyWalker.code, amount: 6, from } },
      { kind: 'command', command: { type: 'AwardXp', code: wendyAdams.code, amount: 6, from } },
      { kind: 'byHand', textKey: 'scenario.theGathering.resolution.upgradeDecks' },
      {
        kind: 'command',
        command: { type: 'AddTrauma', code: wendyAdams.code, kind: 'physical', amount: 1 },
      },
    ]);

    // The players confirm it as proposed, and the campaign log moves on to The Midnight Masks.
    const campaignCtx = { cards: ctx.cards };
    const zealotStart = campaign.executeCommand(
      campaignCtx,
      campaign.createEmptyLog(),
      campaign.compileStart(nightOfTheZealot, {
        campaignId: campaignId('zealot_campaign'),
        difficulty: 'standard',
        investigators: [rolandBanks.code, daisyWalker.code, wendyAdams.code],
      }),
    );
    const confirmed = campaign.proposedCommands(proposal ?? []);

    const { log, events: resolutionEvents } = campaign.applyResolution(
      campaignCtx,
      zealotStart.log,
      table.state,
      confirmed,
    );

    expect(log.story).toEqual({ houseStillStanding: { kind: 'flag', value: false } });
    expect(log.investigators).toMatchObject([
      {
        code: rolandBanks.code,
        mentalTrauma: 1,
        xpEarned: 6,
        earnedCards: [GATHERING_CODES.litaChantler],
      },
      { code: daisyWalker.code, mentalTrauma: 0, xpEarned: 6, earnedCards: [] },
      { code: wendyAdams.code, mentalTrauma: 0, physicalTrauma: 1, xpEarned: 6 },
    ]);
    expect(log.playedScenarios).toEqual([
      { scenarioId: 'the-gathering', outcome: { kind: 'resolution', id: 'R1' } },
    ]);
    expect(campaign.findCurrentScenarioId(log)).toBe('the-midnight-masks');

    // The log now plays The Midnight Masks, so setting up The Gathering from it again is refused.
    expect(() =>
      scenario.compileSetup(ctx, { seed: 24, investigators: zealotSeats, campaign: log }),
    ).toThrow(
      expect.objectContaining({
        rejection: {
          code: 'notNextCampaignScenario',
          scenarioId: 'the-gathering',
          next: 'the-midnight-masks',
        },
      }),
    );

    // The Midnight Masks sets up from the same log: the house burned down, so the investigators
    // start in Rivertown, and Roland starts with 1 horror for his mental trauma.
    const masks = scenario.compileSetup(
      { cards: cardDbWith(ctx.cards, theMidnightMasksCardDefs), scenario: theMidnightMasks },
      { seed: 24, investigators: zealotSeats, campaign: log },
    );
    const rivertown = instanceId(`${MIDNIGHT_MASKS_CODES.rivertown}#1`);
    expect(
      masks.investigators.map((investigator) => ({
        id: investigator.id,
        locationId: investigator.locationId,
        horror: heldTokens(investigator, 'horror'),
      })),
    ).toEqual([
      { id: roland, locationId: rivertown, horror: 1 },
      { id: daisy, locationId: rivertown, horror: 0 },
      { id: wendy, locationId: rivertown, horror: 0 },
    ]);

    // The whole event log, setup included, replays to the live state, and so does the campaign's.
    expect(replay(table.events)).toEqual(table.state);
    expect(campaign.replayEvents([...zealotStart.events, ...resolutionEvents])).toEqual(log);
  });
});

describe('The Gathering with one to three investigators, seed 24', () => {
  /** Round 1 with every investigator investigating once, then on to the mythos phase of round 2. */
  function playOneRound(count: number): PlayTable {
    const investigators = zealotSeats.slice(0, count);
    const table = PlayTable.setUp(ctx, { investigators, seed: 24 });
    expect(table.nextPhase()).toEqual({ round: 1, phase: 'investigation' });
    for (const { id } of investigators) {
      table.startTurn(id);
      table.investigate(id);
      table.endTurn(id);
    }
    expect(table.nextPhase()).toEqual({ round: 1, phase: 'enemy' });
    expect(table.nextPhase()).toEqual({ round: 1, phase: 'upkeep' });
    // Where round 2's mythos phase stops depends on what the investigators draw.
    expect(table.nextPhase()).toMatchObject({ round: 2, phase: 'mythos' });
    return table;
  }

  it.each([1, 2, 3])(
    'keeps the invariants and replays the same events with %i investigator(s)',
    (count) => {
      const table = playOneRound(count);

      expect(table.board.round).toBe(2);
      expect(replay(table.events)).toEqual(table.state);
      expect(playOneRound(count).events).toEqual(table.events);
    },
  );
});
