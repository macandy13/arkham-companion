# The road

Horror in High Gear (The Innsmouth Conspiracy), from its Campaign Guide setup ("Road X"): the investigators drive the Old Innsmouth Road, a line of locations from left ("rear") to right ("front") that occasionally branches into columns of two or three.

- "During this scenario, each location is connected to each location behind or ahead of it, but not to any other location on its column": a location connects to every location in the next column left and right of it, whatever its row, and to none in its own column (our reading: "behind or ahead" means the next column, as the road is "generally a straight line from left to right", although Fork in the Road's "any location ahead" means any distance; connecting further would let a car skip the locations between).
  Test: [`packages/engine/src/board.test.ts › a scenario whose locations connect to the next column behind and ahead (connectsNextColumns) › connects $from to $connected, none in its own column`](../../packages/engine/src/board.test.ts#L503)
- Once the locations behind have been set aside, the rearmost column still connects to the next one ahead (our reading: "behind or ahead" means the nearest column on either side, as columns only ever leave from the rear).
  Test: [`packages/engine/src/board.test.ts › a scenario whose locations connect to the next column behind and ahead (connectsNextColumns) › connects the study to the attic once the column between them is gone`](../../packages/engine/src/board.test.ts#L509)
