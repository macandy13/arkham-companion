# The Cosmos

Card rulings for the board in Before the Black Throne (The Circle Undone), from its campaign guide's "The Cosmos" and "Empty Space" and its agendas.
The board is a grid: locations sit in positions beside, above and below one another, and empty space fills positions no location holds.

- "Each location is connected to each location adjacent to it" (Wheel of Fortune, It Awaits, The Final Countdown): while the agenda is in play, two locations one position apart, side by side or one above the other, are connected both ways, whatever their symbols say. Diagonal positions and positions two apart aren't adjacent: the scenario doesn't define adjacent, so we follow The Pallid Mask's guide, "Locations are only adjacent orthogonally (left, right, above, and below), and are not adjacent diagonally."
  Test: [`packages/engine/src/cosmos_grid.test.ts › locations connected to each adjacent location (connectsAdjacent) › connects the Cosmic Ingress to the Cosmic Gate $where: $connected`](../../../packages/engine/src/cosmos_grid.test.ts#L56)
  Test: [`packages/engine/src/cosmos_grid.test.ts › locations connected to each adjacent location (connectsAdjacent) › connects nothing without the agenda in play`](../../../packages/engine/src/cosmos_grid.test.ts#L74)
  Test: [`packages/engine/src/cosmos_grid.test.ts › locations connected to each adjacent location (connectsAdjacent) › connects a location put into play next to another at once`](../../../packages/engine/src/cosmos_grid.test.ts#L80)
- Empty space is a facedown player card in a position: it is not a location and connects nothing. "A location can enter play in a position occupied by empty space. Should this happen, the empty space card is shuffled back into its owner's deck."
  Test: [`packages/engine/src/cosmos_grid.test.ts › empty space › lies in the cell it is placed in, and replays to the same state`](../../../packages/engine/src/cosmos_grid.test.ts#L99)
  Test: [`packages/engine/src/cosmos_grid.test.ts › empty space › gives way to a location put into play in its cell`](../../../packages/engine/src/cosmos_grid.test.ts#L123)
  Test: [`packages/engine/src/cosmos_grid.test.ts › empty space › is taken away again`](../../../packages/engine/src/cosmos_grid.test.ts#L112)
  Test: [`packages/engine/src/cosmos_grid.test.ts › locations connected to each adjacent location (connectsAdjacent) › connects nothing across empty space, which is no location`](../../../packages/engine/src/cosmos_grid.test.ts#L64)
- "A new location cannot enter play in a position already occupied by a location"; empty space can't go where a location or other empty space is either.
  Test: [`packages/engine/src/cosmos_grid.test.ts › empty space › refuses $name`](../../../packages/engine/src/cosmos_grid.test.ts#L161)
  Test: [`packages/engine/src/cosmos_grid.test.ts › empty space › refuses empty space where empty space already is`](../../../packages/engine/src/cosmos_grid.test.ts#L167)
- Not modelled: empty space "counts as a location for the purposes of determining the distance between two locations". Distance in the app follows connections, which empty space never has, so a count across the grid is done by hand.
