import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { assertNever } from '@arkham/util';
import { moveKey, sameKeyPlace, type BoardView, type Key, type KeyPlace } from '@arkham/engine';
import { keyName } from '../tokens/keyName';
import { ActionGroup } from './ActionRow';
import { usePlay } from './PlayContext';
import { SplitAction, type ActionWay } from './SplitAction';

/**
 * The scenario's keys (MC8.12b, `BoardView.keys`) on the scenario page (`ScenarioDetails`), under
 * its chaos token rows and drawn like them: each key's token beside its name and where it is now,
 * set aside, on a card or with the investigator who controls it. The set-aside keys have no other
 * place on the screen, and the list lets the players see every key at once, which For the Greater
 * Good's act asks about ("if the investigators control the … keys"). None in a scenario without
 * keys.
 */
export function ScenarioKeys({ board }: { board: BoardView }) {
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
      default:
        return assertNever(place);
    }
  };
  return (
    <ul aria-label={t('keys.title')}>
      {board.keys.map(({ key, place }) => (
        <li key={key} data-chaos-token={key}>
          <span aria-hidden="true" />
          <p>{t('keys.row', { key: keyName(key, t), place: placeName(place) })}</p>
        </li>
      ))}
    </ul>
  );
}

/**
 * The Keys group of the scenario page's action row (MC8.12b): a Move to… pill per key whose menu
 * lists every other place it can go, set aside, on a location, an enemy or a story asset in play,
 * or to an active investigator, each a `MoveKey` the players carry out by hand, as a card's "place the [skull] key
 * on …" or a correction asks. Taking and giving keys by the rules sit on the location's details;
 * this is for everything else, such as a card's "place the [skull] key on …" the app doesn't carry out. None in a scenario without keys.
 */
export function KeyMoves({ board }: { board: BoardView }) {
  const { actions, busy } = usePlay();
  const { t } = useTranslation();
  if (board.keys.length === 0) return null;
  return (
    <ActionGroup title={t('keys.title')}>
      {board.keys.map(({ key, place }) => (
        <SplitAction
          key={key}
          icon="key"
          caption={t(`chaosToken.${key}`)}
          waysName={t('keys.moveWays', { key: keyName(key, t) })}
          ways={keyDestinations(
            board,
            key,
            place,
            t,
            (to) => void actions.perform(moveKey(key, to)),
          )}
          disabled={busy}
        />
      ))}
    </ActionGroup>
  );
}

/**
 * The places `key`, now at `now`, can be moved to by hand: every one but where it is, set aside,
 * each location followed by the enemies and story assets at it, then each active investigator.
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
  ];
}
