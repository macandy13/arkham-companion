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
  Test: [`packages/engine/src/skill_modifiers.test.ts › skillTestSuggestion: a symbol token the table decides › reads "-X, X 1 more than the blood tokens sealed on you" with $sealed: $value`](../../../packages/engine/src/skill_modifiers.test.ts#L779)

## Predator

[Campaign guide](https://images-cdn.fantasyflightgames.com/filer_public/a8/9c/a89c98b9-9de4-4b6c-8110-80fedbdcdb60/ahc106_campaign_guide-web.pdf), p. 4: in the enemy phase, after hunters move and before enemies attack, each ready, unengaged predator deals 1 damage to a non-Elite enemy at its location with a lower fight value than its own.
Between several, it picks the one with the lowest remaining health; the guide names no tie-break, so the players choose.
The app reads the keyword from the card text and shows it on the enemy; the players resolve it by hand until MC3.2 (#598) automates it.
Test: [`packages/carddata/src/keywords.test.ts › parseKeywords › reads Predator among the keywords of its line`](../../../packages/carddata/src/keywords.test.ts#L25)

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

## Blood Money

Read from the campaign guide (setup and resolutions) and the cards on ArkhamDB.

- Setup puts Office, Study, Dining Hall, Kitchen and the Foyer into play, with the investigators at the Foyer, and Priscilla Thomas at the Dining Hall.
  Test: [`packages/scenarios/src/blood_money/blood_money.test.ts › Blood Money setup › puts the five starting locations into play and starts the investigators at the Foyer`](../../../packages/scenarios/src/blood_money/blood_money.test.ts#L96)
  Test: [`packages/scenarios/src/blood_money/blood_money.test.ts › Blood Money setup › spawns Priscilla Thomas at the Dining Hall`](../../../packages/scenarios/src/blood_money/blood_money.test.ts#L135)
- A Suspicious Guest spawns at the Study, at the Office too with 2 or more investigators and at the Dining Hall with 3 or 4; the rest are removed down to 3, which go into the encounter deck.
  Test: [`packages/scenarios/src/blood_money/blood_money.test.ts › Blood Money setup › spawns Suspicious Guests at $guests with $players investigators, 3 more in the encounter deck`](../../../packages/scenarios/src/blood_money/blood_money.test.ts#L116)
- Howard Wilkes and Julia Stern are set aside in the version of the difficulty; the Master Bedroom always, the Balcony on Easy or Standard (left out on Hard or Expert).
  Test: [`packages/scenarios/src/blood_money/blood_money.test.ts › Blood Money setup › sets $howard and $julia aside on $difficulty, the Balcony too: $balcony`](../../../packages/scenarios/src/blood_money/blood_money.test.ts#L165)
- Every Child of Blood, every Spawn of Zburamoarte, the Sanguine Rebirths, the Sanguine Secrets enemies (never Morbid Rituals) and Chosen of Zburamoarte are set aside; the Afflicted set joins the encounter deck only with 3 or 4 investigators, and a cultist token joins the bag.
  Test: [`packages/scenarios/src/blood_money/blood_money.test.ts › Blood Money setup › sets aside the Children of Blood, Spawn of Zburamoarte, Sanguine Rebirth, the Sanguine Secrets enemies and Chosen of Zburamoarte`](../../../packages/scenarios/src/blood_money/blood_money.test.ts#L179)
  Test: [`packages/scenarios/src/blood_money/blood_money.test.ts › Blood Money setup › shuffles $afflicted Afflicted cards into the deck with $players investigators`](../../../packages/scenarios/src/blood_money/blood_money.test.ts#L216)
  Test: [`packages/scenarios/src/blood_money/blood_money.test.ts › Blood Money setup › adds a cultist token to the chaos bag`](../../../packages/scenarios/src/blood_money/blood_money.test.ts#L228)
- Agenda 2 is Feeding Frenzy (v. II) once the log says the investigators defeated Zburamoarte, else (v. I); Julia Stern stays out once River of Blood recorded that she was killed.
  Test: [`packages/scenarios/src/blood_money/blood_money.test.ts › Blood Money setup in the campaign › builds the agenda deck $agendas from the log`](../../../packages/scenarios/src/blood_money/blood_money.test.ts#L243)
  Test: [`packages/scenarios/src/blood_money/blood_money.test.ts › Blood Money setup in the campaign › sets $julia Julia Stern aside when the log says $story`](../../../packages/scenarios/src/blood_money/blood_money.test.ts#L251)
- Under a Blood Moon's back defeats every investigator still in the game, so the game ends without a resolution; Bloodbath advances to Resolution 1 when Howard Wilkes is defeated and to Resolution 2 when each surviving investigator has resigned.
  Test: [`packages/scenarios/src/blood_money/blood_money.test.ts › Blood Money agendas and acts › defeats each investigator still in the game as Under a Blood Moon, the last agenda, advances`](../../../packages/scenarios/src/blood_money/blood_money.test.ts#L261)
  Test: [`packages/scenarios/src/blood_money/blood_money.test.ts › Blood Money agendas and acts › ends the game in R1 as Bloodbath advances once Howard Wilkes is defeated`](../../../packages/scenarios/src/blood_money/blood_money.test.ts#L345)
  Test: [`packages/scenarios/src/blood_money/blood_money.test.ts › Blood Money agendas and acts › ends the game in R2 as Bloodbath advances once each surviving investigator has resigned`](../../../packages/scenarios/src/blood_money/blood_money.test.ts#L354)
- Deal or No Deal advances at the end of the round once Priscilla Thomas is out of play; its back puts the Master Bedroom and a set-aside Balcony into play (none on Hard or Expert, where it isn't set aside) and shuffles the set-aside Cultists and both Sanguine Rebirth into the encounter deck. Its clues, the released tokens and the Balcony's connections stay by hand.
  Test: [`packages/scenarios/src/blood_money/blood_money.test.ts › Blood Money agendas and acts › advances Deal or No Deal as the round ends once Priscilla Thomas is out of play`](../../../packages/scenarios/src/blood_money/blood_money.test.ts#L285)
  Test: [`packages/scenarios/src/blood_money/blood_money.test.ts › Blood Money agendas and acts › puts the Master Bedroom and, on Standard, the Balcony into play as Deal or No Deal advances, and shuffles the Cultists and Sanguine Rebirth in`](../../../packages/scenarios/src/blood_money/blood_money.test.ts#L273)
  Test: [`packages/scenarios/src/blood_money/blood_money.test.ts › Blood Money agendas and acts › leaves the Balcony out on Hard, where it is not set aside, as Deal or No Deal advances`](../../../packages/scenarios/src/blood_money/blood_money.test.ts#L311)
- Where Is Wilkes? advances after an investigator enters the Master Bedroom; its back spawns the set-aside Howard Wilkes there and advances agenda 1 if it is still in play. His attack or exhaustion, the clues and the Foyer's flip stay by hand.
  Test: [`packages/scenarios/src/blood_money/blood_money.test.ts › Blood Money agendas and acts › advances Where Is Wilkes? as an investigator enters the Master Bedroom`](../../../packages/scenarios/src/blood_money/blood_money.test.ts#L319)
  Test: [`packages/scenarios/src/blood_money/blood_money.test.ts › Blood Money agendas and acts › spawns the Howard Wilkes the difficulty set aside at the Master Bedroom as Where Is Wilkes? advances, and advances agenda 1a`](../../../packages/scenarios/src/blood_money/blood_money.test.ts#L304)
  Test: [`packages/scenarios/src/blood_money/blood_money.test.ts › Blood Money agendas and acts › leaves agenda 2 alone as Where Is Wilkes? advances once agenda 1 is gone`](../../../packages/scenarios/src/blood_money/blood_money.test.ts#L335)
- Investigator Defeat: each defeated investigator is killed, whatever the ending.
  Test: [`packages/scenarios/src/blood_money/blood_money.test.ts › Blood Money resolutions › kills the investigator defeated during the game, whatever the resolution`](../../../packages/scenarios/src/blood_money/blood_money.test.ts#L415)
- R1 records that the investigators stopped the children of blood and wins the campaign; R2 records that they failed, with 1 physical and 1 mental trauma, and still wins it; no resolution records the failure and loses it.
  Test: [`packages/scenarios/src/blood_money/blood_money.test.ts › Blood Money resolutions › R1 records that the investigators stopped the children of blood and wins the campaign`](../../../packages/scenarios/src/blood_money/blood_money.test.ts#L384)
  Test: [`packages/scenarios/src/blood_money/blood_money.test.ts › Blood Money resolutions › R2 records that they failed, gives 1 physical and 1 mental trauma and wins the campaign`](../../../packages/scenarios/src/blood_money/blood_money.test.ts#L429)
  Test: [`packages/scenarios/src/blood_money/blood_money.test.ts › Blood Money resolutions › without a resolution, as Under a Blood Moon defeats the tank, records that they failed and loses the campaign`](../../../packages/scenarios/src/blood_money/blood_money.test.ts#L440)
- The epilogue follows the log: Epilogue 1 after a failure; after stopping the children of blood, Epilogue 2 if Zburamoarte was defeated (and 4 if Julia Stern was spared), else Epilogue 3.
  Test: [`packages/scenarios/src/blood_money/blood_money.test.ts › Blood Money resolutions › R1 in a campaign whose log says $story names $epilogue`](../../../packages/scenarios/src/blood_money/blood_money.test.ts#L407)
