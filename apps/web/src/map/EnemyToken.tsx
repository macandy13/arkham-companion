import { useTranslation } from 'react-i18next';
import type { EnemyView, InvestigatorView, MapEnemyView, InstanceId } from '@arkham/engine';
import { ENEMY_AVATAR, PORTRAIT_SCAN } from '../catalog/cardArt';
import { RisingDelta } from '../catalog/cardFace';
import { type CountChange, useCountChange } from '../screens/countChange';
import { heldTokens, type GameTokenKind } from '../tokens/GameToken';
import { SvgGameToken } from '../tokens/SvgGameToken';
import {
  BADGE_COUNT_RADIUS,
  BADGE_GRIP_RADIUS,
  BADGE_RADIUS,
  CONTENT,
  EXHAUSTED_BADGE_RADIUS,
  damageBadgeCentre,
  doomBadgeCentre,
  exhaustedBadgeCentre,
  otherBadgeCentre,
  type Point,
} from './mapLayout';
import { dragAttributes, type DragHandlers } from './usePieceDrag';
import { TokenPicture } from './TokenPicture';

/**
 * An enemy as a round token with its initial, its figure from its card's picture over it once
 * loaded (`TokenPicture`), centred on `centre`, like an investigator's pawn but
 * ringed in the doom colour (`data-enemy`). An `engaged` enemy stands faded right after the pawn
 * of the investigator it is engaged with (`data-engaged`), since the threat area shows it in full.
 * A red badge on its rim shows its damage and one across from it its doom, each pulsing with the
 * change (`RisingDelta`), a badge in a free corner each other token a card placed on it (clues on
 * a Fanatic: `otherTokens`, MH.1a), and an exhausted enemy's initial lies on its side, like
 * the exhausted card turned sideways (`data-exhausted`), with a turn badge just above its rim
 * (`ExhaustedBadge`), since a figure on its side is hard to tell from one standing. Its accessible name says the same, with
 * whom of `investigators` it is engaged with. With `drag` it can be dragged; a `ghost` is the copy
 * that follows the pointer. With `tokenDrag` a token can be dragged off its doom badge or a badge
 * of another kind instead (MH.1d), and with `damageDrag` a damage off its damage badge. Its id
 * (`data-enemy`) lets a token dropped on it from elsewhere find it (`tokenTargetAt`).
 */
export function EnemyToken({
  enemy,
  investigators,
  centre,
  engaged = false,
  drag,
  tokenDrag,
  damageDrag,
  ghost = false,
}: {
  enemy: MapEnemyView;
  investigators: readonly InvestigatorView[];
  centre: Point;
  engaged?: boolean;
  drag?: DragHandlers;
  tokenDrag?: (kind: GameTokenKind) => DragHandlers | undefined;
  damageDrag?: DragHandlers | undefined;
  ghost?: boolean;
}) {
  const { t } = useTranslation();
  const engagedWith = investigators.find(({ id }) => id === enemy.engagedWith)?.name;
  const states = [
    ...(engagedWith ? [t('map.engagedWith', { investigator: engagedWith })] : []),
    ...enemyConditions(enemy, t),
  ];
  const damageChange = useCountChange(enemy.damage ?? 0);
  const doomChange = useCountChange(enemy.doom ?? 0);
  return (
    <>
      <g
        data-enemy={enemy.id}
        data-engaged={engaged || undefined}
        data-exhausted={enemy.exhausted || undefined}
        {...dragAttributes({
          name: [enemy.name, ...states].join(', '),
          kind: 'enemy',
          drag,
          ghost,
        })}
      >
        <circle cx={centre.x} cy={centre.y} r={CONTENT.pawnRadius} />
        <text x={centre.x} y={centre.y}>
          {enemy.name.charAt(0)}
        </text>
        <TokenPicture
          image={enemy.image}
          area={ENEMY_AVATAR}
          scan={PORTRAIT_SCAN}
          centre={centre}
          radius={CONTENT.pawnRadius}
        />
      </g>
      {/*
        The badges lie beside the token rather than in it, so a press on one reaches the tile under
        it as any other piece's does (the tile tells a tap from a drag by it) without moving the
        enemy too.
      */}
      {enemy.damage ? (
        <Badge
          kind="damage"
          value={enemy.damage}
          change={damageChange}
          centre={damageBadgeCentre(centre)}
          drag={damageDrag}
          beside={{ enemy: enemy.id, engaged, ghost }}
        />
      ) : null}
      {enemy.doom ? (
        <Badge
          kind="doom"
          value={enemy.doom}
          change={doomChange}
          centre={doomBadgeCentre(centre)}
          drag={tokenDrag?.('doom')}
          beside={{ enemy: enemy.id, engaged, ghost }}
        />
      ) : null}
      {heldTokens(enemy.otherTokens).map(([kind, count], i) => (
        <Badge
          key={kind}
          kind={kind}
          value={count}
          change={undefined}
          centre={otherBadgeCentre(centre, i)}
          drag={tokenDrag?.(kind)}
          beside={{ enemy: enemy.id, engaged, ghost }}
        />
      ))}
      {enemy.exhausted && (
        <ExhaustedBadge
          centre={exhaustedBadgeCentre(centre)}
          beside={{ enemy: enemy.id, engaged, ghost }}
        />
      )}
    </>
  );
}

/**
 * The brass badge with a turning arrow just above an exhausted enemy's rim
 * (`data-part="exhausted"`), centred on `centre`. Hidden from assistive technology: the token's
 * accessible name says it is exhausted. It fades with the token (`data-engaged`, `data-ghost`)
 * and lets presses through to the badges and token under it.
 */
function ExhaustedBadge({
  centre: { x, y },
  beside,
}: {
  centre: Point;
  beside: { enemy: InstanceId; engaged: boolean; ghost: boolean };
}) {
  const arc = EXHAUSTED_BADGE_RADIUS * 0.55;
  const head = EXHAUSTED_BADGE_RADIUS * 0.4;
  const start = { x: x - arc * Math.SQRT1_2, y: y + arc * Math.SQRT1_2 };
  const end = { x: x + arc, y };
  return (
    <g
      aria-hidden="true"
      data-part="exhausted"
      data-badge-of={beside.enemy}
      data-engaged={beside.engaged || undefined}
      data-ghost={beside.ghost || undefined}
    >
      <circle cx={x} cy={y} r={EXHAUSTED_BADGE_RADIUS} />
      <path d={`M ${start.x} ${start.y} A ${arc} ${arc} 0 1 1 ${end.x} ${end.y}`} />
      <polygon
        points={`${end.x - head},${end.y} ${end.x + head},${end.y} ${end.x},${end.y + head * 1.2}`}
      />
    </g>
  );
}

/**
 * A count on a piece's rim (`data-marker` with its `kind`) centred on `centre`, pulsing with its
 * `change`. With `drag` a token can be dragged off it (`data-drag`), around a grip a finger
 * catches. Hidden from assistive technology: the piece's accessible name says the count. A badge
 * drawn `beside` an enemy's token rather than in it carries the enemy's id (`data-badge-of`, for
 * `tokenTargetAt`) and fades with the token (`data-engaged`, `data-ghost`).
 */
function Badge({
  kind,
  value,
  change,
  centre: { x, y },
  drag,
  beside,
}: {
  kind: GameTokenKind;
  value: number;
  change: CountChange | undefined;
  centre: Point;
  drag?: DragHandlers | undefined;
  beside?: { enemy: InstanceId; engaged: boolean; ghost: boolean };
}) {
  return (
    <g
      key={change?.key}
      aria-hidden="true"
      data-marker={kind}
      data-changed={change && ''}
      {...(drag && { 'data-drag': kind, ...drag })}
      {...(beside && {
        'data-badge-of': beside.enemy,
        'data-engaged': beside.engaged || undefined,
        'data-ghost': beside.ghost || undefined,
      })}
    >
      {drag && <circle data-part="grip" cx={x} cy={y} r={BADGE_GRIP_RADIUS} />}
      <SvgGameToken
        kind={kind}
        centre={{ x, y }}
        radius={BADGE_RADIUS}
        count={value}
        countRadius={BADGE_COUNT_RADIUS}
      />
      <RisingDelta change={change} x={x} y={y - BADGE_RADIUS} />
    </g>
  );
}

/**
 * What an enemy token's accessible name says about the enemy besides where it is: its damage, its
 * doom, the other tokens on it and whether it is exhausted. Shared by the map's tokens and the threat area's, so both read alike.
 */
export function enemyConditions(
  enemy: EnemyView,
  t: ReturnType<typeof useTranslation>['t'],
): string[] {
  return [
    ...(enemy.damage ? [t('map.damage', { count: enemy.damage })] : []),
    ...(enemy.doom ? [t('map.doom', { count: enemy.doom })] : []),
    ...heldTokens(enemy.otherTokens).map(([kind, count]) => t(`tokens.${kind}.count`, { count })),
    ...(enemy.exhausted ? [t('map.exhausted')] : []),
  ];
}
