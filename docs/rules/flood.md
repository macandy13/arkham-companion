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
- The Pit of Despair's agendas flood the caves: agenda 1 raises each revealed location a level and agenda 2 fully floods them, and each leaves the next agenda flooding every location revealed after it the same way. Sealed Exit and Underwater Cavern are fully flooded as they are revealed; Tidal Pool's shroud rises with its flood level.
  Test: [`packages/scenarios/src/the_pit_of_despair/the_pit_of_despair.test.ts › The Pit of Despair agendas flooding the caves › partially floods the revealed chamber, not the unrevealed tunnels, as agenda 1 advances`](../../packages/scenarios/src/the_pit_of_despair/the_pit_of_despair.test.ts#L182)
  Test: [`packages/scenarios/src/the_pit_of_despair/the_pit_of_despair.test.ts › The Pit of Despair agendas flooding the caves › floods the Fish Graveyard a level as Roland reveals it during agenda 2`](../../packages/scenarios/src/the_pit_of_despair/the_pit_of_despair.test.ts#L190)
  Test: [`packages/scenarios/src/the_pit_of_despair/the_pit_of_despair.test.ts › The Pit of Despair agendas flooding the caves › fully floods each revealed location as agenda 2 advances, the Underground River only partially`](../../packages/scenarios/src/the_pit_of_despair/the_pit_of_despair.test.ts#L199)
  Test: [`packages/scenarios/src/the_pit_of_despair/the_pit_of_despair.test.ts › The Pit of Despair agendas flooding the caves › fully floods the Fish Graveyard as Roland reveals it during agenda 3`](../../packages/scenarios/src/the_pit_of_despair/the_pit_of_despair.test.ts#L209)
  Test: [`packages/scenarios/src/the_pit_of_despair/the_pit_of_despair.test.ts › The Pit of Despair keys at the Idol Chamber, the Altar to Dagon and the Sealed Exit › fully floods the Sealed Exit as it is revealed`](../../packages/scenarios/src/the_pit_of_despair/the_pit_of_despair.test.ts#L416)
  Test: [`packages/scenarios/src/the_pit_of_despair/the_pit_of_despair.test.ts › The Pit of Despair locations and their keys › fully floods an Underwater Cavern as it is revealed`](../../packages/scenarios/src/the_pit_of_despair/the_pit_of_despair.test.ts#L567)
  Test: [`packages/scenarios/src/the_pit_of_despair/the_pit_of_despair.test.ts › The Pit of Despair locations and their keys › gives the $level Tidal Pool shroud $shroud and a face-down key as it is revealed`](../../packages/scenarios/src/the_pit_of_despair/the_pit_of_despair.test.ts#L580)
