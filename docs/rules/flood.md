# Flood levels

[Flood Tokens](https://arkhamdb.com/rules#Flood_Tokens) (The Innsmouth Conspiracy).

- A location is unflooded, partially flooded or fully flooded; the level has no effect of its own, only card effects read it. A location without a flood token is unflooded. Increasing steps the level up one (unflooded → partial → full) and decreasing steps it down one; a fully flooded location stays full when increased and an unflooded one stays unflooded when decreased. Some effects set a level directly.
  Test: [`packages/engine/src/flood.test.ts › changing a location’s flood level › leaves the Harbour $to after a $change from $from`](../../packages/engine/src/flood.test.ts#L53)
- Only locations have a flood level.
  Test: [`packages/engine/src/flood.test.ts › changing a location’s flood level › refuses to flood an enemy, which is no location`](../../packages/engine/src/flood.test.ts#L61)
- Card effects flood a location ("After it is revealed: Increase its flood level").
  Test: [`packages/engine/src/flood.test.ts › a card effect that floods › partially floods the Slums as Alice reveals it ("After it is revealed: Increase its flood level")`](../../packages/engine/src/flood.test.ts#L79)
- For card effects, "flooded" means partially or fully flooded.
  Test: [`packages/engine/src/flood.test.ts › a card effect that floods › raises only the flooded Harbour as the agenda advances ("Increase the flood level of each flooded location")`](../../packages/engine/src/flood.test.ts#L96)
  Test: [`packages/engine/src/flood.test.ts › which locations count as flooded › counts a $level Harbour among the locations flooded $flooded: $found`](../../packages/engine/src/flood.test.ts#L185)
- A scenario's setup can start locations partially or fully flooded; only the locations in play are flooded, set-aside ones are not.
  Test: [`packages/engine/src/setup.test.ts › compileSetup › partially floods the harbour and the slums on the map, but not the set-aside reef`](../../packages/engine/src/setup.test.ts#L470)
- A location that leaves play loses its flood token, like every token on it, and comes back unflooded.
  Test: [`packages/engine/src/flood.test.ts › a flooded location leaving play › takes its flood token off the Slums as it is set aside, so it comes back unflooded`](../../packages/engine/src/flood.test.ts#L212)
- A location that "cannot be fully flooded" (Underground River) stops at partially flooded: an increase from there and "becomes fully flooded" leave it partially flooded; it can still be lowered. "Becomes fully flooded" sets it to the nearest state it can have, partially flooded ([FAQ on Underground River](https://arkhamdb.com/card/07104)). The FAQ lets an unrevealed river be fully flooded until it is revealed; the app caps it unrevealed too, which nothing reads, so the result after the reveal is the same.
  Test: [`packages/engine/src/flood.test.ts › a location that cannot be fully flooded › leaves the river $to after a $change from $from`](../../packages/engine/src/flood.test.ts#L136)
