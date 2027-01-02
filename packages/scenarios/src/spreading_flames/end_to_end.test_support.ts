/**
 * Spreading Flames, played end to end: Roland Banks and Daisy Walker, seed 1, seven rounds to
 * resolution 2, as `playSpreadingFlames`. Its own test (`end_to_end.test.ts`) plays it from the start
 * of a campaign, and Smoke and Mirrors' test plays on from the log it writes. An integration narrative rather
 * than a rules test, like The Gathering's: it shows the scenario's acts working together on a
 * `PlayTable` (act 1's clues spent from anywhere as the round ends, Escape the Dorms removing Your
 * Friend's Room with its Fire!, act 3's clues spent at Orne Library, the Servant of Flame's return
 * and defeat, and Resolution 1's choice between staying and going), with the facts a player would
 * check at the table asserted where they happen.
 *
 * Skill tests are resolved at the table: actions pass unless the script says otherwise. The
 * engine counts off each action; the players resolve by hand what the engine leaves to them
 * (`spreadingFlamesCardDefs` lists it): the comments name each such step where it comes up, and the
 * script applies only those that change what it asserts.
 */
import { expect } from 'vitest';
import {
  optionId,
  byName,
  campaign,
  cardDbWith,
  investigatorId,
  PlayTable,
  replay,
  scenario,
  type CampaignLog,
  type ScenarioContext,
} from '@arkham/engine';
import { answer } from '@arkham/engine/test/utils';
import {
  ASH_STORY,
  CAMPUS,
  COSMIC_EVILS_DECISION,
  EXTRAPLANAR_VISIONS_DECISION,
  SEARCHING_FOR_ARMITAGE_DECISION,
  SPREADING_FLAMES_CODES,
  STAY_OR_GO_DECISION,
  WHERE_THERES_SMOKE_DECISION,
  spreadingFlames,
  spreadingFlamesCards,
  spreadingFlamesResolutions,
} from '../index';
import { daisyWalker, rolandBanks, zealotInvestigatorCards } from '../investigators';

const ctx: ScenarioContext = {
  cards: cardDbWith(spreadingFlamesCards, zealotInvestigatorCards),
  scenario: spreadingFlames,
};
const campaignCtx = { cards: ctx.cards };
const roland = investigatorId('roland');
const daisy = investigatorId('daisy');
/** Roland and Daisy in seat order: Roland is the lead investigator. */
const seats = [
  { id: roland, code: rolandBanks.code },
  { id: daisy, code: daisyWalker.code },
];
const servant = 'Servant of Flame';
const cantor = 'Cantor of Flame';

/**
 * Plays Spreading Flames from the campaign log `start` (the campaign's beginning) to resolution 2
 * and returns the log with its resolution written: the players confirm what the app proposes, so
 * Roland, the first of the two, earns Dr. Henry Armitage.
 */
export function playSpreadingFlames(start: CampaignLog): CampaignLog {
  const table = PlayTable.from(
    ctx,
    scenario.compileSetup(ctx, { seed: 1, investigators: seats, campaign: start }),
  );

  // Setup: both investigators start in Your Friend's Room, the campus's only location so far.
  expect(table.board.locationsOn(CAMPUS)).toEqual(["Your Friend's Room"]);
  expect(table.board.location(byName("Your Friend's Room"))).toMatchObject({
    clues: 4,
    investigators: [roland, daisy],
  });
  expect(table.board.act?.name).toBe("Where There's Smoke...");

  // Round 1 – investigation: each investigates twice and finds 2 clues.
  expect(table.nextPhase()).toEqual({ round: 1, phase: 'investigation' });
  for (const investigator of [roland, daisy]) {
    table.startTurn(investigator);
    table.investigate(investigator);
    table.investigate(investigator);
    table.endTurn(investigator);
  }
  expect(table.board.act?.advance).toEqual({
    kind: 'spendCluesAtRoundEnd',
    held: 4,
    threshold: 4,
  });

  // Round 1 – upkeep: as the round ends the act asks whether to spend the 4 clues, wherever the
  // investigators hold them. They spend them and the act advances: the Dormitories and the
  // Miskatonic Quad come into play, the Servant of Flame spawns in the Dormitories, one Fire!
  // attaches to Your Friend's Room and the other four go to the encounter discard pile.
  expect(table.nextPhase()).toEqual({ round: 1, phase: 'enemy' });
  expect(table.nextPhase()).toEqual({ round: 1, phase: 'upkeep', step: 'endRound' });
  table.play(answer(WHERE_THERES_SMOKE_DECISION, 'spend'));

  expect(table.board.act?.name).toBe('Escape the Dorms');
  expect(table.board.locationsOn(CAMPUS)).toEqual([
    "Your Friend's Room",
    'Dormitories',
    'Miskatonic Quad',
  ]);
  expect(table.board.location(byName("Your Friend's Room")).attachments).toEqual(['Fire!']);
  expect(table.board.enemies).toEqual([{ name: servant, at: 'Dormitories', health: 10 }]);
  const firesDiscarded = table.board
    .namesIn({ kind: 'encounterDiscard' })
    .filter((name) => name === 'Fire!');
  expect(firesDiscarded).toEqual(['Fire!', 'Fire!', 'Fire!', 'Fire!']);

  // Round 2 – mythos: Roland draws Noxious Smoke and tests willpower; he passes. Daisy draws
  // Unspeakable Truths into her threat area: from now on she takes 1 horror by hand each time
  // she discovers clues.
  expect(table.nextPhase()).toEqual({ round: 2, phase: 'mythos', step: 'drawEncounterCard' });
  table.resolveRevelation(byName('Noxious Smoke'));
  table.answerOnly('skill.willpower');
  table.answerOnly('pass');
  expect(table.nextPhase()).toEqual({ round: 2, phase: 'mythos', step: 'drawEncounterCard' });
  table.resolveRevelation(byName('Unspeakable Truths'));
  expect(table.nextPhase()).toEqual({ round: 2, phase: 'investigation' });
  expect(table.board.investigator(daisy)).toMatchObject({ damage: 0, horror: 0 });

  // Round 2 – investigation: Roland runs into the Dormitories, where the Servant engages him; he
  // evades it and goes on to the Quad. Daisy follows him through the Dormitories.
  table.startTurn(roland);
  table.moveTo(roland, byName('Dormitories'));
  expect(table.board.enemy(byName(servant)).engagedWith).toBe(roland);
  table.evade(roland, byName(servant));
  table.moveTo(roland, byName('Miskatonic Quad'));
  table.endTurn(roland);
  table.startTurn(daisy);
  table.moveTo(daisy, byName('Dormitories'));
  table.moveTo(daisy, byName('Miskatonic Quad'));

  // Escape the Dorms' objective (each undefeated investigator at the Quad) is met as Daisy
  // arrives, and the act advances. Its reverse side sets the Servant
  // aside, removes Your Friend's Room from the game, its Fire! going to the discard pile as it
  // leaves play, and puts Orne Library, Science Hall and Warren Observatory into play.
  table.endTurn(daisy);

  expect(table.board.act?.name).toBe('Searching for Dr. Armitage');
  expect(table.board.locationsOn(CAMPUS)).toEqual([
    'Dormitories',
    'Miskatonic Quad',
    'Orne Library',
    'Science Hall',
    'Warren Observatory',
  ]);
  expect(table.board.namesIn({ kind: 'outOfGame' })).toContain("Your Friend's Room");
  const allFiresDiscarded = table.board
    .namesIn({ kind: 'encounterDiscard' })
    .filter((name) => name === 'Fire!');
  expect(allFiresDiscarded).toEqual(['Fire!', 'Fire!', 'Fire!', 'Fire!', 'Fire!']);
  expect(table.board.enemies).toEqual([]);
  expect(table.board.namesIn({ kind: 'setAside' })).toContain(servant);

  // Round 2 ends without enemies or attacks.
  expect(table.nextPhase()).toEqual({ round: 2, phase: 'enemy' });
  expect(table.nextPhase()).toEqual({ round: 2, phase: 'upkeep' });

  // Round 3 – mythos: a Cantor of Flame engages Roland. Daisy's Extraplanar Visions tests
  // intellect against the 4 cards she holds, and she passes.
  expect(table.nextPhase()).toEqual({ round: 3, phase: 'mythos', step: 'drawEncounterCard' });
  table.resolveRevelation(byName('Extraplanar Visions'));
  table.play({
    type: 'ResolveDecision',
    decisionId: EXTRAPLANAR_VISIONS_DECISION,
    optionId: optionId('intellect'),
    amounts: { cardsInHand: 4 },
  });
  expect(table.board.decisions).toMatchObject([{ test: { skill: 'intellect', difficulty: 4 } }]);
  table.answerOnly('pass');
  expect(table.board.enemies).toEqual([
    { name: cantor, at: 'Miskatonic Quad', health: 2, engagedWith: roland },
  ]);

  // Round 3 – investigation: Roland defeats the Cantor with two attacks and heads for Science
  // Hall; Daisy takes both clues in Warren Observatory. Its reaction lets her draw 1 card after
  // the first, the players' to do; its limit of once per round doesn't offer it after the second.
  expect(table.nextPhase()).toEqual({ round: 3, phase: 'investigation' });
  table.startTurn(roland);
  table.fight(roland, byName(cantor));
  table.fight(roland, byName(cantor));
  table.moveTo(roland, byName('Science Hall'));
  table.endTurn(roland);
  table.startTurn(daisy);
  table.moveTo(daisy, byName('Warren Observatory'));
  table.investigate(daisy);
  table.answer(byName('Warren Observatory'), 'use reaction');
  table.takeHorror(daisy, 1);
  table.investigate(daisy);
  table.takeHorror(daisy, 1);
  table.endTurn(daisy);
  expect(table.board.enemies).toEqual([]);
  expect(table.board.investigator(daisy)).toMatchObject({
    at: 'Warren Observatory',
    clues: 2,
    horror: 2,
  });

  // Round 3 ends without enemies or attacks.
  expect(table.nextPhase()).toEqual({ round: 3, phase: 'enemy' });
  expect(table.nextPhase()).toEqual({ round: 3, phase: 'upkeep' });

  // Round 4 – mythos: the third doom makes Past Curfew advance to Lit Up. Its reverse side tests
  // Roland's willpower (3), then Daisy's; both pass. Roland draws Mutated! and passes its willpower
  // (2) test: no enemy is at Science Hall to make it harder. Daisy draws a Bystander, which
  // engages her.
  expect(table.nextPhase()).toEqual({ round: 4, phase: 'mythos', step: 'checkDoomThreshold' });
  table.answerOnly('yes');
  expect(table.board.decisions).toMatchObject([
    { for: roland, test: { skill: 'willpower', difficulty: 3 } },
  ]);
  table.answerOnly('pass');
  expect(table.board.decisions).toMatchObject([{ for: daisy }]);
  table.answerOnly('pass');
  expect(table.board.agenda).toMatchObject({ name: 'Lit Up', doom: 0 });
  expect(table.nextPhase()).toEqual({ round: 4, phase: 'mythos', step: 'drawEncounterCard' });
  table.resolveRevelation(byName('Mutated!'));
  expect(table.board.decisions).toMatchObject([{ test: { skill: 'willpower', difficulty: 2 } }]);
  table.answerOnly('pass');
  expect(table.nextPhase()).toEqual({ round: 4, phase: 'mythos' });
  expect(table.board.enemies).toEqual([
    { name: 'Bystander', at: 'Warren Observatory', health: 1, engagedWith: daisy },
  ]);

  // Round 4 – investigation: Roland takes Science Hall's 2 clues and returns to the Quad. Daisy
  // defeats the Bystander and walks to Orne Library.
  expect(table.nextPhase()).toEqual({ round: 4, phase: 'investigation' });
  table.startTurn(roland);
  table.investigate(roland);
  table.investigate(roland);
  table.moveTo(roland, byName('Miskatonic Quad'));
  table.endTurn(roland);
  table.startTurn(daisy);
  // The Bystander is Doomed: defeating it places 1 doom on Lit Up.
  table.fight(daisy, byName('Bystander'));
  expect(table.board.agenda).toMatchObject({ name: 'Lit Up', doom: 1 });
  table.moveTo(daisy, byName('Miskatonic Quad'));
  table.moveTo(daisy, byName('Orne Library'));
  table.endTurn(daisy);

  // Round 4 ends without enemies or attacks.
  expect(table.nextPhase()).toEqual({ round: 4, phase: 'enemy' });
  expect(table.nextPhase()).toEqual({ round: 4, phase: 'upkeep' });

  // Round 5 – mythos: Roland holds clues, so his Forbidden Secrets tests intellect (3); he
  // passes. Daisy draws Cosmic Evils and places its doom on the agenda.
  expect(table.nextPhase()).toEqual({ round: 5, phase: 'mythos', step: 'drawEncounterCard' });
  table.resolveRevelation(byName('Forbidden Secrets'));
  expect(table.board.decisions).toMatchObject([{ test: { skill: 'intellect', difficulty: 3 } }]);
  table.answerOnly('pass');
  expect(table.nextPhase()).toEqual({ round: 5, phase: 'mythos', step: 'drawEncounterCard' });
  table.resolveRevelation(byName('Cosmic Evils'));
  table.play(answer(COSMIC_EVILS_DECISION, 'doom'));
  expect(table.nextPhase()).toEqual({ round: 5, phase: 'investigation' });
  expect(table.board.agenda).toMatchObject({ name: 'Lit Up', doom: 3 });

  // Round 5 – investigation: both take one of Orne Library's 2 clues, so they hold 6 there.
  // Roland's third action plays his .45 Automatic (4 ammo).
  table.startTurn(roland);
  table.moveTo(roland, byName('Orne Library'));
  table.investigate(roland);
  table.playCard(roland);
  table.endTurn(roland);
  table.startTurn(daisy);
  table.investigate(daisy);
  table.takeHorror(daisy, 1);
  table.endTurn(daisy);
  expect(table.board.act?.advance).toEqual({
    kind: 'spendCluesAtRoundEnd',
    held: 6,
    threshold: 6,
  });

  // Round 5 – upkeep: they spend the 6 clues as the round ends. Searching for Dr. Armitage's
  // reverse side brings the Servant of Flame back to the Quad, healed, and places 6 clues there.
  // Dr. Armitage comes under Roland's control, the lead's pick. Roland searches for one
  // Fire! per investigator, two in the discard pile, and draws them: the first attaches to Orne
  // Library, where he is, and the second to the nearest location without one, the Quad. Then the
  // encounter deck is shuffled.
  expect(table.nextPhase()).toEqual({ round: 5, phase: 'enemy' });
  expect(table.nextPhase()).toEqual({ round: 5, phase: 'upkeep', step: 'endRound' });
  table.play(answer(SEARCHING_FOR_ARMITAGE_DECISION, 'spend'));
  expect(table.board.decisions).toMatchObject([{ kind: 'chooseInvestigator' }]);
  table.answerOnly('Roland Banks');
  table.resolveRevelation(byName('Fire!'));
  table.resolveRevelation(byName('Fire!'));

  expect(table.board.act?.name).toBe('Blaze of Glory');
  expect(table.board.enemies).toEqual([{ name: servant, at: 'Miskatonic Quad', health: 10 }]);
  expect(table.board.location(byName('Miskatonic Quad')).clues).toBe(6);
  expect(table.board.investigator(roland)).toMatchObject({
    clues: 0,
    controls: ['Dr. Henry Armitage'],
  });
  expect(table.board.investigator(daisy).clues).toBe(0);
  expect(table.board.location(byName('Orne Library')).attachments).toEqual(['Fire!']);
  expect(table.board.location(byName('Miskatonic Quad')).attachments).toEqual(['Fire!']);

  // Round 6 – mythos: in the shuffled deck Roland draws a Mutated Experiment and Daisy a
  // Bystander; each engages its drawer at Orne Library.
  expect(table.nextPhase()).toEqual({ round: 6, phase: 'mythos' });
  expect(table.board.enemies).toEqual([
    { name: servant, at: 'Miskatonic Quad', health: 10 },
    { name: 'Bystander', at: 'Orne Library', engagedWith: daisy, health: 1 },
    { name: 'Mutated Experiment', at: 'Orne Library', engagedWith: roland, health: 3 },
  ]);

  // Round 6 – investigation: Roland shoots the Mutated Experiment with his .45 Automatic (the
  // players confirm 2 damage), finishes it with a punch and goes to the Quad, where the Servant
  // engages him. Daisy defeats the Bystander, whose Doomed places the fifth doom: Lit Up advances
  // to Wild Flames. Its reverse side places no Fire!, as act 1 put the set-aside copies out
  // already; its agility (3) tests Roland, then Daisy, and both pass. Daisy follows Roland and hits the
  // Servant once. (Blaze of Glory's group clue spend to damage the Servant is theirs to resolve.)
  // As the phase ends, the
  // Fire! on the Quad deals each of them 1 direct damage; the Servant is Elite and takes none.
  expect(table.nextPhase()).toEqual({ round: 6, phase: 'investigation' });
  table.startTurn(roland);
  table.fight(roland, byName('Mutated Experiment'), { damage: 2 });
  table.fight(roland, byName('Mutated Experiment'));
  table.takeWounds(roland);
  table.takeWounds(daisy);
  table.moveTo(roland, byName('Miskatonic Quad'));
  table.endTurn(roland);
  table.startTurn(daisy);
  table.fight(daisy, byName('Bystander'));
  table.answerOnly('yes');
  expect(table.board.decisions).toMatchObject([
    { for: roland, test: { skill: 'agility', difficulty: 3 } },
  ]);
  table.answerOnly('pass');
  expect(table.board.decisions).toMatchObject([{ for: daisy }]);
  table.answerOnly('pass');
  expect(table.board.agenda).toMatchObject({ name: 'Wild Flames', doom: 0 });
  table.moveTo(daisy, byName('Miskatonic Quad'));
  table.fight(daisy, byName(servant));
  table.endTurn(daisy);
  expect(table.board.enemies).toEqual([
    { name: servant, at: 'Miskatonic Quad', health: 10, damage: 1, engagedWith: roland },
  ]);

  // Round 6 – enemy phase: the Servant attacks Roland.
  expect(table.nextPhase()).toEqual({ round: 6, phase: 'enemy', step: 'enemiesAttack' });
  table.resolveEnemyAttacks();
  expect(table.nextPhase()).toEqual({ round: 6, phase: 'upkeep' });

  // Round 7 – mythos: the doom placed on Wild Flames draws a Fire! from the discard pile for Roland,
  // which the lead attaches to the Dormitories, one of three nearest locations without one. A
  // Cantor of Flame engages Roland, and Daisy's second Unspeakable Truths
  // goes to her threat area beside the first (its limit of 1 per investigator is the players' to
  // apply).
  expect(table.nextPhase()).toEqual({ round: 7, phase: 'mythos', step: 'placeDoom' });
  table.resolveRevelation(byName('Fire!'));
  table.answerOnly('Dormitories');
  expect(table.nextPhase()).toEqual({ round: 7, phase: 'mythos', step: 'drawEncounterCard' });
  table.resolveRevelation(byName('Unspeakable Truths'));
  expect(table.nextPhase()).toEqual({ round: 7, phase: 'investigation' });
  expect(table.board.enemy(byName(cantor)).engagedWith).toBe(roland);
  expect(table.board.investigator(daisy).threatArea).toEqual([
    'Unspeakable Truths',
    'Unspeakable Truths',
  ]);

  // Round 7 – investigation: Roland spends three more ammo on the Servant, 2 damage each, and
  // Daisy hits it three times: its tenth damage. Blaze of Glory advances by itself, and
  // Resolution 1 asks the lead investigator to stay and fight the fire or go.
  table.startTurn(roland);
  table.fight(roland, byName(servant), { damage: 2 });
  table.fight(roland, byName(servant), { damage: 2 });
  table.fight(roland, byName(servant), { damage: 2 });
  table.endTurn(roland);
  table.startTurn(daisy);
  table.fight(daisy, byName(servant));
  table.fight(daisy, byName(servant));
  table.fight(daisy, byName(servant));

  expect(table.board.namesIn({ kind: 'victoryDisplay' })).toEqual([servant]);
  expect(table.board.decisions).toEqual([
    {
      kind: 'chooseOption',
      prompt: 'scenario.spreadingFlames.stayOrGo.prompt',
      options: ['scenario.spreadingFlames.stayOrGo.stay', 'scenario.spreadingFlames.stayOrGo.go'],
    },
  ]);

  // They stay: resolution 2. The game is over.
  table.play(answer(STAY_OR_GO_DECISION, 'stay'));
  expect(table.board).toMatchObject({ ended: true, resolution: 'R2' });

  // What resolution 2 writes to the campaign log: the masked pursuer defeated and Dr. Armitage
  // earned by one of the two (Resolution 1), then the university saved. Each earns 7 experience,
  // the Servant's 2 victory points, 1 each for the cleared Science Hall and Orne Library, and 3
  // from Resolution 1, then 1 more and 1 physical trauma from Resolution 2.
  const proposal = campaign.proposeResolution(ctx, table.state, spreadingFlamesResolutions);
  const both = [rolandBanks.code, daisyWalker.code];
  const servantAndClearedLocations = {
    printed: 3,
    victory: [
      { card: SPREADING_FLAMES_CODES.servantOfFlame, points: 2 },
      { card: SPREADING_FLAMES_CODES.scienceHall, points: 1 },
      { card: SPREADING_FLAMES_CODES.orneLibrary, points: 1 },
    ],
    perCard: 0,
  };
  const flag = (key: string, value: boolean) => ({
    kind: 'command',
    command: { type: 'RecordStory', key, value: { kind: 'flag', value } },
  });
  expect(proposal).toEqual([
    flag(ASH_STORY.defeatedTheirMaskedPursuer, true),
    {
      kind: 'choice',
      options: both.map((code) => ({
        type: 'EarnCard',
        code,
        card: SPREADING_FLAMES_CODES.drHenryArmitage,
      })),
    },
    { kind: 'byHand', textKey: 'scenario.spreadingFlames.resolution.earnArmitage' },
    ...both.map((code) => ({
      kind: 'command',
      command: { type: 'AwardXp', code, amount: 7, from: servantAndClearedLocations },
    })),
    flag(ASH_STORY.savedMiskatonicUniversity, true),
    ...both.map((code) => ({ kind: 'command', command: { type: 'AwardXp', code, amount: 1 } })),
    ...both.map((code) => ({
      kind: 'command',
      command: { type: 'AddTrauma', code, kind: 'physical', amount: 1 },
    })),
    { kind: 'byHand', textKey: 'scenario.spreadingFlames.resolution.upgradeDecks' },
  ]);

  // The whole event log, setup included, replays to the live state.
  expect(replay(table.events)).toEqual(table.state);

  return campaign.applyResolution(
    campaignCtx,
    start,
    table.state,
    campaign.proposedCommands(proposal ?? []),
  ).log;
}
