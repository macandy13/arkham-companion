import { describe, expect, it } from 'vitest';
import { campaign, interludeId, resolutionId, scenarioId } from '@arkham/engine';
import { CAMPAIGNS, SCENARIOS } from './registry';

describe('PlayableCampaign.guide', () => {
  const guided = CAMPAIGNS.flatMap(({ definition, guide }) =>
    guide ? definition.scenarios.map((id) => ({ campaign: definition.id, id, guide })) : [],
  );
  const resolutionsOf = (id: string) =>
    campaign.resolutionIds(
      SCENARIOS.find(({ definition }) => definition.id === id)?.definition.resolutions ?? {
        byId: {},
        none: [],
      },
    );

  it('covers The Forgotten Age', () => {
    expect(guided.map(({ campaign }) => campaign)).toContain('the-forgotten-age');
  });

  it.each(guided)('places every resolution of $id in its guide', ({ id, guide }) => {
    const passages = guide.scenarios[id];

    expect(Object.keys(passages?.resolutions ?? {})).toEqual(resolutionsOf(id));
  });

  it.each(guided)("sends $id's no resolution to one of its resolutions", ({ id, guide }) => {
    const none = guide.scenarios[id]?.noResolution;
    const sameAs = none && 'sameAs' in none ? [none.sameAs] : [];

    expect(resolutionsOf(id)).toEqual(expect.arrayContaining(sameAs));
  });

  it.each([
    ['threads-of-fate', 'R1'],
    ['the-depths-of-yoth', 'R1'],
    ['shattered-aeons', 'R4'],
  ])('sends %s without a resolution where the guide does: %s', (id, target) => {
    const guide = CAMPAIGNS.find(({ textKey }) => textKey === 'theForgottenAge')?.guide;

    expect(guide?.scenarios[scenarioId(id)]?.noResolution).toEqual({
      sameAs: resolutionId(target),
    });
  });
});

describe('CampaignGuide.interludes', () => {
  const guided = CAMPAIGNS.flatMap(({ definition, guide }) =>
    Object.keys(guide?.interludes ?? {}).map((id) => ({ campaign: definition, id })),
  );

  it.each(guided)(
    'places sections only for $id, an interlude of its campaign',
    ({ campaign, id }) => {
      expect(campaign.interludes?.map((interlude) => interlude.id)).toContain(id);
    },
  );

  it.each(guided)("ties $id's sections to its own steps, in their order", ({ campaign, id }) => {
    const steps = campaign.interludes?.find((interlude) => interlude.id === id)?.steps ?? [];
    const guide = CAMPAIGNS.find(({ definition }) => definition === campaign)?.guide;
    const sections = guide?.interludes?.[interludeId(id)] ?? [];
    const tied = sections.flatMap(({ step }) => (step === undefined ? [] : [step]));

    expect(tied.every((step) => step < steps.length)).toBe(true);
    expect(tied).toEqual([...tied].sort((a, b) => a - b));
  });

  it.each(guided)(
    "ties each section of $id that its steps' records pick to the step recording it",
    ({ campaign, id }) => {
      const guide = CAMPAIGNS.find(({ definition }) => definition === campaign)?.guide;
      const sections = guide?.interludes?.[interludeId(id)] ?? [];

      expect(sections.filter(({ recorded, step }) => recorded && step === undefined)).toEqual([]);
    },
  );
});
