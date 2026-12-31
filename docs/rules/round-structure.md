# Round structure

[Phase sequence](https://arkhamdb.com/rules#Phase_Sequence_Timing), [framework details](https://arkhamdb.com/rules#Framework_Event_Details).
A round is mythos → investigation → enemy → upkeep.
Test: [`packages/engine/src/phases.test.ts › NextPhase › walks investigation, enemy and upkeep within a round, then starts the next with mythos`](../../packages/engine/src/phases.test.ts#L136)
**The mythos phase is skipped in round 1.**
Test: [`packages/engine/src/phases.test.ts › NextPhase › starts round 1 with the investigation phase, skipping its mythos phase`](../../packages/engine/src/phases.test.ts#L124)

## Player windows

The [timing chart](https://arkhamdb.com/rules#Phase_Sequence_Timing) opens a player window after the mythos draws (before 1.5), as the investigation phase begins (2.1), as each turn begins and after each action (2.2), after the hunters move and again before each investigator's attacks (3.3), after the last attack (before 3.4) and as upkeep begins (4.1); a [skill test](skill-tests.md) has two more.
In a window the players use free abilities and play fast cards, and a reaction is used whenever its condition is met ([Free triggered abilities](https://arkhamdb.com/rules#Ability)); those can do anything to the board, so the app takes every step on the board there.

- The board is open wherever the app waits without a question: after the mythos draws, through the investigation phase, after the hunters moved while a "when enemies attack" ability is about to resolve ([Enemy](#enemy)), and after the last enemy attack.
  Test: [`packages/engine/src/phases.test.ts › the player windows of the enemy phase › leaves the board open $pause`](../../packages/engine/src/phases.test.ts#L970)
- A question that stands at a window leaves the board open as well: the enemy phase's attacks and a skill test until its result. A step taken as an action, an encounter draw, a turn and the next phase wait for the answer.
  Test: [`packages/engine/src/phases.test.ts › the player windows of the enemy phase › asks both attacks at a player window (3.3)`](../../packages/engine/src/phases.test.ts#L598)
  Test: [`packages/engine/src/phases.test.ts › the player windows of the enemy phase › refuses $step while the attacks are asked`](../../packages/engine/src/phases.test.ts#L1076)
- A question asked inside a resolution (a spawn location, a hunter's move, the doom threshold, a revelation's choice) keeps the board waiting: the rules open no window there.
  Test: [`packages/engine/src/decisions.test.ts › pending decision invariants › refuses a board step while $name is asked`](../../packages/engine/src/decisions.test.ts#L835)
- A question raised while others wait belongs to what resolves now, so it is asked before them, and what it holds back goes on with its answer.
  Test: [`packages/engine/src/phases.test.ts › the player windows of the enemy phase › asks the test of bob’s fight against the rat before the attacks, and deals its damage on a pass`](../../packages/engine/src/phases.test.ts#L1001)
  Test: [`packages/engine/src/phases.test.ts › the player windows of the enemy phase › finishes what bob’s move started once its own question is answered, alice’s attack still asked`](../../packages/engine/src/phases.test.ts#L1021)
  Test: [`packages/engine/src/phases.test.ts › the player windows of the enemy phase › asks what the defeat of the first attacker raises before the attacks left`](../../packages/engine/src/phases.test.ts#L716)
- A step taken in a window may not defeat an investigator while a question is open; the players answer first (an app limitation: the rules defeat at once).
  Test: [`packages/engine/src/phases.test.ts › the player windows of the enemy phase › refuses damage from a card that would defeat bob while the attacks are asked`](../../packages/engine/src/phases.test.ts#L1086)
- Upkeep runs from 4.1 to 4.6 on one tap, so its window (4.1) is the pause after the last enemy attack: only the end of the enemy phase and the beginning of upkeep lie between (our simplification).
  Test: [`packages/engine/src/phases.test.ts › upkeep phase › ends the round (4.6) by discarding the cards that last until the end of the round`](../../packages/engine/src/phases.test.ts#L1272)

## Mythos

1. The round begins.
2. Put 1 doom on the current agenda.
   Test: [`packages/engine/src/phases.test.ts › mythos phase › places 1 doom on the agenda (1.2) and lets each investigator draw in player order (1.4)`](../../packages/engine/src/phases.test.ts#L216)
3. Check the doom threshold (see [Agenda](agenda-and-doom.md)).
   Test: [`packages/engine/src/phases.test.ts › mythos phase › asks to advance the agenda at the threshold check (1.3) and draws only after the answer`](../../packages/engine/src/phases.test.ts#L294)
4. In player order, each investigator draws and resolves one encounter card (see [Encounter draws](encounter-draws.md)).
   Test: [`packages/engine/src/phases.test.ts › mythos phase › starts the draws with the lead investigator, then follows the seats`](../../packages/engine/src/phases.test.ts#L258)
   Test: [`packages/engine/src/phases.test.ts › mythos phase › skips the draw of an investigator defeated before their turn to draw`](../../packages/engine/src/phases.test.ts#L349)
5. Player window, then the phase ends (framework step 1.5): "at the end of the mythos phase" forced abilities resolve (Wizard of the Order).
   Test: [`packages/scenarios/src/the_midnight_masks/cards.test.ts › The Midnight Masks card abilities › places 1 doom on Wizard of the Order as the mythos phase ends`](../../packages/scenarios/src/the_midnight_masks/cards.test.ts#L560)
   Test: [`packages/scenarios/src/return_to_the_midnight_masks/cards.test.ts › The Devourer's Cult › places 1 doom on the Corpse-Taker as the mythos phase of round 2 ends`](../../packages/scenarios/src/return_to_the_midnight_masks/cards.test.ts#L477)

## Investigation

- Investigators pick among themselves who goes next. A turn runs to completion before the next one starts, and each investigator takes exactly one turn.
  Test: [`packages/engine/src/turns.test.ts › StartTurn › starts the turn of the investigator the group picks, in any order`](../../packages/engine/src/turns.test.ts#L52)
  Test: [`packages/engine/src/turns.test.ts › StartTurn › rejects a second turn in the same round`](../../packages/engine/src/turns.test.ts#L83)
  Test: [`packages/engine/src/turns.test.ts › StartTurn › rejects a turn while another one is in progress`](../../packages/engine/src/turns.test.ts#L74)
- A turn has 3 actions, in any order and repeatable: investigate, move, draw, resource, play, activate an [action] ability, fight, engage, evade.
  Test: [`packages/engine/src/turns.test.ts › remaining actions › start at 3 for every investigator when the scenario starts`](../../packages/engine/src/turns.test.ts#L262)
  Test: [`packages/engine/src/turns.test.ts › remaining actions › count down as the players spend actions in the turn`](../../packages/engine/src/turns.test.ts#L269)
  - Play: the investigator pays the card's resource cost in full to play it ([Play](https://arkhamdb.com/rules#Play), [Costs](https://arkhamdb.com/rules#Costs)), so a cost above the resources they hold can't be paid. The app spends the cost the players tap (`PlayCard.cost`) before any attacks of opportunity, as the costs of initiating an action are paid before them ([Attack of Opportunity](https://arkhamdb.com/rules#Attack_of_Opportunity)); the card is played after them.
    Test: [`packages/engine/src/attacks_of_opportunity.test.ts › the play action of alice, at 3 resources with the ghoul engaged with her › pays the card’s 2 resources before the attack, and leaves the card to the players after it`](../../packages/engine/src/attacks_of_opportunity.test.ts#L420)
    Test: [`packages/engine/src/attacks_of_opportunity.test.ts › the play action of alice, at 3 resources with the ghoul engaged with her › leaves no card to play when the attack defeats her, the 2 resources staying paid`](../../packages/engine/src/attacks_of_opportunity.test.ts#L435)
    Test: [`packages/engine/src/investigators.test.ts › PlayCard › spends a cost of $cost of her 3 resources, leaving $left`](../../packages/engine/src/investigators.test.ts#L333)
    Test: [`packages/engine/src/investigators.test.ts › PlayCard › rejects a cost of 4, more than her 3 resources`](../../packages/engine/src/investigators.test.ts#L348)
  - [Basic actions](https://arkhamdb.com/rules#Basic_Action_Types) are draw, resource, move, investigate, fight, engage and evade.
  - Move: a move action costs the investigator whose turn it is one action ([Move Action](https://arkhamdb.com/rules#Move_Action)), the map's pawn drag included; a move a card effect makes costs none ([Activate Action](https://arkhamdb.com/rules#Activate_Action): only the [action] icons of a cost use actions).
    Test: [`apps/web/src/map/MapBoard.test.tsx › MapBoard › dragging pieces › counts the move off as one of their three actions`](../../apps/web/src/map/MapBoard.test.tsx#L1062)
    Test: [`apps/web/src/state/gameActions.test.ts › gameActions › a move by card › moves brook to the unconnected attic on alder's turn, with no action and no attack, her lurker along`](../../apps/web/src/state/gameActions.test.ts#L122)
    Test: [`apps/web/src/map/MapBoard.test.tsx › MapBoard › dragging pieces › onto a cellar that is not connected to the study › moves alder as a card does once the players confirm, leaving his three actions`](../../apps/web/src/map/MapBoard.test.tsx#L1247)
    - A move the move action can't make (no connection, or too few actions left) needs a card effect: one that moves to any revealed location (Astral Travel), one that moves without an action (Shortcut), or one that moves the investigator as part of what it does (a successful Explore moves the explorer to the location it found, [Explore](https://arkhamdb.com/rules#Explore)); what the card asked for first (playing it, its test) is a step of its own.
      Test: [`apps/web/src/map/MapBoard.test.tsx › MapBoard › dragging pieces › says why the pawn stays when $reason, and which card moves alder anyway`](../../apps/web/src/map/MapBoard.test.tsx#L1185)
  - Explore: an "[action]: Explore." ability is an activate action with the Explore designator ([Explore](https://arkhamdb.com/rules#Explore)): it costs an action and provokes attacks of opportunity like any action but fight, evade, parley and resign.
    Test: [`packages/engine/src/card_actions.test.ts › the agenda’s explore action › provokes an attack of opportunity from the ghoul engaged with alice before she explores`](../../packages/engine/src/card_actions.test.ts#L2357)
    Test: [`apps/web/src/investigators/InvestigatorBar.test.tsx › InvestigatorBar › the turn controls › names the agenda's Explore action by what it does`](../../apps/web/src/investigators/InvestigatorBar.test.tsx#L1229)
    Test: [`apps/web/src/encounter/EncounterPiles.test.tsx › ScenarioDeckPile › with the agenda's Explore action on Alder's turn, Brook beside him › takes the action for Alder, counting off one of his three actions`](../../apps/web/src/encounter/EncounterPiles.test.tsx#L720)
  - Effects that grant or take away actions change the actions left; the players correct them by hand as such an effect does, which is no action spent and provokes nothing.
    Test: [`packages/engine/src/turns.test.ts › remaining actions › change through a manual adjustment as well`](../../packages/engine/src/turns.test.ts#L283)
    Test: [`apps/web/src/investigators/TurnDock.test.tsx › TurnDock › the bubble on alder's action pips › "$button" leaves alder $after actions`](../../apps/web/src/investigators/TurnDock.test.tsx#L58)
- An investigator may end the turn early.
  Test: [`packages/engine/src/turns.test.ts › EndTurn › ends the turn and marks it taken for the round`](../../packages/engine/src/turns.test.ts#L105)
  - Actions left when the turn ends are forfeited, so an effect that takes an action from the investigator after that, before upkeep gives them new ones, finds none ([Gaining, Spending, and Forfeiting Actions](https://arkhamdb.com/rules#Gaining_Spending_And_Forfeiting_Actions), FAQ 1.31).
    Test: [`packages/engine/src/turns.test.ts › EndTurn › forfeits alice’s unused actions and leaves bob, whose turn is still to come, his 3`](../../packages/engine/src/turns.test.ts#L113)
    Test: [`packages/scenarios/src/union_and_disillusion/cards.test.ts › Union and Disillusion Forbidding Shore, alice there without an action and two Shadow Hounds engaged with her in the enemy phase › offers $second for the second attack once the first answer took 2 of her $resources resources, when both attacks come first`](../../packages/scenarios/src/union_and_disillusion/cards.test.ts#L110)
  - A turn that ends while an ability resolves doesn't cancel the rest of that ability, but effects "until the end of your turn" expire then (FAQ v2.5, [the question on Duke](https://images-cdn.fantasyflightgames.com/filer_public/c1/d0/c1d0fab6-7fa6-4ce2-af6a-16416381a19b/ahc_faq_v25_february_2026-web.pdf)).
    Test: [`packages/engine/src/attacks_of_opportunity.test.ts › an enemy whose attack of opportunity takes alice’s actions and ends her turn › ends her turn in the hall she is leaving, then lets the move that provoked it happen`](../../packages/engine/src/attacks_of_opportunity.test.ts#L548)
    Test: [`packages/engine/src/attacks_of_opportunity.test.ts › an enemy whose attack of opportunity takes alice’s actions and ends her turn › has her investigate without the +2 intellect that lasted until the end of her turn`](../../packages/engine/src/attacks_of_opportunity.test.ts#L585)
    - "At the end of your turn" abilities resolve as the turn ends, after those effects have expired ([Lasting Effects](https://arkhamdb.com/rules#Lasting_Effects)) and before the rest of the ability ([Nested Sequences](https://arkhamdb.com/rules#Nested_Sequences)).
      Test: [`packages/engine/src/attacks_of_opportunity.test.ts › an enemy whose attack of opportunity takes alice’s actions and ends her turn › ends her turn in the hall she is leaving, then lets the move that provoked it happen`](../../packages/engine/src/attacks_of_opportunity.test.ts#L548)
      Test: [`packages/engine/src/lasting_modifiers.test.ts › a modifier until the end of the turn and an ability at the end of the turn › tests alice’s willpower 2 without the +2 that lasted until the end of her turn`](../../packages/engine/src/lasting_modifiers.test.ts#L288)
  - A card's "end your turn" resolved outside that investigator's turn (mythos phase) does nothing ([Rite of Seeking FAQ](https://arkhamdb.com/card/02028)).
    Test: [`packages/engine/src/investigator_effects.test.ts › a card effect that ends your turn › ends the turn of the investigator who entered`](../../packages/engine/src/investigator_effects.test.ts#L117)
    Test: [`packages/engine/src/investigator_effects.test.ts › a card effect that ends your turn › does nothing when she enters during bob's turn`](../../packages/engine/src/investigator_effects.test.ts#L129)
- A card's "lose N actions" takes as many as remain and none once they are gone; its other parts still resolve ([Effects](https://arkhamdb.com/rules#Effects)), unless they follow a "then" ([Then](https://arkhamdb.com/rules#Then)). Lost outside the turn (mythos phase), they come off that round's turn (RR "Action").
  Test: [`packages/engine/src/investigator_effects.test.ts › card effects that take actions away › lets the players take all remaining actions too, but not from an investigator with none`](../../packages/engine/src/investigator_effects.test.ts#L92)
  - "Lose all remaining actions" takes every action left this round, outside the turn too: drawn in the mythos phase, it leaves the investigator none for their turn, as upkeep has already refilled the round's 3.
  - "At the end of your turn" forced abilities (Frozen in Fear) resolve when the turn ends (framework step 2.2.2).
    Test: [`packages/engine/src/turns.test.ts › the end of a turn › asks the investigator for the willpower test of Frozen in Fear in their threat area`](../../packages/engine/src/turns.test.ts#L193)
    Test: [`packages/engine/src/turns.test.ts › the end of a turn › does not test at the end of another investigator's turn`](../../packages/engine/src/turns.test.ts#L222)
  - A turn cut short by defeat or resignation triggers none: elimination has already discarded the threat area.
  - "When your turn begins" forced abilities resolve as the turn starts (2.2).
  - Broken Rails takes 1 action from each investigator at the drawer's location, also from those whose turn it isn't; each of them with 4 or more damage also discards an asset, handed to the players.
    Test: [`packages/scenarios/src/the_essex_county_express/cards.test.ts › The Essex County Express treacheries › takes 1 action from alice and bob in the front car as Broken Rails is revealed, not from carol in the back car`](../../packages/scenarios/src/the_essex_county_express/cards.test.ts#L76)
    Test: [`packages/scenarios/src/the_essex_county_express/cards.test.ts › The Essex County Express treacheries › asks bob, with $bobsDamage damage, for $discards asset discards as Broken Rails is revealed beside him`](../../packages/scenarios/src/the_essex_county_express/cards.test.ts#L86)
- The phase ends once every investigator has taken a turn (2.3): "at the end of the investigation phase" forced abilities resolve.
  Test: [`packages/engine/src/phases.test.ts › NextPhase › does not leave the investigation phase before every active investigator had a turn`](../../packages/engine/src/phases.test.ts#L170)
  Test: [`packages/engine/src/elimination.test.ts › an investigator who leaves › is not waited for at the end of the investigation phase`](../../packages/engine/src/elimination.test.ts#L165)

## Enemy

1. [Hunter](hunter.md) enemies move (also [patrol](https://arkhamdb.com/rules#Patrol) enemies).
   Test: [`packages/engine/src/phases.test.ts › enemy phase › moves the hunters (3.2), then lists the attacks of the ready engaged enemies (3.3)`](../../packages/engine/src/phases.test.ts#L369)
2. "When enemies attack during the enemy phase" ([Eztli Guardian](https://arkhamdb.com/card/04086)) resolves as the attack step begins, before the first engaged enemy attacks, and whether or not another enemy attacks ([its FAQ](https://arkhamdb.com/card/04086)).
   Test: [`packages/engine/src/triggers.test.ts › trigger bus › abilities when enemies attack during the enemy phase › resolve before the attack of the ghoul engaged with alice is asked`](../../packages/engine/src/triggers.test.ts#L865)
   Test: [`packages/engine/src/triggers.test.ts › trigger bus › abilities when enemies attack during the enemy phase › resolve once when no enemy is engaged with anyone`](../../packages/engine/src/triggers.test.ts#L878)
   - The [player window](#player-windows) after the hunters move comes first: the app waits there, the board open, for each enemy whose ability's conditions are met (for the Guardian: ready and unengaged), even if it then finds nobody to attack, and reads the conditions again afterwards. With no such enemy as the hunters finish, the app doesn't wait, so one that would only become ready and unengaged in that window is missed (our simplification).
     Test: [`packages/engine/src/triggers.test.ts › trigger bus › abilities when enemies attack during the enemy phase › wait for the player window after the hunters: exhausted there, the sentry attacks nobody`](../../packages/engine/src/triggers.test.ts#L890)
   - The Guardian attacks each investigator at each location connecting to its own, while it is ready and unengaged; such an attack doesn't exhaust it, as its text doesn't say "as if it were the enemy phase" ([As If](https://arkhamdb.com/rules#As_If)).
     Test: [`packages/scenarios/src/the_forgotten_age/encounter_sets.test.ts › The Forgotten Age shared treacheries › Eztli Guardian › attacks alice at the camp and bob at the river, both connecting to its ruins, and stays ready`](../../packages/scenarios/src/the_forgotten_age/encounter_sets.test.ts#L970)
     Test: [`packages/engine/src/triggers.test.ts › trigger bus › abilities when enemies attack during the enemy phase › with alice in the hall, bob in the cellar next to it and the attic behind the cellar › has the sentry in the $sentryAt attack only $attacked, next to it`](../../packages/engine/src/triggers.test.ts#L925)
     Test: [`packages/scenarios/src/the_forgotten_age/encounter_sets.test.ts › The Forgotten Age shared treacheries › Eztli Guardian › attacks nobody once exhausted after the hunters moved`](../../packages/scenarios/src/the_forgotten_age/encounter_sets.test.ts#L990)
     Test: [`packages/scenarios/src/the_forgotten_age/encounter_sets.test.ts › The Forgotten Age shared treacheries › Eztli Guardian › makes only its engaged attack on bob while engaged with him, none on alice`](../../packages/scenarios/src/the_forgotten_age/encounter_sets.test.ts#L1003)
3. In player order, each investigator resolves the attacks of all ready enemies engaged with them, in an order the investigator chooses, before the next investigator's.
   Test: [`packages/engine/src/enemies.test.ts › enemyAttackList › lists ready engaged enemies per investigator in seat order, with their damage and horror`](../../packages/engine/src/enemies.test.ts#L1278)
   - An attack deals its damage and horror at the same time.
     Test: [`packages/engine/src/phases.test.ts › enemy phase › defeats an investigator once from damage and horror dealt together`](../../packages/engine/src/phases.test.ts#L486)
   - The enemy exhausts after its attack and any triggered abilities resolve.
     Test: [`packages/engine/src/phases.test.ts › enemy phase › deals the printed damage and horror of an attack, exhausts the enemy and ends the step`](../../packages/engine/src/phases.test.ts#L427)
     Test: [`packages/engine/src/triggers.test.ts › trigger bus › abilities after an enemy attack › exhausts the ghast in the enemy phase only after its ability has resolved`](../../packages/engine/src/triggers.test.ts#L1908)
   - A cancelled attack (Dodge) has no further consequences, but the enemy still exhausts ([Dodge FAQ](https://arkhamdb.com/card/01023)).
     Test: [`packages/engine/src/phases.test.ts › enemy phase › deals nothing for a cancelled attack, but the ghoul still exhausts`](../../packages/engine/src/phases.test.ts#L472)
   - The app asks about all of the step's attacks at once and leaves their order, across investigators too, to the players at the table.
   - Before each investigator's attacks the step returns to its [player window](#player-windows): an enemy evaded, defeated or taken out of its engagement there no longer attacks, and one that left its engagement ready stays ready. A ready enemy that engages an investigator there, before their attacks are resolved, attacks as well ("each ready, engaged enemy"): as long as an attack on them is open, or no attack on them or on a later investigator has been made. A [massive](enemy-keywords.md) enemy's attacks, once made, pass nobody's place, as they happen "outside the standard timing"; while one is still open on an investigator, new enemies still attack them (our reading). Once no attack is left, the pause is the window before 3.4, so an enemy that engages then, also through an ability the last attack triggers, no longer attacks (our reading: the players choose the window they act in).
     Test: [`packages/engine/src/phases.test.ts › the player windows of the enemy phase › asks nothing about a lurker that bob moves to once the last attack is gone, before 3.4`](../../packages/engine/src/phases.test.ts#L675)
     Test: [`packages/engine/src/phases.test.ts › the player windows of the enemy phase › asks the attack of a lurker that alice moves to before bob’s, in player order`](../../packages/engine/src/phases.test.ts#L655)
     Test: [`packages/engine/src/phases.test.ts › the player windows of the enemy phase › asks alice about a lurker she moves to after bob’s attack was answered first, her own still open`](../../packages/engine/src/phases.test.ts#L763)
     Test: [`packages/engine/src/phases.test.ts › the player windows of the enemy phase › with a massive giant in the hall, engaged with alice and bob › asks about a lurker met by $case, another attack on them still open`](../../packages/engine/src/phases.test.ts#L837)
     Test: [`packages/engine/src/phases.test.ts › the player windows of the enemy phase › with a massive giant in the hall, engaged with alice and bob › passes nobody with its attacks: alice, engaged only with it, is asked about a lurker after both`](../../packages/engine/src/phases.test.ts#L854)
     Test: [`packages/engine/src/phases.test.ts › the player windows of the enemy phase › with a massive giant in the hall, engaged with alice and bob › asks about an aloof lurker alice engages while the giant’s attack is the only one left on her`](../../packages/engine/src/phases.test.ts#L874)
     Test: [`packages/engine/src/phases.test.ts › the player windows of the enemy phase › leaves the ghoul ready when it attacked alice, was readied, engaged bob and left him again`](../../packages/engine/src/phases.test.ts#L779)
     Test: [`packages/engine/src/timing.test.ts › enemy attacks after one of them defeated the investigator › has both enemies engage bob in the hall, whom the rat, still ready, attacks instead of her`](../../packages/engine/src/timing.test.ts#L342)
     Test: [`packages/engine/src/phases.test.ts › the player windows of the enemy phase › does not ask alice again when bob’s defeat frees an enemy that engages her`](../../packages/engine/src/phases.test.ts#L699)
     Test: [`packages/engine/src/phases.test.ts › the player windows of the enemy phase › does not ask alice about a lurker she moves to once her attacks are over`](../../packages/engine/src/phases.test.ts#L740)
     Test: [`packages/engine/src/phases.test.ts › the player windows of the enemy phase › lets bob evade the rat by a fast card before its attack, which is no longer asked`](../../packages/engine/src/phases.test.ts#L609)
     Test: [`packages/engine/src/phases.test.ts › the player windows of the enemy phase › leaves the rat ready when a card takes bob out of its engagement before it attacks`](../../packages/engine/src/phases.test.ts#L623)
     Test: [`packages/engine/src/phases.test.ts › the player windows of the enemy phase › defeats the rat with 2 damage from a reaction, so that only alice’s attack is left`](../../packages/engine/src/phases.test.ts#L985)
     Test: [`packages/engine/src/phases.test.ts › the player windows of the enemy phase › moves bob to the cellar as a card does, the rat along, while alice’s attack is asked`](../../packages/engine/src/phases.test.ts#L639)
   - An attack a card makes outside this step ("it attacks you") deals the enemy's printed damage and horror the same way, can go to assets and be cancelled, and counts as an enemy attack for "after it attacks you". It needs no engagement and doesn't exhaust the enemy unless the text says "as if it were the enemy phase" ([As if…](https://arkhamdb.com/rules#As_If) FAQ). It needs no ready enemy either unless the text says so (our reading). "Attacks each investigator at its location" attacks them one at a time; the lead investigator picks the order, which the app leaves to the table and asks in player order.
     Test: [`packages/engine/src/enemy_effects.test.ts › card effects that make an enemy attack › asks alice to take the printed attack, lowered by what her assets soak`](../../packages/engine/src/enemy_effects.test.ts#L152)
     Test: [`packages/engine/src/enemy_effects.test.ts › card effects that make an enemy attack › lets alice cancel the attack`](../../packages/engine/src/enemy_effects.test.ts#L211)
     Test: [`packages/engine/src/enemy_effects.test.ts › card effects that make an enemy attack › asks each investigator in the attic in turn, when the ghoul attacks each of them`](../../packages/engine/src/enemy_effects.test.ts#L231)
4. The phase ends (3.4): "at the end of the enemy phase" forced abilities resolve.

## Upkeep

1. Reset actions.
   Test: [`packages/engine/src/phases.test.ts › upkeep phase › resets the remaining actions of each active investigator to 3 (4.2)`](../../packages/engine/src/phases.test.ts#L1099)
2. Ready every exhausted card simultaneously.
   Test: [`packages/engine/src/phases.test.ts › upkeep phase › readies exhausted enemies (4.3), which engage investigators at their location`](../../packages/engine/src/phases.test.ts#L1118)
   The app tracks only the encounter side's cards, so it readies the enemies and assets in play it holds (a story asset an investigator controls, a player card attached to an enemy); the players ready the cards they keep at the table.
   Test: [`packages/engine/src/phases.test.ts › upkeep phase › readies an exhausted story asset an investigator controls (4.3)`](../../packages/engine/src/phases.test.ts#L1137)
   A card that "does not ready during the upkeep phase this round" ([The Winged Serpent](https://arkhamdb.com/card/04209)) stays exhausted then and readies in the next round's upkeep phase. A card effect can still ready it before. This holds for a card exhausted already too, and ends when the card leaves play.
   Test: [`packages/engine/src/phases.test.ts › upkeep phase › leaves an asset exhausted that does not ready this round, and readies it in the next upkeep phase (4.3)`](../../packages/engine/src/phases.test.ts#L1148)
   Test: [`packages/engine/src/handle_exhaust.test.ts › ExhaustCard and ReadyCard on a story asset › lets a card effect ready an asset that does not ready in the upkeep phase`](../../packages/engine/src/handle_exhaust.test.ts#L63)
   Test: [`packages/engine/src/handle_exhaust.test.ts › ExhaustCard and ReadyCard on a story asset › notes once that an asset exhausted already does not ready in the upkeep phase`](../../packages/engine/src/handle_exhaust.test.ts#L71)
   Test: [`packages/engine/src/handle_exhaust.test.ts › ExhaustCard and ReadyCard on a story asset › forgets that an asset does not ready once it leaves play`](../../packages/engine/src/handle_exhaust.test.ts#L86)
3. In player order each investigator draws 1 card, then each gains 1 resource. In the app's games the players tick each investigator's resource on the upkeep page once they drew, and the app gives it with their Done, as a card can skip one ([Dark Horse](https://arkhamdb.com/card/02234)).
   Test: [`packages/engine/src/phases.test.ts › upkeep phase › has each investigator draw 1 card at the table, then each gain 1 resource (4.4)`](../../packages/engine/src/phases.test.ts#L1179)
   Test: [`packages/engine/src/phases.test.ts › upkeep phase › at a table whose players confirm the upkeep draw › takes the resource the players give alice while it asks, before the answer (4.4)`](../../packages/engine/src/phases.test.ts#L1219)
   Test: [`packages/engine/src/phases.test.ts › upkeep phase › at a table whose players confirm the upkeep draw › asks once alice drew, and gives her no resource by itself (4.4)`](../../packages/engine/src/phases.test.ts#L1202)
   Test: [`apps/web/src/state/gameActions.test.ts › gameActions › gives alder the upkeep resource the players ticked while the draw's question waits, then answers it`](../../apps/web/src/state/gameActions.test.ts#L188)
   Test: [`apps/web/src/screens/StepPages.test.tsx › StepPages › at a table whose players say they drew in the upkeep › lists his readying, draw, resource and discard to hand size, and gives the resource he ticked with Done`](../../apps/web/src/screens/StepPages.test.tsx#L561)
   Test: [`apps/web/src/screens/StepPages.test.tsx › StepPages › at a table whose players say they drew in the upkeep › warns once on Done with Roland's resource unticked, and goes on without it with the second`](../../apps/web/src/screens/StepPages.test.tsx#L602)
4. In player order, anyone holding more than 8 cards discards down to 8. A card can change that hand size ([modified values](card-abilities-and-modifiers.md)); the players discard themselves, and an investigator's panel shows the changed size.
5. The upkeep phase and the round end together (framework step 4.6): "when the round ends" abilities resolve (Flash Flood is discarded), The Barrier's clue spend among them ([objectives](cards/objectives.md)); then "until the end of the round" effects expire and "at the end of the round" forced abilities resolve (Dissonant Voices is discarded), as does an objective "at the end of the round". Within each of the two moments the forced abilities come before reactions ([Forced Abilities](https://arkhamdb.com/rules#Forced_Abilities)) and objectives. If a "when" ability asked something, the next tap on Next goes on with the rest. An effect "until the end of the round" still counts during the "when" abilities ([Lasting Effects](https://arkhamdb.com/rules#Lasting_Effects)). A reminder of "when the round ends" comes back with the "at" abilities for now (follow-up #3227).
   Test: [`packages/engine/src/lasting_modifiers.test.ts › how long a lasting modifier lasts › has the ghoul at fight $fight, -2 until the end of the round, as an omen asks $asks`](../../packages/engine/src/lasting_modifiers.test.ts#L222)
   Test: [`packages/engine/src/triggers.test.ts › trigger bus › “when the round ends” on the storm and “at the end of the round” on the clock › discards the storm before the clock, which was in play first, looks for one`](../../packages/engine/src/triggers.test.ts#L668)
   Test: [`packages/engine/src/phases.test.ts › upkeep phase › ends the round (4.6) by discarding the cards that last until the end of the round`](../../packages/engine/src/phases.test.ts#L1272)
   Test: [`packages/engine/src/card_actions.test.ts › advancing the act by spending clues at the end of the round › asks as the round ends with alice and bob in the hall, and both pay a clue to advance`](../../packages/engine/src/card_actions.test.ts#L1695)
   Test: [`packages/engine/src/triggers.test.ts › a reaction the investigator may use or pass › resolves a forced ability on the same discovery before it asks about the reaction`](../../packages/engine/src/triggers.test.ts#L4992)
   Test: [`packages/engine/src/card_actions.test.ts › advancing the act by spending clues at the end of the round › asks $moment after the mist’s forced ability has put 1 doom on the mist`](../../packages/engine/src/card_actions.test.ts#L1794)
