# The Cosmos

Card rulings for the board in Before the Black Throne (The Circle Undone), from its campaign guide's "The Cosmos" and "Empty Space" and its agendas.
The board is a grid: locations sit in positions beside, above and below one another, and empty space fills positions no location holds.

- "Each location is connected to each location adjacent to it" (Wheel of Fortune, It Awaits, The Final Countdown): while the agenda is in play, two locations one position apart, side by side or one above the other, are connected both ways, whatever their symbols say. Diagonal positions and positions two apart aren't adjacent: the scenario doesn't define adjacent, so we follow The Pallid Mask's guide, "Locations are only adjacent orthogonally (left, right, above, and below), and are not adjacent diagonally."
  Test: [`packages/engine/src/cosmos_grid.test.ts › locations connected to each adjacent location (connectsAdjacent) › connects the Cosmic Ingress to the Cosmic Gate $where: $connected`](../../../packages/engine/src/cosmos_grid.test.ts#L61)
  Test: [`packages/engine/src/cosmos_grid.test.ts › locations connected to each adjacent location (connectsAdjacent) › connects nothing without the agenda in play`](../../../packages/engine/src/cosmos_grid.test.ts#L79)
  Test: [`packages/engine/src/cosmos_grid.test.ts › locations connected to each adjacent location (connectsAdjacent) › connects a location put into play next to another at once`](../../../packages/engine/src/cosmos_grid.test.ts#L85)
- Empty space is a facedown player card in a position: it is not a location and connects nothing. "A location can enter play in a position occupied by empty space. Should this happen, the empty space card is shuffled back into its owner's deck."
  Test: [`packages/engine/src/cosmos_grid.test.ts › empty space › lies in the cell it is placed in, and replays to the same state`](../../../packages/engine/src/cosmos_grid.test.ts#L104)
  Test: [`packages/engine/src/cosmos_grid.test.ts › empty space › gives way to a location put into play in its cell`](../../../packages/engine/src/cosmos_grid.test.ts#L128)
  Test: [`packages/engine/src/cosmos_grid.test.ts › empty space › is taken away again`](../../../packages/engine/src/cosmos_grid.test.ts#L117)
  Test: [`packages/engine/src/cosmos_grid.test.ts › locations connected to each adjacent location (connectsAdjacent) › connects nothing across empty space, which is no location`](../../../packages/engine/src/cosmos_grid.test.ts#L69)
- "A new location cannot enter play in a position already occupied by a location"; empty space can't go where a location or other empty space is either.
  Test: [`packages/engine/src/cosmos_grid.test.ts › empty space › refuses $name`](../../../packages/engine/src/cosmos_grid.test.ts#L166)
  Test: [`packages/engine/src/cosmos_grid.test.ts › empty space › refuses empty space where empty space already is`](../../../packages/engine/src/cosmos_grid.test.ts#L172)
- Empty space "counts as a location for the purposes of determining the distance between two locations" (the guide's "Empty Space"): while the agenda connects adjacent locations, a distance (nearest, "X locations away") may step through empty space beside a location or other empty space. Nothing moves into empty space ("cannot be entered by enemies or investigators"), so a move still needs a connection. A hunter picks the nearest investigator by this distance, then steps only into a connecting location one step nearer; when its way leads through empty space it stays, as at a Barricade ([hunter.md](../hunter.md)).
  Test: [`packages/engine/src/cosmos_grid.test.ts › distance across empty space › counts the Cosmic Gate $distance away from the Ingress: $name`](../../../packages/engine/src/cosmos_grid.test.ts#L259)
  Test: [`packages/engine/src/cosmos_grid.test.ts › distance across empty space › lets nobody move into empty space: the move between still needs a connection`](../../../packages/engine/src/cosmos_grid.test.ts#L267)
  Test: [`packages/engine/src/cosmos_grid.test.ts › a hunter in the Cosmos › $name`](../../../packages/engine/src/cosmos_grid.test.ts#L324)
