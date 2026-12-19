# Play screen

The [game screen](../../apps/web/src/screens/GameScreen.tsx) shows, from top to bottom:

1. a header with the encounter piles, agenda, act and scenario ([encounter piles](play-screen-encounter.md)),
2. a status row,
3. the map ([map and locations](play-screen-map.md)),
4. and the investigator bar ([investigators and enemies](play-screen-investigators.md)).

The first open decision shows as a dialog over the board ([decisions](play-screen-decisions.md)).
Each part has its own page, so changes to different parts touch different files.

The [status row](../../apps/web/src/screens/GameStatus.tsx) has the round, the phase track, Next (a pill like the investigator's Start turn and End, and brass only while no turn is the step: once every investigator has taken their turn, so the screen has one brass step at a time, MI.13, [`turnIsTheStep`](../../apps/web/src/investigators/turnSteps.ts)) and round icon buttons for undo, the game log and a ☰ menu, with an "Offline" mark before the menu while there is no network ([`OfflineMark`](../../apps/web/src/screens/OfflineMark.tsx); the play screen hides the [app bar](../../apps/web/src/screens/AppBar.tsx), so its places and the export sit in that menu). The menu's "End the scenario" (MC2.19, for a scenario with resolutions, `BoardView.resolutions`) asks which resolution in [`EndScenarioDialog`](../../apps/web/src/screens/EndScenarioDialog.tsx) and plays `EndScenario` (performed), for an ending the engine leaves to the players; the resolution dialog then opens as after any ending.

## Symbols

The game's own symbols (skills, wild, action, free, reaction, per investigator, the six classes, and the chaos tokens except the 2026 Core Set's blood, which the sheet lacks) are bundled as one-colour SVGs in [`symbols/`](../../apps/web/src/symbols/):

- one file per symbol named after the engine's name in snake case where it has one (`willpower.svg`, `elder_sign.svg` for `elderSign`),
- each in a 100×100 box with the glyph centred;
- components draw them as a CSS `mask` filled with the text colour, so one file serves both themes.

They were cut from the community sheet "Arkham Horror LCG Symbols – Main Sets – Core Game Set" (an Inkscape SVG that names no author or licence; its other pages hold the campaign and encounter set icons), which traces Fantasy Flight Games' printed icons, so they are © Fantasy Flight Games like the cards, which the settings' copyright notice says.

## Layout

Markup is structure only; the playmat look lives in CSS on [`tokens.css`](../../apps/web/src/styles/tokens.css), with a dark and a light theme.

The investigators stand in a column beside the map in landscape and below it in portrait (`orientation` media queries in [`game.css`](../../apps/web/src/screens/game.css)), as in the prototype.
The board stretches to the foot of the screen, so the map always takes the room the header, status row and investigators leave.

## Phone

A phone held upright (`(orientation: portrait) and (max-width: 40rem)`) gets the compact mode (M3.14, designed in the phone prototype of #432, removed once the app showed the same).
The same query opens a block in [`tokens.css`](../../apps/web/src/styles/tokens.css) (smaller header cards, tokens, skills and counters), `game.css` and [`investigators.css`](../../apps/web/src/investigators/investigators.css), written out in each, since a custom property cannot stand in a media query. On a phone:

- the header shows its four cards in one row, a little smaller, with the chaos bag and the token pool small at either end (ME.32c; a tap on the bag opens its dialog, a tap on the pool expands the header on it):
  - the slot labels are hidden for the eye only,
  - and the piles, the victory display and the card plates are hidden.
  - A tap on a card expands the header in place on it (below);
- the status row names only the current phase and keeps only Next, undo and the ☰ menu (and the Offline mark's icon), at a whole touch target (`--touch-target`), so it stays on one line; the game log moves into the menu, whose copy of it shows only on a phone (the map's buttons take the touch target too);
- the investigator bar lays the panels in a row a screen wide each, snapped sideways, so a swipe brings the next investigator in. The one in view is the focused one (`data-focus`, `useFocus` and `useSwipedTo` in [`InvestigatorBar.tsx`](../../apps/web/src/investigators/InvestigatorBar.tsx): the one swiped to until the turn changes, else the turn's, else the lead), and a change of turn scrolls the row to its investigator. Dots over each panel (its `seat`) show where it sits in the row, as the detail view's do; the map's zoom buttons stand in a column.

### Detail view

On a phone a tap on a header card or the token pool, the map's expand button or the investigator's name opens the **detail view** on it instead (`usePhone` and `useDetailView` in [`screens/`](../../apps/web/src/screens/), `#board[data-view]` naming the row shown: `cards`, `map` or `investigators`).
It rearranges the same parts and adds no second copy of them:

- The header expands in place (`cards`, M3.15a): its seven places (the chaos bag, its four cards, the victory display and the token pool, which it can open on: `HeaderCardKind` `'pool'`, also by a swipe down on it) snap sideways at a larger card size, with their labels, piles and plates back. The status row, the map and the compact investigator stay, and the map shrinks to the room left.
- The investigator bar expands in place the same way (`investigators`, M3.15b): every panel snaps sideways, the whole card (`WholeCard` in [`InvestigatorCard.tsx`](../../apps/web/src/investigators/InvestigatorCard.tsx), the card the art opens elsewhere, with its notebook page) in place of the strip, under the compact header and the shrunk map.
- The map (`map`) takes the whole screen, the other parts stepping aside, all but the token pool (MH.1e): its tokens stay in one row under the map at full size and drag (`GameHeader` `poolUnderMap`), so a token goes straight onto a location, an enemy or a pawn, also in the location mode.
- A vertical swipe does the same as the taps (M3.15c, [`useVerticalSwipe`](../../apps/web/src/screens/useVerticalSwipe.ts) on the board, [`swipeAction`](../../apps/web/src/screens/detailSwipe.ts)): down on the compact header expands it on the card under the finger, up on the compact investigators expands their bar on the panel under it, and the opposite swipe folds the expanded part. A swipe must travel twice as far up or down as across, so the sideways scrolling stays; a touch on a token to drag (`[data-drag]`) and the whole-screen map's panning never swipe.
- Beside an expanded part, a tap on the compact header, the map's expand button or the investigator's name moves the view there (`useDetailView().go`, which changes the target without a new history entry).

The agenda and act there are their full version (`GameHeader` `full`): their action rows sit under them, and a tap on one opens no second, full-card dialog as it does on the tablet.
The upright scenario card is too narrow at that size for its rows, so a tap on its name still opens its reference card.

[`DetailControls`](../../apps/web/src/screens/DetailControls.tsx) scrolls the row to the card or panel tapped and draws the × and a dot per card or panel from the row's scroll position; while a location is shown alone it draws no ×, since the location's own × back to the map takes its place and one × shows at a time.
Beside an expanded part the board's grid lays the × and the dots over that part's own area (the investigators' dots over the threat area, since the turn controls take the foot); over the whole-screen map the × floats at the top left.

- Opening pushes a history entry, so the back gesture, Escape and the × all close it through `history.back()`.
- While the compact view shows, a tap in a header place is caught in its capture phase (`HeaderSlot` `onOpen`), so the card's own buttons and dialogs wait for the detail view.

On the whole-screen map the map takes every touch (`touch-action: none`, besides the zoom library's own handlers), so panning never scrolls the page; a strip above and below the map ([`MapStrip`](../../apps/web/src/screens/MapStrip.tsx)) shows the numbers of the parts that stepped aside.

- The upper strip shows the cards row's numbers (doom, act clues, encounter deck, round and phase) as icons with the values,
- the lower one those of the turn's investigator, else the lead (actions left, counters, skills).

The strip's accessible name says them in words.
A tap on a strip expands the header on the agenda or the investigator bar on that investigator's panel (`go`).

### Location mode

On a phone a tap on a location, in the compact map or the whole-screen map, shows that location on the whole screen in place of the map (`{ row: 'map', location }`, [`LocationFocus`](../../apps/web/src/map/LocationFocus.tsx)) instead of the details dialog the tablet opens. The strip above it stays; the investigators' strip below steps aside, so the card keeps the room.

- Its content ([`LocationContent`](../../apps/web/src/map/LocationDetails.tsx)) has two parts (MI.7). On the table, which scrolls on its own, is the card with its neighbours around it. Its tokens still drag to and from the pool under it, as on the map. Below is a paper sheet along the bottom, like a card dialog's page on a phone: the handle, the kicker "Location", the title, the shroud and clues, and the parts the details dialog's page shows too (`LocationPage`): the reminders and the action row. The sheet grows to at most half the screen (`--location-sheet-max-height`) and then scrolls. The connections hide behind a pencil beside the × on the table (`compact`), since the neighbours already show them. Who is there stands on the card, and its attached cards are slips on it that open them, with a + to attach one (`InteractiveLocationCard`), so the card keeps the room. The stylesheets share the page's rules with the details (`:is(dialog[data-dialog='location'] > article, [data-mode='location'] > [data-part='sheet'])`; its sections take the details' rules in `card_dialog.css`), and the sheet takes the paper's colours in `base.css`.
- Its connected locations sit around the card, each on the side where its tile lies on the map (`neighboursOf` in [`mapLayout.ts`](../../apps/web/src/map/mapLayout.ts): above or below where the centres lie further apart down than across, otherwise left or right). The side tiles are slim (symbol over name) and those above and below are one-line chips, so the card keeps most of the width.
  - Each neighbour is a small tile with its connection symbol, its name and the initials of who is there.
  - A barricaded neighbour (a card forbids moving in) has a dashed red frame, and a one-way connection into the shown location a dotted one; the tile's name says both.
  - A tap on a neighbour shows it instead (`go`, no new history entry), sliding in from that side unless the players prefer reduced motion.
- It stays on the location after a move or an investigation, since it is a row, not a window over it.
- The × in the corner ("Back to the map") brings the whole map back, and so does the location leaving play. While the players choose where a spawned enemy goes, the map shows until they place it.
- It takes the focus as it opens, so a keyboard tap on a tile's "i" button lands on it.

### Cards over the whole screen

The dialogs over the board share one column rule and one rule that hides them while closed (`game.css`): every card dialog's page (the clue payment and the encounter dialog among them) and the card zoom lay their parts out the same way, and each stylesheet adds only what differs.

On a phone a zoomed card (`CardZoom`: a card read whole from the card shell, a card attached to a location) is the same dialog as on the tablet, laid over the whole screen without its frame (`game.css`); an enemy's details (`EnemyDetails`) and a threat or play area card's (`CardDetails`) are on the card shell, so they are its sheet.
The back gesture closes them as it closes the detail view ([`useBackCloses`](../../apps/web/src/screens/useBackCloses.ts)): opening pushes a history entry named by a fresh id, and the ×, Escape and their buttons that close them (fight, evade) step back through it once.
The detail view names its own entry too and ignores a back step that lands on it.
A card that goes while it is open (an enemy leaving play) drops its entry a tick later, unless it mounts again at once (development's double effects), so no back step is left that changes nothing.

### Screen edges and turning

- The page reaches under a notch, rounded corners and the home bar (`viewport-fit=cover` in `index.html`).
  `#app` pads itself by the safe areas (`--safe-*` in `tokens.css`, from `env(safe-area-inset-*)`), and the detail view's floating ×, dots and notices add them to their insets.
- The play screen is `100dvh` tall, the visible height, so a phone's address bar never hides the strips or the turn controls.
- The web app manifest allows any orientation, so an installed app turns with the phone.
  A phone held sideways (`(orientation: landscape) and (max-height: 30rem)`) keeps the tablet's board, with the compact mode's header row and sizes (a second query on the first phone blocks of `tokens.css` and `game.css`), so the map and the investigator panel keep the screen's little height.
- Dialogs fit the phone's width; the encounter dialog shows two cards of a pile at a time.

## Game log

[`gameLog`](../../apps/web/src/log/gameLog.ts) reads the game's stored log as the players would tell it (M3.8):

- one step (`LogStep`) per undo group (`commandId`), the unit undo takes back, so the log and undo agree on what a step is;
- each step carries the round and phase it ended in, whose turn it was (the actor) and when it was stored (`GameSession.stepTimes`, from `StoredEvent.timestamp`);
- each event the players care about becomes one `LogLine`: its event type, its actor (the investigator it names, or the enemy that engaged or attacked) and a translated text (`log.*` strings), named with the cards and investigators of the state; bookkeeping (phase steps, queues, decisions asked, map layout) has none, and a step without lines is left out;
- a clue discovery is one line, without the location and investigator counters it moved;
- a line the game did by itself names why (`LogLine.cause`, from `LoggedEvent.cause`): the card whose forced ability it was, or the step of the round (`log.cause.*`, "mythos phase"), but not a step of the phase its heading names (`PHASE_OF_STEP`), which would only repeat it; [`LineText`](../../apps/web/src/log/LineText.tsx) shows it after the line, quieter: "1 doom on What's Going On?! (Ancient Evils)".

The Reminders button before it (MH.4d2, [`RemindersButton`](../../apps/web/src/screens/RemindersDialog.tsx)) carries the bookmark icon and, while any reminder lies anywhere, their count on its corner (`BoardView.reminders`). It opens `RemindersDialog` on the card shell without a card: the table's reminders, then each investigator's in play, then each card's under the card's name, every one removable (`ReminderList`, shared with a card's page). Both are written like Settings: the list a row per holder with its name in the label column of spaced capitals and its reminders as ruled lines, and `RemindDialog` a guide form (`form[data-rows]` in base.css, the rows, label column and ruled choices Settings uses, at a dialog's narrower label width): where it goes and until when as pills, what to keep in view as ruled lines ending in a line for the players' own words, Remind the brass primary as nothing is removed. Remind… adds one to the table or an investigator (the same `RemindDialog` a card's Adjust group opens, with where it goes picked first, the table at first), as card text that lasts for everyone ("Time 3") or for one investigator has no card to sit on. An investigator with reminders carries a bookmark after the lead marker on their panel ([investigators](play-screen-investigators.md)).

The log button opens [`GameLogDialog`](../../apps/web/src/log/GameLogDialog.tsx). `logSections` cuts the steps, in the order played, into sections of one round and phase, and the dialog opens scrolled to the end, so the newest step shows first. Each section's heading sticks to the top while its steps scroll under it, so the round, phase and actor are never repeated on every line. It is not tied to a moment in the game and grows long, so it is a page of its own on the card shell without a card ([`CardDialog`](../../apps/web/src/screens/CardDialog.tsx)), with the scenario's name as its kicker: the screen's full height at the wide dialog width on a desktop or tablet, and the whole screen on a phone held upright, where it is no sheet. A step shows its actor and time above its lines, with a rule between steps. It reads `OpenGame.log` (the session's `entries`, `stepTimes` and the rules that name their cards), so it waits for no step. Above the steps the players choose how much they rely on the helpers (`OpenGame.reliance`, `AppState.setReliance`), as the log is where they see what the app did.

Every step but the newest has "Go back here": after a confirm that counts the steps taken back, `GameActions.undoTo` takes back each later step, one undo group at a time (`GameSession.undoTo`, the same `GameStore.undoLast` as Undo), so the game is as it was right after that step. It waits like every other step, and the log does not offer it while a step is queued.

[`eventLines`](../../apps/web/src/log/gameLog.ts) is the same for one step's events. [`automaticChanges`](../../apps/web/src/log/gameLog.ts) uses it for what the game did by itself (M1C.2): the lines of the last step's events that a rule or a card's forced ability caused, in a step the players took too (a location's doom when revealed), but those the screen tells another way (the phase and turn, the encounter cards drawn), and only of the kinds the players' reliance on the helpers shows (`showsNotice`). The step slip, [`StepSlip`](../../apps/web/src/screens/StepSlip.tsx), shows them as bullets with their cause ("Roland Banks gains 1 resource (upkeep phase)"), with an Undo that takes the step back and how else to set a wrong one right (adjust by hand), only for a step played while the screen is open, not for the step the game opened at or went back to. It asks nothing and stays, like every notice (MI.2), until OK, its Undo or the next step, unless that step answers a dialog the told step opened (a decision), so changes made under the dialog still show once it is answered and one slip never tells two steps; Undo waits, as every Undo does, while a step is being played. The same slip carries the step's encounter cards drawn and its effects to do by hand (MI.2b), each kind under its own kicker, the first naming the slip, so one step shows one box and one OK clears it. A slip that tells only what the game did also closes by itself after ten seconds (`CLOSES_AFTER_SECONDS`, drawn as a brass line draining along its foot); its "Close by itself" box, ticked at first, keeps slips until OK once unticked, for the rest of the game on that screen. The countdown waits while a dialog covers the board and starts afresh once it is answered. Drawn cards and effects to do by hand ask the players to act at the table, so a slip with them waits for OK.

A counter shows where a change landed (M3.13b): [`useCountChange`](../../apps/web/src/screens/countChange.ts) remembers the last change of a count while it shows (none for the count first shown, so opening a game or a dialog plays nothing), and the counter's element takes it as its React `key`, which restarts its animation, and as `data-delta` ("+1", `deltaText`). `game.css` swells the counter and lets the change rise off it as generated content, out of the page's text and of screen readers, and only without reduced motion. The header tokens ([`Token`](../../apps/web/src/screens/Token.tsx): doom, clues, the deck's cards) and the investigator's counters (`Stat` in [`Counters`](../../apps/web/src/investigators/Counters.tsx)) use it, and so does an engaged enemy's health left in the threat area ([`ThreatArea`](../../apps/web/src/investigators/ThreatArea.tsx)). A drawing has no generated content, so its counts (M3.13c) draw the change as an `aria-hidden` text instead, [`RisingDelta`](../../apps/web/src/catalog/cardFace.tsx) (`data-rising`), in a group keyed by the change and marked `data-changed`, which pulses: the count circles of every card face (`CountCircle`: a location's clues, an enemy card's damage), a location tile's doom ([`LocationTile`](../../apps/web/src/map/LocationTile.tsx)), and an enemy token's damage and doom badges on the map ([`EnemyToken`](../../apps/web/src/map/EnemyToken.tsx)).

The header's agenda and act take the token bubble of the map's tiles too (M6.10, MH.1b, [`TokenBubble`](../../apps/web/src/tokens/TokenBubble.tsx) from `HeaderCard`'s `tokens`), titled with the card's name: a double tap on the agenda opens the doom on it, on an act that takes clues on it those clues, then any other kind on the card and a row of the kinds left to place. Each step is a card effect (`placeTokens`, `removeTokens`), so clues placed on such an act can advance it. The card shows the other kinds it holds at its foot, across from its plate ([`HeldTokens`](../../apps/web/src/tokens/HeldTokens.tsx)), and each can be dragged off it onto another card or back to the pool (MH.1d). A single tap opens the card only once no second tap came (`useDoubleTap`). On the phone's compact header the first tap opens the detail view, where the card then takes the double tap. Every count on the board changes in place this way, each step one undo group, so there is no separate mode for corrections.

## Paper and frames

Screens outside play and every dialog are printed on campaign-guide paper ([`base.css`](../../apps/web/src/styles/base.css), MD.1 of the [design language](../product.md#design-language-md)): `--paper` with a darker edge and a shadow, the same in both themes, titles in Federant (`--font-family-print`) with a small ring under a screen's title ([`ornament_rule.svg`](../../apps/web/src/styles/ornament_rule.svg)).
The paper redefines the table's colour tokens (`--color-text`, `--color-border`, `--color-surface`, `--color-accent`, `--color-background`, and the game's clue, doom, health and sanity colours as their deeper day shades) as ink and paper, so text, buttons and fields on it turn to ink without rules of their own (a menu takes the table's colours back, web-app.md); a new dialog needs nothing to look printed.
Buttons on the paper follow the form, not class names (MD.1b): a footer's buttons stand in one row as outlined pills, the button that submits the dialog's `<form>` is the view's one primary (a brass pill) and, in an `alertdialog` asking before something is removed, a red one. So a dialog marks its primary by making its main action the form's submit (`ConfirmDialog`, `CluePaymentDialog`).
Every dialog shares one shell (MD.1c): it is as wide as its content up to `--dialog-width` (a question, `alertdialog`, up to `--dialog-width-narrow`, the encounter piles up to `--dialog-width-wide`), padded by `--dialog-padding` (less on an upright phone), with its × (`button[data-icon='close']` as the dialog's direct child) in the top corner and a centred title kept clear of it. A title may stand under a kicker that says what the dialog belongs to: an `<hgroup>` with a `<p>` before the `<h2>` (the skill test names its investigator so).
Every modal dialog that is not a card dialog is a [`ModalDialog`](../../apps/web/src/screens/ModalDialog.tsx) (MU.6). These are questions about no card on the table (MI.5): the guide's frame with a kicker over the title (a `ConfirmDialog` takes it as `kicker`: "Your games", "Game log", "Act"), centred on every screen size and never a phone's bottom sheet, with a margin of table around it on a phone and the footer's buttons sharing its width. A ModalDialog is a native `<dialog>` opened modal as it mounts; Escape calls its `onCancel` and leaves closing to the caller, who unmounts it, and stops the `cancel` there, so Escape in a dialog opened from another closes only the top one. Picking one card by name (a player card to attach, a drawn weakness) is a [`CardPickDialog`](../../apps/web/src/screens/CardPickDialog.tsx): titled groups or one plain list, an optional search box the caller filters by, an empty note and Cancel. A single pick on paper outside a decision (a resolution, an interlude's question, a campaign change's choice, the resolution to end a scenario with) is a [`ChoiceRows`](../../apps/web/src/screens/ChoiceRows.tsx) list (MI.3), the decisions' framed choice rows: the radio itself hidden, a key column ("R1", "—", or a tick once picked), what it picks, "from the game" for the engine's pick, the picked row outlined in ink (`fieldset[data-choices]` in base.css). A pick of any number (the collection's packs) is a `TickRows` list of the same rows with hidden checkboxes.
In-game dialogs move onto the card dialog shell ([`CardDialog`](../../apps/web/src/screens/CardDialog.tsx), [`card_dialog.css`](../../apps/web/src/screens/card_dialog.css), MD.2a; the decision dialog first). The `<dialog>` is only a frame and its `<article>` is the paper page; `data-shell` lays it out:

- `beside`: the card it is about stands left of the page, turned a little and laid over its edge;
- `above`: a sideways card (agenda, act) stands over the page;
- `portrait`: without a card, the investigator who acts stands round and large over the page;
- `page`: the page alone.

With a card, the investigator who acts sits small in the kicker (their art cut from their card like the clue payment's avatars). The card is a button that opens it whole (`CardZoom`); the cards of the decisions that wait after it (`DecisionView.waiting`, the next enemies to attack) fan out behind it, to the left (to the right on a phone, where the card meets the screen's edge). An encounter card just drawn deals in from above (M6.5a): [`useJustDrawn`](../../apps/web/src/encounter/justDrawn.ts) says whether the open decision is the first the card being resolved (`BoardView.resolving`) raised while the screen showed it, so the decisions after it for the same card, and a game opened with the card already drawn, show it in place; `GameScreen` passes it down as `justDrawn` to the shell's `data-just-drawn`. A chaos token drawn in the skill test's strip drops in and lands with a bounce. Neither moves under reduced motion. On an upright phone the page is a sheet along the bottom with a grab handle and a footer of full-width buttons, and the card lies on it as a thumbnail left of the kicker and the title (MI.8), which stand at least as tall as its part on the sheet; a tap on it still shows it whole. The thumbnail reaches over the sheet's top edge (`--card-dialog-thumb-overhang`), narrow enough to end left of the centred handle, and is fixed there, so a long page scrolls under it. An investigator's portrait still peeks out over the sheet's top edge.
Cards tucked under the page (the attached cards' fan, ME.31b) go through `TuckedCardsContext` into a slot after the `<article>` (`data-part='tucked'`), since the scrolling page would cut off what reaches past its edge; CSS anchor positioning centres the slot on the page's bottom edge, with a fallback for browsers without it, and the page keeps room above the edge for the half that lies on it.
A dialog with a drawing of its card (the enemy details' `EnemyCard`, which lays the picture over itself) passes it as `drawn`, shown in place of the picture. A card's values on the page are one list on every card ([`CardStats`](../../apps/web/src/screens/CardStats.tsx), MI.14): side by side, each its printed symbol in a disc of the symbol's colour (combat for fight, agility for evade, the damage glyph for health, shroud, clue, doom, victory), the number in the guide's big print beside it and its name small under the number; a pool reads `left / printed` (an enemy's health, a location's clues, an agenda's doom, an act's clues). A value with no printed symbol (the set-aside cards, the scenario's counters) has number and name alone.
A dialog that must be answered but leaves the board in reach (`onLower`, the decision) gets a control to lower it instead, a grab handle at the top of the phone's sheet and elsewhere a round button with a chevron in the page's upper right corner, where other windows have their × (MI.16b), clear of the card at the page's left, since a handle on a page that is no sheet reads as decoration: it lowers the dialog to a strip along the bottom with only that control and the title, shown as a plain dialog (`show()`, not `showModal()`, which would make the board inert), so the players can tap the board and the header, and raises it again, as a tap anywhere on the strip does. The caller keeps whether it is `lowered`, since the decision's Pick on the map lowers it too.
The app's labels use the guide's fonts (Federant for titles and big numbers, Libre Caslon Text, `--font-family-label`, for labels and kickers); IM Fell English SC (`--font-family-display`) stays on the card faces.
The play screen's notices are `Notice` slips of the guide's paper (MI.2), each with its kicker and its actions as outlined pills, stacked at the foot of the map (`#notices`).
The investigator cards are parchment in both themes, like printed cards and the location tiles.

## Extension points

- **A new event:** its line (or `undefined` for bookkeeping) in `eventLine`'s `switch`, which fails to compile until it has one, with en and de strings under `log`.
- **A new game symbol:** cut it from the symbol sheet into `symbols/<name>.svg` (one path, 100×100 box, no colour) and draw it with `mask: url(...)`.
- **A part that changes on a phone:** add its rules to the phone block of its stylesheet (same query as in `tokens.css`), and a size to the phone block of `tokens.css`; hide what the phone leaves out rather than rendering per screen size.
