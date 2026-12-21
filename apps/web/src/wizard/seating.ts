import { toCardCode, type CardCode, type InvestigatorDef } from '@arkham/carddata';
import {
  cardImagePath,
  investigatorCard,
  investigatorCode,
  investigatorId,
  type InvestigatorCard,
  type InvestigatorSeat,
} from '@arkham/engine';
import { duplicates } from '@arkham/util';
import type { ScenarioEntry } from '../scenarios/scenarioCatalog';

/**
 * The investigator cards for the chosen codes, in seat order. Codes missing from the catalog
 * (e.g. a saved choice from before a catalog refresh) are skipped rather than failing the
 * whole wizard.
 */
export function chosenInvestigators(
  catalog: readonly InvestigatorDef[],
  codes: readonly CardCode[],
): InvestigatorCard[] {
  const byCode = new Map(catalog.map((def) => [def.code, def]));
  return codes
    .flatMap((code) => byCode.get(code) ?? [])
    .map((def) => ({
      code: investigatorCode(def.code),
      name: def.name,
      health: def.health,
      sanity: def.sanity,
      skills: def.skills,
      ...(def.imageSrc === undefined ? {} : { imageSrc: cardImagePath(def.imageSrc) }),
    }));
}

/**
 * One seat per card (or campaign team member), in the same order. A game has one copy of each investigator, so the code
 * is unique enough to be the seat's ID too.
 */
export function seatsFor(cards: readonly Pick<InvestigatorCard, 'code'>[]): InvestigatorSeat[] {
  return cards.map(({ code }) => ({ id: investigatorId(code), code }));
}

/**
 * The investigators a scenario played by stand-ins (`ScenarioDefinition.standIns`, The Circle
 * Undone's prologue) seats, as entries of the investigator picker: their cards come with the
 * scenario's card data (`ScenarioEntry.cards`), since the app's catalog only lists investigators
 * players own decks for. Empty for a scenario the players play with their own investigators.
 */
export function standInCatalog(scenario: ScenarioEntry | undefined): InvestigatorDef[] {
  const standIns = scenario?.definition.standIns;
  if (scenario === undefined || standIns === undefined) return [];
  const { cards } = scenario;
  return standIns.flatMap((code) => {
    const card = investigatorCard(cards, code);
    if (!card) return [];
    return [
      {
        code: toCardCode(card.code),
        name: card.name,
        factionCode: 'neutral',
        health: card.health,
        sanity: card.sanity,
        skills: card.skills,
        packCode: '',
        cyclePosition: 0,
        parallel: false,
        chapter: 1,
        ...(card.imageSrc === undefined ? {} : { imageSrc: card.imageSrc }),
      },
    ];
  });
}

/**
 * Which stand-in plays for each of the `team`'s seats in a campaign's scenario played by stand-ins:
 * the players' `picked` ones while they are one different stand-in per seat, else the first
 * stand-ins in order, so the wizard always has a valid table to start.
 */
export function standInsFor(
  team: readonly CardCode[],
  picked: readonly CardCode[],
  standIns: readonly InvestigatorDef[],
): CardCode[] {
  const codes = standIns.map(({ code }) => code);
  const valid =
    picked.length === team.length &&
    picked.every((code) => codes.includes(code)) &&
    duplicates(picked).length === 0;
  return valid ? [...picked] : codes.slice(0, team.length);
}
