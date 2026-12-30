import { isKeyColour, type Key } from '@arkham/engine';
import { ChaosTokenFace } from './ChaosTokenFace';
import './keys.css';

/**
 * A key token as it lies on the table (Rules Reference, "Keys (token)"): a chaos token used as a
 * key (For the Greater Good) draws as that token (`ChaosTokenFace`); a coloured key (The Innsmouth
 * Conspiracy) as a disc in its colour with a key on it, and one lying face down as the universal
 * key side, the same for all seven, so its colour stays hidden (`keys.css`). Carries no name: the
 * element it is drawn in says what it is (`keyName`). The stylesheet where it is used sets its size
 * (`--chaos-token-size`).
 */
export function KeyFace({ token, faceDown = false }: { token: Key; faceDown?: boolean }) {
  if (faceDown) return <span data-key-face="faceDown" />;
  if (isKeyColour(token)) return <span data-key-face={token} />;
  return <ChaosTokenFace token={token} named={false} />;
}
