// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { resolutionId, scenarioId } from '@arkham/engine';
import { initI18n } from '../i18n';
import { DEFAULT_SETTINGS, saveSettings } from '../settings/settings';
import type { SectionToRead } from './story_passages';

vi.mock('./guide_pdf', () => ({ loadGuidePages: vi.fn() }));
// Test files share their worker's modules (vitest.config.ts), so another file may have loaded the
// real guide reader already: importing afresh makes sure these get the mock.
vi.resetModules();
const { loadGuidePages } = await import('./guide_pdf');
const { SectionStory, StoryPassage } = await import('./StoryPassage');

const forgottenAgeGuide =
  'https://cdn.svc.asmodee.net/production-fantasyflightgames/uploads/2026/09/ahc73_campaign_guide_v2-compressed.pdf';
const untamedWilds = scenarioId('the-untamed-wilds');
const resolution2 = { kind: 'resolution', id: resolutionId('R2') } as const;

/** Page 6 of an invented guide: Resolution 2's heading, then two paragraphs of story and a step. */
const inventedPage6 = {
  page: 6,
  width: 612,
  items: [
    { text: 'Resolution 2:', x: 331, y: 700, width: 55, size: 9, font: 'X+Serif-Bold' },
    { text: 'The river was', x: 331, y: 685, width: 55, size: 9, font: 'X+Serif-Italic' },
    { text: 'rising', x: 391, y: 685, width: 25, size: 9, font: 'X+Serif-Regular' },
    { text: '.', x: 416, y: 685, width: 2, size: 9, font: 'X+Serif-Italic' },
    { text: 'We left at dawn.', x: 331, y: 670, width: 60, size: 9, font: 'X+Serif-Italic' },
    { text: 'Æ', x: 331, y: 655, width: 8, size: 11, font: 'X+Ornaments' },
  ],
};

describe('StoryPassage', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  beforeEach(() => {
    vi.mocked(loadGuidePages).mockReset();
    localStorage.clear();
  });
  afterEach(cleanup);

  it('names the passage while story text is off', () => {
    render(
      <StoryPassage
        scenarioId={untamedWilds}
        outcome={resolution2}
        fallback={<p>Read Resolution 2 aloud.</p>}
      />,
    );

    expect(screen.getByText('Read Resolution 2 aloud.')).toBeTruthy();
    expect(loadGuidePages).not.toHaveBeenCalled();
  });

  it('shows the passage cut out of the guide, with the guide and page as its source', async () => {
    saveSettings({ ...DEFAULT_SETTINGS, storyText: 'guide' });
    vi.mocked(loadGuidePages).mockResolvedValue([inventedPage6]);

    render(
      <StoryPassage
        scenarioId={untamedWilds}
        outcome={resolution2}
        fallback={<p>Read Resolution 2 aloud.</p>}
      />,
    );

    const quote = await screen.findByRole('blockquote');
    expect(quote.textContent).toBe('The river was rising.We left at dawn.');
    expect(screen.getByText('rising').tagName).toBe('EM');
    expect(
      screen.getByRole('link', { name: 'The Forgotten Age campaign guide, page 6.' }),
    ).toHaveProperty('href', `${forgottenAgeGuide}#page=6`);
    expect(loadGuidePages).toHaveBeenCalledWith(forgottenAgeGuide, 6);
    expect(screen.queryByText('Read Resolution 2 aloud.')).toBeNull();
  });

  it('names the passage and warns when the guide cannot be loaded', async () => {
    saveSettings({ ...DEFAULT_SETTINGS, storyText: 'guide' });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.mocked(loadGuidePages).mockRejectedValue(new TypeError('Failed to fetch'));

    render(
      <StoryPassage
        scenarioId={untamedWilds}
        outcome={resolution2}
        fallback={<p>Read Resolution 2 aloud.</p>}
      />,
    );

    await vi.waitFor(() =>
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('could not be loaded'),
        expect.any(TypeError),
      ),
    );
    expect(screen.getByText('Read Resolution 2 aloud.')).toBeTruthy();
  });

  it('names the passage of a campaign without a guide in the app, loading nothing', () => {
    saveSettings({ ...DEFAULT_SETTINGS, storyText: 'guide' });

    render(
      <StoryPassage
        scenarioId={scenarioId('the-gathering')}
        outcome={{ kind: 'resolution', id: resolutionId('R1') }}
        fallback={<p>Read Resolution 1 aloud.</p>}
      />,
    );

    expect(screen.getByText('Read Resolution 1 aloud.')).toBeTruthy();
    expect(loadGuidePages).not.toHaveBeenCalled();
  });
});

describe('SectionStory', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  beforeEach(() => {
    vi.mocked(loadGuidePages).mockReset();
    localStorage.clear();
  });
  afterEach(cleanup);

  /** Page 28 of an invented guide with two of Those Held Captive's sections. */
  const inventedPage28 = {
    page: 28,
    width: 612,
    items: [
      { text: 'Forever Lost:', x: 70, y: 700, width: 55, size: 9, font: 'X+Serif-Bold' },
      { text: 'He was gone.', x: 130, y: 700, width: 50, size: 9, font: 'X+Serif-Italic' },
      { text: 'The Way Is Shut:', x: 70, y: 670, width: 70, size: 9, font: 'X+Serif-Bold' },
      { text: 'The gate held.', x: 145, y: 670, width: 60, size: 9, font: 'X+Serif-Italic' },
    ],
  };
  const section = (heading: string, open: boolean): SectionToRead => ({
    found: {
      pdf: forgottenAgeGuide,
      passage: { page: 28, heading },
      campaignTextKey: 'theForgottenAge',
    },
    open,
  });

  it.each([
    { heading: 'The Way Is Shut', open: true, story: 'The gate held.' },
    { heading: 'Forever Lost', open: false, story: 'He was gone.' },
  ])(
    'shows $heading under its heading, open: $open, with the guide and page as its source',
    async ({ heading, open, story }) => {
      saveSettings({ ...DEFAULT_SETTINGS, storyText: 'guide' });
      vi.mocked(loadGuidePages).mockResolvedValue([inventedPage28]);

      render(<SectionStory section={section(heading, open)} fallback={<p>Read it aloud.</p>} />);

      const details = (await screen.findByText(heading)).closest('details');
      expect(details?.open).toBe(open);
      expect(details?.querySelector('blockquote')?.textContent).toBe(story);
      expect(
        screen.getByRole('link', { name: 'The Forgotten Age campaign guide, page 28.' }),
      ).toBeTruthy();
    },
  );

  it('names the section when the guide has no story under its heading', async () => {
    saveSettings({ ...DEFAULT_SETTINGS, storyText: 'guide' });
    vi.mocked(loadGuidePages).mockResolvedValue([inventedPage28]);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    render(
      <SectionStory section={section('Low on Rations', false)} fallback={<p>Read it aloud.</p>} />,
    );

    await vi.waitFor(() => expect(warn).toHaveBeenCalled());
    expect(screen.getByText('Read it aloud.')).toBeTruthy();
    warn.mockRestore();
  });

  it('names the section while story text is off', () => {
    render(
      <SectionStory section={section('The Way Is Shut', true)} fallback={<p>Read it aloud.</p>} />,
    );

    expect(screen.getByText('Read it aloud.')).toBeTruthy();
    expect(loadGuidePages).not.toHaveBeenCalled();
  });
});
