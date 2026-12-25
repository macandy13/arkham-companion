import { useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { CardFaceView, LocationView } from '@arkham/engine';
import { sentences } from '@arkham/util';
import { PORTRAIT_SCAN } from '../catalog/cardArt';
import {
  ArtWindow,
  CARD_OUTLINE,
  CountCircle,
  NightSky,
  ScanImage,
  SetMedallion,
} from '../catalog/cardFace';
import { useCardPicture } from '../catalog/cardImages';
import { printedLength, printedText } from '../catalog/cardText';
import { useCardTexts } from '../catalog/cardTexts';
import { sideTextOf } from '@arkham/carddata';
import { useDoubleTap } from '../screens/useDoubleTap';
import { heldTokens } from '../tokens/GameToken';
import { CardPatterns } from './CardPatterns';
import { Shroud } from './LocationTile';
import { LOCATION_CARD_ART, LOCATION_CARD_FACE, LOCATION_CARD_FRAME } from './location_card_frame';
import { shrinkAround, useShrinkToFit } from './useShrinkToFit';
import './location_card.css';

/**
 * How many characters of game and flavour text fit the page at the text's size; a longer one is set smaller,
 * since plain HTML cannot measure ahead whether it fits, as the printed cards do by tighter setting.
 */
const LONG_TEXT = 200;

/**
 * A location drawn as its portrait card, in scan units, as the location details show it beside
 * their page, while the map draws it as a landscape tile (`LocationTile`, ML.1): laid out as the
 * printed location card (`LOCATION_CARD_FACE`, our own drawing of it, no FFG art), on the side the
 * location shows. Its art fills the card under the name plate, cut from the card's picture once
 * that has loaded (the side's hatch until then, and for good offline); the frame's band with its
 * pendant, the page arching up into the art with the set medallion and its type ("Location", or
 * "Unrevealed") on its edge, and, once revealed, the shroud (with what attachments add, `Shroud`)
 * and the clues left as a clue token (`CountCircle`) at the edge's ends. On the page lie its card's
 * (`card`) traits, the game and flavour text that side prints from the card catalog
 * (`useCardTexts`: the front's once revealed, the back's before) and a revealed location's Victory; the tokens on it
 * (doom, then `otherTokens`) lie in a row on the art. In the card pictures theme the whole picture
 * lies over the face once loaded, under the counts alone. With `onDoubleTap` a double tap on it
 * calls it with the card (the bubble of its tokens, as on its tile).
 */
export function LocationCard({
  location,
  card,
  onDoubleTap,
}: {
  location: LocationView;
  card: CardFaceView;
  onDoubleTap?: ((card: SVGSVGElement) => void) | undefined;
}) {
  const { t } = useTranslation();
  const clipId = useId();
  const picture = useCardPicture(location.image);
  const texts = useCardTexts(card.code);
  const tap = useDoubleTap<SVGSVGElement>((element) => onDoubleTap?.(element));
  const { width, height } = PORTRAIT_SCAN;
  const text = sideTextOf(texts, location.revealed ? 'front' : 'back');
  const victory = location.revealed ? location.victory : undefined;
  const face = LOCATION_CARD_FACE;

  return (
    <svg
      role="img"
      aria-label={t('location.card', { name: location.name })}
      viewBox={`0 0 ${width} ${height}`}
      data-location-card=""
      data-picture={picture?.shown ? 'shown' : undefined}
      onClick={onDoubleTap ? tap : undefined}
    >
      <defs>
        <CardPatterns />
        <clipPath id={clipId}>
          <path d={CARD_OUTLINE} />
        </clipPath>
        {/*
          The stylesheet fills the page by this id and colours its stops; a fixed id, since the
          map's stylesheet leaves the frame's paths unfilled unless a rule names their fill.
        */}
        <radialGradient id="location-card-page" cx="0.5" cy="0.2" r="0.9">
          <stop offset="0" />
          <stop offset="1" />
        </radialGradient>
      </defs>
      <g
        data-card="location"
        data-side={location.revealed ? 'revealed' : 'unrevealed'}
        data-picture={picture?.shown ? 'shown' : undefined}
        clipPath={`url(#${clipId})`}
      >
        <path data-part="art" d={LOCATION_CARD_FRAME.art} />
        {picture && (
          <ArtWindow
            picture={picture}
            area={LOCATION_CARD_ART}
            box={{ x: 0, ...face.art, width }}
          />
        )}
        <g data-face="">
          <LocationCardFrame />
          <LocationName location={location} />
          {location.revealed && (
            <>
              <Shroud
                value={location.shroud}
                printed={location.printedShroud}
                centre={face.shroud}
              />
              <CountCircle
                kind="clue"
                value={location.clues}
                label={t('map.clues', { count: location.clues })}
                centre={face.clues}
                radius={face.disc.radius}
              />
            </>
          )}
        </g>
      </g>
      {card.traits.length > 0 && (
        <foreignObject {...face.traits}>
          <p data-part="traits">{sentences(card.traits)}</p>
        </foreignObject>
      )}
      {printedLength(text) > 0 && (
        <foreignObject {...face.text}>
          <div data-part="text" data-length={printedLength(text) > LONG_TEXT ? 'long' : undefined}>
            {printedText(text)}
          </div>
        </foreignObject>
      )}
      {victory !== undefined && (
        <foreignObject {...face.victory}>
          <p data-part="victory">{t('map.victoryText', { points: victory })}</p>
        </foreignObject>
      )}
      {picture && <ScanImage picture={picture} clipPath={`url(#${clipId})`} />}
      <LocationTokens location={location} />
    </svg>
  );
}

/**
 * The frame of the location card, in scan units (`LOCATION_CARD_FRAME`): the band and name plate
 * with the pendant, the page under its arched edge (its shaded paper) with the night sky of the
 * Eldritch theme, the discs' settings, the footer and the card's edge. Decoration only; `data-ornament` gives it the map tile's colours (map.css), and the parts only
 * the portrait card has take theirs from location_card.css.
 */
function LocationCardFrame() {
  const { disc, shroud, clues } = LOCATION_CARD_FACE;
  const frame = LOCATION_CARD_FRAME;
  return (
    <g aria-hidden="true" data-ornament="">
      <path data-part="frame" d={frame.band} />
      <path data-part="plate" d={frame.plate} />
      <path data-part="dark-rule" d={frame.darkRules} />
      <path data-part="pendant" d={frame.pendant} />
      <path data-part="page" d={frame.page} />
      <NightSky page={frame.page} />
      <path data-part="page-setting" d={frame.pageEdge} />
      <path data-part="page-band" d={frame.pageEdge} />
      <path data-part="rule" d={frame.rules} />
      {[shroud, clues].map(({ x, y }) => (
        <circle key={x} data-part="disc-setting" cx={x} cy={y} r={disc.setting} />
      ))}
      <path data-part="footer" d={frame.footer} />
      <path data-part="edge" d={CARD_OUTLINE} />
    </g>
  );
}

/**
 * The card's name on its plate, shrunk to fit when it is long, and the set medallion on the
 * page's edge with the type under it: "Location", or "Unrevealed", since that side shows no
 * shroud or clues.
 */
function LocationName({ location }: { location: LocationView }) {
  const { t } = useTranslation();
  const name = useRef<SVGTextElement>(null);
  const { x, y, width } = LOCATION_CARD_FACE.name;
  const scale = useShrinkToFit(name, width, location.name);
  const { medallion } = LOCATION_CARD_FACE;
  return (
    <>
      <text ref={name} x={x} y={y} transform={shrinkAround({ x, y }, scale)}>
        {location.name}
      </text>
      <SetMedallion
        centre={medallion}
        radius={medallion.radius}
        plateWidth={medallion.plateWidth}
        type={t(location.revealed ? 'map.location' : 'map.unrevealed')}
        set={location.encounterSet}
      />
    </>
  );
}

/**
 * The tokens a card placed on the location (its doom, then horror, damage and resources:
 * `LocationView.otherTokens`), a row of counts centred on the art above the page, over the card
 * picture too, since the picture does not show them.
 */
function LocationTokens({ location }: { location: LocationView }) {
  const { t } = useTranslation();
  const tokens = [
    ...(location.doom ? [['doom', location.doom] as const] : []),
    ...heldTokens(location.otherTokens),
  ];
  const { y, step } = LOCATION_CARD_FACE.tokens;
  const first = PORTRAIT_SCAN.width / 2 - ((tokens.length - 1) * step) / 2;
  return tokens.map(([kind, count], index) => (
    <CountCircle
      key={kind}
      kind={kind}
      value={count}
      label={kind === 'doom' ? t('map.doom', { count }) : t(`tokens.${kind}.count`, { count })}
      centre={{ x: first + index * step, y }}
      radius={LOCATION_CARD_FACE.disc.radius}
    />
  ));
}
