import type { BoardView, InvestigatorView } from '@arkham/engine';
import { Counters } from './Counters';
import './actor_counters.css';

/**
 * The counters of the investigator a dialog is about (its `actor`, such as who holds the card) and
 * that can't be lowered to reach their panel, in a row on the dialog's page, so what a card asks
 * them to pay or take in the middle of it ("Spend 1 resource: +1 intellect for this test", a Ward
 * of Protection's cost, the horror a card has them take) has a control without leaving it: a modal
 * dialog makes the investigator's panel inert. They are the panel's own counters (`Counters`), so a
 * double tap opens the same − / + bubble, titled with the investigator's name, whose steps go by
 * rule; the bubble opens in the dialog (`PaperBubble`). The section has no name of its own, as the
 * dialog's kicker names the investigator already and a named region would read as their panel.
 */
export function ActorCounters({
  board,
  investigator,
}: {
  board: BoardView;
  investigator: InvestigatorView;
}) {
  return (
    <section data-counters="">
      <Counters board={board} investigator={investigator} look="bare" />
    </section>
  );
}
