import { useId, useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  addChaosToken,
  CHAOS_TOKENS,
  isPoolToken,
  type BoardView,
  type ChaosBagChangeLasts,
  type ChangeChaosBag,
  type ChaosToken,
  releaseChaosToken,
  removeChaosToken,
  sealChaosToken,
  type SealChaosToken,
  type SealedToken,
  tokenCounts,
} from '@arkham/engine';
import { cycledIndex, keptWithin } from '@arkham/util';
import { ChaosTokenFace } from '../tokens/ChaosTokenFace';
import { ChaosBagDraw } from './ChaosBagDraw';
import { useDismiss } from './useDismiss';
import './chaos_bag.css';
import { usePlay } from './PlayContext';

/** How long a change to the bag can last, in the order the chaos bag offers them. */
const LASTS: readonly ChaosBagChangeLasts[] = ['scenario', 'campaign'];

/** The dialog's three views of the bag, its tabs in this order: pulling tokens first (MI.12). */
const VIEWS = ['draw', 'bag', 'sealed'] as const;
type BagView = (typeof VIEWS)[number];

/** One token in the tray: which kind it is, and which of the bag's tokens of that kind (from 0). */
interface TrayToken {
  token: ChaosToken;
  nth: number;
}

/**
 * The chaos bag in its own dialog (`ChaosBagButton`), with three tabs, so each view stays short:
 * - Draw, first as the most common use (MI.12): pulling tokens one by one (`ChaosBagDraw`),
 *   for a card that reveals tokens outside a skill test.
 * - In the bag: every token in it laid out one by one on the paper (`BoardView.chaosBag`, in
 *   `CHAOS_TOKENS` order by `tokenCounts`), as the players would tip it out on the table. A token
 *   is changed where it's shown (ME.30d): a tap opens the app's menu under it to seal it on an
 *   investigator (M6.1b) or remove it, a bless or curse token back to its pool. The row ends on a
 *   dashed token whose menu adds any kind (ME.29b), a bless or curse token from its pool (off
 *   while `BoardView.poolTokensLeft` is 0). In a campaign game the players pick whether an added
 *   or removed token counts for the scenario or for the rest of the campaign (which the
 *   resolution writes into the campaign log); a standalone game has only the scenario.
 * - Sealed: the tokens player cards sealed, each with the investigator holding it
 *   (`BoardView.sealedTokens`) and a Release button.
 * Each change to the bag is a performed step of its own (`SealChaosToken`, `ReleaseChaosToken`,
 * `ChangeChaosBag`), so Undo takes it back, and they wait while a step is queued (`usePlay().busy`).
 */
export function ChaosBag({ board }: { board: BoardView }) {
  const { actions, busy } = usePlay();
  const { t } = useTranslation();
  const tabsId = useId();
  const lastsId = useId();
  const [lasts, setLasts] = useState<ChaosBagChangeLasts>('scenario');
  const [adding, setAdding] = useState(false);
  const [view, setView] = useState<BagView>('draw');
  const [picked, setPicked] = useState<TrayToken>();
  const [pulled, setPulled] = useState<readonly ChaosToken[]>([]);
  const tray = tokenCounts(board.chaosBag).flatMap(({ token, count }) =>
    Array.from({ length: count }, (_, nth): TrayToken => ({ token, nth })),
  );
  const sealers = board.investigators.filter((investigator) => investigator.status === 'active');
  const changeLasts = board.inCampaign ? lasts : 'scenario';
  const closeMenus = () => {
    setPicked(undefined);
    setAdding(false);
  };
  const { ref, onKeyDown } = useDismiss<HTMLUListElement>(
    picked !== undefined || adding,
    closeMenus,
  );
  const change = (command: ChangeChaosBag | SealChaosToken) => {
    closeMenus();
    void actions.perform(command);
  };
  // A bless or curse token goes back to its pool for the scenario; the engine keeps it there.
  const removals = (token: ChaosToken): readonly ChaosBagChangeLasts[] =>
    isPoolToken(token) || !board.inCampaign ? ['scenario'] : LASTS;
  const removeLabel = (token: ChaosToken, duration: ChaosBagChangeLasts) => {
    if (isPoolToken(token)) return 'chaosBag.returnToPool';
    return board.inCampaign ? `chaosBag.removeFor.${duration}` : 'chaosBag.remove';
  };
  // A step taken elsewhere (Undo) can take the picked token out of the bag.
  const chosen = tray.find((each) => each.token === picked?.token && each.nth === picked.nth);
  const tabLabel: Record<BagView, string> = {
    bag: t('chaosBag.inBag', { count: board.chaosBag.length }),
    sealed: t('chaosBag.sealedCount', { count: board.sealedTokens.length }),
    draw: t('chaosBag.draw'),
  };
  const tabId = (each: BagView) => `${tabsId}-${each}`;
  const panelId = `${tabsId}-panel`;
  // The tabs pattern (WAI-ARIA), as the map's tabs: the row is one stop for Tab, the arrow keys
  // choose the view and move the focus with it, Home and End go to the first and last.
  const onTabKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const at = VIEWS.indexOf(view);
    const next: Record<string, number> = {
      ArrowRight: cycledIndex(at, 1, VIEWS.length),
      ArrowLeft: cycledIndex(at, -1, VIEWS.length),
      Home: 0,
      End: VIEWS.length - 1,
    };
    const index = next[event.key];
    const chosenView = index === undefined ? undefined : VIEWS[index];
    if (!chosenView) return;
    event.preventDefault();
    setView(chosenView);
    document.getElementById(tabId(chosenView))?.focus();
  };
  return (
    <section aria-label={t('chaosBag.title')} data-part="chaos-bag">
      <div role="tablist" aria-label={t('chaosBag.views')} onKeyDown={onTabKey}>
        {VIEWS.map((each) => (
          <button
            key={each}
            type="button"
            role="tab"
            id={tabId(each)}
            aria-selected={each === view}
            aria-controls={panelId}
            tabIndex={each === view ? 0 : -1}
            onClick={() => setView(each)}
          >
            {tabLabel[each]}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={panelId} aria-labelledby={tabId(view)}>
        {view === 'draw' && (
          <ChaosBagDraw
            board={board}
            pulled={keptWithin(pulled, board.chaosBag)}
            onPulled={setPulled}
          />
        )}
        {view === 'bag' && (
          <ul ref={ref} aria-label={t('chaosBag.contents')} data-part="tray" onKeyDown={onKeyDown}>
            {tray.map((each) => {
              const open = each === chosen;
              const name = t(`chaosToken.${each.token}`);
              return (
                <li key={`${each.token}-${each.nth}`}>
                  <button
                    type="button"
                    data-menu
                    aria-expanded={open}
                    disabled={busy}
                    onClick={() => {
                      setAdding(false);
                      setPicked(open ? undefined : each);
                    }}
                  >
                    <ChaosTokenFace token={each.token} />
                  </button>
                  {open && (
                    <ul aria-label={t('chaosBag.pickedActions', { token: name })}>
                      {sealers.map((investigator) => (
                        <li key={investigator.id}>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => change(sealChaosToken(each.token, investigator.id))}
                          >
                            {t('chaosBag.sealOn', { token: name, investigator: investigator.name })}
                          </button>
                        </li>
                      ))}
                      {removals(each.token).map((lasts) => (
                        <li key={lasts}>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => change(removeChaosToken(each.token, lasts))}
                          >
                            {t(removeLabel(each.token, lasts), { token: name })}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
            <li>
              <button
                type="button"
                data-icon="add"
                aria-label={t('chaosBag.add')}
                aria-expanded={adding}
                disabled={busy}
                onClick={() => {
                  setPicked(undefined);
                  setAdding(!adding);
                }}
              />
              {adding && (
                <section aria-label={t('chaosBag.add')}>
                  {board.inCampaign && <h3 id={lastsId}>{t('chaosBag.lasts.title')}</h3>}
                  {board.inCampaign && (
                    <ul aria-labelledby={lastsId}>
                      {LASTS.map((duration) => (
                        <li key={duration}>
                          <button
                            type="button"
                            aria-pressed={duration === lasts}
                            onClick={() => setLasts(duration)}
                          >
                            {t(`chaosBag.lasts.${duration}`)}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <ul aria-label={t('chaosBag.addWhich')} data-part="addable">
                    {CHAOS_TOKENS.map((token) => (
                      <li key={token}>
                        <button
                          type="button"
                          aria-label={t('chaosBag.addToken', { token: t(`chaosToken.${token}`) })}
                          disabled={
                            busy || (isPoolToken(token) && board.poolTokensLeft(token) === 0)
                          }
                          onClick={() =>
                            change(
                              addChaosToken(token, isPoolToken(token) ? 'scenario' : changeLasts),
                            )
                          }
                        >
                          <ChaosTokenFace token={token} />
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </li>
          </ul>
        )}
        {view === 'sealed' &&
          (board.sealedTokens.length === 0 ? (
            <p>{t('chaosBag.noneSealed')}</p>
          ) : (
            <ul aria-label={t('chaosBag.sealed')} data-part="sealed">
              {board.sealedTokens.map((sealed, index) => (
                <li key={index}>
                  <ChaosTokenFace token={sealed.token} />{' '}
                  {t('chaosBag.sealedOn', { holder: sealHolderName(board, sealed) })}{' '}
                  <button
                    type="button"
                    aria-label={t('chaosBag.releaseFrom', {
                      token: t(`chaosToken.${sealed.token}`),
                      holder: sealHolderName(board, sealed),
                    })}
                    disabled={busy}
                    onClick={() => void actions.perform(releaseChaosToken(sealed))}
                  >
                    {t('chaosBag.release')}
                  </button>
                </li>
              ))}
            </ul>
          ))}
      </div>
    </section>
  );
}

/** The name of what `sealed` is sealed on: its investigator, or the card in play holding it. */
function sealHolderName(board: BoardView, sealed: SealedToken): string {
  return 'cardId' in sealed
    ? board.cardFace(sealed.cardId).name
    : board.investigator(sealed.investigatorId).name;
}
