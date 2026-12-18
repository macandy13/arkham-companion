# Game state

The whole table is one serialisable value, [`GameState`](../../packages/engine/src/state.ts).

- Every physical card is one `CardInstance` with a unique ID, its card code and exactly one [`Zone`](../../packages/engine/src/zone.ts), so moving a card anywhere is the same operation.
- The state stores codes, not card data; rules look stats up in the `CardDb`.
- A card's `code` is the card that shows. `faceUp` turns a card whose two sides share a code (a location revealed, an encounter card drawn); a card whose back is a card of its own (`CardStats.back`: a Bystander's story side, a location's night side) becomes that card instead (`FlipCard` → `CardCodeChanged`). Swapping a location for a set-aside version of it (`SwapCard`, locations only) trades the two instances' codes rather than their places, so the version keeps everything the state holds by the card's ID: attachments, enemies and investigators at it, connections and its map cell; a location's version enters unrevealed, the replaced card's tokens leave play with it unless the swap moves them (`SwapCard.tokens`), and the replaced card waits set aside for the swap back. A changed card's ability uses start afresh.
- Investigators are not card instances but seats with their own record. They hold tokens the way a card does (`Investigator.tokens`: damage, horror, clues, resources and the doom on their player cards), so one event changes any holder's tokens ([`TokensChanged`](../../packages/engine/src/events.ts), naming a `cardId` or an `investigatorId`), the reducer applies both with one helper ([`withTokenDelta`](../../packages/engine/src/tokens.ts)), and `heldTokens` reads a count for either. A kind held none of is left out, so `Investigator.health` and `sanity` are only the printed limits; damage and horror count against them (`remainingHealth`).
- A card beneath a location or the act is in the `beneath` zone of its host: out of play, face down until something flips it. `DrawCard` from `beneath(location)` draws the top card there like an encounter card, so it is turned up and spawns like a drawn enemy (Smoke and Mirrors' suspects); the board view counts those under `facedownBeneath` and lists the cards beneath the act under `encounter.beneathAct`.
- A card put into play next to the act or agenda deck (Tough Crowd, Ooze and Filth) is in the `nextToDeck` zone of that deck (`nextToDeck('agenda')`): in play, so its abilities are active and its doom counts, but at no location, and it stays as the deck advances, unlike a card attached to the current act or agenda. The board view lists them under `encounter.nextToAct` and `encounter.nextToAgenda`.
- Every draw of an encounter card is one [`DrawCard`](../../packages/engine/src/handle_encounter.ts): the top card of `from` (the encounter deck for the mythos draw and surge, `encounterDraw`; a scenario deck; `beneath(location)`), or with `pick` the first card of `from`'s zones that fits a `match` (deck before discard, `discardSkipped` discarding what lies above) or one `card` a search found. Whatever the zone, the card goes through `revealDrawn` into `resolving` and is placed by `placeDrawnCard`, so revelation, peril, surge and spawn are the same for all. Several cards one ability draws ("draw the top 3 cards", `drawTopEncounterCards`) are one [`DrawEncounterCards`](../../packages/engine/src/handle_encounter.ts): it moves the top cards into the `drawn` zone (`drawnTogether`, resetting an emptied deck), so a surge or shuffle meanwhile can't touch them, and asks the drawer which to resolve first (`drawOrder`, prompt `decision.chooseDrawOrder`), each option a `DrawCard` with that `card` pick from `drawnZone`, followed by the same command for the rest; the last card's draw is placed like any other (`continueWith: placeDrawnCard`).
- A weakness drawn from a player deck ([`DrawWeakness`](../../packages/engine/src/handle_encounter.ts), ME.26a) is a new `CardInstance` that remembers its owner (`CardInstance.owner`), then is drawn like an encounter card (`revealDrawn`: revelation, peril, surge, spawn). The app doesn't track player decks or discard piles, so an owned card that is discarded or defeated goes to `outOfGame`, back to its owner (`isPlayerCard`, `discardPileOf`), never to the encounter discard; only Victory X still sends a defeated weakness enemy to the victory display (`enemyDefeatedEvent`). When its owner is eliminated, each of their weaknesses in play is removed from the game wherever it is (`investigatorLeavesEvents`).

- A random pick by hand ("a set-aside location at random", "a random investigator") is one [`PickAtRandom`](../../packages/engine/src/handle_random.ts) among card or investigator ids, drawn with the seeded RNG like a shuffle, so it replays and undoes like any step. The pick stays in `GameMeta.lastRandomPick` with a running number, for the screen to show the pick it asked for.
- Scenario counters the players name (time, shelter, the strength of the abyss) live in `GameState.counters`, by name in the order added. [`ChangeScenarioCounter`](../../packages/engine/src/handle_counters.ts) steps one by `by` (adding it at 0 first, so `by: 0` adds it) and `RemoveScenarioCounter` takes it off; both produce `ScenarioCounterChanged` with `from` and `to`, which the game log words. A counter is game state, not campaign log: like tokens on a scenario card it ends with the scenario, and only what a resolution tells the players to record goes into the log.

Location connections come from the symbols the cards print, plus a graph on each [`GameMap`](../../packages/engine/src/map.ts) for those no card prints.

- [`printedConnections`](../../packages/engine/src/board.ts) derives an edge for each pair of locations in play where one's connection symbols (`CardStats.connectsTo`, on the side that is up) name the other's symbol, one-way when only one of them prints it (rules "Investigator actions against enemies", Move). They are derived on every call, never stored, so revealing a location or one entering or leaving play changes them with nothing to keep in sync.
- `GameMap.connections` holds the declared edges: card text such as the Main Path's "is connected to each other Woods location", and those effects add or remove (`AddConnection`, `RemoveConnection`). Such an edge counts once both its ends are in play, so a scenario may declare it for a location still set aside.
- `GameMap.cutConnections` holds the printed connections card text removed ("is no longer connected to"): `RemoveConnection` removes a declared edge and cuts what the cards print of it, on the map of its `from` location, so no move it allows is left. `openConnections` leaves those moves out while the symbols say otherwise (a two-way connection cut one way stays open the other, `uncutPrintedConnections`), since printed edges are derived and there is nothing else to remove. A cut is not a blocked move: hunters and "nearest" still count a blocked connection, so blocking needs a check at the move instead. A cut lasts until the scenario adds the connection back (`AddConnection`); the field is absent until the first cut, so older saves load unchanged.
- `openConnections` is both, printed first, without the declared edges the printed ones already allow; `neighbours`, `shortestPaths` (hunters, "nearest") and the map view all read it.
- Each map also keeps its book layout (`GameMap.layout`, cells on a grid three times finer than a card), which only the screen reads.
- A whole new map joins the board with `AddMap`; a single location joins a map already there with `PutLocationIntoPlay`, which sets its layout cell too (`LayoutCellSet`), and leaves with `RemoveLocation`, which first moves the investigators and enemies there to another location (`handleRemoveLocation`).

[`checkInvariants`](../../packages/engine/src/invariants.ts) states what must always hold; tests run it after every command.

```ts
interface GameState {
  meta: GameMeta;                        // scenario, round, phase, turn, lead, rng, queue, ended, …
  campaign?: CampaignLog;
  investigators: Investigator[];
  cards: Record<InstanceId, CardInstance>;
  order: Record<ZoneKey, InstanceId[]>;  // index 0 is the top of a deck
  board: Board;                          // maps with connections and layout
  chaosBag: ChaosToken[];
  chaosBagChanges: ChaosBagChange[];   // in-game bag changes that last for the campaign
  storyRecordedInGame?: string[];      // story keys the players wrote in the log during the game
  counters?: ScenarioCounter[];        // the players' named counters on the scenario card
  sealedTokens: SealedToken[];         // out of the bag on a card, until released
  agenda: StageDeckState; act: StageDeckState; // current card of each deck
  scenario: unknown;                     // per-scenario state
  pending: Decision[];                   // open questions for the players
}
```

**Several agenda or act decks** (Black Stars Rise): `StageDeckState` holds the first deck's top card in `current` and each further deck's in `more`, keyed by `DeckNumber` (2–4). A further deck is its own zone, `{ kind: 'agendaDeck', number: 2 }` (`zoneKey` `agendaDeck:2`), and commands that act on a deck (`Advance`, `ResetDeck`) name it with `number`; absent means the first; an `Advance` that a further deck's own card asks for, without a number, advances that card's deck ("advance" on Threads of Fate's act 2 means its own deck). `currentCardIds` lists the current card of every deck; the board view lists them as `agendas` and `acts` (`agenda` and `act` are the first). Each agenda's threshold counts `doomTowards`: all doom in play but that on the other current agendas.

## Extension points

- **A new field:** add it in `state.ts`, give it a value in `emptyState()` and the reducer case that creates it, and an invariant if it can become inconsistent.
- **A new zone:** add a `Zone` kind with its `zoneKey` and its check in `validateZone` ([`placement.ts`](../../packages/engine/src/placement.ts)); if cards there count as in play, add it to `isInPlay` ([`doom.ts`](../../packages/engine/src/doom.ts)), which the compiler won't flag.
- **Moving cards or tokens:** use the shared event builders in `placement.ts` (`clearTokensEvents` takes a card or an investigator) and [`investigators.ts`](../../packages/engine/src/investigators.ts), not hand-built events.
