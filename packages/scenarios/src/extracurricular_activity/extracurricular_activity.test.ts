import { describe, expect, it } from 'vitest';
import {
  campaign,
  cardDbWith,
  emptyState,
  execute,
  investigatorCode,
  investigatorId,
  resolutionId,
  scenario,
  scenarioId,
  type CampaignLog,
  type GameState,
  type InvestigatorSeat,
  type ScenarioContext,
  type ScenarioOutcome,
} from '@arkham/engine';
import {
  codesIn,
  makeCampaignLog,
  namesIn,
  onlyCopyOf,
  pendingIds,
  rolandMember,
  standardInvestigatorCards,
  stateAfter,
} from '@arkham/engine/test/utils';
import {
  UNIVERSITY,
  DUNWICH_STORY,
  EXTRACURRICULAR_ACTIVITY_CODES,
  EXTRACURRICULAR_ACTIVITY_RESOLUTIONS,
  extracurricularActivity,
  extracurricularActivityCards,
  extracurricularActivityResolutions,
} from '../index';

const ctx: ScenarioContext = {
  cards: cardDbWith(extracurricularActivityCards, standardInvestigatorCards),
  scenario: extracurricularActivity,
};
const codes = EXTRACURRICULAR_ACTIVITY_CODES;
const story = DUNWICH_STORY;
const tank = investigatorId('tank');
const seeker = investigatorId('seeker');

/** Two of the standard test investigators, the tank leading. */
const tankAndSeeker: InvestigatorSeat[] = [
  { id: tank, code: investigatorCode(tank) },
  { id: seeker, code: investigatorCode(seeker) },
];

/** A standalone game of Extracurricular Activity with the tank and the seeker. */
function started(): GameState {
  const setup = scenario.compileSetup(ctx, {
    seed: 1,
    difficulty: 'standard',
    investigators: tankAndSeeker,
  });
  return execute(ctx, emptyState(), setup).state;
}

/** The tank and the seeker in a campaign game, the campaign having played `played` before. */
function startedInCampaign(played: CampaignLog['playedScenarios']): GameState {
  const setup = scenario.compileSetup(ctx, {
    seed: 1,
    investigators: tankAndSeeker,
    campaign: makeCampaignLog({
      investigators: [
        { ...rolandMember, code: investigatorCode(tank), name: 'Tank' },
        { ...rolandMember, code: investigatorCode(seeker), name: 'Seeker' },
      ],
      playedScenarios: played,
      scenarioIds: [scenarioId('the-house-always-wins'), extracurricularActivity.id],
      position: played.length,
    }),
  });
  return execute(ctx, emptyState(), setup).state;
}

/** A campaign that played The House Always Wins first, to Resolution 1. */
const afterTheHouseAlwaysWins: CampaignLog['playedScenarios'] = [
  {
    scenarioId: scenarioId('the-house-always-wins'),
    outcome: { kind: 'resolution', id: resolutionId('R1') },
  },
];

describe('Extracurricular Activity setup', () => {
  it('puts six buildings of the campus into play, with both investigators at the Miskatonic Quad', () => {
    const state = started();
    const quad = onlyCopyOf(state, codes.miskatonicQuad);

    expect(namesIn(ctx.cards, state, { kind: 'location', mapId: UNIVERSITY }).sort()).toEqual([
      'Administration Building',
      'Humanities Building',
      'Miskatonic Quad',
      'Orne Library',
      'Science Building',
      'Student Union',
    ]);
    expect(state.investigators.map(({ locationId }) => locationId)).toEqual([quad, quad]);
  });

  it.each([
    {
      game: 'a standalone game, played as the first scenario',
      start: started,
      setAside: codes.facultyOfficesNightIsYoung,
      left: codes.facultyOfficesHourIsLate,
    },
    {
      game: 'a campaign that played The House Always Wins first',
      start: () => startedInCampaign(afterTheHouseAlwaysWins),
      setAside: codes.facultyOfficesHourIsLate,
      left: codes.facultyOfficesNightIsYoung,
    },
    {
      game: 'a campaign that played Return to The House Always Wins first',
      start: () =>
        startedInCampaign([
          {
            scenarioId: scenarioId('return-to-the-house-always-wins'),
            outcome: { kind: 'resolution', id: resolutionId('R1') },
          },
        ]),
      setAside: codes.facultyOfficesHourIsLate,
      left: codes.facultyOfficesNightIsYoung,
    },
  ])(
    'sets aside Faculty Offices $setAside in $game, leaving $left out of the game',
    ({ start, setAside, left }) => {
      const state = start();
      const aside = codesIn(state, { kind: 'setAside' });

      expect(aside).toContain(setAside);
      expect(Object.values(state.cards).map(({ code }) => code)).not.toContain(left);
    },
  );

  it('sets aside "Jazz" Mulligan, the Concoction, The Experiment, Professor Rice, the Dormitories and the Alchemy Labs', () => {
    expect(namesIn(ctx.cards, started(), { kind: 'setAside' }).sort()).toEqual([
      '"Jazz" Mulligan',
      'Alchemical Concoction',
      'Alchemy Labs',
      'Dormitories',
      'Faculty Offices',
      'Professor Warren Rice',
      'The Experiment',
    ]);
  });

  it('builds the encounter deck from Sorcery, The Beyond, Bishop’s Thralls, Whippoorwills, Ancient Evils, Locked Doors and Agents of Yog-Sothoth', () => {
    expect(namesIn(ctx.cards, started(), { kind: 'encounterDeck' }).sort()).toEqual([
      'Ancient Evils',
      'Ancient Evils',
      'Ancient Evils',
      'Arcane Barrier',
      'Arcane Barrier',
      'Beyond the Veil',
      'Beyond the Veil',
      'Beyond the Veil',
      'Eager for Death',
      'Eager for Death',
      'Light of Aforgomon',
      'Light of Aforgomon',
      'Locked Door',
      'Locked Door',
      'Offer of Power',
      'Offer of Power',
      'Pushed into the Beyond',
      'Pushed into the Beyond',
      'Terror from Beyond',
      'Terror from Beyond',
      'Thrall',
      'Thrall',
      'Thrall',
      'Visions of Futures Past',
      'Visions of Futures Past',
      'Visions of Futures Past',
      'Whippoorwill',
      'Whippoorwill',
      'Whippoorwill',
      'Wizard of Yog-Sothoth',
      'Yithian Observer',
      'Yithian Observer',
    ]);
  });
});

describe('Extracurricular Activity locked buildings', () => {
  it.each([
    { revealed: 'Student Union', by: codes.studentUnion, enters: codes.dormitories },
    { revealed: 'Science Building', by: codes.scienceBuilding, enters: codes.alchemyLabs },
    {
      revealed: 'Administration Building',
      by: codes.administrationBuilding,
      enters: codes.facultyOfficesNightIsYoung,
    },
  ])('puts $enters into play on the campus as the $revealed is revealed', ({ by, enters }) => {
    const initial = started();

    const after = stateAfter(ctx, initial, {
      type: 'RevealLocation',
      locationId: onlyCopyOf(initial, by),
    });

    expect(codesIn(after, { kind: 'location', mapId: UNIVERSITY })).toContain(enters);
    expect(codesIn(after, { kind: 'setAside' })).not.toContain(enters);
  });

  it('puts The Hour is Late into play as the Administration Building is revealed, once The House Always Wins was played', () => {
    const initial = startedInCampaign(afterTheHouseAlwaysWins);

    const after = stateAfter(ctx, initial, {
      type: 'RevealLocation',
      locationId: onlyCopyOf(initial, codes.administrationBuilding),
    });

    expect(codesIn(after, { kind: 'location', mapId: UNIVERSITY })).toContain(
      codes.facultyOfficesHourIsLate,
    );
  });
});

describe('Extracurricular Activity agendas', () => {
  it('goes on to agenda 2 as agenda 1 advances when this is the first scenario', () => {
    const after = stateAfter(ctx, started(), { type: 'Advance', deck: 'agenda' });

    expect(after.cards[after.agenda.current!]?.code).toBe(codes.deadOfNight);
  });

  it('puts the Dormitories into play and spawns The Experiment in the Science Building as agenda 2 advances', () => {
    const initial = started();

    const after = stateAfter(
      ctx,
      initial,
      { type: 'Advance', deck: 'agenda' },
      { type: 'Advance', deck: 'agenda' },
    );
    const experiment = after.cards[onlyCopyOf(after, codes.theExperiment)];

    expect(codesIn(after, { kind: 'location', mapId: UNIVERSITY })).toContain(codes.dormitories);
    expect(experiment?.zone).toEqual({
      kind: 'atLocation',
      locationId: onlyCopyOf(initial, codes.scienceBuilding),
    });
  });

  it('leaves The Experiment in the Alchemy Labs as agenda 2 advances after act 2 spawned it there', () => {
    const afterAct2 = stateAfter(
      ctx,
      started(),
      { type: 'Advance', deck: 'act' },
      { type: 'Advance', deck: 'act' },
    );

    const after = stateAfter(
      ctx,
      afterAct2,
      { type: 'Advance', deck: 'agenda' },
      { type: 'Advance', deck: 'agenda' },
    );

    expect(after.cards[onlyCopyOf(after, codes.theExperiment)]?.zone).toEqual({
      kind: 'atLocation',
      locationId: onlyCopyOf(after, codes.alchemyLabs),
    });
  });

  it('ends the game with Resolution 4 as agenda 3 advances', () => {
    const ended = stateAfter(
      ctx,
      started(),
      { type: 'Advance', deck: 'agenda' },
      { type: 'Advance', deck: 'agenda' },
      { type: 'Advance', deck: 'agenda' },
    );

    expect(ended.meta).toMatchObject({ ended: true, resolution: 'R4' });
  });
});

describe('Extracurricular Activity acts', () => {
  it('shuffles "Jazz" Mulligan into the encounter deck as act 1 advances', () => {
    const after = stateAfter(ctx, started(), { type: 'Advance', deck: 'act' });

    expect(codesIn(after, { kind: 'encounterDeck' })).toContain(codes.jazzMulligan);
  });

  it('puts the Alchemy Labs into play and spawns The Experiment there as act 2 advances at agenda 1', () => {
    const after = stateAfter(
      ctx,
      started(),
      { type: 'Advance', deck: 'act' },
      { type: 'Advance', deck: 'act' },
    );
    const labs = onlyCopyOf(after, codes.alchemyLabs);

    expect(codesIn(after, { kind: 'location', mapId: UNIVERSITY })).toContain(codes.alchemyLabs);
    expect(after.cards[onlyCopyOf(after, codes.theExperiment)]?.zone).toEqual({
      kind: 'atLocation',
      locationId: labs,
    });
  });

  it('puts no second Alchemy Labs into play as act 2 advances after the Science Building was revealed', () => {
    const initial = started();
    const revealed = stateAfter(ctx, initial, {
      type: 'RevealLocation',
      locationId: onlyCopyOf(initial, codes.scienceBuilding),
    });

    const after = stateAfter(
      ctx,
      revealed,
      { type: 'Advance', deck: 'act' },
      { type: 'Advance', deck: 'act' },
    );

    expect(
      codesIn(after, { kind: 'location', mapId: UNIVERSITY }).filter(
        (code) => code === codes.alchemyLabs,
      ),
    ).toEqual([codes.alchemyLabs]);
  });

  it('leaves The Experiment in the Science Building as act 2 advances at agenda 3', () => {
    const atAgenda3 = stateAfter(
      ctx,
      started(),
      { type: 'Advance', deck: 'agenda' },
      { type: 'Advance', deck: 'agenda' },
    );
    const science = onlyCopyOf(atAgenda3, codes.scienceBuilding);

    const after = stateAfter(
      ctx,
      atAgenda3,
      { type: 'Advance', deck: 'act' },
      { type: 'Advance', deck: 'act' },
    );

    expect(after.cards[onlyCopyOf(after, codes.theExperiment)]?.zone).toEqual({
      kind: 'atLocation',
      locationId: science,
    });
  });

  it('ends the game with Resolution 3 once The Experiment is defeated during act 3', () => {
    const atAct3 = stateAfter(
      ctx,
      started(),
      { type: 'Advance', deck: 'act' },
      { type: 'Advance', deck: 'act' },
    );

    const ended = stateAfter(ctx, atAct3, {
      type: 'DefeatEnemy',
      enemyId: onlyCopyOf(atAct3, codes.theExperiment),
    });

    expect(pendingIds(ended)).toEqual([]);
    expect(ended.meta).toMatchObject({ ended: true, resolution: 'R3' });
  });
});

describe('Extracurricular Activity resolutions', () => {
  const ended = (): GameState => {
    const state = started();
    return { ...state, meta: { ...state.meta, ended: true } };
  };

  /** The flags a proposal records, and the chaos tokens it adds. */
  function changesOf(outcome: ScenarioOutcome): string[] {
    return (
      campaign.proposeResolution(ctx, ended(), extracurricularActivityResolutions, outcome) ?? []
    ).flatMap((change) => {
      if (change.kind !== 'command') return [];
      const { command } = change;
      if (command.type === 'RecordStory') return [command.key];
      if (command.type === 'AddChaosToken') return [`+${command.token}`];
      return [];
    });
  }

  it.each<{ ending: string; outcome: ScenarioOutcome; changes: string[] }>([
    {
      ending: 'no resolution',
      outcome: { kind: 'noResolution' },
      changes: [story.warrenRiceKidnapped, story.failedToSaveTheStudents, '+tablet'],
    },
    {
      ending: 'Resolution 1, Professor Rice found',
      outcome: { kind: 'resolution', id: EXTRACURRICULAR_ACTIVITY_RESOLUTIONS.foundRice },
      changes: [story.rescuedWarrenRice, story.failedToSaveTheStudents, '+tablet'],
    },
    {
      ending: 'Resolution 2, the students rescued',
      outcome: { kind: 'resolution', id: EXTRACURRICULAR_ACTIVITY_RESOLUTIONS.rescuedStudents },
      changes: [story.warrenRiceKidnapped, story.studentsWereRescued],
    },
    {
      ending: 'Resolution 3, The Experiment defeated',
      outcome: { kind: 'resolution', id: EXTRACURRICULAR_ACTIVITY_RESOLUTIONS.defeatedExperiment },
      changes: [story.warrenRiceKidnapped, story.experimentWasDefeated],
    },
    {
      ending: 'Resolution 4, knocked out',
      outcome: { kind: 'resolution', id: EXTRACURRICULAR_ACTIVITY_RESOLUTIONS.knockedOut },
      changes: [
        story.unconsciousForSeveralHours,
        story.warrenRiceKidnapped,
        story.failedToSaveTheStudents,
        '+tablet',
      ],
    },
  ])('records $changes after $ending', ({ outcome, changes }) => {
    expect(changesOf(outcome)).toEqual(changes);
  });

  it.each([
    { ending: 'no resolution', outcome: { kind: 'noResolution' } as const, xp: 1 },
    {
      ending: 'Resolution 2',
      outcome: {
        kind: 'resolution',
        id: EXTRACURRICULAR_ACTIVITY_RESOLUTIONS.rescuedStudents,
      } as const,
      xp: 0,
    },
    {
      ending: 'Resolution 4',
      outcome: { kind: 'resolution', id: EXTRACURRICULAR_ACTIVITY_RESOLUTIONS.knockedOut } as const,
      xp: 1,
    },
  ])(
    'gives each investigator $xp experience beyond an empty victory display after $ending',
    ({ outcome, xp }) => {
      const proposal = campaign.proposeResolution(
        ctx,
        ended(),
        extracurricularActivityResolutions,
        outcome,
      );

      const awards = (proposal ?? []).flatMap((change) =>
        change.kind === 'command' && change.command.type === 'AwardXp'
          ? [change.command.amount]
          : [],
      );
      expect(awards).toEqual(xp === 0 ? [] : [xp, xp]);
    },
  );

  it('lets any one investigator add Professor Warren Rice to their deck after Resolution 1', () => {
    const proposal = campaign.proposeResolution(ctx, ended(), extracurricularActivityResolutions, {
      kind: 'resolution',
      id: EXTRACURRICULAR_ACTIVITY_RESOLUTIONS.foundRice,
    });

    const offered = (proposal ?? []).flatMap((change) =>
      change.kind === 'choice'
        ? change.options.flatMap((option) => (option.type === 'EarnCard' ? [option] : []))
        : [],
    );
    expect(offered).toEqual([
      { type: 'EarnCard', code: investigatorCode(tank), card: codes.professorWarrenRice },
      { type: 'EarnCard', code: investigatorCode(seeker), card: codes.professorWarrenRice },
    ]);
  });
});
