# Children of Blood

Card rulings for [Skill tests](../skill-tests.md) and [Enemy keywords](../enemy-keywords.md).
A campaign can bring a chaos token or keyword of its own, which only its cards use; its rules live here, not on the general pages.

## Blood token

The blood token comes with Children of Blood, not the Core Set (2026) ([campaign guide](https://images-cdn.fantasyflightgames.com/filer_public/a8/9c/a89c98b9-9de4-4b6c-8110-80fedbdcdb60/ahc106_campaign_guide-web.pdf), p. 3):

- If a test with a blood token fails, 1 blood token revealed during it is sealed on the tester (only for the first blood token of the test).
- At most 3 are sealed on one investigator, and at most 12 are in the bag and sealed together.
- Added tokens stay in the bag for the campaign.
- Some resolutions (River of Blood, New Horizons) release the sealed ones back into the bag.
- A blood token revealed outside a skill test has no effect unless a card says so.
- Encounter cards check for, and can release, blood tokens sealed on an investigator.
- Blood Money's skull counts only the blood tokens sealed on the investigator taking the test: 1 more than that number, so -1 with none on them; tokens sealed on another investigator don't count.
  Test: [`packages/engine/src/skill_modifiers.test.ts › skillTestSuggestion: a symbol token the table decides › reads "-X, X 1 more than the blood tokens sealed on you" with $sealed: $value`](../../../packages/engine/src/skill_modifiers.test.ts#L643)

## Predator

[Campaign guide](https://images-cdn.fantasyflightgames.com/filer_public/a8/9c/a89c98b9-9de4-4b6c-8110-80fedbdcdb60/ahc106_campaign_guide-web.pdf), p. 4: in the enemy phase, after hunters move and before enemies attack, each ready, unengaged predator deals 1 damage to a non-Elite enemy at its location with a lower fight value than its own.
Between several, it picks the one with the lowest remaining health; the guide names no tie-break, so the players choose.
The app reads the keyword from the card text and shows it on the enemy; the players resolve it by hand until MC3.2 (#598) automates it.
Test: [`packages/carddata/src/keywords.test.ts › parseKeywords › reads Predator among the keywords of its line`](../../../packages/carddata/src/keywords.test.ts#L14)
