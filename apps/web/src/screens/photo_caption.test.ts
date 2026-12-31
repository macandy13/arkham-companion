import { beforeAll, describe, expect, it } from 'vitest';
import {
  atLocation,
  blankEnemy,
  blankLocation,
  instanceId,
  newGame,
  PlayTable,
  type InstanceId,
} from '@arkham/engine';
import i18n from 'i18next';
import { initI18n } from '../i18n';
import { photoCaption } from './photo_caption';

const study = instanceId('study');
const attic = instanceId('attic');
const ghoul = instanceId('ghoul');
const setAsideGhoul = instanceId('set_aside_ghoul');

describe('photoCaption', () => {
  beforeAll(async () => {
    await initI18n('en');
  });

  const { board } = PlayTable.start(
    newGame()
      .withLocation(study, blankLocation('study', { shroud: 2 }), { revealed: true, clues: 1 })
      .withLocation(attic, blankLocation('attic'))
      .withCard(ghoul, blankEnemy('ghoul'), atLocation(study)),
  );

  it.each<{ card: string; id: InstanceId; caption: string | undefined }>([
    { card: 'the revealed study', id: study, caption: 'shroud 2, 1 clue' },
    { card: 'the unrevealed attic', id: attic, caption: undefined },
    { card: 'a ghoul in the study', id: ghoul, caption: 'last seen: study' },
    { card: 'a ghoul not in play', id: setAsideGhoul, caption: undefined },
  ])('writes $caption under $card', ({ id, caption }) => {
    expect(photoCaption(i18n.t, board, { id })).toBe(caption);
  });
});
