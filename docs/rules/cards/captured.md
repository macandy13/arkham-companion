# Captured investigators

Card rulings for A Light in the Fog (The Innsmouth Conspiracy), where investigators are captured: by Oceiros Marsh's attack, by Taken Captive and by agenda 2's back. The Captured! story card says what happens, and its other side, Holding Cells, is where the captured wait.
Source: Captured! / Holding Cells (07252), Oceiros Marsh (07253), Taken Captive (07260), Unchanging as the Sea (07233).

## Being captured

- A captured investigator is removed from their location and placed in Holding Cells: no move, so nothing that happens on entering or leaving a location triggers. Their engaged enemies stay where they were, unengaged, as a captured investigator "cannot be engaged", and they leave a vehicle they are in (our reading: the card places them, and a vehicle can't come along).
  Test: [`packages/engine/src/capture.test.ts › an investigator being captured (CaptureInvestigator) › places Alice in Holding Cells, captured, and leaves the hatchling at the Lighthouse, unengaged`](../../../packages/engine/src/capture.test.ts#L55)
  Test: [`packages/engine/src/capture.test.ts › an investigator being captured (CaptureInvestigator) › takes Alice out of the boat she was in`](../../../packages/engine/src/capture.test.ts#L66)
- "Captured investigators cannot move, fight, or be engaged": a move of any kind, a fight and an engage action are refused, and a ready enemy at their location does not engage them ([Cannot](https://arkhamdb.com/rules#Cannot)). An investigator at Holding Cells who isn't captured is engaged as usual.
  Test: [`packages/engine/src/capture.test.ts › an investigator being captured (CaptureInvestigator) › refuses captured Alice a move`](../../../packages/engine/src/capture.test.ts#L81)
  Test: [`packages/engine/src/capture.test.ts › an investigator being captured (CaptureInvestigator) › refuses captured Alice a fight against the nursemaid in the cells with her`](../../../packages/engine/src/capture.test.ts#L91)
  Test: [`packages/engine/src/capture.test.ts › an investigator being captured (CaptureInvestigator) › refuses captured Alice an engage action`](../../../packages/engine/src/capture.test.ts#L103)
  Test: [`packages/engine/src/capture.test.ts › an investigator being captured (CaptureInvestigator) › keeps a ready nursemaid in the cells from engaging captured Alice`](../../../packages/engine/src/capture.test.ts#L115)
  Test: [`packages/engine/src/capture.test.ts › an investigator being captured (CaptureInvestigator) › lets Bob, who is free, be engaged by the nursemaid as he comes into the cells`](../../../packages/engine/src/capture.test.ts#L125)
- Returning the assets in the captured investigator's hand slots to their hand and turning their mini-card sideways are the players' (the app doesn't track player cards); the keys they hold go where the capturing card says, written with the scenario.
  Test: [`packages/engine/src/capture.test.ts › cards that capture and free investigators › captures Alice and Bob into Holding Cells as "Seized" advances`](../../../packages/engine/src/capture.test.ts#L175)

## Being freed

- "Free an investigator who is captured here" (Holding Cells): the investigator is no longer captured and stays in Holding Cells, from where they may move again through its connections.
  Test: [`packages/engine/src/capture.test.ts › a captured investigator being freed (FreeInvestigator) › lets Alice move out of Holding Cells once freed`](../../../packages/engine/src/capture.test.ts#L141)
  Test: [`packages/engine/src/capture.test.ts › cards that capture and free investigators › frees both as "Rescue" advances`](../../../packages/engine/src/capture.test.ts#L191)
