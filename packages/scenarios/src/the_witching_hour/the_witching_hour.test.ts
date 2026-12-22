import { describe, expect, it } from 'vitest';
import {
  campaign,
  cardDbWith,
  cardStats,
  emptyState,
  execute,
  instanceId,
  resolutionId,
  scenario,
  zoneKey,
  type GameState,
  type ScenarioContext,
  type Zone,
} from '@arkham/engine';
import { investigatorSeats, runFrom, standardInvestigatorCards } from '@arkham/engine/test/utils';
import {
  CIRCLE_STORY,
  theWitchingHour,
  WITCHING_HOUR_RESOLUTIONS,
  WITCHING_HOUR_WOODS,
  witchingHourCards,
  witchingHourResolutions,
} from '../index';

const ctx: ScenarioContext = {
  cards: cardDbWith(witchingHourCards, standardInvestigatorCards),
  scenario: theWitchingHour,
};

/** A standalone game of The Witching Hour on standard with `players` (tank first, then seeker). */
function started(players = 2): GameState {
  const setup = scenario.compileSetup(ctx, {
    seed: 1,
    difficulty: 'standard',
    investigators: investigatorSeats(players),
  });
  return execute(ctx, emptyState(), setup).state;
}

/** Card names in `zone`, top first. */
function namesIn(state: GameState, zone: Zone): string[] {
  return (state.order[zoneKey(zone)] ?? []).map(
    (id) => cardStats(ctx.cards, state.cards[id]!.code).name,
  );
}

describe('The Witching Hour setup', () => {
  const woods = { kind: 'location', mapId: WITCHING_HOUR_WOODS } as const;

  it('deals 3 Witch-Haunted Woods in front of tank, the lead, and 2 in front of seeker', () => {
    const state = started();
    const inFrontOf = (investigator: string) =>
      (state.order[zoneKey(woods)] ?? []).filter(
        (id) => state.cards[id]?.inFrontOf === investigator,
      );

    expect(namesIn(state, woods)).toEqual(Array(5).fill('Witch-Haunted Woods'));
    expect(inFrontOf('tank')).toHaveLength(3);
    expect(inFrontOf('seeker')).toHaveLength(2);
  });

  it('starts each investigator at one of the Woods in front of them', () => {
    const state = started();

    for (const investigator of state.investigators) {
      const start = investigator.locationId && state.cards[investigator.locationId];
      expect(start).toMatchObject({ inFrontOf: investigator.id, faceUp: true });
    }
  });

  it('sets aside the six Arkham Woods, Anette Mason, the Witches’ Circle and both Agents sets', () => {
    expect(namesIn(started(), { kind: 'setAside' }).sort()).toEqual([
      'Anette Mason',
      'Arkham Woods',
      'Arkham Woods',
      'Arkham Woods',
      'Arkham Woods',
      'Arkham Woods',
      'Arkham Woods',
      'Daemonic Piping',
      'Daemonic Piping',
      'Daemonic Piping',
      'Goat Spawn',
      'Goat Spawn',
      'Goat Spawn',
      'Piper of Azathoth',
      'Relentless Dark Young',
      "Witches' Circle",
    ]);
  });

  it('builds the encounter deck of the coven, witchcraft, city of sins, Ancient Evils and Striking Fear', () => {
    const deck = namesIn(started(), { kind: 'encounterDeck' });

    expect(deck).toHaveLength(26);
    expect(deck).toContain('Coven Initiate');
    expect(deck).toContain('Centuries of Secrets');
    expect(deck).toContain('Rotting Remains');
    expect(deck).not.toContain('Anette Mason');
    expect(deck).not.toContain('Daemonic Piping');
  });
});

describe('The Witching Hour resolutions', () => {
  /** The game ended (on act 1 unless `onAct` names a later act's card). */
  const ended = (onAct?: string) =>
    runFrom(ctx, started(), [
      ...(onAct ? [{ type: 'Advance', deck: 'act', to: instanceId(onAct) } as const] : []),
      { type: 'EndScenario', resolution: resolutionId('R1') },
    ]).state;
  /** The story records a resolution writes, by key. */
  const recordsOf = (changes: ReturnType<typeof campaign.proposeResolution>) =>
    Object.fromEntries(
      (changes ?? []).flatMap((change) =>
        change.kind === 'command' && change.command.type === 'RecordStory'
          ? [[change.command.key, change.command.value]]
          : [],
      ),
    );

  it('breaks the spell and finds the flute and the ritual components when Anette Mason is defeated (R1)', () => {
    const changes = campaign.proposeResolution(ctx, ended(), witchingHourResolutions, {
      kind: 'resolution',
      id: WITCHING_HOUR_RESOLUTIONS.anetteDefeated,
    });

    expect(recordsOf(changes)).toEqual({
      [CIRCLE_STORY.witchesSpellWasBroken]: { kind: 'flag', value: true },
      [CIRCLE_STORY.mementosDiscovered]: {
        kind: 'list',
        entries: ['Mesmerizing Flute', 'Ritual Components'],
      },
    });
  });

  it.each([
    { act: 'act 1', onAct: undefined, mementos: undefined },
    {
      act: 'act 3, Paths into Twilight',
      onAct: '05055#1',
      mementos: { kind: 'list', entries: ['Mesmerizing Flute'] },
    },
  ])('casts the spell without a resolution on $act', ({ onAct, mementos }) => {
    const changes = campaign.proposeResolution(ctx, ended(onAct), witchingHourResolutions, {
      kind: 'noResolution',
    });

    expect(recordsOf(changes)).toEqual({
      [CIRCLE_STORY.witchesSpellWasBroken]: { kind: 'flag', value: false },
      ...(mementos && { [CIRCLE_STORY.mementosDiscovered]: mementos }),
    });
  });
});
