// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import type { CardTexts } from '@arkham/carddata';
import {
  blankEnemy,
  blankLocation,
  blankTreachery,
  instanceId,
  newGame,
  PlayTable,
  type CardCode,
} from '@arkham/engine';
import { EMPTY_TABLE_PROFILE } from '@arkham/carddata';
import { TableProfileContext, useTableProfile, useTableProfileOf } from './table_profile';

afterEach(cleanup);

describe('useTableProfileOf', () => {
  /** The catalog's texts: each card searches for something of its own. */
  const texts: Readonly<Record<string, CardTexts>> = {
    study: { text: 'Search the encounter deck for a [[Ghoul]] enemy and spawn it here.' },
    summoning_ritual: { text: 'Search the encounter deck for Ghoul Priest.' },
    whispering_cultist: { text: 'Search the encounter deck for a [[Cultist]] enemy.' },
  };
  const lookup = (code: CardCode) => texts[code];

  it("reads the search targets from the texts of the game's cards, in play and in the deck", () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(instanceId('study'), blankLocation('study'))
        .withCard(instanceId('cultist'), blankEnemy('whispering_cultist'), {
          kind: 'encounterDeck',
        })
        .withCard(instanceId('ritual'), blankTreachery('summoning_ritual'), {
          kind: 'encounterDeck',
        }),
    );

    const { result } = renderHook(() => useTableProfileOf(table.board, lookup));

    expect(result.current.searches).toEqual([
      { kind: 'trait', trait: 'Ghoul', type: 'enemy' },
      { kind: 'trait', trait: 'Cultist', type: 'enemy' },
      { kind: 'name', name: 'Ghoul Priest' },
    ]);
  });

  it('asks for nothing before the game has a board', () => {
    const { result } = renderHook(() => useTableProfileOf(undefined, lookup));

    expect(result.current.searches).toEqual([]);
  });
});

describe('useTableProfile', () => {
  it('gives the profile the play screen provides', () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <TableProfileContext value={{ ...EMPTY_TABLE_PROFILE, searches: [{ kind: 'nonElite' }] }}>
        {children}
      </TableProfileContext>
    );

    const { result } = renderHook(() => useTableProfile(), { wrapper });

    expect(result.current.searches).toEqual([{ kind: 'nonElite' }]);
  });

  it('asks for nothing without a provider', () => {
    const { result } = renderHook(() => useTableProfile());

    expect(result.current.searches).toEqual([]);
  });
});
