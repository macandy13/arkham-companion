import {
  cardCode,
  instanceId,
  type CardCode,
  type CardDb,
  type CardStats,
  type InstanceId,
} from '../../src/index';

/** The card with `code` in `db`, failing the test if the data has none. */
export function cardIn(db: CardDb, code: string): CardStats {
  const card = db.get(cardCode(code));
  if (!card) throw new Error(`no card ${code}`);
  return card;
}

/**
 * The instance id a scenario's setup gives the first copy of `code` (`<code>#1`), for naming a
 * card in a test before the game exists, as the ids describe the setup's cards.
 */
export function firstCopy(code: CardCode): InstanceId {
  return instanceId(`${code}#1`);
}
