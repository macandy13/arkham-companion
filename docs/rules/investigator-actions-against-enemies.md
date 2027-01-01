# Investigator actions against enemies

- [Attacks of opportunity](https://arkhamdb.com/rules#Attack_of_Opportunity): if an investigator engaged with ready enemies spends an action on anything other than fight, evade, parley or resign, each of those enemies attacks them.
  Test: [`packages/engine/src/attacks_of_opportunity.test.ts › attacks of opportunity › asks the moving investigator to resolve the attack of a ready engaged enemy, at its printed damage and horror`](../../packages/engine/src/attacks_of_opportunity.test.ts#L78)
  Test: [`packages/engine/src/card_actions.test.ts › UseCardAction › with alice engaged with a ready ghoul › provokes none for Resign`](../../packages/engine/src/card_actions.test.ts#L458)
  Test: [`packages/engine/src/card_actions.test.ts › UseCardAction › with alice engaged with a ready ghoul › provokes none for a Parley, which adds the ghoul to the victory display`](../../packages/engine/src/card_actions.test.ts#L467)
  - An "[action]: Evade." ability on an enemy is an evade action against it: only an investigator who could evade that enemy may take it, it provokes no attacks of opportunity, and what raises the cost of an evade raises its cost ([Action Designators](https://arkhamdb.com/rules#Action_Designators), [Evade](https://arkhamdb.com/rules#Evade_Action)).
    Test: [`packages/engine/src/card_actions.test.ts › A card action with the Evade designator › is offered to alice, on a serpent $where: $offered`](../../packages/engine/src/card_actions.test.ts#L2568)
    Test: [`packages/engine/src/card_actions.test.ts › A card action with the Evade designator › evades the serpent for 1 action, the ghoul engaged with alice making no attack of opportunity`](../../packages/engine/src/card_actions.test.ts#L2574)
    Test: [`packages/engine/src/card_actions.test.ts › A card action with the Evade designator › costs alice 2 actions while her first evade of the round costs 1 more, and is that evade`](../../packages/engine/src/card_actions.test.ts#L2590)
  - The investigator picks the order.
  - The attacks happen after the action's costs are paid and before its effect, and the enemies don't exhaust.
    Test: [`packages/engine/src/attacks_of_opportunity.test.ts › attacks of opportunity › deals the printed damage and horror on confirm and leaves the enemy ready`](../../packages/engine/src/attacks_of_opportunity.test.ts#L113)
    Test: [`packages/engine/src/attacks_of_opportunity.test.ts › the action that provokes attacks of opportunity › counts off the move once, before the attack, and not again when it resumes`](../../packages/engine/src/attacks_of_opportunity.test.ts#L415)
    Test: [`packages/engine/src/attacks_of_opportunity.test.ts › the action that provokes attacks of opportunity › asks for the investigate test only after the attack is resolved`](../../packages/engine/src/attacks_of_opportunity.test.ts#L498)
  - Abilities costing several actions provoke only once per enemy.
  - [free]/fast abilities don't provoke.
    Test: [`packages/engine/src/card_actions.test.ts › free actions › lets $who, provoking no attack`](../../packages/engine/src/card_actions.test.ts#L1050)
    Test: [`apps/web/src/state/gameActions.test.ts › gameActions › a move as $how provokes attacks of opportunity from $attacks`](../../apps/web/src/state/gameActions.test.ts#L100)
  - Only spending an action provokes: a card effect that moves an investigator, makes them investigate or engages an enemy without costing an action never provokes, while an ability that costs an action provokes like the basic action ([Action Designators](https://arkhamdb.com/rules#Action_Designators)).
    Test: [`packages/engine/src/attacks_of_opportunity.test.ts › attacks of opportunity › does not ask when a decision answer moves the investigator`](../../packages/engine/src/attacks_of_opportunity.test.ts#L376)
    Test: [`packages/engine/src/card_actions.test.ts › UseCardAction › with alice engaged with a ready ghoul › provokes an attack of opportunity for a plain action`](../../packages/engine/src/card_actions.test.ts#L435)
  - An attack of opportunity is an enemy attack, so an "after [this enemy] attacks you" ability fires after it as after an enemy-phase attack.
- [Fight](https://arkhamdb.com/rules#Fight_Action): combat test against the enemy's fight value, which can target any enemy at the location.
  Test: [`packages/engine/src/skill_tests.test.ts › Fight › asks alice for a combat test against the fight value, passing for the basic 1 damage or more`](../../packages/engine/src/skill_tests.test.ts#L437)
  Test: [`packages/engine/src/skill_tests.test.ts › Fight › can attack an unengaged enemy at the location`](../../packages/engine/src/skill_tests.test.ts#L500)
  - Success deals 1 damage by default.
    Test: [`packages/engine/src/skill_tests.test.ts › Fight › deals 1 damage on a pass by default`](../../packages/engine/src/skill_tests.test.ts#L473)
  - A card that adds damage to a successful attack raises that default, and the players lower it when they don't use the card's reaction ([Lita Chantler](cards/story-assets.md)).
    Test: [`packages/engine/src/modifiers.test.ts › an ally that adds damage to attacks on Monsters while someone controls it › offers bob in the study $damage damage for a successful attack on $name`](../../packages/engine/src/modifiers.test.ts#L1140)
  - On failure against an enemy engaged with exactly one _other_ investigator, the damage goes to that investigator instead.
    Test: [`packages/engine/src/skill_tests.test.ts › failed Fight › deals no damage for an enemy that is $name`](../../packages/engine/src/skill_tests.test.ts#L655)
  - A card may let the investigator fight an enemy at another location (Marksmanship: a connecting location); the engine takes any location then (`Fight.atAnyLocation`), and the card's own limit is the players'. Aloof still blocks an attack on an unengaged aloof enemy there ([Aloof](https://arkhamdb.com/rules#Aloof)), unless the card ignores it as Marksmanship and Telescopic Sight do (`Fight.ignoreAloof`).
    Test: [`packages/engine/src/skill_tests.test.ts › Fight › attacks the ghoul in the hallway when a card lets alice fight at any location`](../../packages/engine/src/skill_tests.test.ts#L577)
    Test: [`packages/engine/src/skill_tests.test.ts › Fight › rejects an aloof ghoul in the hallway nobody is engaged with, even at any location`](../../packages/engine/src/skill_tests.test.ts#L556)
    Test: [`packages/engine/src/skill_tests.test.ts › Fight › attacks an aloof ghoul in the hallway nobody is engaged with when the attack ignores aloof`](../../packages/engine/src/skill_tests.test.ts#L567)
  - An enemy that "cannot be attacked" (Search for the Ruins' Eztli Guardians) can't be chosen for a fight, by the basic action or a card's; it can still be evaded or engaged, and an effect that is no attack still damages it ([Cannot](https://arkhamdb.com/rules#Cannot)).
    Test: [`packages/engine/src/enemy_damage_restrictions.test.ts › an enemy that cannot be attacked › refuses alice a fight against the guardian, also with a weapon`](../../packages/engine/src/enemy_damage_restrictions.test.ts#L176)
    Test: [`packages/engine/src/enemy_damage_restrictions.test.ts › an enemy that cannot be attacked › offers alice only to evade the guardian, but to fight and evade the rat`](../../packages/engine/src/enemy_damage_restrictions.test.ts#L195)
    Test: [`packages/engine/src/enemy_damage_restrictions.test.ts › an enemy that cannot be attacked › offers alice to engage a guardian that is in the hall with her unengaged`](../../packages/engine/src/enemy_damage_restrictions.test.ts#L202)
    Test: [`packages/engine/src/enemy_damage_restrictions.test.ts › an enemy that cannot be attacked › deals the guardian the 1 damage of a card effect, which is no attack`](../../packages/engine/src/enemy_damage_restrictions.test.ts#L209)
- [Evade](https://arkhamdb.com/rules#Evade_Action): only against an enemy engaged with you; agility test against its evade value.
  Test: [`packages/engine/src/skill_tests.test.ts › Evade › asks alice for an agility test against the evade value`](../../packages/engine/src/skill_tests.test.ts#L676)
  Test: [`packages/engine/src/skill_tests.test.ts › Evade › rejects an enemy that is not engaged with the investigator`](../../packages/engine/src/skill_tests.test.ts#L751)
  - Success (or any "evade" effect) exhausts the enemy if it is ready and moves it unengaged to your location.
    Test: [`packages/engine/src/skill_tests.test.ts › Evade › exhausts and disengages the enemy on a pass`](../../packages/engine/src/skill_tests.test.ts#L688)
    Test: [`packages/engine/src/skill_tests.test.ts › Evade › only disengages an enemy that is already exhausted`](../../packages/engine/src/skill_tests.test.ts#L697)
    Test: [`packages/engine/src/enemies.test.ts › engagement commands › evading by a card effect $name`](../../packages/engine/src/enemies.test.ts#L679)
  - "Automatically evade" makes no test and isn't a successful evasion.
  - A card ability may evade an enemy the investigator isn't engaged with (Stray Cat, Cunning Distraction FAQ), at their location or elsewhere; the engine tests it the same way (`Evade.atAnyLocation`), and a pass exhausts it where it is (our reading: there is no threat area to move it out of).
    Test: [`packages/engine/src/skill_tests.test.ts › Evade › exhausts the unengaged ghoul in the hallway when a card lets alice evade at any location`](../../packages/engine/src/skill_tests.test.ts#L766)
  - Either way the enemy is evaded, so "after [this enemy] is evaded" (Ruth Turner) follows once it is exhausted and disengaged; a failed evasion opens nothing. The evasion happens in ST.7 (apply results), so this comes after the ST.6 "after you succeed" triggers.
    Test: [`packages/engine/src/triggers.test.ts › trigger bus › abilities after an enemy is evaded › deals alice $horror horror for a $result of her evasion`](../../packages/engine/src/triggers.test.ts#L1992)
    Test: [`packages/engine/src/triggers.test.ts › trigger bus › abilities after an enemy is evaded › fires for an exhausted enemy evaded by a card effect`](../../packages/engine/src/triggers.test.ts#L2005)
  - "After you successfully evade [this enemy]" (Cornelia Akely) comes at the same point, but only after a passed evasion test, never after an automatic evade ([Automatic Failure/Success](https://arkhamdb.com/rules#Automatic_Failure_Success)). By [Skill Test Results and Advanced Timing](https://arkhamdb.com/rules#Skill_Test_Results_and_Advanced_Timing) it belongs at ST.6, before the exhaust and disengage; the app opens it after them (our simplification, which changes no supported card: Cornelia readies, the Harbinger of Valusia takes a resource).
- [Engage](https://arkhamdb.com/rules#Engage_Action): take an enemy at your location into your threat area, even if it's exhausted, aloof or engaged with someone else (it disengages from them). Engaging and being engaged are the same event.
  Test: [`packages/engine/src/triggers.test.ts › trigger bus › abilities after an engagement or a clue discovery › deals alice 1 horror when the lurker $name`](../../packages/engine/src/triggers.test.ts#L1587)
- [Move](https://arkhamdb.com/rules#Move): to a connecting location unless the effect says otherwise.
  Test: [`packages/engine/src/investigators.test.ts › MoveInvestigator › rejects a location that is not connected`](../../packages/engine/src/investigators.test.ts#L86)
  Test: [`packages/engine/src/investigators.test.ts › MoveInvestigator › allows an unconnected destination when connections are ignored`](../../packages/engine/src/investigators.test.ts#L96)
  - The connections are read from the card of the location you leave, on its side that is up: a location connects to each one whose symbol it prints at its foot. So a connection only one of the two cards prints goes one way; the 2026 rulebook ("Move") notes that revealing a location can change its connections, into a one-way route among others.
    Test: [`packages/engine/src/board.test.ts › neighbours along the printed connection symbols › lead from the path to $fromPath and back to $fromWoods with $revealing revealed`](../../packages/engine/src/board.test.ts#L1097)
  - Card text can add connections no symbol shows, as long as its side is up (the Main Path "is connected to each other Woods location").
    Test: [`packages/engine/src/board.test.ts › neighbours along the printed connection symbols › come with $declared, declared, unless they already allow its moves, joined into one edge with the way back ($revealing revealed)`](../../packages/engine/src/board.test.ts#L1143)
  - Card text can also remove one ("X is no longer connected to Y"): no move over it remains, even where the symbols still show it, also after a location flips (it doesn't leave play). Removing it from X only, when Y still prints X, leaves the way back open (our reading; no rule says which way it applies). This is not blocking: a connection a card ability blocks still counts for hunters and "nearest" ([Nearest](https://arkhamdb.com/rules#Nearest)), so the hunter doesn't move ([Hunter](https://arkhamdb.com/rules#Hunter)).
    Test: [`packages/engine/src/board.test.ts › neighbours along the printed connection symbols › lead from the path to $fromPath and back to $fromWoods once an effect cuts $cut`](../../packages/engine/src/board.test.ts#L1161)
    Test: [`packages/engine/src/board.test.ts › neighbours along the printed connection symbols › stay cut when a revealed side prints the connection again`](../../packages/engine/src/board.test.ts#L1190)
  - Hunters, patrols and "nearest" go by the same one-way connections ([Hunter](https://arkhamdb.com/rules#Hunter), [Nearest](https://arkhamdb.com/rules#Nearest)).
  - Leaving and entering happen together, and "moved to X" goes straight there.
  - A move to the current location, or one with no valid destination, can't happen.
    Test: [`packages/engine/src/investigators.test.ts › MoveInvestigator › rejects moving to the current location`](../../packages/engine/src/investigators.test.ts#L118)
  - A location's "after you enter" ability fires for every move into it, by an action or a card effect, after the move has resolved (a reveal and engagements included).
    Test: [`packages/engine/src/triggers.test.ts › trigger bus › abilities after entering a location › deals the horror to alice for $name, not to bob who was there`](../../packages/engine/src/triggers.test.ts#L555)
    Test: [`packages/engine/src/triggers.test.ts › trigger bus › abilities after entering a location › fires when the move reveals the location too`](../../packages/engine/src/triggers.test.ts#L564)
  - Being placed at a starting location during setup is not a move, so it fires nothing (our reading; no rule says so).
    Test: [`packages/engine/src/triggers.test.ts › trigger bus › abilities after entering a location › opens no window for an investigator who starts there`](../../packages/engine/src/triggers.test.ts#L581)
