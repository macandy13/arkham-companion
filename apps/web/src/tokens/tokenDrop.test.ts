// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import {
  adjustStat,
  dealDamageTo,
  gainClues,
  instanceId,
  investigatorId,
  moveTokens,
  placeTokens,
  removeTokens,
  type TokenKind,
} from '@arkham/engine';
import type { PlayerEffect } from '../state/gameActions';
import { dropFromCard, dropFromPool, tokenTargetAt, type TokenTarget } from './tokenDrop';

const study = instanceId('study');
const ghoul = instanceId('ghoul');
const agenda = instanceId('agenda');
const alder = investigatorId('alder');

describe('dropFromPool', () => {
  it.each<{ kind: TokenKind; target: TokenTarget; effect: PlayerEffect | undefined }>([
    { kind: 'horror', target: { card: study }, effect: placeTokens(study, 'horror', 1) },
    { kind: 'doom', target: { card: agenda }, effect: placeTokens(agenda, 'doom', 1) },
    { kind: 'damage', target: { enemy: ghoul }, effect: dealDamageTo(ghoul, 1) },
    { kind: 'clue', target: { enemy: ghoul }, effect: placeTokens(ghoul, 'clue', 1) },
    { kind: 'damage', target: { investigator: alder }, effect: adjustStat('damage', 1, alder) },
    { kind: 'horror', target: { investigator: alder }, effect: adjustStat('horror', 1, alder) },
    {
      kind: 'resource',
      target: { investigator: alder },
      effect: adjustStat('resources', 1, alder),
    },
    { kind: 'clue', target: { investigator: alder }, effect: gainClues(1, alder) },
    {
      kind: 'doom',
      target: { investigator: alder },
      effect: adjustStat('doomOnPlayerCards', 1, alder),
    },
  ])('$kind dropped on $target plays $effect.type', ({ kind, target, effect }) => {
    expect(dropFromPool(kind, target)).toEqual(effect);
  });
});

describe('dropFromCard', () => {
  it.each<{ target: TokenTarget | 'pool'; effect: PlayerEffect | undefined }>([
    { target: 'pool', effect: removeTokens(study, 'doom', 1) },
    { target: { card: agenda }, effect: moveTokens('doom', 1, study, agenda) },
    { target: { enemy: ghoul }, effect: moveTokens('doom', 1, study, ghoul) },
    { target: { card: study }, effect: undefined },
    { target: { investigator: alder }, effect: undefined },
  ])('doom dragged off the study onto $target plays $effect.type', ({ target, effect }) => {
    expect(dropFromCard('doom', study, target)).toEqual(effect);
  });
});

// jsdom lays nothing out: the element under the pointer is the one a test names.
describe('tokenTargetAt', () => {
  afterEach(() => {
    Reflect.deleteProperty(document, 'elementFromPoint');
    document.body.innerHTML = '';
  });

  /** Alder's panel with lita_chantler in play and the ghoul engaged, both lying on it, and his pawn on the study's tile. */
  function alderPanel(): void {
    document.body.innerHTML = `
      <section data-investigator="alder">
        <h3>alder</h3>
        <ul>
          <li data-token-card="lita_chantler"><p>lita_chantler</p></li>
          <li data-enemy="ghoul"><p>ghoul</p></li>
        </ul>
      </section>
      <svg><g data-location="study"><g data-pawn="alder"><text>alder's pawn</text></g></g></svg>`;
  }

  it.each<{ under: string; target: TokenTarget }>([
    { under: 'lita_chantler', target: { card: instanceId('lita_chantler') } },
    { under: 'ghoul', target: { enemy: ghoul } },
    { under: 'alder', target: { investigator: alder } },
    { under: "alder's pawn", target: { investigator: alder } },
  ])('finds $target under the text "$under"', ({ under, target }) => {
    alderPanel();
    const element = [...document.querySelectorAll('p, h3, text')].find(
      (e) => e.textContent === under,
    );
    document.elementFromPoint = () => element ?? null;

    expect(tokenTargetAt({ x: 0, y: 0 })).toEqual(target);
  });
});
