import { CardDialog } from './CardDialog';

/**
 * A choice the players make by a tap on the map (`OpenGame.picking`: where an enemy spawns, where a
 * location or a treachery goes, where a card effect moves an investigator), as the strip a dialog
 * lowers to (MO.4a): the job in its title (`prompt`, under the kind of pick as the kicker,
 * `label`), so the map stays free and the strip reads like the page that asked. A tap on the strip
 * raises it, which calls the pick off (`onCancel`) and brings that page back where it was. A
 * question's dialog lowered for the same pick hides behind it (game.css), so one strip names the
 * job.
 */
export function MapPickStrip({
  label,
  prompt,
  onCancel,
}: {
  label: string;
  prompt: string;
  onCancel: () => void;
}) {
  return (
    <CardDialog
      name="pick"
      kicker={label}
      title={prompt}
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
      lowered
      onLower={(lowered) => {
        if (!lowered) onCancel();
      }}
    >
      {null}
    </CardDialog>
  );
}
