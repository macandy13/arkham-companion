import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type BoardView, type ChaosToken, revealTokens, sealChaosToken } from '@arkham/engine';
import { withoutEach } from '@arkham/util';
import { ChaosTokenFace } from '../tokens/ChaosTokenFace';
import { usePlay } from './PlayContext';
import { useDismiss } from './useDismiss';

/**
 * The chaos bag's first view (MI.12): pulling tokens one by one, for a card that reveals tokens
 * outside a skill test. A token with a "?" stands for the next one in the bag: each tap on it
 * pulls one more of the tokens not pulled yet (`revealTokens` on the bag less `pulled`), laid out
 * on the paper in the order they came, the newest largest, the "?" at the end of their row. The "?" is the
 * view's only way to pull, so the paper needs no brass button for it. A tap on a pulled token opens the app's
 * menu under it: seal it on an investigator (a performed step, `SealChaosToken`, so Undo takes it
 * back) or put it back alone; Put them back ends the draw. Pulled tokens never leave the bag in
 * the game, so pulling is no step and Undo has nothing to take back.
 *
 * `ChaosBag` keeps `pulled`, so the pulls stay while the players look at the other tabs; it passes
 * only those still in the bag (`keptWithin`), as a step taken elsewhere (Undo, a token sealed or
 * removed in another tab) can take one out.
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
  const next = (
    <button
      type="button"
      data-part="next-token"
      aria-label={t('chaosBag.pull', { count: left.length })}
      disabled={left.length === 0}
      onClick={pull}
    >
      ?
    </button>
  );
  return (
    <>
      <div data-part="draw-row">
        {pulled.length > 0 && (
          <ol ref={ref} aria-label={t('chaosBag.pulled')} data-part="pulled" onKeyDown={onKeyDown}>
            {pulled.map((token, index) => {
              const open = index === picked;
              const name = t(`chaosToken.${token}`);
              const nth = t('chaosBag.pulledNth', { count: index + 1, ordinal: true });
              return (
                <li key={index}>
                  <button
                    type="button"
                    data-menu
                    aria-label={t('chaosBag.pulledToken', { token: name, nth })}
                    aria-expanded={open}
                    disabled={busy}
                    onClick={() => setPicked(open ? undefined : index)}
                  >
                    <ChaosTokenFace token={token} />
                    {nth}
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
        )}
        {next}
      </div>
      <p>{t(pulled.length === 0 ? 'chaosBag.pullHint' : 'chaosBag.pulledHint')}</p>
      {pulled.length > 0 && (
        <footer>
          <button type="button" onClick={() => change([])}>
            {t('chaosBag.putThemBack')}
          </button>
        </footer>
      )}
    </>
  );
}
