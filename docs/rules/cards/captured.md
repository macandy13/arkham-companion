# Captured investigators

Card rulings for A Light in the Fog (The Innsmouth Conspiracy), where investigators are captured: by Oceiros Marsh's attack, by Taken Captive and by agenda 2's back. The Captured! story card says what happens, and its other side, Holding Cells, is where the captured wait.
Source: Captured! / Holding Cells (07252), Oceiros Marsh (07253), Taken Captive (07260), Unchanging as the Sea (07233).

## Being captured

- A captured investigator is removed from their location and placed in Holding Cells, which is no move, as they "cannot move" once captured ([Cannot](https://arkhamdb.com/rules#Cannot), [Move](https://arkhamdb.com/rules#Move)). Their engaged enemies stay at the old location, unengaged, as enemies cannot enter Holding Cells and an enemy is always at a location ([Being at No Location](https://arkhamdb.com/rules#Being_at_No_Location); an eliminated investigator's enemies stay the same way). No FAQ entry covers capture, so this is our reading of the card text, following elimination. They leave a vehicle they are in, as someone in a vehicle is at its location ([vehicles](../vehicles.md)).
  Test: [`packages/engine/src/capture.test.ts › an investigator being captured (CaptureInvestigator) › places Alice in Holding Cells, captured, and leaves the hatchling at the Lighthouse, where it engages Bob`](../../../packages/engine/src/capture.test.ts#L59)
  Test: [`packages/engine/src/capture.test.ts › an investigator being captured (CaptureInvestigator) › takes Alice out of the boat she was in`](../../../packages/engine/src/capture.test.ts#L82)
  Test: [`packages/engine/src/capture.test.ts › cards that capture and free investigators › captures Alice and Bob into Holding Cells as "Seized" advances`](../../../packages/engine/src/capture.test.ts#L219)
- A ready enemy left behind engages an investigator still at that location, and stays unengaged when nobody is ([Enemy Engagement](https://arkhamdb.com/rules#Enemy_Engagement)).
  Test: [`packages/engine/src/capture.test.ts › an investigator being captured (CaptureInvestigator) › places Alice in Holding Cells, captured, and leaves the hatchling at the Lighthouse, where it engages Bob`](../../../packages/engine/src/capture.test.ts#L59)
  Test: [`packages/engine/src/capture.test.ts › an investigator being captured (CaptureInvestigator) › leaves the hatchling unengaged at the Lighthouse when nobody else is there`](../../../packages/engine/src/capture.test.ts#L69)
- "Captured investigators cannot move, fight, or be engaged": a move of any kind, a fight and an engage action are refused, and neither a ready enemy at their location nor a card that says an enemy engages them engages them ([Cannot](https://arkhamdb.com/rules#Cannot)). An investigator who isn't captured is engaged as usual.
  Test: [`packages/engine/src/capture.test.ts › an investigator being captured (CaptureInvestigator) › refuses captured Alice a move`](../../../packages/engine/src/capture.test.ts#L97)
  Test: [`packages/engine/src/capture.test.ts › an investigator being captured (CaptureInvestigator) › refuses captured Alice a fight against the nursemaid in the cells with her`](../../../packages/engine/src/capture.test.ts#L107)
  Test: [`packages/engine/src/capture.test.ts › an investigator being captured (CaptureInvestigator) › refuses captured Alice an engage action`](../../../packages/engine/src/capture.test.ts#L119)
  Test: [`packages/engine/src/capture.test.ts › an investigator being captured (CaptureInvestigator) › keeps a ready nursemaid in the cells from engaging captured Alice`](../../../packages/engine/src/capture.test.ts#L131)
  Test: [`packages/engine/src/capture.test.ts › an investigator being captured (CaptureInvestigator) › leaves the nursemaid unengaged when a card says it engages captured Alice`](../../../packages/engine/src/capture.test.ts#L141)
  Test: [`packages/engine/src/capture.test.ts › an investigator being captured (CaptureInvestigator) › lets Bob, who is free, be engaged by the nursemaid as he comes into the cells`](../../../packages/engine/src/capture.test.ts#L163)
- Returning the assets in the captured investigator's hand slots to their hand and turning their mini-card sideways are the players' (the app doesn't track player cards); the keys they hold go where the capturing card says, written with the scenario.

- "Forced – When an investigator is captured: Advance this agenda" (agenda 2): the capture opens a window the current agenda and act hear, naming the captured investigator, so the agenda advances with the first capture, whichever card made it.
  Test: [`packages/engine/src/capture.test.ts › an agenda that advances when an investigator is captured (whenAnInvestigatorIsCaptured) › advances "Seized at Sea" to "Calm Sea" once Alice is captured`](../../../packages/engine/src/capture.test.ts#L260)

## Being freed

- "Free an investigator who is captured here" (Holding Cells): the investigator is no longer captured and stays in Holding Cells, from where they may move again through its connections.
  Test: [`packages/engine/src/capture.test.ts › a captured investigator being freed (FreeInvestigator) › lets Alice move out of Holding Cells once freed`](../../../packages/engine/src/capture.test.ts#L183)
  Test: [`packages/engine/src/capture.test.ts › cards that capture and free investigators › frees both as "Rescue" advances`](../../../packages/engine/src/capture.test.ts#L235)
