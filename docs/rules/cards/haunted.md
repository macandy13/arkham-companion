# Haunted

Card rulings for The Circle Undone's haunted locations and the cards that resolve haunted abilities outside an investigation. The keyword itself is on [card abilities and modifiers](../card-abilities-and-modifiers.md).
Source: [Haunted](https://arkhamdb.com/rules#Haunted) and the cards named below.

## Resolving haunted abilities by card text

- Shapes in the Mist ("Revelation – Resolve each haunted ability on your location") resolves the haunted abilities of the drawer's location as it is revealed: Victorian Halls costs them 1 action, the Master Bedroom takes 1 of their clues.
  Test: [`packages/scenarios/src/disappearance_at_the_twilight_estate/cards.test.ts › Disappearance at the Twilight Estate haunted abilities › leaves alice $actions actions and $clues clues as Shapes in the Mist haunts her in the $name`](../../../packages/scenarios/src/disappearance_at_the_twilight_estate/cards.test.ts#L126)
- Shadow Hound ("Forced – After Shadow Hound attacks you: Resolve each haunted ability on your location") resolves them for the investigator it attacked, after the attack's damage.
  Test: [`packages/scenarios/src/disappearance_at_the_twilight_estate/cards.test.ts › Disappearance at the Twilight Estate haunted abilities › moves 1 of alice’s clues onto the Master Bedroom after a Shadow Hound engaged with her attacks`](../../../packages/scenarios/src/disappearance_at_the_twilight_estate/cards.test.ts#L143)
- The Secret Name's Moldy Halls ("Haunted – Lose 3 resources") costs the investigator who fails to investigate it 3 resources, the Witch House Ruins ("Haunted – Lose 1 action") 1 action.
  Test: [`packages/scenarios/src/the_secret_name/cards.test.ts › The Secret Name haunted locations › leaves alice $resources resources and $actions actions after she fails to investigate the $name`](../../../packages/scenarios/src/the_secret_name/cards.test.ts#L19)
