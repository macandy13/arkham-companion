import { describe, expect, it } from 'vitest';
import {
  beneath,
  campaign,
  cardDbWith,
  cardsInZones,
  decisionId,
  encounterDeck,
  encounterDiscard,
  instanceId,
  investigatorId,
  PlayTable,
  scenarioDeck,
  setAside,
  skillTestSuggestion,
  victoryDisplay,
  type ChaosToken,
  type Command,
  type Difficulty,
  type InstanceId,
  type ScenarioContext,
  type ScenarioOutcome,
  type Zone,
} from '@arkham/engine';
import {
  daisyMember,
  makeCampaignLog,
  namesIn,
  resolutionSummary,
  rejectionOf,
  rolandMember,
  tokensOf,
} from '@arkham/engine/test/utils';
import {
  beneathFindingAgentHarper,
  HIDEOUT_CELLS,
  INNSMOUTH_CODES,
  INNSMOUTH_MEMORIES,
  INNSMOUTH_STORY,
  INNSMOUTH_STREETS,
  VANISHING_OF_ELINA_HARPER_RESOLUTIONS,
  leadsDeck,
  outForBlood,
  theVanishingOfElinaHarper,
  underlinedHideout,
  vanishingOfElinaHarperResolutions,
  VANISHING_OF_ELINA_HARPER_CODES,
  vanishingOfElinaHarperCards,
} from '../index';
import { daisyWalker, rolandBanks, zealotInvestigatorCards } from '../investigators';

const ctx: ScenarioContext = {
  cards: cardDbWith(vanishingOfElinaHarperCards, zealotInvestigatorCards),
  scenario: theVanishingOfElinaHarper,
};
const codes = VANISHING_OF_ELINA_HARPER_CODES;
const roland = investigatorId('roland');
const daisy = investigatorId('daisy');
const investigators = [
  { id: roland, code: rolandBanks.code },
  { id: daisy, code: daisyWalker.code },
];
const at = (code: string): InstanceId => instanceId(`${code}#1`);
const square = at(codes.innsmouthSquare);
const searchAct = at(codes.theSearchForAgentHarper);
/** Seed 1 hides Barnabas Marsh and New Church Green beneath Finding Agent Harper. */
const barnabasMarsh = at(codes.barnabasMarsh);
const newChurchGreen = at(codes.newChurchGreen);
/** Seed 1's Leads deck from the top: Innsmouth Jail, Robert Friendly, Esoteric Order of Dagon, … */
const innsmouthJail = at(codes.innsmouthJail);
const robertFriendly = at(codes.robertFriendly);
const advanceAct: Command = { type: 'Advance', deck: 'act' };
const advanceAgenda: Command = { type: 'Advance', deck: 'agenda' };

/** The setup step the players do by hand: spending the Unspent Experience. */
const spendExperience = decisionId(
  'setupByHand:scenario.theVanishingOfElinaHarper.setup.spendExperience',
);

/** Roland's and Daisy's game on Standard once setup has run with seed 1 and they spent their experience. */
function started(): PlayTable {
  const table = PlayTable.setUp(ctx, { seed: 1, investigators });
  table.answerDecision(spendExperience, 'setup by hand done');
  return table;
}

/** Roland's and Daisy's game in a campaign whose log lists `memories` under Memories Recovered. */
function inTheCampaign(memories: readonly string[]): PlayTable {
  return PlayTable.setUp(ctx, {
    seed: 1,
    investigators,
    campaign: makeCampaignLog({
      investigators: [rolandMember, daisyMember],
      scenarioIds: [theVanishingOfElinaHarper.id],
      story: { [INNSMOUTH_STORY.memoriesRecovered]: { kind: 'list', entries: [...memories] } },
    }),
  });
}

/** The cards in `zone`, top first. */
function cardsIn(table: PlayTable, zone: Zone): readonly InstanceId[] {
  return cardsInZones(ctx, table.state, [zone], {}).map(({ id }) => id);
}

/** Starts the first investigation phase with Roland's turn. */
function rolandsTurn(table: PlayTable): void {
  table.nextPhase();
  table.startTurn(roland);
}

/** Roland at `location`, moved there by hand from wherever he is. */
function rolandAt(table: PlayTable, location: InstanceId): void {
  table.play({
    type: 'MoveInvestigator',
    investigatorId: roland,
    to: location,
    ignoreConnections: true,
  });
}

/** Gives `who` `clues` clues from the pool, by hand. */
function giveClues(table: PlayTable, who: typeof roland, clues: number): void {
  table.play({
    type: 'MoveTokens',
    token: 'clue',
    amount: clues,
    from: 'pool',
    to: { investigator: who },
  });
}

/** Puts the card `id` into play from the Leads deck, as if it had been drawn and resolved. */
function drawnFromTheLeads(table: PlayTable, id: InstanceId): void {
  table.play({
    type: 'DrawCard',
    investigatorId: roland,
    from: scenarioDeck(leadsDeck),
    pick: { card: id },
  });
}

describe('The Vanishing of Elina Harper setup', () => {
  it('starts Roland and Daisy at Innsmouth Square among the seven streets', () => {
    const table = started();

    expect(table.state.investigators.map(({ locationId }) => locationId)).toEqual([square, square]);
    expect(
      namesIn(ctx.cards, table.state, { kind: 'location', mapId: INNSMOUTH_STREETS }).sort(),
    ).toEqual([
      'First National Grocery',
      'Fish Street Bridge',
      'Gilman House',
      'Innsmouth Harbour',
      'Innsmouth Square',
      'Marsh Refinery',
      'The Little Bookshop',
    ]);
  });

  it('hides one random Suspect and one random Hideout beneath Finding Agent Harper, the other ten in the Leads deck', () => {
    const table = started();

    expect(namesIn(ctx.cards, table.state, scenarioDeck(beneathFindingAgentHarper))).toEqual([
      'Barnabas Marsh',
      'New Church Green',
    ]);
    expect(namesIn(ctx.cards, table.state, scenarioDeck(leadsDeck))).toHaveLength(10);
  });

  it('sets agenda 3, Finding Agent Harper, Elina Harper, Thomas Dawson, the Winged One and both Hunting Nightgaunts aside', () => {
    expect(namesIn(ctx.cards, started().state, setAside).sort()).toEqual([
      'Elina Harper',
      'Finding Agent Harper',
      'Frantic Pursuit',
      'Hunting Nightgaunt',
      'Hunting Nightgaunt',
      'Thomas Dawson',
      'Winged One',
    ]);
  });
});

describe('The Vanishing of Elina Harper Leads deck', () => {
  it('puts Robert Friendly into play at Innsmouth Harbour with 1 clue per investigator as he is drawn', () => {
    const table = started();

    drawnFromTheLeads(table, robertFriendly);

    expect(table.state.cards[robertFriendly]?.zone).toEqual({
      kind: 'atLocation',
      locationId: at(codes.innsmouthHarbour),
    });
    expect(table.state.cards[robertFriendly]?.tokens.clue).toBe(2);
  });

  it('puts Innsmouth Jail into play revealed at its place with 1 clue per investigator as it is drawn', () => {
    const table = started();

    drawnFromTheLeads(table, innsmouthJail);

    expect(table.state.board.maps[INNSMOUTH_STREETS]?.layout[innsmouthJail]).toEqual(
      HIDEOUT_CELLS.innsmouthJail,
    );
    expect(table.board.location(innsmouthJail).revealed).toBe(true);
    expect(table.state.cards[innsmouthJail]?.tokens.clue).toBe(2);
  });
});

describe('The Vanishing of Elina Harper act 1', () => {
  const leads = (option: string) => `scenario.theVanishingOfElinaHarper.leads.${option}`;

  it('offers to reveal as many Leads as the group’s clues pay for, 1 per investigator each', () => {
    const table = started();
    rolandsTurn(table);
    giveClues(table, roland, 4);

    table.useCardAction(roland, searchAct);

    expect(table.state.pending[0]?.options.map(({ id }) => id)).toEqual(['top1', 'top2']);
  });

  it('draws the one of the top 2 Leads Roland picks, Robert Friendly over Innsmouth Jail, then shuffles the top encounter card into the Leads deck', () => {
    const table = started();
    const [, secondLead] = namesIn(ctx.cards, table.state, scenarioDeck(leadsDeck));
    const [topEncounterCard] = cardsIn(table, encounterDeck);
    rolandsTurn(table);
    giveClues(table, roland, 4);

    table.useCardAction(roland, searchAct);
    table.answerOnly(leads('top2'));
    table.answerOnly('Robert Friendly');

    expect(secondLead).toBe('Robert Friendly');
    expect(table.board.investigator(roland).clues).toBe(0);
    expect(table.state.cards[robertFriendly]?.zone).toEqual({
      kind: 'atLocation',
      locationId: at(codes.innsmouthHarbour),
    });
    expect(table.state.cards[innsmouthJail]?.zone).toEqual(scenarioDeck(leadsDeck));
    expect(topEncounterCard && table.state.cards[topEncounterCard]?.zone).toEqual(
      scenarioDeck(leadsDeck),
    );
  });

  it('asks the lead at the end of the round whether to make the accusation now', () => {
    const table = started();
    rolandsTurn(table);
    table.endTurn(roland);
    table.startTurn(daisy);
    table.endTurn(daisy);

    table.nextPhase();
    table.nextPhase();

    expect(table.state.pending.map(({ id }) => id)).toEqual([
      decisionId('theVanishingOfElinaHarper.accuse'),
    ]);
  });
});

describe('The Vanishing of Elina Harper Suspects', () => {
  /** Roland at Innsmouth Harbour with Robert Friendly there, holding his 2 clues. */
  function withRobertAtTheHarbour(): PlayTable {
    const table = started();
    drawnFromTheLeads(table, robertFriendly);
    rolandsTurn(table);
    rolandAt(table, at(codes.innsmouthHarbour));
    return table;
  }

  it('gives Roland 1 of Robert Friendly’s clues for a passed parley, and Robert stays while he holds one', () => {
    const table = withRobertAtTheHarbour();

    table.useCardAction(roland, robertFriendly);
    table.resolveTest('pass');

    expect(table.board.investigator(roland).clues).toBe(1);
    expect(table.state.cards[robertFriendly]?.tokens.clue).toBe(1);
  });

  it('adds Robert Friendly to the victory display once a parley takes his last clue', () => {
    const table = withRobertAtTheHarbour();

    table.useCardAction(roland, robertFriendly);
    table.resolveTest('pass');
    table.useCardAction(roland, robertFriendly);
    table.resolveTest('pass');

    expect(table.state.cards[robertFriendly]?.zone).toEqual(victoryDisplay);
  });

  it('gives Roland the clues on Robert Friendly as he defeats him, and records that Robert is out for blood', () => {
    const table = inTheCampaign([]);
    table.answerDecision(spendExperience, 'setup by hand done');
    drawnFromTheLeads(table, robertFriendly);
    rolandsTurn(table);
    rolandAt(table, at(codes.innsmouthHarbour));

    table.engage(roland, robertFriendly);
    table.fight(roland, robertFriendly, { damage: 4 });

    expect(table.board.investigator(roland).clues).toBe(2);
    expect(table.state.cards[robertFriendly]?.zone).toEqual(victoryDisplay);
    expect(table.state.campaign?.story[outForBlood('robertFriendly')]).toEqual({
      kind: 'flag',
      value: true,
    });
  });
});

describe('The Vanishing of Elina Harper accusation', () => {
  /** The game once the lead accused `suspect` at `hideout` as act 1 advanced; seed 1 hides Barnabas Marsh at New Church Green. */
  const accuse = (suspect: string, hideout: string): PlayTable => {
    const table = started();
    table.play(advanceAct);
    table.answerOnly(`scenario.theVanishingOfElinaHarper.suspect.${suspect}`);
    table.answerOnly(`scenario.theVanishingOfElinaHarper.hideout.${hideout}`);
    return table;
  };

  it('starts the rescue at New Church Green, with its 2 clues per investigator and 1 more, Barnabas Marsh, the kidnapper, there and Elina beneath it', () => {
    const table = accuse('barnabasMarsh', 'newChurchGreen');

    expect(table.board.act?.name).toBe('The Rescue');
    expect(table.board.agenda?.name).toBe('Frantic Pursuit');
    expect(table.state.cards[newChurchGreen]?.tokens.clue).toBe(6);
    expect(namesIn(ctx.cards, table.state, beneath(newChurchGreen))).toEqual(['Elina Harper']);
    expect(table.state.cards[barnabasMarsh]?.zone).toEqual({
      kind: 'atLocation',
      locationId: newChurchGreen,
    });
    expect(namesIn(ctx.cards, table.state, scenarioDeck(leadsDeck))).toEqual([]);
  });

  it.each([
    { suspect: 'robertFriendly', hideout: 'newChurchGreen' },
    { suspect: 'barnabasMarsh', hideout: 'innsmouthJail' },
  ])(
    'spawns the Angry Mob at Innsmouth Square for accusing $suspect at $hideout, half right',
    ({ suspect, hideout }) => {
      const table = accuse(suspect, hideout);

      expect(table.state.cards[at(codes.findingAgentHarper)]?.zone).toEqual({
        kind: 'atLocation',
        locationId: square,
      });
      expect(table.board.act?.name).toBe('The Rescue');
    },
  );

  it('spawns the Angry Mob for accusing Zadok Allen, half right, when New Church Green is the only Hideout left to accuse', () => {
    const table = started();
    for (const hideout of [
      innsmouthJail,
      at(codes.shorewardSlums),
      at(codes.sawboneAlley),
      at(codes.theHouseOnWaterStreet),
      at(codes.esotericOrderOfDagon),
    ])
      drawnFromTheLeads(table, hideout);

    table.play(advanceAct);
    table.answerOnly('scenario.theVanishingOfElinaHarper.suspect.zadokAllen');

    expect(table.state.cards[at(codes.findingAgentHarper)]?.zone).toEqual({
      kind: 'atLocation',
      locationId: square,
    });
  });

  it('offers neither Robert Friendly, in play, nor Innsmouth Jail, in play, as an accusation', () => {
    const table = started();
    drawnFromTheLeads(table, robertFriendly);
    drawnFromTheLeads(table, innsmouthJail);

    table.play(advanceAct);
    const suspects = table.state.pending[0]?.options.map(({ id }) => id);
    table.answerOnly('scenario.theVanishingOfElinaHarper.suspect.zadokAllen');
    const hideouts = table.state.pending[0]?.options.map(({ id }) => id);

    expect(suspects).toEqual([
      'brianBurnham.wrong',
      'otheraGilman.wrong',
      'joyceLittle.wrong',
      'barnabasMarsh.right',
      'zadokAllen.wrong',
    ]);
    expect(hideouts).toEqual([
      'shorewardSlums.wrong',
      'sawboneAlley.wrong',
      'theHouseOnWaterStreet.wrong',
      'esotericOrderOfDagon.wrong',
      'newChurchGreen.right',
    ]);
  });

  it('offers no accusation of Robert Friendly once he is in the victory display', () => {
    const table = started();
    drawnFromTheLeads(table, robertFriendly);
    table.play({ type: 'MoveCard', cardId: robertFriendly, to: victoryDisplay });

    table.play(advanceAct);

    expect(table.state.pending[0]?.options.map(({ id }) => id)).toEqual([
      'brianBurnham.wrong',
      'otheraGilman.wrong',
      'joyceLittle.wrong',
      'barnabasMarsh.right',
      'zadokAllen.wrong',
    ]);
  });

  it('skips agenda 1’s back as agenda 3 replaces it, leaving the Winged One set aside (our reading)', () => {
    const table = accuse('barnabasMarsh', 'newChurchGreen');

    expect(namesIn(ctx.cards, table.state, setAside)).toContain('Winged One');
  });

  it('removes the doom on each card in play as agenda 3 replaces the agenda', () => {
    const table = started();
    drawnFromTheLeads(table, robertFriendly);
    table.play({
      type: 'MoveTokens',
      token: 'doom',
      amount: 2,
      from: 'pool',
      to: { card: robertFriendly },
    });

    table.play(advanceAct);
    table.answerOnly('scenario.theVanishingOfElinaHarper.suspect.barnabasMarsh');
    table.answerOnly('scenario.theVanishingOfElinaHarper.hideout.newChurchGreen');

    expect(table.state.cards[robertFriendly]?.tokens.doom).toBeUndefined();
  });

  it('ends the game in R1 for accusing Robert Friendly at Innsmouth Jail, both wrong', () => {
    const table = accuse('robertFriendly', 'innsmouthJail');

    expect(table.state.meta.resolution).toBe(VANISHING_OF_ELINA_HARPER_RESOLUTIONS.missionFailed);
  });

  /** The Hideouts the campaign log underlines under "Possible Hideouts". */
  const underlinedIn = (table: PlayTable): string[] =>
    Object.keys(table.state.campaign?.story ?? {}).filter((key) => key.endsWith('IsUnderlined'));

  it.each<{ suspect: string; hideout: string; outcome: string }>([
    { suspect: 'barnabasMarsh', hideout: 'newChurchGreen', outcome: 'both right' },
    { suspect: 'barnabasMarsh', hideout: 'innsmouthJail', outcome: 'half right' },
    { suspect: 'robertFriendly', hideout: 'innsmouthJail', outcome: 'both wrong' },
  ])(
    'underlines New Church Green, the hidden Hideout, under Possible Hideouts for accusing $suspect at $hideout, $outcome',
    ({ suspect, hideout }) => {
      const table = inTheCampaign([]);
      table.answerDecision(spendExperience, 'setup by hand done');
      table.play(advanceAct);
      table.answerOnly(`scenario.theVanishingOfElinaHarper.suspect.${suspect}`);
      table.answerOnly(`scenario.theVanishingOfElinaHarper.hideout.${hideout}`);

      expect(underlinedIn(table)).toEqual([underlinedHideout('newChurchGreen')]);
    },
  );

  it('underlines no Hideout when the game ends in R1 before any accusation', () => {
    const table = inTheCampaign([]);
    table.answerDecision(spendExperience, 'setup by hand done');
    table.play(advanceAgenda);

    table.play(advanceAgenda);

    expect(table.state.meta.resolution).toBe(VANISHING_OF_ELINA_HARPER_RESOLUTIONS.missionFailed);
    expect(underlinedIn(table)).toEqual([]);
  });
});

describe('The Vanishing of Elina Harper act 2', () => {
  /** The rescue begun after the right accusation: Barnabas Marsh at New Church Green. */
  function rescueBegun(): PlayTable {
    const table = started();
    table.play(advanceAct);
    table.answerOnly('scenario.theVanishingOfElinaHarper.suspect.barnabasMarsh');
    table.answerOnly('scenario.theVanishingOfElinaHarper.hideout.newChurchGreen');
    return table;
  }

  it('gives Barnabas Marsh, the kidnapper, +1 health per investigator: 6 for two', () => {
    expect(rescueBegun().board.enemy(barnabasMarsh).health).toBe(6);
  });

  it('lets Roland fight Barnabas Marsh, the kidnapper, without engaging him, as he lost aloof', () => {
    const table = rescueBegun();
    rolandsTurn(table);
    rolandAt(table, newChurchGreen);

    table.fight(roland, barnabasMarsh, { damage: 2 });

    expect(table.state.cards[barnabasMarsh]?.tokens.damage).toBe(2);
  });

  it('refuses a parley with Barnabas Marsh, the kidnapper', () => {
    const table = rescueBegun();
    rolandsTurn(table);
    rolandAt(table, newChurchGreen);

    expect(rejectionOf(() => table.useCardAction(roland, barnabasMarsh)).code).toBe(
      'cardActionConditionUnmet',
    );
  });

  it('records nobody out for blood as Roland defeats Barnabas Marsh, the kidnapper', () => {
    const table = inTheCampaign([]);
    table.answerDecision(spendExperience, 'setup by hand done');
    table.play(advanceAct);
    table.answerOnly('scenario.theVanishingOfElinaHarper.suspect.barnabasMarsh');
    table.answerOnly('scenario.theVanishingOfElinaHarper.hideout.newChurchGreen');
    rolandsTurn(table);
    rolandAt(table, newChurchGreen);

    table.fight(roland, barnabasMarsh, { damage: 6 });

    expect(table.state.campaign?.story[outForBlood('barnabasMarsh')]).toBeUndefined();
  });

  it('stays on act 2 for two investigators once Barnabas Marsh is defeated while New Church Green still holds clues', () => {
    const table = rescueBegun();
    rolandsTurn(table);
    rolandAt(table, newChurchGreen);

    table.fight(roland, barnabasMarsh, { damage: 6 });

    expect(table.board.act?.name).toBe('The Rescue');
    expect(table.state.meta.resolution).toBeUndefined();
  });

  it('ends in R5 for Roland alone once Barnabas Marsh, the kidnapper, is defeated, New Church Green still holding clues', () => {
    const table = PlayTable.setUp(ctx, {
      seed: 1,
      investigators: [{ id: roland, code: rolandBanks.code }],
    });
    table.answerDecision(spendExperience, 'setup by hand done');
    table.play(advanceAct);
    table.answerOnly('scenario.theVanishingOfElinaHarper.suspect.barnabasMarsh');
    table.answerOnly('scenario.theVanishingOfElinaHarper.hideout.newChurchGreen');
    rolandsTurn(table);
    rolandAt(table, newChurchGreen);

    table.fight(roland, barnabasMarsh, { damage: 5 });

    expect(table.state.meta.resolution).toBe(VANISHING_OF_ELINA_HARPER_RESOLUTIONS.barnabasMarsh);
  });

  it('ends in R5 for Roland alone as he discovers the last of New Church Green’s 3 clues, Barnabas Marsh still in play', () => {
    const table = PlayTable.setUp(ctx, {
      seed: 1,
      investigators: [{ id: roland, code: rolandBanks.code }],
    });
    table.answerDecision(spendExperience, 'setup by hand done');
    table.play(advanceAct);
    table.answerOnly('scenario.theVanishingOfElinaHarper.suspect.barnabasMarsh');
    table.answerOnly('scenario.theVanishingOfElinaHarper.hideout.newChurchGreen');
    table.play({
      type: 'MoveTokens',
      token: 'clue',
      amount: 2,
      from: { card: newChurchGreen },
      to: 'pool',
    });
    rolandsTurn(table);
    rolandAt(table, newChurchGreen);

    table.investigate(roland, { result: 'open' });
    table.takeAttackOfOpportunity(barnabasMarsh);
    table.resolveTest('pass');

    expect(table.state.cards[barnabasMarsh]?.zone).toEqual({
      kind: 'engaged',
      investigatorId: roland,
    });
    expect(table.state.meta.resolution).toBe(VANISHING_OF_ELINA_HARPER_RESOLUTIONS.barnabasMarsh);
  });

  it('ends in R5 once Barnabas Marsh is defeated and New Church Green holds no clues', () => {
    const table = rescueBegun();
    table.play({
      type: 'MoveTokens',
      token: 'clue',
      amount: 6,
      from: { card: newChurchGreen },
      to: 'pool',
    });
    rolandsTurn(table);
    rolandAt(table, newChurchGreen);

    table.fight(roland, barnabasMarsh, { damage: 6 });

    expect(table.state.meta.resolution).toBe(VANISHING_OF_ELINA_HARPER_RESOLUTIONS.barnabasMarsh);
  });
});

describe('The Vanishing of Elina Harper agenda 1', () => {
  it('shuffles the Winged One and both Hunting Nightgaunts into the encounter deck as it advances, and keeps Thomas Dawson aside without the memory', () => {
    const table = started();

    table.play(advanceAgenda);

    expect(namesIn(ctx.cards, table.state, encounterDeck)).toEqual(
      expect.arrayContaining(['Winged One', 'Hunting Nightgaunt', 'Hunting Nightgaunt']),
    );
    expect(namesIn(ctx.cards, table.state, setAside).sort()).toEqual([
      'Elina Harper',
      'Finding Agent Harper',
      'Frantic Pursuit',
      'Thomas Dawson',
    ]);
  });

  it('shuffles the encounter discard pile, holding Fog over Innsmouth, back into the encounter deck as it advances', () => {
    const table = started();
    const fogOverInnsmouth = at(INNSMOUTH_CODES.fogOverInnsmouth);
    table.play({ type: 'MoveCard', cardId: fogOverInnsmouth, to: encounterDiscard });

    table.play(advanceAgenda);

    expect(table.state.cards[fogOverInnsmouth]?.zone).toEqual(encounterDeck);
  });

  it('gives Thomas Dawson to the investigator the lead picks as it advances, with a decision to stick together recovered', () => {
    const table = inTheCampaign([INNSMOUTH_MEMORIES.aDecisionToStickTogether]);
    table.answerDecision(spendExperience, 'setup by hand done');

    table.play(advanceAgenda);
    table.answerOnly('Daisy Walker');

    expect(table.state.cards[at(codes.thomasDawson)]?.zone).toEqual({
      kind: 'playArea',
      investigatorId: daisy,
    });
  });
});

describe('The Vanishing of Elina Harper agendas 2 and 3', () => {
  it('ends the game in R1 as agenda 2 advances', () => {
    const table = started();
    table.play(advanceAgenda);

    table.play(advanceAgenda);

    expect(table.state.meta.resolution).toBe(VANISHING_OF_ELINA_HARPER_RESOLUTIONS.missionFailed);
  });

  it('ends the game in R1 as agenda 3 advances, once the rescue has begun', () => {
    const table = started();
    table.play(advanceAct);
    table.answerOnly('scenario.theVanishingOfElinaHarper.suspect.barnabasMarsh');
    table.answerOnly('scenario.theVanishingOfElinaHarper.hideout.newChurchGreen');

    table.play(advanceAgenda);

    expect(table.state.meta.resolution).toBe(VANISHING_OF_ELINA_HARPER_RESOLUTIONS.missionFailed);
  });
});

describe('The Vanishing of Elina Harper locations', () => {
  const bookshop = at(codes.theLittleBookshop);

  it('shuffles the top encounter card into the Leads deck as Roland fails to investigate The Little Bookshop', () => {
    const table = started();
    const [topEncounterCard] = cardsIn(table, encounterDeck);
    rolandsTurn(table);
    rolandAt(table, bookshop);

    table.investigate(roland, { result: 'fail' });

    expect(topEncounterCard && table.state.cards[topEncounterCard]?.zone).toEqual(
      scenarioDeck(leadsDeck),
    );
  });

  it('places 1 doom on Shoreward Slums as Roland fails to investigate it, which lowers its shroud of 5 by 2', () => {
    const table = started();
    const slums = at(codes.shorewardSlums);
    drawnFromTheLeads(table, slums);
    rolandsTurn(table);
    rolandAt(table, slums);

    table.investigate(roland, { result: 'fail' });

    expect(table.state.cards[slums]?.tokens.doom).toBe(1);
    expect(table.board.location(slums)).toMatchObject({ printedShroud: 5, shroud: 3 });
  });

  it.each([
    { name: 'Marsh Refinery', code: codes.marshRefinery },
    { name: 'First National Grocery', code: codes.firstNationalGrocery },
    { name: 'Fish Street Bridge', code: codes.fishStreetBridge },
  ])('lets Roland use the action of $name once per game', ({ code }) => {
    const table = started();
    rolandsTurn(table);
    rolandAt(table, at(code));
    table.useCardAction(roland, at(code));
    table.adjustActions(roland, 3);

    expect(rejectionOf(() => table.useCardAction(roland, at(code))).code).toBe(
      'cardActionLimitReached',
    );
  });

  it('charges Roland 3 resources for a parley with Othera Gilman, who gives him 1 of her clues', () => {
    const table = started();
    const otheraGilman = at(codes.otheraGilman);
    drawnFromTheLeads(table, otheraGilman);
    rolandsTurn(table);
    rolandAt(table, at(codes.gilmanHouse));

    table.useCardAction(roland, otheraGilman);

    expect(table.board.investigator(roland)).toMatchObject({ resources: 2, clues: 1 });
  });
});

describe('The Vanishing of Elina Harper chaos tokens', () => {
  /** The change the skull makes to Roland's test on `difficulty`, after `agendaAdvances` agenda advances. */
  function skullChange(difficulty: Difficulty, agendaAdvances: number): number {
    const table = PlayTable.setUp(ctx, { seed: 1, investigators, difficulty });
    table.answerDecision(spendExperience, 'setup by hand done');
    for (let advance = 0; advance < agendaAdvances; advance++) table.play(advanceAgenda);
    const suggestion = skillTestSuggestion(
      ctx,
      table.state,
      { investigatorId: roland, skill: 'intellect', difficulty: 3, locationId: square },
      { tokens: ['skull'] },
    );
    return suggestion.trace.find((step) => step.source.kind === 'chaosToken')?.change ?? 0;
  }

  it.each<{ difficulty: Difficulty; agenda: number; agendaAdvances: number; change: number }>([
    { difficulty: 'standard', agenda: 1, agendaAdvances: 0, change: -1 },
    { difficulty: 'standard', agenda: 2, agendaAdvances: 1, change: -2 },
    { difficulty: 'hard', agenda: 1, agendaAdvances: 0, change: -2 },
  ])(
    'reads the skull as $change on $difficulty at agenda $agenda',
    ({ difficulty, agendaAdvances, change }) => {
      expect(skullChange(difficulty, agendaAdvances)).toBe(change);
    },
  );

  /** Roland's test at Innsmouth Square with `token` drawn, on `difficulty`, Robert Friendly the only enemy and Roland holding 2 clues. */
  function testedWith(
    difficulty: Difficulty,
    token: ChaosToken,
    result: 'pass' | 'fail',
  ): PlayTable {
    const table = PlayTable.setUp(ctx, { seed: 1, investigators, difficulty });
    table.answerDecision(spendExperience, 'setup by hand done');
    drawnFromTheLeads(table, robertFriendly);
    giveClues(table, roland, 2);
    table.play({
      type: 'TestSkill',
      investigatorId: roland,
      cardId: square,
      test: { skill: 'intellect', difficulty: 3 },
      onPass: [],
      onFail: [],
    });
    table.resolveTest(result, { revealed: [token] });
    return table;
  }

  it.each<{ difficulty: Difficulty; result: 'pass' | 'fail'; doom: number | undefined }>([
    { difficulty: 'standard', result: 'pass', doom: undefined },
    { difficulty: 'standard', result: 'fail', doom: 1 },
    { difficulty: 'hard', result: 'pass', doom: 1 },
    { difficulty: 'hard', result: 'fail', doom: 2 },
  ])(
    'places $doom doom on Robert Friendly, the nearest enemy, for the cultist on $difficulty as Roland’s test is a $result',
    ({ difficulty, result, doom }) => {
      expect(
        testedWith(difficulty, 'cultist', result).state.cards[robertFriendly]?.tokens.doom,
      ).toBe(doom);
    },
  );

  it.each<{ difficulty: Difficulty; result: 'pass' | 'fail'; clues: number }>([
    { difficulty: 'standard', result: 'pass', clues: 2 },
    { difficulty: 'standard', result: 'fail', clues: 3 },
    { difficulty: 'hard', result: 'pass', clues: 3 },
    { difficulty: 'hard', result: 'fail', clues: 4 },
  ])(
    'leaves $clues clues on Innsmouth Square, which held 2, for the elder thing on $difficulty as Roland’s test is a $result',
    ({ difficulty, result, clues }) => {
      expect(testedWith(difficulty, 'elderThing', result).state.cards[square]?.tokens.clue).toBe(
        clues,
      );
    },
  );

  it('asks Roland to take 1 horror for a failed test with the tablet on Standard', () => {
    const table = started();
    table.play({
      type: 'TestSkill',
      investigatorId: roland,
      cardId: square,
      test: { skill: 'intellect', difficulty: 3 },
      onPass: [],
      onFail: [],
    });

    table.resolveTest('fail', { revealed: ['tablet'] });

    expect(table.state.pending.map(({ id }) => id)).toContain(`wounds:${square}:${roland}`);
  });
  it('deals Roland 1 horror as the tablet is revealed on Hard, his test passing', () => {
    const table = testedWith('hard', 'tablet', 'pass');

    table.takeWounds(roland);

    expect(tokensOf(table.state, roland)).toMatchObject({ horror: 1, damage: 0 });
  });

  it('deals Roland 1 horror and 1 damage for the tablet on Hard, his test failing', () => {
    const table = testedWith('hard', 'tablet', 'fail');

    table.takeWounds(roland);
    table.takeWounds(roland);

    expect(tokensOf(table.state, roland)).toMatchObject({ horror: 1, damage: 1 });
  });
});

describe('The Vanishing of Elina Harper resolutions', () => {
  /** The ended game's resolution steps for `outcome`, in Roland's and Daisy's campaign. */
  function resolutionOf(outcome: ScenarioOutcome): string[] {
    const table = inTheCampaign([]);
    const ended = { ...table.state, meta: { ...table.state.meta, ended: true as const } };
    return resolutionSummary(
      campaign.proposeResolution(ctx, ended, vanishingOfElinaHarperResolutions, outcome),
    );
  }

  it.each<{ name: string; outcome: ScenarioOutcome }>([
    {
      name: 'R1',
      outcome: { kind: 'resolution', id: VANISHING_OF_ELINA_HARPER_RESOLUTIONS.missionFailed },
    },
    { name: 'no resolution', outcome: { kind: 'noResolution' } },
  ])('records that the mission failed after $name', ({ outcome }) => {
    expect(resolutionOf(outcome)).toEqual([
      'scenario.theVanishingOfElinaHarper.resolution.doNotSpend',
      `${INNSMOUTH_STORY.theMissionFailed}: true`,
    ]);
  });

  it.each([
    VANISHING_OF_ELINA_HARPER_RESOLUTIONS.brianBurnham,
    VANISHING_OF_ELINA_HARPER_RESOLUTIONS.robertFriendly,
  ])('records that the mission was successful after %s', (id) => {
    expect(resolutionOf({ kind: 'resolution', id })).toEqual([
      'scenario.theVanishingOfElinaHarper.resolution.doNotSpend',
      `${INNSMOUTH_STORY.theMissionWasSuccessful}: true`,
    ]);
  });
});
