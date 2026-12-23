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

## Friends in Low Places (interlude)

The interlude between New Horizons and Blood Money ([campaign guide](https://images-cdn.fantasyflightgames.com/filer_public/a8/9c/a89c98b9-9de4-4b6c-8110-80fedbdcdb60/ahc106_campaign_guide-web.pdf), pp. 18–20):

- With exactly 12 blood tokens in the campaign's bag Charlie Kane flees and each investigator suffers 1 mental trauma; the lead's choice is skipped ([how the bag is counted](../campaign.md)).
  Test: [`packages/scenarios/src/children_of_blood/friends_in_low_places.test.ts › Friends in Low Places › gives each investigator 1 mental trauma with exactly 12 blood tokens in the bag, asking nothing`](../../../packages/scenarios/src/children_of_blood/friends_in_low_places.test.ts#L30)
- With any other count the lead investigator decides whether to thank Charlie or ask him along.
  Test: [`packages/scenarios/src/children_of_blood/friends_in_low_places.test.ts › Friends in Low Places › asks the lead what to tell Charlie Kane with another number of blood tokens`](../../../packages/scenarios/src/children_of_blood/friends_in_low_places.test.ts#L46)
  - Thanking him gives each investigator 2 bonus experience.
    Test: [`packages/scenarios/src/children_of_blood/friends_in_low_places.test.ts › Friends in Low Places › gives each investigator 2 bonus experience when the lead thanks Charlie`](../../../packages/scenarios/src/children_of_blood/friends_in_low_places.test.ts#L59)
  - Asking him along brings him only when all three hold: Julia Stern spared or killed, the search completed, and no Blood Blight in any deck, which the players answer (the log lacks the copies the sealed tokens give). Otherwise nothing changes.
    Test: [`packages/scenarios/src/children_of_blood/friends_in_low_places.test.ts › Friends in Low Places › asks the players about The Blood Blight after "$julia" and "$search", as Charlie may join`](../../../packages/scenarios/src/children_of_blood/friends_in_low_places.test.ts#L79)
    Test: [`packages/scenarios/src/children_of_blood/friends_in_low_places.test.ts › Friends in Low Places › writes nothing after "$julia" and "$search", as Charlie stays away`](../../../packages/scenarios/src/children_of_blood/friends_in_low_places.test.ts#L97)
    Test: [`packages/scenarios/src/children_of_blood/friends_in_low_places.test.ts › Friends in Low Places › writes nothing when someone has The Blood Blight`](../../../packages/scenarios/src/children_of_blood/friends_in_low_places.test.ts#L139)
  - If he joins, any one investigator may become the bearer of Charlie Kane; nobody has to.
    Test: [`packages/scenarios/src/children_of_blood/friends_in_low_places.test.ts › Friends in Low Places › lets one investigator, picked by the players, take Charlie Kane when nobody has The Blood Blight`](../../../packages/scenarios/src/children_of_blood/friends_in_low_places.test.ts#L107)
    Test: [`packages/scenarios/src/children_of_blood/friends_in_low_places.test.ts › Friends in Low Places › writes nothing when the players leave Charlie Kane out`](../../../packages/scenarios/src/children_of_blood/friends_in_low_places.test.ts#L129)
