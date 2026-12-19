// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { codexEntry, investigatorId, trait } from '@arkham/engine';
import { initI18n } from '../i18n';
import { SkippedEffectLines } from './SkippedEffectLines';

describe('SkippedEffectLines', () => {
  const roland = investigatorId('roland');
  beforeAll(() => initI18n('en'));
  afterEach(cleanup);

  it('names the card, the skipped effect and the missing card, and asks to do it by hand', () => {
    render(
      <SkippedEffectLines
        skipped={[
          {
            kind: 'missingCard',
            card: 'The Barrier',
            effect: 'SpawnEnemy',
            missing: ['Ghoul Priest'],
          },
        ]}
      />,
    );

    expect(screen.getByRole('list').textContent).toContain(
      'The Barrier: spawning the enemy was skipped, as the game does not hold exactly one copy of Ghoul Priest. Please do it by hand.',
    );
  });

  it('falls back to a general text for an effect without its own', () => {
    render(
      <SkippedEffectLines
        skipped={[
          { kind: 'missingCard', card: 'The Barrier', effect: 'MoveTokens', missing: ['Parlor'] },
        ]}
      />,
    );

    expect(screen.getByRole('list').textContent).toContain('The Barrier: an effect was skipped');
  });

  it.each([
    {
      command: { type: 'DrawCards', investigatorId: roland, amount: 3 },
      text: 'Roland Banks: draw 3 cards. Please do it by hand.',
    },
    {
      command: {
        type: 'SearchDeck',
        investigatorId: roland,
        traits: [trait('Tome'), trait('Spell')],
        top: 6,
      },
      text: 'Roland Banks: search the top 6 cards of your deck for a card with the trait Tome or Spell, add it to your hand and shuffle your deck. Please do it by hand.',
    },
    {
      command: { type: 'DiscardFromHand', investigatorId: roland, amount: 4 },
      text: 'Roland Banks: choose and discard 4 cards from your hand. Please do it by hand.',
    },
    {
      command: { type: 'DiscardFromHand', investigatorId: roland, amount: 1, atRandom: true },
      text: 'Roland Banks: discard 1 card at random from your hand. Please do it by hand.',
    },
    {
      command: { type: 'DiscardAsset', investigatorId: roland },
      text: 'Roland Banks: choose and discard 1 asset you control. Please do it by hand.',
    },
    {
      command: { type: 'ReadCodexEntry', investigatorId: roland, entry: codexEntry(6) },
      text: 'Roland Banks: read codex entry 6 in the campaign guide. Please do it by hand.',
    },
    {
      command: { type: 'TakeRandomBasicWeakness', investigatorId: roland, trait: trait('Madness') },
      text: 'Roland Banks: search the collection for a random basic weakness with the trait Madness and add it to your hand. Please do it by hand.',
    },
  ] as const)('asks the players to do what the game left to them: $text', ({ command, text }) => {
    render(
      <SkippedEffectLines
        skipped={[{ kind: 'deferred', investigator: 'Roland Banks', command }]}
      />,
    );

    expect(screen.getByRole('list').textContent).toContain(text);
  });

  it('names the card that asked for the step', () => {
    render(
      <SkippedEffectLines
        skipped={[
          {
            kind: 'deferred',
            card: 'Your House',
            investigator: 'Roland Banks',
            command: { type: 'DrawCards', investigatorId: roland, amount: 1 },
          },
        ]}
      />,
    );

    expect(screen.getByRole('list').textContent).toContain(
      'Your House asks Roland Banks to draw 1 card. Please do it by hand.',
    );
  });
});
