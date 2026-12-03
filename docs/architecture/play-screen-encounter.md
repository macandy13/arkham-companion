# Play screen: encounter piles

The [game screen](../../apps/web/src/screens/GameScreen.tsx) has a header with the encounter deck, agenda, act, scenario and victory display laid out as cards, centred, each under the playmat's label.
Tokens show:

- the agenda's doom and the act's clues (the ones the investigators hold against its cost, or for an act that advances itself the ones on it, `ActAdvance`), each as a small count on the card's threshold disc,
- and the cards left in the encounter deck, a big round token at the foot of its card back.

The deck is drawn after the printed encounter card back ([`EncounterBack`](../../apps/web/src/encounter/EncounterBack.tsx), in portrait scan units, `ENCOUNTER_BACK`, our own drawing): the night sky hanging from the top edge with its stars, the eye in a triangle with pale rays writhing round it, beams falling from it onto a dark body with tapered tentacles curling up on both sides, and the rust-brown ground at the foot, where the count token sits.
Each face names itself for its stylesheet (`data-face="book"`, `"scenario"`, `"encounter-back"`), so one face's paper colours never reach another.

## Agenda and act

The agenda and act are drawn as the printed cards in the Exact card theme ([`BookFace`](../../apps/web/src/screens/BookFace.tsx), in landscape scan units, `BOOK_FACE`): the art cut from the picture (`AGENDA_ART`, `ACT_ART`) beside an open book with its page edges and title scrolls, the encounter set's icon between the title's brackets (`AgendaView.encounterSet`, `SetIcon`), and the threshold on a disc at the page's corner (the act's mirrored, with a magnifier handle). A scan that loads standing upright, as about one in fifty ArkhamDB scans does, never shows (`useCardPicture` with the card's `PictureShape`): the face keeps its pattern rather than cutting the wrong part as art. The scenario card checks the same, the other way round.
The header card lays its HTML over that drawing in fractions of the card (`--book-*` tokens): the name on the page, the token as the small count circle on the disc's lower right, and the plate with its buttons at the page's foot.
In the card pictures theme the whole picture lies over the drawing, and the count stays on the printed threshold.

The header's top right corner holds the token pool ([`TokenPool`](../../apps/web/src/screens/TokenPool.tsx)), the chaos bag's counterpart at the left (ME.32c), a doom, a clue, a damage, a horror and a resource token drawn like the cardboard ones, each of which lands on any card in play it is dropped on, the agenda and act included ([map](play-screen-map.md), [investigators](play-screen-investigators.md)).
A tap on the agenda or act (or its name, a button for the keyboard) opens it on the card shell ([`BookDetails`](../../apps/web/src/screens/HeaderSlot.tsx), `DetailsDialog`, MD.6b2):

- the same face over the page as a landscape card, with its name and token, tapped to read it whole;
- "Agenda" or "Act" as the kicker;
- its count on the page (the doom in play; the clues the investigators hold, or the clues on the act);
- the card actions it offers the investigator whose turn it is (`CardActions`);
- the act's Advance as the dialog's one brass primary.

A card action keeps it open and shows the decision it raises in its place (`useDecisionHost`). Advance closes it first, since the act it was about is gone. On a phone the header cards open the detail view instead, as before.
A scenario that runs several agenda or act decks side by side (Black Stars Rise) shows each deck's current card in its own place, from `BoardView.agendas` and `acts`, the further decks labelled with their number ("Agenda · deck 2"). Each place reads its own card: the agenda's token shows the doom its threshold counts (`AgendaView.doomCounted`, all doom in play but that on another deck's agenda), the act's advance spends clues for that act (`GameActions.advanceAct` with its id), and the Advance pill names the deck's number in every command it sends. The cards next to or beneath the deck lie beside the first deck's card. On a header wide enough to hold the chaos bag and token pool apart, the cards shrink (`--layout-header-card-height-crowded`) so the longer row still fits. The places are keyed by deck, so a card's open dialog outlives its advance.

In the phone's [detail view](play-screen.md#detail-view) the agenda and act are shown full instead (`GameHeader` `full`): their card actions sit under them and a tap opens no dialog.

The act's Advance button takes its spend-clues action for the investigator whose turn it is (`GameActions.advanceAct`), so it waits for a turn and enough clues.
When the players have a split to choose, it first asks who pays how many in the [clue payment dialog](../../apps/web/src/screens/CluePaymentDialog.tsx) (`useCluePayment` over `BoardView.cluePayers`, on the card shell since MD.6b4: the card the cost is paid for beside the page, an act over it; each payer a row with their round portrait, their name over what they pay, and their clues as tokens to tap, starting at the engine's split; a Split evenly shortcut, `evenClueSplit`, and Pay as the primary); card actions with a group clue cost (`CardActionView.groupClues`) ask the same.
The act's clue bubble (a double tap on the act) shows only for an act that counts the clues on it.
Once cards lie beneath the act (a card's Move to… menu puts one there, `MoveToAction`), they are fanned at its corner like the discard pile at the deck's (`HeaderPile` `beneathAct`, from `EncounterPilesView.beneathAct`). A tap opens them in the encounter dialog with their moves. The cards in play next to the act or agenda deck (Tough Crowd, MH.2d) are fanned beside that card the same way (`HeaderPile` `nextToAct` and `nextToAgenda`, from `EncounterPilesView`); they stay there as the deck advances.
The agenda's and the act's full card (and their footer in the detail view) have an Adjust group with an Advance split pill (MH.6b, [`useAdvanceByHand`](../../apps/web/src/screens/AdvanceByHand.tsx)), for what a card or an objective the engine leaves to the players says (Escape the Dorms in _Spreading Flames_): a tap advances the current card to the next one (`Advance`), and its menu advances it to a card `BoardView.advanceTargets` lists ("Advance to What Have You Done? (3a)") or resets the deck to one `resetTargets` lists (`ResetDeck`). Each is performed (`GameActions.perform`) after a confirmation, with no turn or cost. The confirmation lives in the header card, not the pill, since the full card closes as a way is picked.

## Scenario card

The scenario card is drawn as the printed reference card ([`ScenarioFace`](../../apps/web/src/screens/ScenarioFace.tsx), in portrait scan units, `SCENARIO_FACE`): the dark frame, the band across the top with its half wheel and a serpent coiling in from each corner, and the set medallion with the scenario's set icon (`ReferenceView.encounterSet`, the current agenda's set).
Over it lies its HTML, placed in the face's scan units (`--scenario-*` tokens, `cqw` of the card, so every size prints the same layout): the scenario's name (the screen's heading), the side the difficulty plays with, and one row per symbol token from `BoardView.reference`, the token's game symbol on a disc in its colour beside its printed text.
The texts come from the card catalog ([Card data](card-data.md), `CardCatalog.references` by `BoardView.reference.code` and side), rendered by [`cardText`](../../apps/web/src/catalog/cardText.tsx), which also sets the enemy cards' keyword lines: traits (`[[Ghoul]]`) in bold italics, symbols as icons. Until the catalog has loaded (a first start offline) a row shows only its token. In the card pictures theme the side's picture (`CardCatalog.referencePictures`, gathered with the texts as `PrintedReference` by `printedReferenceOf`) lies over the face once loaded; the title and rows stay beneath it for assistive technology.
The header's small card shows only the name (a container query hides the rest from sight, not from screen readers); a tap on it or its name opens it on the card shell (`ScenarioDetails`, `CardDialog`, MD.6b3), and the phone's detail view shows it a zoomed card wide. The dialog has:

- the upright card beside the page (decorative there, since the page repeats its rows);
- "Scenario" and the difficulty's side as the kicker;
- the cards set aside and the victory points on the page;
- one row per symbol token at the page's print size, so it reads even when only the card's top shows (the shell's phone sheet; the phone itself opens the header cards in the detail view).

The chaos bag has a dialog of its own (ME.32a): our drawing of a cloth bag with the number of tokens in it stands in a place of its own at the header's left end ([`ChaosBagButton`](../../apps/web/src/screens/ChaosBagButton.tsx), ME.32c; top left on a header as wide as a landscape tablet, as the pool sits top right), and a tap opens the bag on the page shell (`CardDialog` without a card). The phone's compact header keeps the bag and the pool as small placeholders at either end, its four cards a little smaller to make room (`--compact-bag-height`, `--compact-pool-token-size`): the bag opens its dialog from there, and a tap on the pool expands the header on the pool's own place (`HeaderCardKind` `'pool'`, `data-slot='pool'`), where its tokens are large enough to drag; the pool isn't dragged from the compact header. The dialog holds [`ChaosBag`](../../apps/web/src/screens/ChaosBag.tsx), laid out as a token tray with three tabs (ME.32b), so each view stays short. In the bag lays every token out one by one on a felt tray (`tokenCounts`, which the campaign log's bag shares, expanded to single tokens; no symbol values, which the reference card gives). A tap on a token rings it and opens the app's menu under the tray (ME.30d, the board's "change it where it's shown" rule): a "Seal … on …" entry per active investigator, then its removal; seal and release are steps of their own (`SealChaosToken`, `ReleaseChaosToken`, performed). A bless or curse token (ME.23) is returned to its pool for the scenario; any other is removed (ME.29b, a performed `ChangeChaosBag`), in a campaign game (`BoardView.inCampaign`) for the scenario or for the rest of the campaign (`GameState.chaosBagChanges`, which the resolution writes into the log), in a standalone game for the scenario only. The tray ends on a dashed token with a +, like the dashed card that attaches one to a location, whose menu offers every kind of token to add and, in a campaign game, how long the change lasts; a bless or curse token always comes from its pool for the scenario and is off while the pool is empty (`BoardView.poolTokensLeft`, 10 less those in the bag and sealed). The menus close on a press outside or on Escape, which then doesn't close the dialog (`useDismiss`, shared with `SplitAction` and the location's connections). Sealed lists the sealed tokens (`BoardView.sealedTokens`) with the investigator holding each and a Release button. Reveal (ME.29a) draws as many tokens as the players set between − and +, as a card reveals them outside a skill test (`revealTokens`, Hypnotic Gaze, Premonition), lays them on the tray and keeps them until Put back; like the skill test's draw it is no game state, since the tokens never leave the bag (rules: even bless and curse go back). A skill test answered after the app's draw sends the drawn tokens (`ResolveDecision.revealed`), and the engine returns the bless and curse among them to the pool.

The reference card is no instance in play, so the shell takes a `ShownCard` (a `CardFaceView` without its `id`, [`cardFace.tsx`](../../apps/web/src/catalog/cardFace.tsx)), as `CardZoom` does.

## Piles

The piles lie as small fans of their top three cards, slightly turned against each other, with a count on a disc ([`PileFan`](../../apps/web/src/encounter/PileFan.tsx), [`EncounterPiles`](../../apps/web/src/encounter/EncounterPiles.tsx)):

- the encounter discard pile tucked under the deck's lower right corner,
- the set-aside cards under the scenario card's,
- and the victory display in its own slot with the victory points earned so far (`BoardView.victoryPoints`, the victory display plus cleared locations that print victory).

An empty pile is a dashed card outline.

## Encounter dialog

A tap on the deck or a pile opens the [encounter dialog](../../apps/web/src/encounter/EncounterDialog.tsx) on it.
It is a page of the card shell without a card ([`CardDialog`](../../apps/web/src/screens/CardDialog.tsx)), since the piles' cards are its content: the page of a pile with cards takes the wide dialog width (`--dialog-width-wide`), and on a phone held upright it is a sheet.
It shows:

- on the deck, its count with a "Draw for …" button per active investigator, the one whose turn it is first (a performed `encounterDraw`, for player cards and effects that draw outside the mythos phase; the card then resolves as in the mythos phase);
- on a pile, its cards as a row of pictures, top card first (`PileStrip` in the shared [`CardStrip`](../../apps/web/src/screens/CardStrip.tsx): five side by side, `--encounter-strip-cards-shown`; more scroll by whole cards with a swipe or the investigator picker's round arrows, as in the threat area), the chosen card (the top one at first) named under the row with its victory points and its moves.

A tap on a line of the drawn-cards notice below opens the places the players can put it ([`CardMoves`](../../apps/web/src/encounter/CardMoves.tsx)), for revelations the engine leaves to them: the same places as a card's Move to… menu (MH.2, [`cardDestinations`](../../apps/web/src/screens/cardDestinations.ts), named by `useDestinationName`; see [investigators](play-screen-investigators.md)), listed open since the pile is the dialog's content, each a performed `MoveCard` (`destinationEffects`), so rules fire and one undo takes it back.

An enemy not yet on the map gets a Spawn button first, which closes the dialog and asks the players to tap a location ([`MapPickPrompt`](../../apps/web/src/screens/MapPickPrompt.tsx) with Cancel, shared with a move by card effect, `OpenGame.picking` set by `startPick`; every tile glows, `data-pickable`, and `MapBoard.onPick` takes the tap).
The tap plays `SpawnEnemy` (performed), so the engine engages it by the rules (prey, Aloof).
A location not on the map gets Put into play there instead (MH.3a): the same prompt asks for a free place (`OpenGame.picking` `place`), and the map's free places take the tap (see the map page); it plays `PutLocationIntoPlay` with that cell, its printed connections following from its symbols. A treachery's Attach to a location (MH.3b, the `location` destination of `cardDestinations`) asks for a location the same way (`attach`, every location lit) and plays `MoveCard` to `attachedTo` it. All three hand the card to `onPutIntoPlay`, which starts the pick that fits its type.

## Drawn-cards notice

After a step that drew or placed encounter cards, a [notice](../../apps/web/src/encounter/DrawnCardsNotice.tsx) beside the skipped effects' says for whom each was drawn and where it went ("Crypt Chill for Roland Banks: discard pile"; a `drawnCards` entry in `OpenGame.notices`, worked out by [`drawnCards`](../../apps/web/src/encounter/drawnCards.ts) from the step's events with `BoardView.placeOf`), since most draws resolve within one step and the players never see the card otherwise. A reload keeps it, and the skipped effects' notice too: `GameSession.open` works both out again from the last stored step (`lastStepNotices`, the board before it being the log without that undo group). Dismissing one stores that for its step (`GameSession.dismissNotice`, `GameStore.markNoticeRead`), so a reload shows only what the players haven't read.
