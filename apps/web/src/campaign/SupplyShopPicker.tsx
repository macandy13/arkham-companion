import { useTranslation } from 'react-i18next';
import { campaign, type SupplyOffer, type SupplyPicks, type SupplyShop } from '@arkham/engine';
import { Stepper } from '../investigators/TestCalculation';

/**
 * One investigator's supply shop in an interlude (The Forgotten Age's prologue): each offer a row
 * with its name and price, a supply bought once a checkbox, one bought more than once (Provisions,
 * Medicine) the app's − count + `Stepper`. An offer whose price the points left can't pay is disabled, and
 * the legend says how many points are left; leftover points are lost when the interlude is
 * written (`campaign.purchaseCommands`).
 */
export function SupplyShopPicker({
  name,
  shop,
  points,
  picks,
  onPicks,
}: {
  /** The investigator's printed name. */
  readonly name: string;
  readonly shop: SupplyShop;
  readonly points: number;
  readonly picks: SupplyPicks;
  readonly onPicks: (picks: SupplyPicks) => void;
}) {
  const { t } = useTranslation();
  const left = points - campaign.picksCost(shop, picks);
  const countOf = (offer: SupplyOffer) => picks[offer.supply] ?? 0;
  const setCount = (offer: SupplyOffer, count: number) =>
    onPicks({ ...picks, [offer.supply]: count });
  return (
    <fieldset data-supply-shop>
      <legend>{t('supplyShop.legend', { name, left, points })}</legend>
      <ul>
        {shop.offers.map((offer) => {
          const supply = t(`supplies.${offer.supply}`);
          const cost = t('supplyShop.cost', { count: offer.cost });
          const affordable = campaign.canBuyAnother(shop, points, picks, offer);
          const count = countOf(offer);
          return (
            <li key={offer.supply}>
              {offer.repeatable ? (
                <Stepper
                  label={supply}
                  hint={cost}
                  value={count}
                  shown={String(count)}
                  min={0}
                  max={affordable ? count + 1 : count}
                  onChange={(next) => setCount(offer, next)}
                />
              ) : (
                <label>
                  <input
                    type="checkbox"
                    checked={count > 0}
                    disabled={count === 0 && !affordable}
                    onChange={(event) => setCount(offer, event.currentTarget.checked ? 1 : 0)}
                  />
                  <span>{supply}</span>
                  <span>{cost}</span>
                </label>
              )}
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}
