import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type BoardView, type ChaosToken, revealTokens, sealChaosToken } from '@arkham/engine';
import { withoutEach } from '@arkham/util';
import { ChaosTokenFace } from '../tokens/ChaosTokenFace';
import { BagDrawing } from './BagDrawing';
import { usePlay } from './PlayContext';
import { useDismiss } from './useDismiss';

/**
 * The chaos bag's first view (MI.12): pulling tokens one by one, for a card that reveals tokens
 * outside a skill test. Before any pull it shows the bag to tap and a brass Pull a token; each tap
 * pulls one more of the tokens not pulled yet (`revealTokens` on the bag less `pulled`), laid out
 * on the paper in the order they came, the newest largest. A tap on a pulled token opens the app's
 * menu under it: seal it on an investigator (a performed step, `SealChaosToken`, so Undo takes it
 * back) or put it back alone; Put them back ends the draw. Pulled tokens never leave the bag in
 * the game, so pulling is no step and Undo has nothing to take back.
 *
 * `ChaosBag` keeps `pulled`, so the pulls stay while the players look at the other tabs; it passes
 * only those still in the bag (`stillInBag`), as a step taken elsewhere can take one out.
 */
export function ChaosBagDraw({
  board,
  pulled,
  onPulled,
}: {
  board: BoardView;
  pulled: readonly ChaosToken[];
  onPulled: (pulled: readonly ChaosToken[]) => void;
}) {
  const { actions, busy } = usePlay();
  const { t } = useTranslation();
  const [picked, setPicked] = useState<number>();
  const { ref, onKeyDown } = useDismiss<HTMLOListElement>(picked !== undefined, () =>
    setPicked(undefined),
  );
  const left = withoutEach(board.chaosBag, pulled);
  const sealers = board.investigators.filter((investigator) => investigator.status === 'active');
  const change = (next: readonly ChaosToken[]) => {
    setPicked(undefined);
    onPulled(next);
  };
  const pull = () => change([...pulled, ...revealTokens(left, 1, Math.random)]);
  const without = (index: number) => pulled.filter((_, at) => at !== index);
  return (
    <>
      {pulled.length === 0 ? (
        <>
          <button
            type="button"
            data-part="bag"
            aria-label={t('chaosBag.pullFromBag', { count: left.length })}
            disabled={left.length === 0}
            onClick={pull}
          >
            <BagDrawing />
          </button>
          <p>{t('chaosBag.pullHint')}</p>
        </>
      ) : (
        <>
          <ol ref={ref} aria-label={t('chaosBag.pulled')} data-part="pulled" onKeyDown={onKeyDown}>
            {pulled.map((token, index) => {
              const open = index === picked;
              const name = t(`chaosToken.${token}`);
              return (
                <li key={index}>
                  <button
                    type="button"
                    data-menu
                    aria-expanded={open}
                    disabled={busy}
                    onClick={() => setPicked(open ? undefined : index)}
                  >
                    <ChaosTokenFace token={token} />
                    {t('chaosBag.pulledNth', { count: index + 1, ordinal: true })}
                  </button>
                  {open && (
                    <ul aria-label={t('chaosBag.pulledActions', { token: name })}>
                      {sealers.map((investigator) => (
                        <li key={investigator.id}>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              change(without(index));
                              void actions.perform(sealChaosToken(token, investigator.id));
                            }}
                          >
                            {t('chaosBag.sealOn', { token: name, investigator: investigator.name })}
                          </button>
                        </li>
                      ))}
                      <li>
                        <button type="button" onClick={() => change(without(index))}>
                          {t('chaosBag.putItBack', { token: name })}
                        </button>
                      </li>
                    </ul>
                  )}
                </li>
              );
            })}
          </ol>
          <p>{t('chaosBag.pulledHint')}</p>
        </>
      )}
      <footer>
        {pulled.length > 0 && (
          <button type="button" onClick={() => change([])}>
            {t('chaosBag.putThemBack')}
          </button>
        )}
        <button type="button" data-primary disabled={left.length === 0} onClick={pull}>
          {t(pulled.length === 0 ? 'chaosBag.pull' : 'chaosBag.pullAnother')}
        </button>
      </footer>
    </>
  );
}

/**
 * The pulled tokens still in the bag, in the order they were pulled: a step taken while they lie
 * out (Undo, a token sealed or removed in another tab) can take one out of the bag, and a pulled
 * token must be one the bag holds.
 */
export function stillInBag(
  bag: readonly ChaosToken[],
  pulled: readonly ChaosToken[],
): ChaosToken[] {
  const kept: ChaosToken[] = [];
  for (const token of pulled) {
    if (withoutEach(bag, kept).includes(token)) kept.push(token);
  }
  return kept;
}
