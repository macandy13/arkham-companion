# Captured investigators

Card rulings for A Light in the Fog (The Innsmouth Conspiracy), where investigators are captured: by Oceiros Marsh's attack, by Taken Captive and by agenda 2's back. The Captured! story card says what happens, and its other side, Holding Cells, is where the captured wait.
Source: Captured! / Holding Cells (07252), Oceiros Marsh (07253), Taken Captive (07260), Unchanging as the Sea (07233).

## Being captured

- A captured investigator is removed from their location and placed in Holding Cells, which is no move, as they "cannot move" once captured ([Cannot](https://arkhamdb.com/rules#Cannot), [Move](https://arkhamdb.com/rules#Move)). Their engaged enemies stay at the old location, unengaged, as enemies cannot enter Holding Cells and an enemy is always at a location ([Being at No Location](https://arkhamdb.com/rules#Being_at_No_Location); an eliminated investigator's enemies stay the same way). They leave a vehicle they are in, as someone in a vehicle is at its location ([vehicles](../vehicles.md)).
  Test: [`packages/engine/src/capture.test.ts › an investigator being captured (CaptureInvestigator) › places Alice in Holding Cells, captured, and leaves the hatchling at the Lighthouse, where it engages Bob`](../../../packages/engine/src/capture.test.ts#L55)
  Test: [`packages/engine/src/capture.test.ts › an investigator being captured (CaptureInvestigator) › takes Alice out of the boat she was in`](../../../packages/engine/src/capture.test.ts#L78)
  Test: [`packages/engine/src/capture.test.ts › cards that capture and free investigators › captures Alice and Bob into Holding Cells as "Seized" advances`](../../../packages/engine/src/capture.test.ts#L191)
- A ready enemy left behind engages an investigator still at that location, and stays unengaged when nobody is ([Enemy Engagement](https://arkhamdb.com/rules#Enemy_Engagement)).
  Test: [`packages/engine/src/capture.test.ts › an investigator being captured (CaptureInvestigator) › places Alice in Holding Cells, captured, and leaves the hatchling at the Lighthouse, where it engages Bob`](../../../packages/engine/src/capture.test.ts#L55)
  Test: [`packages/engine/src/capture.test.ts › an investigator being captured (CaptureInvestigator) › leaves the hatchling unengaged at the Lighthouse when nobody else is there`](../../../packages/engine/src/capture.test.ts#L65)
- "Captured investigators cannot move, fight, or be engaged": a move of any kind, a fight and an engage action are refused, and a ready enemy at their location does not engage them ([Cannot](https://arkhamdb.com/rules#Cannot)). An investigator who isn't captured is engaged as usual.
  Test: [`packages/engine/src/capture.test.ts › an investigator being captured (CaptureInvestigator) › refuses captured Alice a move`](../../../packages/engine/src/capture.test.ts#L93)
  Test: [`packages/engine/src/capture.test.ts › an investigator being captured (CaptureInvestigator) › refuses captured Alice a fight against the nursemaid in the cells with her`](../../../packages/engine/src/capture.test.ts#L103)
  Test: [`packages/engine/src/capture.test.ts › an investigator being captured (CaptureInvestigator) › refuses captured Alice an engage action`](../../../packages/engine/src/capture.test.ts#L115)
  Test: [`packages/engine/src/capture.test.ts › an investigator being captured (CaptureInvestigator) › keeps a ready nursemaid in the cells from engaging captured Alice`](../../../packages/engine/src/capture.test.ts#L127)
  Test: [`packages/engine/src/capture.test.ts › an investigator being captured (CaptureInvestigator) › lets Bob, who is free, be engaged by the nursemaid as he comes into the cells`](../../../packages/engine/src/capture.test.ts#L137)
- Returning the assets in the captured investigator's hand slots to their hand and turning their mini-card sideways are the players' (the app doesn't track player cards); the keys they hold go where the capturing card says, written with the scenario.

## Being freed

- "Free an investigator who is captured here" (Holding Cells): the investigator is no longer captured and stays in Holding Cells, from where they may move again through its connections.
  Test: [`packages/engine/src/capture.test.ts › a captured investigator being freed (FreeInvestigator) › lets Alice move out of Holding Cells once freed`](../../../packages/engine/src/capture.test.ts#L157)
  Test: [`packages/engine/src/capture.test.ts › cards that capture and free investigators › frees both as "Rescue" advances`](../../../packages/engine/src/capture.test.ts#L207)
