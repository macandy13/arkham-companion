# Barriers

In Too Deep (The Innsmouth Conspiracy), from its Campaign Guide setup ("Barriers"): barriers are resource tokens placed between two locations.

- If there are 1 or more barriers between two locations, investigators cannot move from one of those locations to the other, even if they are connected. Moves along other paths are unaffected.
  Test: [`packages/engine/src/barriers.test.ts › an investigator moving past barriers › stops Alice moving from the Station to the Bookshop while 1 barrier stands between them`](../../packages/engine/src/barriers.test.ts#L95)
  Test: [`packages/engine/src/barriers.test.ts › an investigator moving past barriers › lets Alice move to the Grocery, whose path holds no barrier, past the barred Bookshop`](../../packages/engine/src/barriers.test.ts#L131)
- The block holds for a move by a card effect too ("even if they are connected"), unless the effect says to ignore barriers (the cultist token's "move to the connecting location to the east, ignoring all barriers").
  Test: [`packages/engine/src/barriers.test.ts › an investigator moving past barriers › stops a card moving Alice to the Bookshop too, "even if they are connected"`](../../packages/engine/src/barriers.test.ts#L103)
  Test: [`packages/engine/src/barriers.test.ts › an investigator moving past barriers › lets a card move Alice to the Bookshop "ignoring all barriers"`](../../packages/engine/src/barriers.test.ts#L118)
- Each barrier is removed one at a time; the path opens only once the last one is gone. Removing more than there are leaves none.
  Test: [`packages/engine/src/barriers.test.ts › placing and removing barriers between two locations › leaves $left between the Station and the Bookshop after $delta on $placed`](../../packages/engine/src/barriers.test.ts#L44)
  Test: [`packages/engine/src/barriers.test.ts › an investigator moving past barriers › lets Alice move to the Bookshop once its last barrier is removed`](../../packages/engine/src/barriers.test.ts#L139)
- A barrier is placed between a location and a connecting location; the app refuses one between locations that are not connected (our reading: every card that places a barrier names a connecting location).
  Test: [`packages/engine/src/barriers.test.ts › placing and removing barriers between two locations › refuses a barrier between the Station and the Jail, which are not connected`](../../packages/engine/src/barriers.test.ts#L75)
- A location that leaves play takes the barriers around it away, as they stood between it and another location (our reading; no In Too Deep location leaves play).
  Test: [`packages/engine/src/barriers.test.ts › placing and removing barriers between two locations › takes the barriers around the Bookshop away as it leaves play`](../../packages/engine/src/barriers.test.ts#L85)
- "The number of barriers between your location and all connecting locations" (the elder thing token) adds up the barriers on every path from that location.
  Test: [`packages/engine/src/barriers.test.ts › the barriers between a location and all its connecting locations › scares Alice once per barrier around the Station, 2 toward the Bookshop and 1 toward the Grocery`](../../packages/engine/src/barriers.test.ts#L150)
- The setup places the guide's barriers between the named locations as the game starts.
  Test: [`packages/engine/src/setup.test.ts › compileSetup › starts the game with 2 barriers between the harbour and the slums and 1 between the slums and the church`](../../packages/engine/src/setup.test.ts#L496)
- Not built yet: barriers do not stop enemies, except that a hunter follows the shortest path not blocked by barriers to the investigator it chose, and ignores them only when there is no such path. Every other enemy move ignores barriers. Until the hunter part is built, hunters move as if there were no barriers.
