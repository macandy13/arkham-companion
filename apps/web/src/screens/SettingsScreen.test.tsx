// @vitest-environment jsdom
import type { PackDef } from '@arkham/carddata';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { i18next, initI18n } from '../i18n';
import { loadSettings, saveSettings, DEFAULT_SETTINGS } from '../settings/settings';
import { collectionCampaigns } from '../scenarios/scenarioCatalog';
import { SettingsScreen } from './SettingsScreen';

const packs: PackDef[] = [
  { code: 'core', name: 'Core Set', position: 1, cyclePosition: 1, chapter: 1 },
  { code: 'rcore', name: 'Revised Core Set', position: 2, cyclePosition: 1, chapter: 1 },
  { code: 'dwl', name: 'The Dunwich Legacy', position: 1, cyclePosition: 2, chapter: 1 },
];

/** Settings at its route, with the packs above for the collection's line. */
function renderSettings() {
  render(
    <MemoryRouter initialEntries={['/settings']}>
      <SettingsScreen packs={packs} />
    </MemoryRouter>,
  );
}

describe('SettingsScreen', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  beforeEach(() => localStorage.clear());
  afterEach(async () => {
    cleanup();
    await i18next.changeLanguage('en');
  });

  it.each([
    { owned: [], boxes: 'Nothing ticked yet' },
    { owned: ['core', 'rcore'], boxes: 'Core Set, Revised Core Set' },
  ])('writes the owned boxes $owned on the line that opens the collection', ({ owned, boxes }) => {
    saveSettings({ ...DEFAULT_SETTINGS, ownedPacks: owned });
    renderSettings();

    const collection = screen.getByRole('link', { name: new RegExp(boxes) });
    expect(collection.getAttribute('href')).toBe('/settings/collection');
  });

  it('counts the campaigns of the app whose boxes are owned', () => {
    saveSettings({ ...DEFAULT_SETTINGS, ownedPacks: ['core'] });
    renderSettings();

    // Out of every campaign the collection lists, so the count grows as campaigns are added; a
    // Return to version counts with its campaign.
    expect(
      screen.getByText(`1 of ${collectionCampaigns.length} campaign`, { exact: false }),
    ).toBeTruthy();
  });

  it('saves the card language', () => {
    renderSettings();

    fireEvent.change(screen.getByRole('combobox', { name: 'Card language' }), {
      target: { value: 'fr' },
    });

    expect(loadSettings().cardLanguage).toBe('fr');
  });

  it('switches the UI language', () => {
    renderSettings();

    fireEvent.change(screen.getByRole('combobox', { name: 'App language' }), {
      target: { value: 'de' },
    });

    expect(i18next.language).toBe('de');
    expect(loadSettings().uiLanguage).toBe('de');
  });

  it('lays the light colours with the parchment table', () => {
    renderSettings();

    fireEvent.click(screen.getByRole('radio', { name: 'Parchment' }));

    expect(document.documentElement.dataset.theme).toBe('light');
    expect(loadSettings().tableSkin).toBe('parchment');
  });

  it('applies and saves the table skin', () => {
    renderSettings();

    fireEvent.click(screen.getByRole('radio', { name: 'The Stars Are Right' }));

    expect(document.documentElement.dataset.skin).toBe('stars');
    expect(loadSettings().tableSkin).toBe('stars');
  });

  it('applies and saves the token set', () => {
    renderSettings();

    fireEvent.click(screen.getByRole('radio', { name: 'Cardboard' }));

    expect(document.documentElement.dataset.tokenSet).toBe('cardboard');
    expect(loadSettings().tokenSet).toBe('cardboard');
  });

  it('applies and saves the card theme', () => {
    renderSettings();

    fireEvent.change(screen.getByRole('combobox', { name: 'Card style' }), {
      target: { value: 'pictures' },
    });

    expect(document.documentElement.dataset.cardTheme).toBe('pictures');
    expect(loadSettings().cardTheme).toBe('pictures');
  });

  it('applies and saves the enemy token face', () => {
    renderSettings();

    fireEvent.change(screen.getByRole('combobox', { name: 'Enemy tokens' }), {
      target: { value: 'initials' },
    });

    expect(document.documentElement.dataset.enemyTokens).toBe('initials');
    expect(loadSettings().enemyTokens).toBe('initials');
  });

  it('lets the players draw the chaos tokens from their own bag, which the app draws by default', () => {
    renderSettings();
    const draw = screen.getByRole('group', { name: 'Who draws the tokens' });
    expect(within(draw).getByRole('radio', { name: 'The app' })).toHaveProperty('checked', true);

    fireEvent.click(within(draw).getByRole('radio', { name: 'Our own bag' }));

    expect(document.documentElement.dataset.chaosDraw).toBe('table');
    expect(loadSettings().chaosDraw).toBe('table');
  });

  it('tells every change by default and saves a lighter level for the next games', () => {
    renderSettings();
    const reliance = screen.getByRole('group', { name: 'What the app tells you' });
    expect(within(reliance).getByRole('radio', { name: 'Every change it makes' })).toHaveProperty(
      'checked',
      true,
    );

    fireEvent.click(within(reliance).getByRole('radio', { name: 'Only what you do by hand' }));

    expect(loadSettings().reliance).toBe('auto');
  });

  it('keeps the screen on by default and saves letting it dim', () => {
    renderSettings();
    const idle = screen.getByRole('group', { name: 'When nobody touches it' });
    expect(within(idle).getByRole('radio', { name: 'Stays on' })).toHaveProperty('checked', true);

    fireEvent.click(within(idle).getByRole('radio', { name: 'Dims as the device sets' }));

    expect(loadSettings().screen).toBe('deviceTimeout');
  });

  it('shows what only informs as notifications by default and saves showing it as pages', () => {
    renderSettings();
    const shown = screen.getByRole('group', {
      name: 'What the game did, moves and refused actions',
    });
    expect(within(shown).getByRole('radio', { name: 'Show as notification' })).toHaveProperty(
      'checked',
      true,
    );

    fireEvent.click(within(shown).getByRole('radio', { name: 'Show as page' }));

    expect(loadSettings().changesShown).toBe('page');
  });

  it('lets the map pick where the investigators stand by default and saves keeping them on the right', () => {
    renderSettings();
    const place = screen.getByRole('group', { name: 'Investigators' });
    expect(within(place).getByRole('radio', { name: 'Where the map leaves room' })).toHaveProperty(
      'checked',
      true,
    );

    fireEvent.click(within(place).getByRole('radio', { name: 'On the right' }));

    expect(loadSettings().investigatorPlace).toBe('side');
  });
});
