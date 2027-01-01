import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { assertNever } from '@arkham/util';
import {
  isKeyColour,
  moveKey,
  sameKeyPlace,
  type BoardView,
  type Key,
  type KeyColour,
  type KeyPlace,
} from '@arkham/engine';
import { keyName } from '../tokens/keyName';
import { usePlay } from './PlayContext';
import { SplitAction, type ActionWay } from './SplitAction';

/**
 * The scenario's keys (MC8.12b, `BoardView.keys`) on the scenario page (`ScenarioDetails`), in a
 * section of their own under the chaos token rows: each key a ruled row with its token, its name
 * and where it is now (set aside, on a card, with the investigator who controls it or spent onto
 * the scenario reference card), and its own
 * Move to… pill, whose menu lists every other place it can go, each a `MoveKey` the players carry
 * out by hand, as a card's "place the [skull] key on …" or a correction asks. The heading and the
 * rows' rules keep a key from reading as one more token modifier, and the pill sits on the key it moves.
 * The set-aside keys have no other place on the screen, and the list lets the players see every
 * key at once, which For the Greater Good's act asks about ("if the investigators control the …
 * keys"). Taking and giving keys by the rules sit on the location's details. None in a scenario
 * without keys.
 */
export function ScenarioKeys({ board }: { board: BoardView }) {
  const { actions, busy } = usePlay();
  const { t } = useTranslation();
  if (board.keys.length === 0) return null;
  const placeName = (place: KeyPlace): string => {
    switch (place.kind) {
      case 'setAside':
        return t('keys.setAside');
      case 'card':
        return t('keys.on', { card: board.cardFace(place.cardId).name });
      case 'investigator':
        return t('keys.controlledBy', {
          investigator: board.investigator(place.investigatorId).name,
        });
      case 'spent':
        return t('keys.spent');
      default:
        return assertNever(place);
    }
  };
  return (
    <section aria-labelledby="scenario-keys-title">
      <h3 id="scenario-keys-title">{t('keys.title')}</h3>
      <ul>
        {board.keys.map(({ key, place, faceDown = false }) => (
          <li key={key} {...keyFaceAttribute(key, faceDown)}>
            <span aria-hidden="true" />
            <p>{keyName(key, t, faceDown)}</p>
            <p>{placeName(place)}</p>
            <SplitAction
              icon="move"
              caption={t('moveTo.caption')}
              waysName={t('keys.moveWays', { key: keyName(key, t, faceDown) })}
              ways={keyDestinations(
                board,
                key,
                place,
                t,
                (to) => void actions.perform(moveKey(key, to)),
              )}
              disabled={busy}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * What draws the key's medallion in its row (`scenario_face.css`): a chaos token used as a key by
 * its symbol, a coloured key by its colour, and one lying face down by the side every key shares,
 * so the row doesn't give its colour away.
 */
function keyFaceAttribute(
  key: Key,
  faceDown: boolean,
): { 'data-chaos-token': Key } | { 'data-key-colour': KeyColour | 'faceDown' } {
  if (faceDown) return { 'data-key-colour': 'faceDown' };
  return isKeyColour(key) ? { 'data-key-colour': key } : { 'data-chaos-token': key };
}

/**
 * The places `key`, now at `now`, can be moved to by hand: every one but where it is, set aside,
 * each location followed by the enemies and story assets at it, each active investigator, then,
 * for a coloured key, spent onto the scenario reference card (The Lair of Dagon).
 */
function keyDestinations(
  board: BoardView,
  key: Key,
  now: KeyPlace,
  t: TFunction,
  move: (to: KeyPlace) => void,
): ActionWay[] {
  const way = (to: KeyPlace, id: string, name: string): ActionWay[] =>
    sameKeyPlace(to, now) ? [] : [{ key: `${key}:${id}`, name, onPick: () => move(to) }];
  return [
    ...way({ kind: 'setAside' }, 'setAside', t('keys.toSetAside')),
    ...board.locations.flatMap(({ id, name }) => [
      ...way({ kind: 'card', cardId: id }, id, t('keys.toCard', { card: name })),
      ...board
        .enemiesAt(id)
        .flatMap((enemy) =>
          way({ kind: 'card', cardId: enemy.id }, enemy.id, t('keys.toCard', { card: enemy.name })),
        ),
      ...board
        .cardsIn({ kind: 'atLocation', locationId: id })
        .filter((card) => card.type === 'asset')
        .flatMap((asset) =>
          way({ kind: 'card', cardId: asset.id }, asset.id, t('keys.toCard', { card: asset.name })),
        ),
    ]),
    ...board.investigators
      .filter(({ status }) => status === 'active')
      .flatMap(({ id, name }) =>
        way(
          { kind: 'investigator', investigatorId: id },
          id,
          t('keys.toInvestigator', { investigator: name }),
        ),
      ),
    // Only the coloured keys of The Innsmouth Conspiracy and later are ever spent.
    ...(isKeyColour(key) ? way({ kind: 'spent' }, 'spent', t('keys.toSpent')) : []),
  ];
}
