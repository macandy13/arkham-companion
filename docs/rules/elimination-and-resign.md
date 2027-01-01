# Elimination and resign

[Elimination](https://arkhamdb.com/rules#Elimination), [resign](https://arkhamdb.com/rules#Resign).
Card rulings: [Story assets and earned cards](cards/story-assets.md).

- Defeat or resigning eliminates the investigator. Resigning is not a defeat.
  Test: [`packages/engine/src/elimination.test.ts › an investigator who %s › ends their turn`](../../packages/engine/src/elimination.test.ts#L154)
  Test: [`packages/engine/src/campaign/resolution.test.ts › proposeResolution › kills only the investigators who did not resign`](../../packages/engine/src/campaign/resolution.test.ts#L731)
  Test: [`packages/scenarios/src/at_deaths_doorstep/at_deaths_doorstep.test.ts › At Death's Doorstep resolutions › kills tank, who did not resign, and spares seeker, who resigned, when they are trapped (R3)`](../../packages/scenarios/src/at_deaths_doorstep/at_deaths_doorstep.test.ts#L622)
  - The lasting effects on an eliminated investigator end with them, as their cards leave play ([Leaves Play](https://arkhamdb.com/rules#Leaves_Play)); the app drops the reminders on them.
    Test: [`packages/engine/src/reminders.test.ts › a reminder on what leaves the scenario › ends the reminders on bob as he resigns, keeping the one on alice`](../../packages/engine/src/reminders.test.ts#L265)
    Test: [`packages/engine/src/lasting_modifiers.test.ts › Modify › ends alice’s +2 willpower as she $how`](../../packages/engine/src/lasting_modifiers.test.ts#L167)
- Resign is an action ability a card offers ("[action] Resign."): the Parlor, the Main Path and The Midnight Masks' agendas. Like Parley it provokes no attacks of opportunity.
  Test: [`packages/engine/src/card_actions.test.ts › UseCardAction › resigns the investigator who takes a Resign action`](../../packages/engine/src/card_actions.test.ts#L173)
  Test: [`packages/engine/src/card_actions.test.ts › UseCardAction › with alice engaged with a ready ghoul › provokes none for Resign`](../../packages/engine/src/card_actions.test.ts#L505)
  - The only other way is a card effect that makes investigators resign ("Each investigator immediately resigns", Emergent Evils in Smoke and Mirrors), which takes no action, so provokes no attacks of opportunity, and happens in whatever phase the effect resolves ([The Arkham Grimoire v1.1](https://images-cdn.fantasyflightgames.com/filer_public/4e/da/4eda7782-c983-47cc-8d9f-ae372a44d87b/arkham_grimoire_v11.pdf), "Resign": only abilities with the Resign designator are actions).
    Test: [`packages/engine/src/elimination.test.ts › Resign › lets an effect resign Bob immediately outside the investigation phase`](../../packages/engine/src/elimination.test.ts#L518)
  - New Horizons' Loading Dock prints it only on its Day card; the Night card gains it once its combat test is passed (by hand).
    Test: [`packages/scenarios/src/new_horizons/new_horizons.test.ts › New Horizons acts and locations › lets the investigators $resign at the $side Loading Dock`](../../packages/scenarios/src/new_horizons/new_horizons.test.ts#L464)
- On elimination:
  - "when the game ends" effects on their weaknesses in play trigger, then those weaknesses are removed, wherever they are: an enemy engaged with another investigator or at a location too ([FAQ v2.5](https://images-cdn.fantasyflightgames.com/filer_public/c1/d0/c1d0fab6-7fa6-4ce2-af6a-16416381a19b/ahc_faq_v25_february_2026-web.pdf), errata to "Elimination", step 0). The app leaves a "when the game ends" ability to the players.
    Test: [`packages/engine/src/weaknesses.test.ts › DrawWeakness › removes a weakness of alice $name from the game when she is defeated`](../../packages/engine/src/weaknesses.test.ts#L178)
    - So is a weakness of an encounter set that a card put into their threat area (Poisoned, Mark of Elokoss, The Blood Blight): it "remains a part of that investigator's deck" ([Weakness](https://arkhamdb.com/rules#Weakness)), so it never lands in the encounter discard pile.
      Test: [`packages/engine/src/elimination.test.ts › a weakness of an encounter set in alice’s threat area › leaves the game as alice $how, while her Frozen in Fear goes to the encounter discard`](../../packages/engine/src/elimination.test.ts#L102)
      Test: [`packages/scenarios/src/the_untamed_wilds/the_untamed_wilds.test.ts › The Untamed Wilds agenda 1, Expedition into the Wild, as it advances › takes the tank’s own Poisoned out of the game when the 1 damage defeats them, and leaves the set-aside one`](../../packages/scenarios/src/the_untamed_wilds/the_untamed_wilds.test.ts#L316)
      Test: [`packages/scenarios/src/river_of_blood/river_of_blood.test.ts › River of Blood’s set-aside The Blood Blight › leaves the game with the tank, whose threat area holds it as they are defeated, not for the encounter discard`](../../packages/scenarios/src/river_of_blood/river_of_blood.test.ts#L76)
  - Cards they control and all their out-of-play cards are removed from the game.
    Test: [`packages/engine/src/elimination.test.ts › an investigator who %s › removes the cards they control from the game`](../../packages/engine/src/elimination.test.ts#L150)
  - Cards they own but don't control stay until they leave play, and are then removed.
  - Their clues go to their location, and their resources return to the pool. Where a card forbids placing clues on that location, the clues return to the pool too ([Where Doom Awaits' act 2](cards/restrictions.md)).
    Test: [`packages/engine/src/elimination.test.ts › an investigator who %s › puts their clues on their location`](../../packages/engine/src/elimination.test.ts#L128)
  - Their keys go to their location too ([Keys](keys.md)).
    Test: [`packages/engine/src/keys.test.ts › the keys of an eliminated investigator › puts the skull key Alice held on the Lobby as she is defeated`](../../packages/engine/src/keys.test.ts#L576)
  - Engaged enemies are placed unengaged at that location and otherwise keep their state.
    Test: [`packages/engine/src/elimination.test.ts › an investigator who %s › leaves their enemy at the location, unengaged, with its damage and exhaustion`](../../packages/engine/src/elimination.test.ts#L133)
    Test: [`packages/engine/src/elimination.test.ts › an investigator who %s › leaves the enemies of the others engaged`](../../packages/engine/src/elimination.test.ts#L141)
  - Other cards in their threat area go to the appropriate discard pile.
    Test: [`packages/engine/src/elimination.test.ts › an investigator who %s › discards the cards in their threat area without their doom`](../../packages/engine/src/elimination.test.ts#L145)
- A new lead investigator is chosen if needed, from those still in the scenario.
  Test: [`packages/engine/src/elimination.test.ts › the lead investigator leaving › asks the group for a new lead when several investigators remain`](../../packages/engine/src/elimination.test.ts#L273)
  Test: [`packages/engine/src/elimination.test.ts › the lead investigator leaving › makes the last remaining investigator the lead without asking`](../../packages/engine/src/elimination.test.ts#L317)
  - One effect that eliminates several investigators ("each investigator … is defeated") eliminates them together ([simultaneous resolution](https://arkhamdb.com/rules#Priority_of_Simultaneous_Resolution)), so the new lead comes from those left afterwards.
  - Another investigator who leaves before the group has chosen (a later attack of the same enemy phase) can't be chosen either: the engine asks again among those left, or makes the one left the lead.
    Test: [`packages/engine/src/elimination.test.ts › the lead investigator leaving › while the group still chooses, the enemy phase defeats bob too › makes carol, the one left, the lead`](../../packages/engine/src/elimination.test.ts#L357)
    Test: [`packages/engine/src/elimination.test.ts › the lead investigator leaving › while the group still chooses, the enemy phase defeats bob too › asks again among carol and dave, who are still in`](../../packages/engine/src/elimination.test.ts#L372)
  - If nobody is left, the scenario ends with "no resolution", and the players read the scenario's "if no resolution was reached" entry in the campaign guide (Learn to Play).
    Test: [`packages/engine/src/elimination.test.ts › the last investigator leaving › ends the scenario without a resolution`](../../packages/engine/src/elimination.test.ts#L402)
  - Unless the current act's objective is met by that departure: "Objective – If each undefeated investigator has resigned, advance" (The Doom of Eztli's act 3, At Death's Doorstep's Escape the Cage) holds once nobody is left and at least one of them resigned, the others defeated. The act then advances, and its back names the resolution ("If an investigator resigned with the Relic of Ages … (→R1). Otherwise (→R3)"), instead of the scenario ending with no resolution first, which would leave the back unread. The card's text wins over the Rules Reference's "If there are no remaining players, the scenario ends" (Golden Rule), and FFG's erratum to Court of the Outsiders reads the same way: "If each surviving investigator has resigned, immediately advance to act 3b" ([FAQ v2.5](https://images-cdn.fantasyflightgames.com/filer_public/c1/d0/c1d0fab6-7fa6-4ce2-af6a-16416381a19b/ahc_faq_v25_february_2026-web.pdf)). It needs at least one investigator who resigned: everyone defeated ends with no resolution, which the guide covers on its own ("Each investigator was defeated").
    Test: [`packages/engine/src/triggers.test.ts › objectives on each undefeated investigator having resigned › $name`](../../packages/engine/src/triggers.test.ts#L3745)
    Test: [`packages/scenarios/src/at_deaths_doorstep/at_deaths_doorstep.test.ts › At Death's Doorstep acts' backs › ends in R1 as Escape the Cage advances once each undefeated investigator has resigned`](../../packages/scenarios/src/at_deaths_doorstep/at_deaths_doorstep.test.ts#L275)
  - Investigators one effect eliminates together leave at one timing point, so such an objective is met once, after the last of them.
    Test: [`packages/engine/src/triggers.test.ts › objectives on each undefeated investigator having resigned › $name`](../../packages/engine/src/triggers.test.ts#L3745)
- A card ability can defeat an investigator outright; what follows from that is only what the ability says ([investigator defeat](https://arkhamdb.com/rules#Investigator_Defeat)).
  Test: [`packages/engine/src/elimination.test.ts › DefeatInvestigator › records that a card effect defeated the investigator`](../../packages/engine/src/elimination.test.ts#L442)
  Test: [`packages/engine/src/elimination.test.ts › DefeatInvestigator › defeats an investigator outside their turn and the investigation phase`](../../packages/engine/src/elimination.test.ts#L453)
- Eliminated investigators still count for per-investigator values, and only there ([Elimination](https://arkhamdb.com/rules#Elimination)): otherwise they are no longer in the game, so "if there are exactly 1 or 2 investigators in the game" (Miskatonic Quad, Merchant District) counts only those still playing.
  Test: [`packages/engine/src/card_actions.test.ts › a fast action during your turn with 1 or 2 investigators in the game › offers alice the action with $game: $offered`](../../packages/engine/src/card_actions.test.ts#L1264)
  Test: [`packages/engine/src/doom.test.ts › Advance the act › keeps the starting player count after bob is defeated, so alice alone cannot pay`](../../packages/engine/src/doom.test.ts#L975)
  - Strange Signs' "2 clues instead if there are 3 or 4 investigators in the game" counts only the investigators still playing.
    Test: [`packages/scenarios/src/blood_on_the_altar/cards.test.ts › Strange Signs › adds 1 clue on a fail with 4 investigators seated, 2 of them defeated`](../../packages/scenarios/src/blood_on_the_altar/cards.test.ts#L58)
    Test: [`packages/scenarios/src/blood_on_the_altar/cards.test.ts › Strange Signs › adds $clues clues to alice’s location when she gets a $result with $investigators investigators`](../../packages/scenarios/src/blood_on_the_altar/cards.test.ts#L71)
- The Sealed Exit's resign returns the investigator's clues to the token pool, and their keys stay on the location as they leave.
  Test: [`packages/scenarios/src/the_pit_of_despair/the_pit_of_despair.test.ts › The Pit of Despair keys at the Idol Chamber, the Altar to Dagon and the Sealed Exit › lets Roland, holding the green key, resign at the Sealed Exit, his clues returned and his keys left there`](../../packages/scenarios/src/the_pit_of_despair/the_pit_of_despair.test.ts#L436)
