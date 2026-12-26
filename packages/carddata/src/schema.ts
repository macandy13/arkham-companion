import { z } from 'zod';
import { withLinkedCards } from './linked_cards';
import type { CardCode } from './card_code';
import { CardCodeSchema, opt } from './raw_schema';
import {
  attachesToLocation,
  entersNextToAgenda,
  entersThreatArea,
  entersVictoryDisplay,
  offersThreatArea,
  parseKeywords,
  revelationDoom,
  revelationTests,
  revelationWounds,
  setsItselfAside,
  type Keyword,
  type PrintedDoom,
  type PrintedTest,
  type PrintedWounds,
} from './keywords';

/**
 * Normalised card definition (subset of the ArkhamDB fields the app needs), built by
 * `normaliseCard`. A plain interface rather than a zod schema: only our own code constructs it,
 * after the raw ArkhamDB input has been validated by `RawCardSchema`.
 */
export interface CardDef {
  code: CardCode;
  name: string;
  subname?: string;
  typeCode: string;
  packCode: string;
  position: number;
  quantity: number;
  encounterCode?: string;
  encounterPosition?: number;
  factionCode?: string;
  traits: string[];
  text?: string;
  flavor?: string;
  backText?: string;
  /** The name on the back, where it differs from the front's (a location's unrevealed side, "Hole in the Wall"). */
  backName?: string;
  backFlavor?: string;
  doubleSided: boolean;
  linkedToCode?: CardCode;
  isUnique: boolean;
  stage?: number;
  // Locations
  shroud?: number;
  clues?: number;
  cluesFixed?: boolean;
  // Enemies
  fight?: number;
  evade?: number;
  health?: number;
  healthPerInvestigator?: boolean;
  damage?: number;
  horror?: number;
  victory?: number;
  /** Vengeance X (The Forgotten Age): added to Yig's Fury from the victory display. */
  vengeance?: number;
  doom?: number;
  /** Parsed from `text` and `traits` at load time (`parseKeywords`). */
  keywords: Keyword[];
  /**
   * Set for a treachery whose revelation puts it into the drawer's threat area
   * (`entersThreatArea`); the engine writes this as `whenRevealed(putIntoThreatArea())`.
   */
  entersThreatArea: boolean;
  /**
   * Where the by-hand page offers the card as one tap (`CardStats.usualPlaces`): a threat area its
   * text puts it into, any investigator's too (`offersThreatArea`), and a location it attaches to
   * (`attachesToLocation`).
   */
  usualPlaces: {
    threatArea: boolean;
    location: boolean;
    /** Only where the text puts it there (`entersNextToAgenda`, `entersVictoryDisplay`, `setsItselfAside`). */
    nextToAgenda?: true;
    victoryDisplay?: true;
    setAside?: true;
  };
  /** The skill tests its revelation asks for (`revelationTests`), which the by-hand page offers (`CardStats.revelationTests`). */
  revelationTests: PrintedTest[];
  /** The damage and horror its revelation deals (`revelationWounds`), which the by-hand page offers (`CardStats.revelationWounds`). */
  revelationWounds: PrintedWounds[];
  /** The doom its revelation places on the agenda or your location (`revelationDoom`), which the by-hand page offers (`CardStats.revelationDoom`). */
  revelationDoom: PrintedDoom[];
  imageSrc?: string;
  backImageSrc?: string;
}

/**
 * Raw ArkhamDB card shape (only the fields we read; the rest is ignored). zod checks it at runtime
 * because ArkhamDB is an external API whose fields can be null, missing or renamed.
 */
const RawCardSchema = z.object({
  code: CardCodeSchema,
  name: z.string(),
  subname: opt(z.string()),
  type_code: z.string(),
  pack_code: z.string(),
  position: z.number().int(),
  quantity: z.number().int().default(1),
  encounter_code: opt(z.string()),
  encounter_position: opt(z.number().int()),
  faction_code: opt(z.string()),
  traits: opt(z.string()),
  text: opt(z.string()),
  flavor: opt(z.string()),
  back_text: opt(z.string()),
  back_flavor: opt(z.string()),
  back_name: opt(z.string()),
  double_sided: opt(z.boolean()),
  linked_to_code: opt(CardCodeSchema),
  is_unique: opt(z.boolean()),
  stage: opt(z.number().int()),
  shroud: opt(z.number().int()),
  clues: opt(z.number().int()),
  clues_fixed: opt(z.boolean()),
  enemy_fight: opt(z.number().int()),
  enemy_evade: opt(z.number().int()),
  health: opt(z.number().int()),
  health_per_investigator: opt(z.boolean()),
  enemy_damage: opt(z.number().int()),
  enemy_horror: opt(z.number().int()),
  victory: opt(z.number().int()),
  vengeance: opt(z.number().int()),
  doom: opt(z.number().int()),
  imagesrc: opt(z.string()),
  backimagesrc: opt(z.string()),
});

/** Convert one raw ArkhamDB card into a `CardDef`. Throws a ZodError on malformed input. */
export function normaliseCard(raw: unknown): CardDef {
  const r = RawCardSchema.parse(raw);
  const traits = (r.traits ?? '')
    .split('.')
    .map((t) => t.trim())
    .filter(Boolean);
  return {
    code: r.code,
    name: r.name,
    subname: r.subname,
    typeCode: r.type_code,
    packCode: r.pack_code,
    position: r.position,
    quantity: r.quantity,
    encounterCode: r.encounter_code,
    encounterPosition: r.encounter_position,
    factionCode: r.faction_code,
    traits,
    text: r.text,
    flavor: r.flavor,
    backText: r.back_text,
    backFlavor: r.back_flavor,
    ...(r.back_name !== undefined && r.back_name !== r.name && { backName: r.back_name }),
    doubleSided: r.double_sided ?? false,
    linkedToCode: r.linked_to_code,
    isUnique: r.is_unique ?? false,
    stage: r.stage,
    shroud: r.shroud,
    clues: r.clues,
    cluesFixed: r.clues_fixed,
    fight: r.enemy_fight,
    evade: r.enemy_evade,
    health: r.health,
    healthPerInvestigator: r.health_per_investigator,
    damage: r.enemy_damage,
    horror: r.enemy_horror,
    victory: r.victory,
    vengeance: r.vengeance,
    doom: r.doom,
    keywords: parseKeywords(r.text, traits),
    entersThreatArea: entersThreatArea(r.text),
    usualPlaces: {
      threatArea: offersThreatArea(r.text),
      location: attachesToLocation(r.text),
      ...(entersNextToAgenda(r.text) && { nextToAgenda: true }),
      ...(entersVictoryDisplay(r.text) && { victoryDisplay: true }),
      ...(setsItselfAside(r.text) && { setAside: true }),
    },
    revelationTests: revelationTests(r.text),
    revelationWounds: revelationWounds(r.text),
    revelationDoom: revelationDoom(r.text),
    imageSrc: r.imagesrc,
    backImageSrc: r.backimagesrc,
  };
}

/** A pack's cards as `CardDef`s, the cards printed on another's back included (`withLinkedCards`). */
export function normalisePack(raw: unknown): CardDef[] {
  return withLinkedCards(raw).map(normaliseCard);
}
