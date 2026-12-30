# Costs of card actions and basic actions

Card rulings for [Card abilities and modifiers](../card-abilities-and-modifiers.md).
A cost ("Spend 5 resources:") is paid in full before the effect, and an action whose cost can't be paid can't be taken ([Costs](https://arkhamdb.com/rules#Costs)).
The cards below have costs the whole group pays, or that the players pay at the table.

- "The investigators spend 2 clues per investigator, as a group" (Uncovering the Conspiracy) is paid by any investigators together, wherever they are, splitting it as they choose, like advancing the act ([Act Deck and Agenda Deck](https://arkhamdb.com/rules#Act_Deck_and_Agenda_Deck)).
  Test: [`packages/scenarios/src/the_midnight_masks/cards.test.ts › The Midnight Masks card abilities › Uncovering the Conspiracy › spends 4 clues of the group and spawns the top cultist, Herman Collins, in the Graveyard`](../../../packages/scenarios/src/the_midnight_masks/cards.test.ts#L315)
  Test: [`packages/engine/src/card_actions.test.ts › group clue costs › takes the 4 clues from alice and bob as they name them, bob paying from the cellar`](../../../packages/engine/src/card_actions.test.ts#L1796)
- "Spend 1 [per_investigator] clues:" without "as a group" (Elokoss) is the triggering investigator's alone, from their own clues: only the controller of an ability pays its costs ([Costs](https://arkhamdb.com/rules#Costs)).
  Test: [`packages/scenarios/src/queen_of_ash/cards.test.ts › Queen of Ash card abilities › Elokoss › refuses alice's spend when the 2 clues it costs 2 investigators need bob's clue beside her`](../../../packages/scenarios/src/queen_of_ash/cards.test.ts#L409)
  Test: [`packages/scenarios/src/queen_of_ash/cards.test.ts › Queen of Ash card abilities › Elokoss › takes 1 clue per investigator from alice as a fast ability and places 1 clue on Elokoss`](../../../packages/scenarios/src/queen_of_ash/cards.test.ts#L429)
  - So is "Spend 1 [per_investigator] resources:" (Naomi O'Bannion's Parley), from the taker's own resources.
    Test: [`packages/engine/src/card_actions.test.ts › action costs › makes alice with 5 resources pay 1 per investigator, leaving her $resources with $others there too`](../../../packages/engine/src/card_actions.test.ts#L865)
    Test: [`packages/scenarios/src/smoke_and_mirrors/cards.test.ts › Smoke and Mirrors card abilities › the suspects' reactions and Parleys › has alice spend 2 of her 3 resources, 1 for each of the 2 investigators, to parley with Naomi O'Bannion and read codex entry 3`](../../../packages/scenarios/src/smoke_and_mirrors/cards.test.ts#L582)
  - "Per investigator" counts the investigators who started the scenario.
  - When the players have a split to choose (more than one of them holds clues, and together more than the cost), the app asks who pays how many, starting from the engine's split: the investigator taking the action pays what they can and the others the rest, in seat order.
    Test: [`packages/engine/src/card_actions.test.ts › group clue costs › takes all of alice’s 1 clue and 3 of bob’s 5 when nobody names the payers`](../../../packages/engine/src/card_actions.test.ts#L1811)
    Test: [`packages/engine/src/card_actions.test.ts › group clue costs › takes 3 of bob’s 3 first and alice’s 1 when bob, in the second seat, takes it`](../../../packages/engine/src/card_actions.test.ts#L1820)
  - The clues are spent before the attacks of opportunity the action provokes, so an attack that defeats the investigator taking it drops only the clues they have left. [Costs](../card-abilities-and-modifiers.md) lists the cards whose cost is still paid after the attacks.
    Test: [`packages/engine/src/card_actions.test.ts › the costs of an action that provokes an attack of opportunity › stay paid when the attack defeats alice, whose action then scares nobody`](../../../packages/engine/src/card_actions.test.ts#L707)
- "Take 2 horror:" (Return to Miskatonic University) is paid by the investigator who takes the action, before its effect.
  Test: [`packages/scenarios/src/return_to_the_midnight_masks/cards.test.ts › Return to the Midnight Masks locations › gives alice 1 clue for 2 horror at the Return to Miskatonic University`](../../../packages/scenarios/src/return_to_the_midnight_masks/cards.test.ts#L81)
- "Choose and discard 4 cards from your hand" (Herman Collins' Parley) is paid by the players, since the game holds no player cards; the app trusts that they can pay it.
  Test: [`packages/scenarios/src/the_midnight_masks/cards.test.ts › The Midnight Masks card abilities › adds Herman Collins to the victory display, leaving alice’s 4 discards to the players`](../../../packages/scenarios/src/the_midnight_masks/cards.test.ts#L427)
  Test: [`packages/engine/src/card_actions.test.ts › hand and deck card costs › leaves alice’s $left of 4 cards to the players and still scares her`](../../../packages/engine/src/card_actions.test.ts#L1749)
- "Discard the top 3 cards of your deck" (Harlan Earnstone's Parley in Threads of Fate) is paid by the players the same way, from the deck the game doesn't hold.
  Test: [`packages/engine/src/card_actions.test.ts › hand and deck card costs › leaves alice’s $left of 4 cards to the players and still scares her`](../../../packages/engine/src/card_actions.test.ts#L1749)
  Test: [`packages/scenarios/src/threads_of_fate/threads_of_fate.test.ts › Threads of Fate: the Bystanders' Parleys › tests Roland’s $skill ($difficulty) as he Parleys with $bystander, and places 1 clue on them on a success`](../../../packages/scenarios/src/threads_of_fate/threads_of_fate.test.ts#L1353)
- "Discard a card with X [willpower] icons: Remove X doom from a [[Cultist]] enemy in play" (Return to Rivertown, group limit once per game) is paid by the players too: they discard the card and say how many icons it has (1 to 4, the most a player card has: Say Your Prayers), and the investigator taking it picks the Cultist that loses that much doom.
  Test: [`packages/scenarios/src/return_to_the_midnight_masks/cards.test.ts › Rivertown › removes 2 doom from the Cultist for a discarded card with 2 willpower icons`](../../../packages/scenarios/src/return_to_the_midnight_masks/cards.test.ts#L297)
  Test: [`packages/scenarios/src/return_to_the_midnight_masks/cards.test.ts › Rivertown › is offered no more once used, its limit being once per game`](../../../packages/scenarios/src/return_to_the_midnight_masks/cards.test.ts#L320)
  Test: [`packages/scenarios/src/return_to_the_midnight_masks/cards.test.ts › Rivertown › asks alice how many willpower icons, 1 to 4, the discarded card has`](../../../packages/scenarios/src/return_to_the_midnight_masks/cards.test.ts#L307)
  - The investigator taking it picks which Cultist, when several are in play.
    Test: [`packages/engine/src/skill_tests.test.ts › a per-point effect that picks an enemy › asks which Cultist gets the first point, then places the second on the other`](../../../packages/engine/src/skill_tests.test.ts#L1070)
  - A Cultist with less doom than X loses all it has.
    Test: [`packages/engine/src/scenario_effects.test.ts › card effects that remove doom › removes 1 doom from each Cultist enemy, as much as each holds`](../../../packages/engine/src/scenario_effects.test.ts#L435)
  - A card with no [willpower] icons would remove no doom, so X = 0 isn't offered ([Triggered Abilities](https://arkhamdb.com/rules#Triggered_Abilities): an ability needs the potential to change the game state).
  - With no Cultist in play it would change nothing, so it is not offered.
    Test: [`packages/scenarios/src/return_to_the_midnight_masks/cards.test.ts › Rivertown › is not offered while no Cultist is in play`](../../../packages/scenarios/src/return_to_the_midnight_masks/cards.test.ts#L328)

A card can also raise what a basic action costs, paid in actions when it is taken ([Actions](https://arkhamdb.com/rules#Actions), [Costs](https://arkhamdb.com/rules#Costs)).

- Frozen in Fear ("The first move, fight, or evade action you perform each round costs 1 additional action") raises only the first of those three its investigator performs in a round, whichever it is: after a fight, the round's moves and evades cost 1 again.
  Test: [`packages/engine/src/action_costs.test.ts › actionCost › costs alice $cost for a first $action of the round while frozen`](../../../packages/engine/src/action_costs.test.ts#L55)
  Test: [`packages/engine/src/action_costs.test.ts › actionCost › as alice takes actions, the engine counts them off › makes a fight after the first move cost alice the usual 1`](../../../packages/engine/src/action_costs.test.ts#L95)
  Test: [`packages/engine/src/action_costs.test.ts › actionCost › as alice takes actions, the engine counts them off › raises alice's first move again once the round has ended`](../../../packages/engine/src/action_costs.test.ts#L135)
  - An action they performed earlier in the round, before Frozen in Fear came into play, was already their first, so the card raises none that round (our reading of "the first … each round"; no ruling found).
  - Two copies each add 1, so the first such action costs 3.
    Test: [`packages/engine/src/action_costs.test.ts › actionCost › adds the cost of each copy: two frozen cards make alice's first move cost 3`](../../../packages/engine/src/action_costs.test.ts#L151)
  - An investigator with fewer actions left than the raised cost can't take it.
    Test: [`packages/engine/src/action_costs.test.ts › actionCost › as alice takes actions, the engine counts them off › refuses a first move that costs 2 when alice has only 1 action left`](../../../packages/engine/src/action_costs.test.ts#L123)
  - A free move, fight or evade it has raised to 1 action still provokes no attacks of opportunity: the Rules Reference exempts [free] abilities, and the engine treats a move a card grants the same way (our reading; no ruling found).
  - A move, fight or evade a card lets them perform without spending an action (a granted or free one, Shortcut's move) still costs the additional action, and it is the first one (the card's FAQ on ArkhamDB).
    Test: [`packages/engine/src/action_costs.test.ts › actionCost › as alice takes actions, the engine counts them off › charges a free first move only its additional action, and counts it as the first`](../../../packages/engine/src/action_costs.test.ts#L114)
  - It also raises a card ability with a Move, Fight or Evade designator ("[action] Fight."): such an ability is that action too (RR "Action Designators"). The players count those off at the table, since the app has no player cards.

A location can make what investigators do with it cost more: Waterfront District ("As an additional cost to investigate Waterfront District, you must spend 1 action"), and Arcane Lock attached to a location ("As an additional cost to enter or leave attached location, you must spend 1 action").

- The cost is paid whenever the investigation, entering or leaving happens: a basic action, a free or granted move, a move by a card effect, or an "[action]: Investigate" ability ([Additional Costs](https://arkhamdb.com/rules#Additional_Costs): "If an effect that requires an additional cost would resolve, the additional cost must be paid at that time"; its example is Duke investigating the Orne Library).
  Test: [`packages/scenarios/src/smoke_and_mirrors/cards.test.ts › Smoke and Mirrors card abilities › Arcane Lock › costs alice $cost actions to move $move while it is attached there`](../../../packages/scenarios/src/smoke_and_mirrors/cards.test.ts#L813)
  Test: [`packages/engine/src/action_costs.test.ts › actionCost of an action aimed at a location › alice in the hall, a lock attached to the cellar › costs $cost to move to the $to (free: $free)`](../../../packages/engine/src/action_costs.test.ts#L284)
  - If it can't be paid, that part of the effect fails to resolve (same entry).
- A move from one locked location to another pays both: 1 for the move, 1 for leaving and 1 for entering.
  Test: [`packages/engine/src/action_costs.test.ts › actionCost of an action aimed at a location › costs alice 3 to move from the locked cellar into the locked hall`](../../../packages/engine/src/action_costs.test.ts#L328)
- Like any constant ability of a location, Waterfront District's applies only once it is revealed ([Card abilities and modifiers](../card-abilities-and-modifiers.md)). An investigator investigates only where they are, and entering a location reveals it, so this never comes up.
  Test: [`packages/engine/src/action_costs.test.ts › actionCost of an action aimed at a location › costs the usual action to investigate the hall while it is unrevealed`](../../../packages/engine/src/action_costs.test.ts#L255)
- The app prices basic moves (with the destination) and basic investigations. A card ability's move or investigation doesn't add the location's cost to its button yet (Merchant District's free move into a locked location, an "[action]: Investigate" ability at Waterfront District); the players count it off at the table.

A location can cost clues to enter: Underground Cistern ("As an additional cost to enter Underground Cistern, investigators must spend 3 [per_investigator] clues, as a group") and Sluice Control (1 [per_investigator]).

- The group pays it like any cost "as a group": any investigators, wherever they are, splitting it as they choose (as for Uncovering the Conspiracy above).
  Test: [`packages/engine/src/enter_costs.test.ts › the cost to enter a location › is paid as the players split it`](../../../packages/engine/src/enter_costs.test.ts#L55)
  Test: [`packages/engine/src/enter_costs.test.ts › the cost to enter a location › is 2 clues per investigator for alice and bob: 4`](../../../packages/engine/src/enter_costs.test.ts#L35)
  - A cost that names where its payers stand is paid only by them: Walter Gilman's Room ("investigators in the Moldy Halls must spend 1 [per_investigator] clues, as a group"). The others' clues neither count nor pay, even when the mover's own location lacks them.
    Test: [`packages/engine/src/enter_costs.test.ts › a cost to enter that only the investigators in one location pay › refuses the move when bob in the doorway holds the clues alice lacks`](../../../packages/engine/src/enter_costs.test.ts#L163)
    Test: [`packages/engine/src/enter_costs.test.ts › a cost to enter that only the investigators in one location pay › refuses bob in the doorway as a payer`](../../../packages/engine/src/enter_costs.test.ts#L174)
    Test: [`packages/engine/src/enter_costs.test.ts › a cost to enter that only the investigators in one location pay › is paid by alice in the halls alone, bob keeping his clues`](../../../packages/engine/src/enter_costs.test.ts#L189)
    Test: [`packages/scenarios/src/the_secret_name/the_secret_name.test.ts › The Secret Name acts and rooms › asks 1 clue per investigator of those in the Moldy Halls to enter Walter Gilman's Room while it is locked`](../../../packages/scenarios/src/the_secret_name/the_secret_name.test.ts#L142)
- It is paid whenever an investigator enters, by an action, a free move or a card effect the players choose ([Additional Costs](https://arkhamdb.com/rules#Additional_Costs)); with too few clues between them the move can't be made.
  Test: [`packages/engine/src/enter_costs.test.ts › the cost to enter a location › is paid by a card effect that moves alice there too`](../../../packages/engine/src/enter_costs.test.ts#L81)
  Test: [`packages/engine/src/enter_costs.test.ts › the cost to enter a location › refuses the move while the group holds only 3 of the 4 clues`](../../../packages/engine/src/enter_costs.test.ts#L69)
  - It is not paid when a mandatory instruction moves them, such as the back of an act or agenda (FAQ 1.6, [Additional Costs](https://arkhamdb.com/rules#Additional_Costs)): a location removed with its investigators sends them in for free.
    Test: [`packages/engine/src/board.test.ts › RemoveLocation › reveals the unrevealed cistern as alice arrives, without the 2 clues per investigator it costs to enter`](../../../packages/engine/src/board.test.ts#L479)
- The cost is printed on the unrevealed side, so it holds only while the location is unrevealed: entering reveals it, and after that entering costs nothing. If A Ritual reveals the Cistern first, entering it is free.
  Test: [`packages/engine/src/enter_costs.test.ts › the cost to enter a location › reveals the cistern as alice pays and enters, so bob then enters for free`](../../../packages/engine/src/enter_costs.test.ts#L94)
  Test: [`packages/engine/src/enter_costs.test.ts › the cost to enter a location › costs nothing to enter once something else revealed the cistern`](../../../packages/engine/src/enter_costs.test.ts#L105)
- For a card effect that moves the investigator there, only the move fails when the cost can't be paid; the app refuses the whole effect then (no Queen of Ash card does this).
- A move by a card effect picked on the map (Shortcut) pays with the engine's split, the mover first, without asking who pays; the map lights only locations the group can pay to enter (#1423).
  Test: [`packages/engine/src/enter_costs.test.ts › the cost to enter a location › is paid by alice first, then bob, as she moves in holding $aliceClues and bob $bobClues`](../../../packages/engine/src/enter_costs.test.ts#L44)
- The app also charges it for a move a mandatory instruction makes (Campaign Guide, act or agenda back); no such move enters either location.
- "[action][action]: Draw 3 cards. Only the lead investigator can activate this ability." (Return to the Gathering's Study) costs 2 of the lead investigator's actions; the others are not offered it. An action ability is taken in its taker's own turn ([Activate Action](https://arkhamdb.com/rules#Activate_Action)), so the app offers it during the lead's turn. The 3 cards are the players' to draw.
  Test: [`packages/scenarios/src/return_to_the_gathering/return_to_the_gathering.test.ts › Return to the Gathering location and enemy abilities › lets tank, the lead, spend 2 actions in the Study to draw 3 cards, but not seeker`](../../../packages/scenarios/src/return_to_the_gathering/return_to_the_gathering.test.ts#L351)
