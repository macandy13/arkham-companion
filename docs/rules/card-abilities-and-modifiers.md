# Card abilities and modifiers

[Constant abilities](https://arkhamdb.com/rules#Constant_Abilities), [in play and out of play](https://arkhamdb.com/rules#In_Play_and_Out_of_Play), [modifiers](https://arkhamdb.com/rules#Modifiers); wording from [The Arkham Grimoire v1.1](https://images-cdn.fantasyflightgames.com/filer_public/4e/da/4eda7782-c983-47cc-8d9f-ae372a44d87b/arkham_grimoire_v11.pdf).

- A constant ability applies only while its card is in play.
  Test: [`packages/engine/src/modifiers.test.ts › effectiveValue with a modifier of each enemy › gives nothing while the agenda waits under the current one: the ghoul keeps fight 3`](../../packages/engine/src/modifiers.test.ts#L128)
  Test: [`packages/engine/src/enemy_damage_restrictions.test.ts › an enemy that cannot be damaged at a location with Fire! attached › damages the ghoul in the hall again once the agenda has left play`](../../packages/engine/src/enemy_damage_restrictions.test.ts#L54)
  - Set-aside, removed, in-deck, in-hand, discarded and victory-display cards are out of play, so their abilities do nothing.
  - A card placed beneath a location or the act is out of play too, face down unless the effect says otherwise: our reading of [In Play and Out of Play](https://arkhamdb.com/rules#In_Play_and_Out_of_Play) (only cards in a threat area, at a location or put into play next to the act or agenda deck are in play), as the Smoke and Mirrors guide separates "in play" from "beneath a location". Moving an in-play card there makes it leave play.
    Test: [`packages/engine/src/engine.test.ts › MoveCard out of play › moves the ghoul beneath the hall without its damage, as cards beneath another are out of play`](../../packages/engine/src/engine.test.ts#L446)
    Test: [`packages/engine/src/board_view.test.ts › locations › counts the facedown cards beneath a location, never naming them`](../../packages/engine/src/board_view.test.ts#L468)
  - An attachment is in play while its host is.
  - A card put into play next to the act or agenda deck (Tough Crowd: "Put … into play next to the agenda deck"; Ooze and Filth: "… next to the act deck") is in play at no location, so its abilities are active. It has no host, so it stays as the deck advances until its own effect discards it: our reading of the card text, as no RR line names this spot. An agenda advance still removes its doom, like all doom in play.
    Test: [`packages/engine/src/doom.test.ts › a card next to the act or agenda deck › keeps tough_crowd next to the $deck deck and in play as the deck advances`](../../packages/engine/src/doom.test.ts#L960)
    Test: [`packages/engine/src/doom.test.ts › a card next to the act or agenda deck › loses the doom on tough_crowd as the agenda advances, like all doom in play`](../../packages/engine/src/doom.test.ts#L973)
- A card whose back is a card of its own (a Bystander's story side, the Organist's other side) turns into that card where it stands, either way, keeping its tokens and attachments: flipping doesn't leave play ([Leaves Play](https://arkhamdb.com/rules#Leaves_Play)). An encounter card's back and an act's or agenda's b side don't turn over by hand (an act or agenda turns over by advancing).
  Test: [`packages/engine/src/card_sides.test.ts › FlipCard › turns an enemy into the story card on its back, where it was and with its damage`](../../packages/engine/src/card_sides.test.ts#L43)
  Test: [`packages/engine/src/card_sides.test.ts › FlipCard › turns the story card back into the enemy on its front`](../../packages/engine/src/card_sides.test.ts#L57)
  Test: [`packages/engine/src/card_sides.test.ts › FlipCard › refuses to turn over $name`](../../packages/engine/src/card_sides.test.ts#L118)
  - The app offers Turn over only for a card whose back is a card of its own; an unrevealed location turns over by its reveal instead.
    Test: [`packages/engine/src/card_sides.test.ts › the board view of a card’s sides › says whether $name turns over`](../../packages/engine/src/card_sides.test.ts#L311)
    Test: [`apps/web/src/screens/CardSideActions.test.tsx › CardSideActions › turns the villager into the card on its back, and lets the view close`](../../apps/web/src/screens/CardSideActions.test.tsx#L50)
- A location replaced by a set-aside version of it (`SwapCard`; The Circle Undone's Spectral locations, Carcosa's copies of Dim Carcosa) keeps its place. Only locations swap, as on every card that swaps in a set-aside version; an enemy swapped in would leave open whom it engages. The investigators, enemies and attachments at it go to the version, and the replaced card waits set aside. A location's version enters unrevealed (Core Rulebook, "Putting locations into play"), so its reveal places its own clues. Each card keeps its own tokens unless the card says otherwise ([Switch and Swap](https://arkhamdb.com/rules#Switch_and_Swap)), so the replaced card's leave play with it; The Circle Undone's texts move them ("all tokens and cards at the former location are now at the new location"), which the players choose as they swap.
  Test: [`packages/engine/src/card_sides.test.ts › SwapCard › puts the Spectral version where the hall was, unrevealed, with everything on it and in it`](../../packages/engine/src/card_sides.test.ts#L148)
  Test: [`packages/engine/src/card_sides.test.ts › SwapCard › on a swap, $name`](../../packages/engine/src/card_sides.test.ts#L174)
  Test: [`packages/engine/src/card_sides.test.ts › SwapCard › places the Spectral version’s own clues when it is revealed, beside those it was given`](../../packages/engine/src/card_sides.test.ts#L187)
  Test: [`packages/engine/src/card_sides.test.ts › SwapCard › sets the hall aside in place of its Spectral version, ready to swap back`](../../packages/engine/src/card_sides.test.ts#L200)
  Test: [`packages/engine/src/card_sides.test.ts › SwapCard › refuses to swap $name`](../../packages/engine/src/card_sides.test.ts#L233)
  Test: [`apps/web/src/screens/CardSideActions.test.tsx › CardSideActions › gives the Balcony’s clue to its version from the menu`](../../apps/web/src/screens/CardSideActions.test.tsx#L88)
  - The versions offered for a location are the set-aside locations with its name; a card out of play has none.
    Test: [`packages/engine/src/card_sides.test.ts › the board view of a card’s sides › offers as versions of $name`](../../packages/engine/src/card_sides.test.ts#L319)
    Test: [`apps/web/src/screens/CardSideActions.test.tsx › CardSideActions › swaps the Balcony for its only set-aside version with one tap`](../../apps/web/src/screens/CardSideActions.test.tsx#L68)
- A card that leaves play loses its tokens, its attachments are discarded and lasting effects on it expire (a lasting modifier on it too) ([Leaves Play](https://arkhamdb.com/rules#Leaves_Play)): Escape the Dorms removes Your Friend's Room with its Fire! and sets the Servant of Flame aside without its damage.
  Test: [`packages/engine/src/engine.test.ts › MoveCard out of play › discards what is attached to the hall and its clues when it is removed from the game`](../../packages/engine/src/engine.test.ts#L413)
  Test: [`packages/engine/src/engine.test.ts › MoveCard out of play › sets the ghoul aside without its damage`](../../packages/engine/src/engine.test.ts#L436)
  Test: [`packages/engine/src/reminders.test.ts › a reminder on the hall ending on its own › ends the reminder on the curse as the curse goes back into the encounter deck, but not the one on the hall`](../../packages/engine/src/reminders.test.ts#L170)
  Test: [`packages/engine/src/reminders.test.ts › a reminder on what leaves the scenario › ends the reminder on the ghoul as alice defeats it`](../../packages/engine/src/reminders.test.ts#L182)
  Test: [`packages/engine/src/lasting_modifiers.test.ts › Modify › ends with the card leaving play, so the ghoul doesn’t bring it back`](../../packages/engine/src/lasting_modifiers.test.ts#L105)
  - Cards enter play ready ([Ready](https://arkhamdb.com/rules#Ready)), so a Servant of Flame evaded before it was set aside engages again when act 3 puts it into play.
    Test: [`packages/engine/src/engine.test.ts › MoveCard out of play › readies an exhausted ghoul it sets aside, as cards enter play ready`](../../packages/engine/src/engine.test.ts#L487)
  - A blank on a card ends as it leaves play, so a blank treachery shuffled back into the encounter deck comes back with its text.
    Test: [`packages/engine/src/blank_text_box.test.ts › BlankCard › gives the curse its text back once it is shuffled into the encounter deck`](../../packages/engine/src/blank_text_box.test.ts#L133)
    Test: [`packages/engine/src/blank_text_box.test.ts › BlankCard on an Elite enemy › gives the blank ghoul its Elite trait back once it is defeated`](../../packages/engine/src/blank_text_box.test.ts#L213)
  - A treachery shuffled back into the encounter deck leaves play: it goes into the deck, which is then shuffled.
    Test: [`packages/engine/src/player_effects.test.ts › shuffleIntoEncounterDeck › puts the curse from alice’s threat area into the encounter deck and shuffles it`](../../packages/engine/src/player_effects.test.ts#L103)
  - The app does this whenever an effect moves a card out of play (to the discard, a deck, the victory display, set aside, out of the game or beneath a card); a correction by hand moves the card alone.
- An unrevealed location has only its unrevealed side's text. Its revealed side's abilities ("each enemy at this location gets +1 fight") apply once it is revealed. This is our reading of "do not read the revealed side" (Grimoire, Location Cards); no rule says it in one sentence.
  Test: [`packages/engine/src/board_view.test.ts › locations › the parlor's printed actions › are not printed on its unrevealed side`](../../packages/engine/src/board_view.test.ts#L505)
  Test: [`packages/engine/src/board_view.test.ts › locations › the attic's victory points › are printed on its revealed side`](../../packages/engine/src/board_view.test.ts#L520)
  Test: [`packages/engine/src/board_view.test.ts › locations › the attic's victory points › are not printed on its unrevealed side`](../../packages/engine/src/board_view.test.ts#L526)
  Test: [`packages/engine/src/modifiers.test.ts › effectiveValue with a modifier of the card itself › adds the shroud a revealed location gives itself: 2 + 1`](../../packages/engine/src/modifiers.test.ts#L140)
- A card whose text box is treated as blank ([Blank](https://arkhamdb.com/rules#Blank)) counts as having none of its printed content there: its traits, keywords, constant abilities (modifiers and "cannot"s), forced and triggered abilities and actions don't apply, while its title and printed values stay. What other cards give it is not blanked, and a permanent card keeps the permanent keyword (no card in the app has it yet). Roald Ellsworth blanks a treachery in play "until the end of this turn"; only a card in play can be blanked.
  Test: [`packages/engine/src/blank_text_box.test.ts › BlankCard › lifts the extra cost of alice’s first move while the curse is blank`](../../packages/engine/src/blank_text_box.test.ts#L61)
  Test: [`packages/engine/src/blank_text_box.test.ts › BlankCard › lets alice spend clues again while the curse is blank`](../../packages/engine/src/blank_text_box.test.ts#L71)
  Test: [`packages/engine/src/blank_text_box.test.ts › BlankCard › offers alice no action of the blank curse`](../../packages/engine/src/blank_text_box.test.ts#L81)
  Test: [`packages/engine/src/blank_text_box.test.ts › BlankCard › leaves the blank curse without its Terror trait`](../../packages/engine/src/blank_text_box.test.ts#L104)
  Test: [`packages/engine/src/blank_text_box.test.ts › BlankCard on an Elite enemy › shows the blank ghoul without its Elite trait`](../../packages/engine/src/blank_text_box.test.ts#L196)
  Test: [`packages/engine/src/blank_text_box.test.ts › BlankCard on an Elite enemy › keeps the blank ghoul, no longer Elite, from readying in handcuffs`](../../packages/engine/src/blank_text_box.test.ts#L204)
  Test: [`packages/engine/src/blank_text_box.test.ts › BlankCard › rejects blanking a curse still in the encounter deck`](../../packages/engine/src/blank_text_box.test.ts#L120)
  Test: [`packages/engine/src/board_view.test.ts › hostChanges › shows no trigger for a blank fog, since a blank text box has no abilities`](../../packages/engine/src/board_view.test.ts#L2296)
  - An effect "until the end of the turn" expires as the turn ends, before an "at the end of your turn" ability may initiate ([Lasting Effects](https://arkhamdb.com/rules#Lasting_Effects)), so the blank treachery's own Forced ability at the end of that turn still resolves.
    Test: [`packages/engine/src/blank_text_box.test.ts › BlankCard › gives the curse its text back as alice’s turn ends, so its Forced ability still scares her`](../../packages/engine/src/blank_text_box.test.ts#L93)
- A lasting effect lasts until its timing point (the end of the turn, the phase or the round) and expires there, before any "at the end of …" ability at that point may initiate; one that lasts until the end of a period can only be initiated during it ([Lasting Effects](https://arkhamdb.com/rules#Lasting_Effects)). The app keeps such effects in view as reminders that end by themselves; one for the rest of the scenario stays until the players remove it.
  Test: [`packages/engine/src/reminders.test.ts › a reminder on the hall ending on its own › leaves $left reminder until the $ends ends as alice’s turn ends`](../../packages/engine/src/reminders.test.ts#L130)
  Test: [`packages/engine/src/reminders.test.ts › a reminder on the hall ending on its own › leaves $left reminder until the $ends ends as the investigation phase ends`](../../packages/engine/src/reminders.test.ts#L143)
  Test: [`packages/engine/src/reminders.test.ts › a reminder on the hall ending on its own › leaves $left reminder until the $ends ends as round 1 ends`](../../packages/engine/src/reminders.test.ts#L158)
  Test: [`packages/engine/src/reminders.test.ts › AddReminder › rejects a reminder until the end of the turn while nobody takes a turn`](../../packages/engine/src/reminders.test.ts#L96)
  - A modifier an effect gives "until the end of the turn/round" or "for this test" (it gets -2 fight, you get +2 [willpower]) counts until that point and then ends by itself; one "for this test" ends with the test (ST.8), after its results.
    Test: [`packages/engine/src/lasting_modifiers.test.ts › how long a lasting modifier lasts › keeps -2 fight until the $until ends: fight $afterTurn after alice’s turn`](../../packages/engine/src/lasting_modifiers.test.ts#L135)
    Test: [`packages/engine/src/lasting_modifiers.test.ts › how long a lasting modifier lasts › ends a modifier until the end of the round as the round ends`](../../packages/engine/src/lasting_modifiers.test.ts#L145)
    Test: [`packages/engine/src/lasting_modifiers.test.ts › a modifier for this test › counts in the test, named by the omen, so alice’s 2 willpower passes 4`](../../packages/engine/src/lasting_modifiers.test.ts#L167)
    Test: [`packages/engine/src/lasting_modifiers.test.ts › a modifier for this test › ends with the test`](../../packages/engine/src/lasting_modifiers.test.ts#L178)
- Card text names a duration in several wordings with the same timing point: "for the remainder of the round" lasts as long as "until the end of the round" ([Lasting Effects](https://arkhamdb.com/rules#Lasting_Effects)). A constant ability applies for as long as its card is in play ([Ability](https://arkhamdb.com/rules#Ability)), so a reminder of it lasts until the players remove it; an "at the end of …" forced ability names when something happens, not a duration. A reminder of card text starts on the end its words name, which the players can change.
  Test: [`packages/carddata/src/lasting_end.test.ts › lastingEndOf › reads %s`](../../packages/carddata/src/lasting_end.test.ts#L68)
- Any card in play can be exhausted and readied ([Exhaust](https://arkhamdb.com/rules#Exhaust_Exhausted), [Ready](https://arkhamdb.com/rules#Ready)): the rules name no card type that can't. The screen offers Exhaust and Ready by hand on enemies and assets, the cards that usually exhaust.
  Test: [`packages/engine/src/handle_exhaust.test.ts › ExhaustCard and ReadyCard on a story asset › exhausts the asset and readies it again`](../../packages/engine/src/handle_exhaust.test.ts#L36)
  Test: [`packages/engine/src/handle_exhaust.test.ts › ExhaustCard and ReadyCard on a story asset › exhausts a treachery in play too, as any card in play can be exhausted`](../../packages/engine/src/handle_exhaust.test.ts#L54)
- Choosing "at random" (a set-aside location, an investigator) is no choice: the players name the cards or investigators the card's text allows, and the app picks one of them by chance with the game's seeded RNG, so the pick replays and undoes. The rules use the phrase (ST.3's chaos token, Lead Investigator, Random Basic Weaknesses) but define it no further; a pick from nothing is refused.
  Test: [`packages/engine/src/handle_random.test.ts › PickAtRandom › picks $what from the set only`](../../packages/engine/src/handle_random.test.ts#L41)
  Test: [`packages/engine/src/handle_random.test.ts › PickAtRandom › refuses to pick from $what`](../../packages/engine/src/handle_random.test.ts#L84)
- A count the players keep on the scenario card (time, the strength of the abyss: resources placed there "as time") is tokens, so it has no upper limit ([Tokens, Running out of](https://arkhamdb.com/rules#Tokens_Running_out_of)) and never goes below 0 ([Modifiers](https://arkhamdb.com/rules#Modifiers)). The app keeps it under the name the players give it; the players step it by hand one at a time, so a step below 0 is refused rather than resolved as far as it goes.
  Test: [`packages/engine/src/handle_counters.test.ts › scenario counters › refuses $what, with Time at 1`](../../packages/engine/src/handle_counters.test.ts#L97)
  Test: [`packages/engine/src/handle_counters.test.ts › scenario counters › raises and lowers Time, logging where it came from`](../../packages/engine/src/handle_counters.test.ts#L22)
- A modified value is the printed value plus all active modifiers, applied together and recalculated whenever one starts or stops. A result below zero counts as zero.
  Test: [`packages/engine/src/modifiers.test.ts › effectiveValue › never goes below 0, e.g. -5 shroud on the study (shroud 3)`](../../packages/engine/src/modifiers.test.ts#L67)
  Test: [`packages/engine/src/modifiers.test.ts › skillValues › never goes below 0: intellect 2 with -5`](../../packages/engine/src/modifiers.test.ts#L221)
- "Cannot" is absolute: no ability or effect overrides it ([Cannot](https://arkhamdb.com/rules#Cannot)). Card rulings: [Restrictions](cards/restrictions.md).
- An engaged enemy is at its investigator's location, so "each enemy at X" includes enemies engaged with investigators at X.
  Test: [`packages/engine/src/conditions.test.ts › a condition on the enemies at your location › gives alice $horror horror while the ghoul is $ghoulIs`](../../packages/engine/src/conditions.test.ts#L66)
- An [action ability](https://arkhamdb.com/rules#Abilities) ("[action]: …") on an encounter or scenario card is taken as an action in the investigator's own turn. Who may take it depends on where the card is:
  Test: [`packages/engine/src/card_actions.test.ts › UseCardAction › lets bob take the action of $name`](../../packages/engine/src/card_actions.test.ts#L212)
  Test: [`packages/engine/src/card_actions.test.ts › UseCardAction › rejects bob taking the action of $name`](../../packages/engine/src/card_actions.test.ts#L282)
  - a location's by investigators at that location,
  - an enemy's by investigators at its location (engaged with it or not),
  - a card's in a threat area by investigators at that investigator's location,
  - a card's attached to a location (Locked Door, Arcane Lock) by investigators at that location ([Triggered Abilities](https://arkhamdb.com/rules#Triggered_Abilities): "a scenario card that is in play and at the same location as the investigator"),
  - and the current agenda's and act's by any investigator.
  - An unrevealed location offers none, as it has only its unrevealed side's text.
- A [reaction ability](https://arkhamdb.com/rules#Triggered_Abilities) ("[reaction] After you discover clues here: …") is optional: the investigator it names ("you", the one who met its condition) may use it or pass.
  Test: [`packages/engine/src/triggers.test.ts › a reaction the investigator may use or pass › asks alice, who discovered the clue, to use the bank's reaction or pass`](../../packages/engine/src/triggers.test.ts#L3345)
  Test: [`packages/engine/src/triggers.test.ts › a reaction the investigator may use or pass › gives alice $resources resources when she answers $answered`](../../packages/engine/src/triggers.test.ts#L3364)
  - It may be used once each time its condition is met, within its limit.
    Test: [`packages/engine/src/triggers.test.ts › a reaction the investigator may use or pass › offers it to alice again after she passed`](../../packages/engine/src/triggers.test.ts#L3395)
    Test: [`packages/engine/src/triggers.test.ts › a reaction the investigator may use or pass › rejects a second use by alice in the same round`](../../packages/engine/src/triggers.test.ts#L3448)
  - A location's reaction, like its actions above, is open only to investigators at that location.
    Test: [`packages/engine/src/triggers.test.ts › a reaction the investigator may use or pass › offers the vault reaction at the end of her turn to alice $where: $asked`](../../packages/engine/src/triggers.test.ts#L3429)
  - [Forced abilities](timing-of-forced-effects.md) on the same timing point resolve before reactions to it.
    Test: [`packages/engine/src/triggers.test.ts › a reaction the investigator may use or pass › resolves a forced ability on the same discovery before it asks about the reaction`](../../packages/engine/src/triggers.test.ts#L3404)
- [Limits](https://arkhamdb.com/rules#Limits_and_Maximums): "(Limit once per turn/round/phase/game.)" counts each investigator's uses apart, "(Group limit once per game.)" everyone's together; "twice per round" allows two.
  Test: [`packages/engine/src/card_actions.test.ts › action limits › rejects a second use in the same turn with a limit once per $per`](../../packages/engine/src/card_actions.test.ts#L420)
  Test: [`packages/engine/src/card_actions.test.ts › limits of a free action › allows two uses in a turn, not three, when limited twice per round`](../../packages/engine/src/card_actions.test.ts#L545)
  - A forced ability with a limit fires no more often than it allows, and again in the next period. "The first time an investigator … each round" counts everyone's triggers together: our reading of the card's "an investigator", no ruling found.
    Test: [`packages/engine/src/ability_uses.test.ts › a forced ability with a limit › fires only the first time alice enters the attic in a round with a limit once per round`](../../packages/engine/src/ability_uses.test.ts#L41)
    Test: [`packages/engine/src/ability_uses.test.ts › a forced ability with a limit › counts alice’s entry against bob only for a group limit: bob takes $bobsHorror horror`](../../packages/engine/src/ability_uses.test.ts#L55)
    Test: [`packages/engine/src/ability_uses.test.ts › a forced ability with a limit › fires again for alice in the next round with a limit once per round`](../../packages/engine/src/ability_uses.test.ts#L68)
  - A forced ability repeated for each investigator counts as one firing of its limit.
    Test: [`packages/engine/src/ability_uses.test.ts › a forced ability with a limit › fires once per game however many investigators it repeats for`](../../packages/engine/src/ability_uses.test.ts#L86)
  - A forced ability whose timing names no investigator counts its firings together, so a limit once per game stops the second.
    Test: [`packages/engine/src/ability_uses.test.ts › a forced ability with a limit › records a firing that names no investigator, so a limit once per game stops the next`](../../packages/engine/src/ability_uses.test.ts#L121)
  - A turn is one investigator's turn: a free action taken in alice's turn and again in bob's is used once in each turn.
  - Engine convention (no official ruling found): outside every turn (a free action in the mythos or enemy phase) the uses of one phase count as one turn, since no turn is in progress to tell them apart.
    Test: [`packages/engine/src/card_actions.test.ts › limits of a free action › counts the uses outside every turn in one phase as one turn: once per turn in the enemy phase`](../../packages/engine/src/card_actions.test.ts#L537)
  - A card that leaves play and comes back is a new instance with fresh uses, and so is a set-aside version swapped in for it. A card turned over to a back of its own starts afresh too: our reading, as no rule says, and the uses counted the other side's abilities.
    Test: [`packages/engine/src/card_sides.test.ts › a card that changes › offers the action of the card on its back afresh, though alice used the front’s`](../../packages/engine/src/card_sides.test.ts#L274)
    Test: [`packages/engine/src/card_sides.test.ts › a card that changes › offers the action of its new card afresh, though alice used the old card’s`](../../packages/engine/src/card_sides.test.ts#L263)
  - "Max X per period" counts the uses of all copies of a card (by title) for all players; no scenario card has one yet, so the engine has no maximum.
  - An action whose effect can't change the game state can't be taken ([Triggered Abilities](https://arkhamdb.com/rules#Triggered_Abilities)), so its limit isn't used up either: St. Mary's Hospital ("Heal 3 damage") with no damage isn't offered.
    Test: [`packages/engine/src/card_actions.test.ts › actions that would change nothing › neither offers nor accepts healing alice with no damage`](../../packages/engine/src/card_actions.test.ts#L569)
    Test: [`packages/engine/src/card_actions.test.ts › actions that would change nothing › offers and heals alice with 1 damage`](../../packages/engine/src/card_actions.test.ts#L579)
  - An action whose effect is done at the table (no effect the engine runs) is always offered.
  - Engine reading (unverified, no official ruling found): Spreading Flames' agendas' Parley ("Test [intellect] (2). If you succeed, discard a Bystander enemy at your location") is offered only with a Bystander at the taker's location, since the test alone would act on nothing.
    Test: [`packages/scenarios/src/spreading_flames/cards.test.ts › Spreading Flames card abilities › the agendas' Parley › refuses the Parley with the only Bystander at the Dormitories, away from alice`](../../packages/scenarios/src/spreading_flames/cards.test.ts#L988)
  - The rule holds for every triggered ability, reactions included; Arkham Sanatorium's reaction stays offered with no horror to heal, since its [[Ally]] half is done at the table.
- [Costs](https://arkhamdb.com/rules#Costs): the text before the colon ("Spend 5 resources:") is paid in full before the effect; an action whose cost can't be paid can't be taken.
  Test: [`packages/engine/src/card_actions.test.ts › action costs › makes alice with 5 resources pay 2 before the action scares her`](../../packages/engine/src/card_actions.test.ts#L602)
  Test: [`packages/engine/src/card_actions.test.ts › action costs › neither offers nor accepts the action from alice with 1 resource`](../../packages/engine/src/card_actions.test.ts#L610)
  - Attacks of opportunity come after the costs are paid; the engine pays the action itself before them, but the card's clue or resource cost after them for now.
  - Card rulings: [Costs of card actions and basic actions](cards/action-costs.md).
- An effect's target must be one it would change ([Target](https://arkhamdb.com/rules#Target)): "heal 1 horror from an investigator at this location" offers only those with horror, and heals the only one without asking.
  Test: [`packages/engine/src/triggers.test.ts › an effect on an investigator the window investigator picks › heals alice without asking when bob there has no horror to heal`](../../packages/engine/src/triggers.test.ts#L3505)
  Test: [`packages/engine/src/triggers.test.ts › an effect on an investigator the window investigator picks › heals alice without asking when she is the only one there`](../../packages/engine/src/triggers.test.ts#L3533)
- "You must either A or B" (and "the lead investigator must decide") offers only the options that can change the game state ([Must](https://arkhamdb.com/rules#Must)):
  Test: [`packages/engine/src/triggers.test.ts › a choice without the options that cannot be resolved › offers alice with $clues clues only the options that can be resolved`](../../packages/engine/src/triggers.test.ts#L2832)
  Test: [`packages/scenarios/src/the_devourer_below/cards.test.ts › The Devourer Below card abilities › Arkham Woods (Quiet Glade) › lets alice pick only the horror when she has no damage`](../../packages/scenarios/src/the_devourer_below/cards.test.ts#L219)
  - with no clues, "spend 1 clue or take 2 damage" leaves only the damage,
  - and with no damage the Quiet Glade's "heal 1 damage or 1 horror" leaves only the horror.
  - With an empty hand, Umôrdhoth's Wrath's "discard a card" can't be chosen, so each point costs 1 damage and 1 horror; the engine doesn't track hands, so the players keep to this at the table.
  - Without an asset, Unnatural Decay's "place 1 doom on an asset you control" can't be chosen, so its drawer takes the 2 damage; the engine doesn't track assets, so the players keep to this at the table.
  - An option done at the table (no effect the engine runs) always stays.
  - With neither possible, nothing happens ([Effects](https://arkhamdb.com/rules#Effects): resolve as much as you are able).
    Test: [`packages/engine/src/triggers.test.ts › a choice without the options that cannot be resolved › asks nothing when alice can resolve no option`](../../packages/engine/src/triggers.test.ts#L2849)
  - An option that resolves only in part is still allowed by the rule; the engine drops it for now (no Night of the Zealot card has one).
