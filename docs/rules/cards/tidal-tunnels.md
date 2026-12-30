# Tidal Tunnels

Card rulings for the boards of The Innsmouth Conspiracy whose locations lie on a grid (The Pit of Despair, In Too Deep, Devil Reef, Into the Maelstrom), from their campaign guides' "Location Adjacency" boxes, and for the Tidal Tunnel deck, whose locations come into play below, to the left or to the right of one already there (The Pit of Despair's acts).

- "During this scenario, adjacent locations are considered to be connected to one another": for the whole scenario, two locations one position apart, side by side or one above the other, are connected both ways. "Locations are only adjacent orthogonally (left, right, above, or below); they are not adjacent diagonally." Unlike The Cosmos's agendas ([cosmos.md](cosmos.md)), no card in play is needed.
  Test: [`packages/engine/src/scenario_adjacency.test.ts › adjacent locations in a scenario that connects them throughout › connects the chamber to the tunnel below it, and that tunnel to the corner one beside it, but not the chamber to the corner tunnel diagonally away`](../../../packages/engine/src/scenario_adjacency.test.ts#L33)
  Test: [`packages/engine/src/scenario_adjacency.test.ts › adjacent locations in a scenario that connects them throughout › leaves the chamber and the tunnel below it unconnected in a scenario that doesn’t`](../../../packages/engine/src/scenario_adjacency.test.ts#L42)
