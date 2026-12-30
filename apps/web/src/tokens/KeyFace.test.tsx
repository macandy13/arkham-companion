// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { Key } from '@arkham/engine';
import { initI18n } from '../i18n';
import { KeyFace } from './KeyFace';

describe('KeyFace', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  it.each<{ case: string; token: Key; faceDown: boolean; face: string }>([
    { case: 'the red key face up', token: 'red', faceDown: false, face: '[data-key-face="red"]' },
    {
      case: 'the red key face down',
      token: 'red',
      faceDown: true,
      face: '[data-key-face="faceDown"]',
    },
    {
      case: 'the skull token used as a key',
      token: 'skull',
      faceDown: false,
      face: '[data-chaos-face="skull"]',
    },
  ])('draws $case as $face', ({ token, faceDown, face }) => {
    const { container } = render(<KeyFace token={token} faceDown={faceDown} />);

    expect(container.querySelector(face)).not.toBeNull();
  });
});
