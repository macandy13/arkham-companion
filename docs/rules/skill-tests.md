# Skill tests

[Skill test timing](https://arkhamdb.com/rules#Skill_Test_Timing), [difficulty](https://arkhamdb.com/rules#Difficulty_skill_tests), [chaos tokens](https://arkhamdb.com/rules#Chaos_Tokens), [automatic failure/success](https://arkhamdb.com/rules#Automatic_Failure_Success).
Card rulings: [Resolution order](cards/resolution-order.md), [Children of Blood](cards/children-of-blood.md).

1. Determine the skill (willpower, intellect, combat or agility). Difficulty is the fight value, shroud, evade value, or the number in parentheses on the card, each with its active modifiers (Obscuring Fog's +2 shroud).
   Test: [`packages/engine/src/skill_modifiers.test.ts › suggestions on skill test decisions › raises Fight with the enemy's fight value as the difficulty`](../../packages/engine/src/skill_modifiers.test.ts#L691)
   Test: [`packages/engine/src/skill_tests.test.ts › Investigate at a location with attachments › names each attachment in the trace of the difficulty`](../../packages/engine/src/skill_tests.test.ts#L385)
   - An investigation tests intellect, unless the location says it "is investigated using" another skill "instead of the skill indicated by the investigation attempt" (the Arkham Woods' Old House, Cliffside and Tangled Thicket), a constant of its revealed side.
     Test: [`packages/engine/src/skill_tests.test.ts › Investigate a location investigated with another skill › tests alice’s $skill at the $side old house`](../../packages/engine/src/skill_tests.test.ts#L346)
     Test: [`packages/scenarios/src/the_devourer_below/cards.test.ts › The Devourer Below card abilities › Arkham Woods investigated with another skill › tests alice’s $skill as she investigates the $woodsName`](../../packages/scenarios/src/the_devourer_below/cards.test.ts#L221)
2. Commit cards: the tester commits any number, and each other investigator at the same location commits up to one. Each matching or wild icon gives +1.
3. Reveal a chaos token.
   Test: [`packages/engine/src/draw_tokens.test.ts › revealTokens › reveals $count of $bag: $revealed`](../../packages/engine/src/draw_tokens.test.ts#L358)
   - "After you reveal a chaos token from the chaos bag while investigating this location: Reveal and resolve an additional chaos token. (Limit once per test.)" (Lakeside; Wooden Bridge "during an evasion attempt at this location") adds one more reveal, which resolves like the first and can bring out more itself (a bless revealed as the extra token reveals another). The app makes it once the first reveal is done, a bless or curse it brought out included; no ruling orders the two, and the tokens that come out are the same either way (our reading). Once per test: a token ignored or cancelled afterwards still was revealed, so it adds no second extra reveal, and redrawing the first token keeps the extra one. A second frost ends all reveals, the extra one too. Lakeside counts for the location investigated, also from elsewhere (In the Know); Wooden Bridge for an evasion by an investigator there.
     Test: [`packages/engine/src/draw_tokens.test.ts › a draw at a location that adds a chaos token to the test › draws $drawn from $bag, one reveal and an extra one`](../../packages/engine/src/draw_tokens.test.ts#L113)
     Test: [`packages/engine/src/draw_tokens.test.ts › a draw at a location that adds a chaos token to the test › starts the extra reveal anew, so redrawing the first token keeps it`](../../packages/engine/src/draw_tokens.test.ts#L117)
     Test: [`packages/engine/src/draw_tokens.test.ts › a draw at a location that adds a chaos token to the test › stays finished once $what is $state, as the extra reveal is once per test`](../../packages/engine/src/draw_tokens.test.ts#L136)
     Test: [`packages/scenarios/src/return_to_the_devourer_below/cards.test.ts › Arkham Woods (Lakeside and Wooden Bridge) › has alice reveal $extra additional token investigating the $woodsName`](../../packages/scenarios/src/return_to_the_devourer_below/cards.test.ts#L68)
     Test: [`packages/scenarios/src/return_to_the_devourer_below/cards.test.ts › Arkham Woods (Lakeside and Wooden Bridge) › has alice reveal 1 additional token investigating the Lakeside from elsewhere (In the Know)`](../../packages/scenarios/src/return_to_the_devourer_below/cards.test.ts#L76)
     Test: [`packages/scenarios/src/return_to_the_devourer_below/cards.test.ts › Arkham Woods (Lakeside and Wooden Bridge) › has alice reveal $extra additional token evading at the $woodsName`](../../packages/scenarios/src/return_to_the_devourer_below/cards.test.ts#L93)
     - The odds the skill test dialog shows count the extra token.
       Test: [`packages/engine/src/skill_test_odds.test.ts › skillTestOdds › reveals one more token investigating a lake that adds one: -1 and -1 fail, -1 and 0 pass`](../../packages/engine/src/skill_test_odds.test.ts#L136)
4. Resolve its symbol:
   Test: [`packages/engine/src/skill_modifiers.test.ts › skillTestSuggestion: scenario reference card › takes a symbol token modifier from the side for the difficulty, with its effect text`](../../packages/engine/src/skill_modifiers.test.ts#L397)
   - skull, cultist, tablet and elder thing use the scenario reference card,
     - a "-X" token counts what its reference card names (enemies, doom, clues, Fire!, the act's or agenda's number, the vengeance points in the victory display) as the test resolves, "you" being the tester and "your location" where they are, held within a printed "(max 5)" or "(min 3)"; vengeance counts only the cards already in the victory display, as a cleared location goes there only as the scenario ends ([Vengeance X](https://arkhamdb.com/rules#Vengeance_X));
       Test: [`packages/engine/src/skill_modifiers.test.ts › skillTestSuggestion: a symbol token the table decides › counts only the Pit Viper’s 2 vengeance, not the cleared ruins (vengeance 1) still in play`](../../packages/engine/src/skill_modifiers.test.ts#L565)
       Test: [`packages/engine/src/skill_modifiers.test.ts › skillTestSuggestion: a symbol token the table decides › reads "$effect" on the table: $value`](../../packages/engine/src/skill_modifiers.test.ts#L548)
       Test: [`packages/scenarios/src/the_gathering/the_gathering.test.ts › The Gathering skull token › is -X on Standard, X being the Ghoul enemies at the location, engaged ones included`](../../packages/scenarios/src/the_gathering/the_gathering.test.ts#L183)
     - a token whose number changes with a condition ("-2, -4 instead at a Ritual Site") takes the number for where the tester is,
       Test: [`packages/engine/src/skill_modifiers.test.ts › skillTestSuggestion: a symbol token the table decides › reads "$effect" on the table: $value`](../../packages/engine/src/skill_modifiers.test.ts#L548)
     - a token that says "Reveal another token" makes the tester reveal one more, like a bless, always or while its condition holds as it comes out ("If there are no [[Cultist]] enemies in play"); one with no printed number counts as 0 (our reading: no number means no modifier), so the tokens it brings out decide the test;
       Test: [`packages/engine/src/draw_tokens.test.ts › a draw with a symbol token that says "Reveal another token" › draws $drawn from two cultists and a −1 while $revealing reveal another`](../../packages/engine/src/draw_tokens.test.ts#L83)
       Test: [`packages/engine/src/draw_tokens.test.ts › a draw with a symbol token that says "Reveal another token" › goes on from a drawn cultist that reveals another, and then is finished`](../../packages/engine/src/draw_tokens.test.ts#L91)
       Test: [`packages/engine/src/skill_modifiers.test.ts › skillTestSuggestion: a symbol token the table decides › counts a cultist that says "Reveal another token" and prints no number as 0, with the -1 after it`](../../packages/engine/src/skill_modifiers.test.ts#L635)
       Test: [`packages/scenarios/src/night_of_the_zealot/reference_cards.test.ts › The Gathering reference card › makes alice reveal another token after $revealing on $difficulty`](../../packages/scenarios/src/night_of_the_zealot/reference_cards.test.ts#L107)
       Test: [`packages/scenarios/src/night_of_the_zealot/reference_cards.test.ts › The Midnight Masks reference card › makes alice reveal another token after $revealing on hard $cultists`](../../packages/scenarios/src/night_of_the_zealot/reference_cards.test.ts#L208)
       Test: [`packages/scenarios/src/night_of_the_zealot/reference_cards.test.ts › The Devourer Below reference card › makes alice reveal another token after $revealing on $difficulty with an Ancient One $ancientOne`](../../packages/scenarios/src/night_of_the_zealot/reference_cards.test.ts#L259)
     - what the token does beyond its number (take horror, place doom on the nearest [[Cultist]] enemy, place your clues on your location) resolves once the players answer the test, for each symbol token revealed (in the order they came out: our reading, no rule orders them): an effect that doesn't depend on the outcome ("If there is …", checked then) before the abilities that wait for the outcome (ST.6), and an "If you fail, …" effect only on a fail, after those abilities, as one of the test's results (ST.7, as the Rules Reference lists "If this test is successful…" effects), and an "If you fail, after this skill test, …" effect once the test has ended (ST.8): the Hard skulls' search of the encounter deck and discard pile for a [[Ghoul]] or [[Monster]] enemy, drawn like any encounter card, then the encounter deck is shuffled (the engine draws the first match, deck first, instead of letting the tester pick, as for every encounter search: [encounter searches](cards/encounter-searches.md), #346); the app learns the outcome with the answer, so nothing resolves earlier. Known gap: the engine applies the token's result before the option's results instead of letting the tester pick the order, as it does for all ST.7 results (#1850);
       Test: [`packages/engine/src/token_effects.test.ts › symbol token effects in a skill test › makes alice take $horror horror for the cultist token when she answers $outcome`](../../packages/engine/src/token_effects.test.ts#L104)
       Test: [`packages/engine/src/token_effects.test.ts › symbol token effects in a skill test › deals alice $damage damage for the tablet token with a Ghoul $where, though she passes`](../../packages/engine/src/token_effects.test.ts#L114)
       Test: [`packages/engine/src/token_effects.test.ts › symbol token effects in a skill test › resolves the effect of each symbol token revealed: the tablet and the cultist on a fail`](../../packages/engine/src/token_effects.test.ts#L122)
       Test: [`packages/engine/src/token_effects.test.ts › symbol token effects in a skill test › deals the tablet’s damage before the reaction to the fail, and the cultist’s horror after it`](../../packages/engine/src/token_effects.test.ts#L131)
       Test: [`packages/engine/src/token_effects.test.ts › symbol token effects in a skill test › deals alice the skull’s damage only after her failed test ended: $steps on a $outcome`](../../packages/engine/src/token_effects.test.ts#L170)
       Test: [`packages/scenarios/src/night_of_the_zealot/reference_cards.test.ts › The Gathering reference card › engages alice with the Ghoul from under the encounter deck for the skull on hard when she answers $outcome`](../../packages/scenarios/src/night_of_the_zealot/reference_cards.test.ts#L121)
       Test: [`packages/scenarios/src/night_of_the_zealot/reference_cards.test.ts › The Devourer Below reference card › engages alice with a Monster from the encounter discard pile for the skull on hard when she fails`](../../packages/scenarios/src/night_of_the_zealot/reference_cards.test.ts#L275)
       Test: [`packages/scenarios/src/night_of_the_zealot/reference_cards.test.ts › The Gathering reference card › shuffles the encounter deck after the skull’s search on hard when alice answers $outcome: $shuffled`](../../packages/scenarios/src/night_of_the_zealot/reference_cards.test.ts#L138)
       Test: [`packages/scenarios/src/night_of_the_zealot/reference_cards.test.ts › The Midnight Masks reference card › places 1 doom $places for the cultist on $difficulty`](../../packages/scenarios/src/night_of_the_zealot/reference_cards.test.ts#L169)
       Test: [`packages/scenarios/src/night_of_the_zealot/reference_cards.test.ts › The Gathering reference card › makes alice take $horror horror for the cultist on $difficulty when she answers $outcome`](../../packages/scenarios/src/night_of_the_zealot/reference_cards.test.ts#L77)
       Test: [`packages/scenarios/src/night_of_the_zealot/reference_cards.test.ts › The Gathering reference card › wounds alice for the tablet on $difficulty with a Ghoul at her location`](../../packages/scenarios/src/night_of_the_zealot/reference_cards.test.ts#L91)
       Test: [`packages/scenarios/src/night_of_the_zealot/reference_cards.test.ts › The Midnight Masks reference card › leaves alice $clues.alice of her 2 clues for the tablet on $difficulty when she answers $outcome`](../../packages/scenarios/src/night_of_the_zealot/reference_cards.test.ts#L187)
       Test: [`packages/scenarios/src/night_of_the_zealot/reference_cards.test.ts › The Devourer Below reference card › places $doom doom on the nearest enemy for the cultist on $difficulty`](../../packages/scenarios/src/night_of_the_zealot/reference_cards.test.ts#L224)
       Test: [`packages/scenarios/src/night_of_the_zealot/reference_cards.test.ts › The Devourer Below reference card › wounds alice for the tablet on $difficulty with a Monster at her location`](../../packages/scenarios/src/night_of_the_zealot/reference_cards.test.ts#L242)
       Test: [`packages/engine/src/token_effects.test.ts › symbol token effects in a skill test › uses the side of the reference card for the difficulty: none on Hard here`](../../packages/engine/src/token_effects.test.ts#L229)
   - elder sign uses the tester's investigator card,
   - and auto-fail fails the test.
5. Modified skill = base skill plus icons, the token's modifier and active effects.
   Test: [`packages/engine/src/skill_modifiers.test.ts › skillTestSuggestion: base values, the players' modifier and tokens › starts from the investigator skill and the printed difficulty`](../../packages/engine/src/skill_modifiers.test.ts#L102)
   - "While attempting to evade Hunting Nightgaunt, double the negative modifier of each revealed chaos token": each negative token modifier of a test to evade it counts twice, a symbol token's from the scenario reference card too ([FAQ 01172](https://arkhamdb.com/card/01172)), a positive one once; fighting it changes nothing, and the auto-fail still makes the skill 0. The dialog's result and its odds count it.
     Test: [`packages/engine/src/skill_modifiers.test.ts › skillTestSuggestion: an enemy that doubles negative tokens while evaded › $name`](../../packages/engine/src/skill_modifiers.test.ts#L829)
     Test: [`packages/engine/src/skill_modifiers.test.ts › skillTestSuggestion: an enemy that doubles negative tokens while evaded › doubles the -1 of alice’s evade action against the gaunt in its decision’s suggestion`](../../packages/engine/src/skill_modifiers.test.ts#L835)
     Test: [`packages/engine/src/board_view.test.ts › a skill test outside any decision › doubles the -1 and the odds of alice evading the gaunt, the test being about it`](../../packages/engine/src/board_view.test.ts#L355)
     - Sure Gamble ends the effect (FAQ 01172); the app doesn't know it, so the players correct the result with their modifier.
6. Success if the skill is at or above the difficulty.
   Test: [`packages/engine/src/board_view.test.ts › a skill test outside any decision › takes alice's willpower 3 against 3 with $input to $skill, a $outcome by $margin`](../../packages/engine/src/board_view.test.ts#L343)
   - Auto-fail sets the skill to 0, and auto-success sets the difficulty to 0.
     Test: [`packages/engine/src/skill_modifiers.test.ts › skillTestSuggestion: base values, the players' modifier and tokens › makes the skill 0 and the test a fail on auto-fail, as a step of the trace`](../../packages/engine/src/skill_modifiers.test.ts#L179)
   - Reactions and forced effects on "succeeded/failed" trigger here.
7. Apply results in an order the tester chooses (clue discovered, damage dealt, card effects), including "if this test succeeds/fails" effects.
   - Known gap: the engine applies them in a fixed order (the option's results as listed) instead of asking the tester (#1850).
   - "After you succeed/fail" abilities are not results: they trigger in step 6, before these (Rules Reference, "Skill Test Results and Advanced Timing").
     Test: [`packages/engine/src/triggers.test.ts › trigger bus › abilities after a basic action's test › fires for the investigated location and its attachment, before the clue`](../../packages/engine/src/triggers.test.ts#L764)
   - That includes "after you successfully investigate" and "after attached location is successfully investigated" (Obscuring Fog is discarded before the clue is discovered).
   - A card's own test ("After you fail this test") triggers them the same way, and its end (ST.8) comes after its results; an ability about an investigate, fight or evade action does not hear a card's test.
     Test: [`packages/engine/src/skill_tests.test.ts › windows of a card's own test › gives alice $horror horror and $damage damage when she answers $answered, not the investigate one`](../../packages/engine/src/skill_tests.test.ts#L938)
     Test: [`packages/engine/src/skill_tests.test.ts › windows of a card's own test › takes the fail’s horror before the test’s 2 damage, and the end’s damage after the test ended`](../../packages/engine/src/skill_tests.test.ts#L950)
   - "After you succeed at a skill test … at [X]'s location" (Margaret Liu) means a test about a card at X's location (the investigated location, the enemy fought), or the tester's own location for a test about a card at no location, such as a revelation. No rule says where a test takes place; this is our reading.
     Test: [`packages/scenarios/src/smoke_and_mirrors/cards.test.ts › Smoke and Mirrors card abilities › the suspects' reactions and Parleys › offers Margaret Liu's reaction after alice succeeds by $margin at her location: $asked`](../../packages/scenarios/src/smoke_and_mirrors/cards.test.ts#L511)
8. Discard committed cards and return the tokens to the bag.

Bless (+2), curse (-2), frost (-1) and the blood token (-1) each make the tester reveal another token, whose modifier also applies. A second frost token in the same test ends the reveals at once (no further token, though frost says to reveal another) and the test fails automatically, whatever was revealed before it ([RR "Frost Tokens"](https://arkhamdb.com/rules#Frost_Tokens)); frost tokens go back into the bag after the test, unlike bless and curse, which go to the token pool (card rulings: [Bless and curse tokens](cards/bless-and-curse.md)). When the bag has no token left to reveal, the app reveals none and resolves the test with the tokens already revealed: no rule says so, it is our reading of resolving as much as possible ("Golden Rules").
Test: [`packages/engine/src/draw_tokens.test.ts › a test draw › revealAnother $name`](../../packages/engine/src/draw_tokens.test.ts#L215)
Test: [`packages/engine/src/chaos_bag.test.ts › bless and curse tokens › revealed in a skill test › $name`](../../packages/engine/src/chaos_bag.test.ts#L320)

Player cards change revealed tokens (the app's `TestDraw`, ME.24):

- A token cancelled or ignored in its entirety counts as never revealed: no modifier, no effect, no "reveal another", and it does not count as a second frost ([Counterspell FAQ](https://arkhamdb.com/card/04110)). The tokens it made the tester reveal go back too, since they would never have come out. A partial cancel (only the modifier) still counts as revealed.
  Test: [`packages/engine/src/draw_tokens.test.ts › a test draw › puts back the −1 a cancelled bless made the tester reveal`](../../packages/engine/src/draw_tokens.test.ts#L219)
  Test: [`packages/engine/src/draw_tokens.test.ts › a test draw › ignores the −1 alone, keeping the bless`](../../packages/engine/src/draw_tokens.test.ts#L235)
- A token treated as another resolves with the other's modifier and reference card effect, and counts as that token revealed for "after you reveal a [skull]" abilities (the Bathroom) too ([Jim Culver](https://arkhamdb.com/card/02004): an elder sign as a skull; his [Trumpet](https://arkhamdb.com/card/02012) reacts to a revealed skull, which is why one would treat it so; card text, no FAQ ruling on the Trumpet found). No card treats a bless or curse as another token; the engine returns those to their pool by what they are. The answer sends both lists (`ResolveDecision.revealed` and `resolved`).
  Test: [`packages/engine/src/draw_tokens.test.ts › a test draw › treats a token as another and back as itself`](../../packages/engine/src/draw_tokens.test.ts#L241)
  Test: [`packages/engine/src/token_effects.test.ts › symbol token effects in a skill test › $name when alice fails`](../../packages/engine/src/token_effects.test.ts#L213)
  Test: [`packages/engine/src/triggers.test.ts › trigger bus › abilities after revealing a token while investigating › gives alice $horror horror for $case`](../../packages/engine/src/triggers.test.ts#L827)
  Test: [`packages/engine/src/draw_tokens.test.ts › answeredTokens › $name`](../../packages/engine/src/draw_tokens.test.ts#L44)
- Wendy Adams cancels a token, returns it to the bag and reveals a new one: the returned token can come out again ([card](https://arkhamdb.com/card/01005)). Lucky Dice ignores the token and reveals another, so the ignored one stays out ([card](https://arkhamdb.com/card/02230)).
  Test: [`packages/engine/src/draw_tokens.test.ts › a test draw › redrawToken $name`](../../packages/engine/src/draw_tokens.test.ts#L290)
- Olive McBride reveals three tokens and resolves two; the third is ignored ([card](https://arkhamdb.com/card/04197)).

## Sealed tokens

[Seal](https://arkhamdb.com/rules#Seal):

- A card that seals a token takes it out of the bag and keeps it on the card, so no test or ability can reveal it.
  Test: [`packages/engine/src/chaos_bag.test.ts › SealChaosToken and ReleaseChaosToken › %s`](../../packages/engine/src/chaos_bag.test.ts#L140)
- A token the bag doesn't hold can't be sealed.
- A sealed token goes back into the bag when an effect releases it or when its card leaves play, such as when the investigator controlling it leaves the scenario.
  Test: [`packages/engine/src/chaos_bag.test.ts › SealChaosToken and ReleaseChaosToken › releases the tokens sealed on Alice when she leaves the scenario`](../../packages/engine/src/chaos_bag.test.ts#L148)
- A token sealed on a card in play the engine tracks (a story asset or an enemy, for example) goes back into the bag as soon as that card leaves play, however it leaves: the engine checks after every step, as it checks defeat.
  Test: [`packages/engine/src/chaos_bag.test.ts › chaos tokens sealed on a card in play › %s`](../../packages/engine/src/chaos_bag.test.ts#L216)
- A token can only be sealed on a card in play.
  Test: [`packages/engine/src/chaos_bag.test.ts › chaos tokens sealed on a card in play › rejects sealing a token on the buried enemy, still in the encounter deck`](../../packages/engine/src/chaos_bag.test.ts#L224)
- The engine keeps each token sealed by a player card with the investigator who controls that card (`GameState.sealedTokens`), since player cards are not modelled; a token sealed by a scenario card stays with that card.

## Margin of success and failure

A test [succeeds by](https://arkhamdb.com/rules#Skill_Test_Timing) the modified skill minus the difficulty ("succeed by 2 or more") and fails by the difficulty minus the modified skill; after an [auto-fail](https://arkhamdb.com/rules#Automatic_Failure_Success), whose skill is 0, that is the whole difficulty. The Rules Reference doesn't define the margin; this is our reading of ST.6, so a skill equal to the difficulty succeeds by 0.
Test: [`packages/engine/src/skill_modifiers.test.ts › skillTestSuggestion: base values, the players' modifier and tokens › suggests the margin of $name`](../../packages/engine/src/skill_modifiers.test.ts#L233)

"After you succeed … by 2 or more" (Margaret Liu) is a threshold too: it counts only with a margin the players confirm, so a pass at her location asks for its margin.
Test: [`packages/scenarios/src/smoke_and_mirrors/cards.test.ts › Smoke and Mirrors card abilities › the suspects' reactions and Parleys › offers Margaret Liu's reaction after alice succeeds by $margin at her location: $asked`](../../packages/scenarios/src/smoke_and_mirrors/cards.test.ts#L511)

- "For each point you fail by" scales with it (Grasping Hands: 1 damage per point), so a fail by 0 (an auto-fail against difficulty 0) deals nothing. An effect that can be worked out at once is one effect ([For each](https://arkhamdb.com/rules#For_Each)): Grasping Hands failed by 3 is one "take 3 damage", not three wounds of 1.
  Test: [`packages/engine/src/triggers.test.ts › trigger bus › tests that cost something for each point failed › deals a fail by 3 as one wound of 3, not three of 1 (Rules Reference, "For each")`](../../packages/engine/src/triggers.test.ts#L1588)
  Test: [`packages/engine/src/triggers.test.ts › trigger bus › tests that cost something for each point failed › $case deals $damage damage`](../../packages/engine/src/triggers.test.ts#L1382)
- False Lead's "place 1 of your clues on your location" for each point places as many as the investigator has when they have fewer ([golden rules](https://arkhamdb.com/rules#Golden_Rules): resolve as much as possible).
  Test: [`packages/engine/src/triggers.test.ts › trigger bus › tests that cost something for each point failed › places $placed of alice's $clues clues on the hall for a fail by $margin`](../../packages/engine/src/triggers.test.ts#L1658)
- An effect that can't be resolved at once, such as a choice, resolves once for each point ([For each](https://arkhamdb.com/rules#For_Each)), and the choice may differ from point to point (Umôrdhoth's Wrath: discard a card or take 1 damage and 1 horror, for each point).
  Test: [`packages/scenarios/src/the_devourer_below/cards.test.ts › The Devourer Below card abilities › Umôrdhoth's Wrath › asks alice once for each point she fails by: $name`](../../packages/scenarios/src/the_devourer_below/cards.test.ts#L346)
- "If you fail by 2 or more, … instead" (Blood and Rust: 2 damage instead of 1) replaces the outcome's effect once the margin reaches it ([Instead](https://arkhamdb.com/rules#Instead): a replacement effect); Feast of Locusts gives 2 horror, or 3 instead when failing by 4 or more. With several thresholds the engine applies the highest one reached (our reading of "instead"). An additive bonus ("succeed by 3 or more, deal +1 damage", Mi-Go Weapon) is written as a tier that repeats the base effect with the bonus folded in. A threshold counts only with a margin the players confirm.
  Test: [`packages/engine/src/triggers.test.ts › trigger bus › tests that cost something for each point failed › outcomes that change with the margin › with effects next to the margin entry and one per point in its tier › a fail by $margin gives $damage damage and $horror horror`](../../packages/engine/src/triggers.test.ts#L1553)
- The players confirm the margin with their answer.
  Test: [`packages/engine/src/decisions.test.ts › skill test outcome record › records the margin the answer gives`](../../packages/engine/src/decisions.test.ts#L417)

## Results that defeat the tester

When a fail's first part defeats the tester, its later parts that concern them are skipped, since a defeated investigator is out of play, and parts that concern others still happen (resolve as much as possible).
A card's unconditional text after the test ("Then, …") still resolves whether the test passed or failed, but not for a tester the fail defeated ([Resolution order](cards/resolution-order.md)).

Horror and damage from one effect ("take 1 horror and 1 damage") are placed [simultaneously](https://arkhamdb.com/rules#Dealing_Damage_Horror), so both land even when either defeats.
Test: [`packages/engine/src/attacks_of_opportunity.test.ts › attacks of opportunity › defeats the investigator once with damage and horror counted together`](../../packages/engine/src/attacks_of_opportunity.test.ts#L194)
Defeated by both at once, the investigator chooses which trauma to suffer ([Trauma](https://arkhamdb.com/rules#Trauma)) (see [Campaign](campaign.md)).

## Step notes

If auto-success or auto-failure is known before step 3, skip steps 3 and 4.
[Variable difficulty](https://arkhamdb.com/rules#Variable_Difficulty_Skill_Tests) is fixed once step 6 checks it.
The app reads a card's variable difficulty (Eager for Death's +1 per damage) as it asks for the test, since the players answer the test whole; a change before step 6 is theirs to count in the answer: a committed card that heals, or a chaos token's effect in step 4 that deals damage, spawns an enemy or moves clues.
Test: [`packages/scenarios/src/smoke_and_mirrors/cards.test.ts › Smoke and Mirrors card abilities › Eager for Death › tests willpower ($difficulty) when alice has $damage damage, 2 horror on a fail`](../../packages/scenarios/src/smoke_and_mirrors/cards.test.ts#L1066)
The same holds for a difficulty a card lowers ("decrease the difficulty by 1 for each damage on Sgt. Earl Monroe") and for an X counted on the board ("X is the number of clues on Abigail Foreman's location").
Test: [`packages/scenarios/src/smoke_and_mirrors/cards.test.ts › Smoke and Mirrors card abilities › the suspects' reactions and Parleys › has alice test combat ($difficulty) to parley with Sgt. Earl Monroe, who has $damage damage, and read codex entry 4 on a pass`](../../packages/scenarios/src/smoke_and_mirrors/cards.test.ts#L606)
Test: [`packages/scenarios/src/smoke_and_mirrors/cards.test.ts › Smoke and Mirrors card abilities › the suspects' reactions and Parleys › has alice test intellect ($difficulty) to parley with Abigail Foreman at Northside, which has $clues clues, and on a pass place 1 more there and read codex entry 5`](../../packages/scenarios/src/smoke_and_mirrors/cards.test.ts#L634)
A difficulty that counts the cards in the tester's hand (Extraplanar Visions) counts them after committing, since committed cards leave the hand before step 6; the app asks for that count as the tester picks the skill, so they enter the hand they will keep.
Test: [`packages/engine/src/skill_tests.test.ts › test of either skill against a count the drawer enters › tests intellect against $difficulty when the drawer holds $cardsInHand cards`](../../packages/engine/src/skill_tests.test.ts#L1149)
A difficulty never goes below 0 ([Modifiers](https://arkhamdb.com/rules#Modifiers): a value modified below 0 counts as 0).
Test: [`packages/engine/src/skill_tests.test.ts › test difficulty from the table › never lowers the difficulty below 0`](../../packages/engine/src/skill_tests.test.ts#L1249)
