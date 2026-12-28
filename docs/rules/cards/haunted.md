# Haunted

Card rulings for The Circle Undone's haunted locations and the cards that resolve haunted abilities outside an investigation. The keyword itself is on [card abilities and modifiers](../card-abilities-and-modifiers.md).
Source: [Haunted](https://arkhamdb.com/rules#Haunted) and the cards named below.

## Resolving haunted abilities by card text

- Shapes in the Mist ("Revelation – Resolve each haunted ability on your location") resolves the haunted abilities of the drawer's location as it is revealed: Victorian Halls costs them 1 action, the Master Bedroom takes 1 of their clues.
  Test: [`packages/scenarios/src/disappearance_at_the_twilight_estate/cards.test.ts › Disappearance at the Twilight Estate haunted abilities › leaves alice $actions actions and $clues clues as Shapes in the Mist haunts her in the $name`](../../../packages/scenarios/src/disappearance_at_the_twilight_estate/cards.test.ts#L132)
- Shadow Hound ("Forced – After Shadow Hound attacks you: Resolve each haunted ability on your location") resolves them for the investigator it attacked, after the attack's damage.
  Test: [`packages/scenarios/src/disappearance_at_the_twilight_estate/cards.test.ts › Disappearance at the Twilight Estate haunted abilities › moves 1 of alice’s clues onto the Master Bedroom after a Shadow Hound engaged with her attacks`](../../../packages/scenarios/src/disappearance_at_the_twilight_estate/cards.test.ts#L149)
- The Secret Name's Moldy Halls ("Haunted – Lose 3 resources") costs the investigator who fails to investigate it 3 resources, the Witch House Ruins ("Haunted – Lose 1 action") 1 action.
  Test: [`packages/scenarios/src/the_secret_name/cards.test.ts › The Secret Name haunted locations › leaves alice $resources resources and $actions actions after she fails to investigate the $name`](../../../packages/scenarios/src/the_secret_name/cards.test.ts#L34)
- Realm of Torment ("Forced – When your turn begins: Resolve each haunted ability on your location") resolves them for the investigator in whose threat area it is as their turn begins; "When your turn ends: Test [willpower] (3). If you succeed, discard Realm of Torment" discards it on a pass and keeps it on a fail.
  Test: [`packages/scenarios/src/disappearance_at_the_twilight_estate/cards.test.ts › Realm of Torment in alice’s threat area, alice in the Victorian Halls ("Haunted – Lose 1 action") › costs alice 1 action as her turn begins`](../../../packages/scenarios/src/disappearance_at_the_twilight_estate/cards.test.ts#L220)
  Test: [`packages/scenarios/src/disappearance_at_the_twilight_estate/cards.test.ts › Realm of Torment in alice’s threat area, alice in the Victorian Halls ("Haunted – Lose 1 action") › is in the $zone after alice tests willpower with a $result as her turn ends`](../../../packages/scenarios/src/disappearance_at_the_twilight_estate/cards.test.ts#L233)

## Haunted abilities that ask or hand over

- "You must either discard an asset you control or take 1 damage" (Billiards Room) and "take 1 horror, or choose and discard an asset you control" (Joe Mazurewicz's Room) ask the investigator; the asset is discarded by the players, as the game doesn't know the assets, so both options are always offered ([Must](https://arkhamdb.com/rules#Must)).
  Test: [`packages/scenarios/src/disappearance_at_the_twilight_estate/cards.test.ts › Disappearance at the Twilight Estate haunted abilities › hands the asset discard to the players when alice fails to investigate the Billiards Room and picks it`](../../../packages/scenarios/src/disappearance_at_the_twilight_estate/cards.test.ts#L165)
  Test: [`packages/scenarios/src/disappearance_at_the_twilight_estate/cards.test.ts › Disappearance at the Twilight Estate haunted abilities › deals alice 1 damage when she fails to investigate the Billiards Room and picks the damage`](../../../packages/scenarios/src/disappearance_at_the_twilight_estate/cards.test.ts#L178)
  Test: [`packages/scenarios/src/the_secret_name/cards.test.ts › The Secret Name haunted rooms that discard, ask or move › deals alice 1 horror when she fails to investigate Joe Mazurewicz’s Room and picks the horror`](../../../packages/scenarios/src/the_secret_name/cards.test.ts#L77)
  Test: [`packages/scenarios/src/the_secret_name/cards.test.ts › The Secret Name haunted rooms that discard, ask or move › hands the asset discard to the players when alice fails to investigate Joe Mazurewicz’s Room and picks it`](../../../packages/scenarios/src/the_secret_name/cards.test.ts#L90)
- "You must either place 1 of your clues on Frank Elwood's Room, or place 1 doom on the current agenda" offers the clue only to an investigator with a clue; without one the doom is placed without asking, as only that option can change the game state ([Must](https://arkhamdb.com/rules#Must)). Its doom doesn't advance the agenda by itself: the card doesn't say it can, so the threshold is checked in the next mythos phase ([agenda and doom](../agenda-and-doom.md)).
  Test: [`packages/scenarios/src/the_secret_name/cards.test.ts › The Secret Name haunted rooms that discard, ask or move › puts $roomClues clues on Frank Elwood’s Room and $doom doom on the agenda when alice, holding a clue, fails there and picks $option`](../../../packages/scenarios/src/the_secret_name/cards.test.ts#L107)
  Test: [`packages/scenarios/src/the_secret_name/cards.test.ts › The Secret Name haunted rooms that discard, ask or move › places 1 doom on the agenda without asking when alice, holding no clue, fails to investigate Frank Elwood’s Room`](../../../packages/scenarios/src/the_secret_name/cards.test.ts#L122)
  Test: [`packages/scenarios/src/the_secret_name/cards.test.ts › The Secret Name haunted rooms that discard, ask or move › leaves the agenda current with 1 doom of its threshold 1 after Frank Elwood’s Room places it`](../../../packages/scenarios/src/the_secret_name/cards.test.ts#L131)
- The Forbidding Shore asks the investigator: lose 1 action, or lose 2 resources. Without an action left only the resources are offered, and without a resource only the action, as only that one can change the game state ([Must](https://arkhamdb.com/rules#Must)).
  Test: [`packages/scenarios/src/union_and_disillusion/cards.test.ts › Union and Disillusion Forbidding Shore, alice there with 3 resources on her turn › leaves alice $actions actions and $resources resources when she fails to investigate it and picks $option`](../../../packages/scenarios/src/union_and_disillusion/cards.test.ts#L18)
  Test: [`packages/scenarios/src/union_and_disillusion/cards.test.ts › Union and Disillusion Forbidding Shore when alice can lose only one of the two › offers alice, with $name, only $offered when she fails to investigate it`](../../../packages/scenarios/src/union_and_disillusion/cards.test.ts#L50)
- "Choose and discard a card from your hand" (Office) is handed to the players, who know the hand.
  Test: [`packages/scenarios/src/disappearance_at_the_twilight_estate/cards.test.ts › Disappearance at the Twilight Estate haunted abilities › has alice choose and discard 1 card from her hand when she fails to investigate the Office`](../../../packages/scenarios/src/disappearance_at_the_twilight_estate/cards.test.ts#L191)

## Haunted abilities on the board

- Walter Gilman's Room discards the top 2 cards of the encounter deck.
  Test: [`packages/scenarios/src/the_secret_name/cards.test.ts › The Secret Name haunted rooms that discard, ask or move › discards the top 2 encounter cards when alice fails to investigate Walter Gilman’s Room`](../../../packages/scenarios/src/the_secret_name/cards.test.ts#L62)
- Salem Gaol, 1692 moves the investigator to Keziah's Room.
  Test: [`packages/scenarios/src/the_secret_name/cards.test.ts › The Secret Name haunted rooms that discard, ask or move › moves alice to Keziah’s Room when she fails to investigate Salem Gaol`](../../../packages/scenarios/src/the_secret_name/cards.test.ts#L151)
- Return to The Wages of Sin's Hangman's Brook, on its Spectral side, places 1 clue from the supply on itself.
  Test: [`packages/scenarios/src/return_to_the_wages_of_sin/cards.test.ts › Return to The Wages of Sin's Hangman's Brook, Spectral side, without clues › gets 1 clue from the supply when alice fails to investigate it`](../../../packages/scenarios/src/return_to_the_wages_of_sin/cards.test.ts#L10)
