# Rounds, phases and turns

`GameMeta.steps` lists the outstanding automated steps of the current phase ([`phases.ts`](../../packages/engine/src/phases.ts)):

- mythos doom, threshold check and encounter draws;
- enemy hunters and attacks;
- upkeep resets, the card draw (deferred to the players) and resources.

`NextPhase` runs them in order and stops at a decision, so the assistant resumes after any answer.
An agenda that adds an encounter card for each doom in play (`CardStats.additionalDrawPerDoom`, The Depths of Yoth's VENGEANCE) puts that many more `drawEncounterCard` steps in front of the regular ones as step 1.3 is run (`doomDraws`), one at a time in player order.
Step 3.3 (`attackStepPlan`) first marks itself `begun`, which opens the `enemiesAttack` window for "when enemies attack during the enemy phase" abilities (Eztli Guardian); while one is about to resolve, the step pauses before that, marked `playerWindow`, so the board is open after the hunters moved. Once the abilities' questions are answered, `NextPhase` goes on.
It then lists the due attacks and asks about each one at once, like an attack of opportunity ([`attackDecision`](../../packages/engine/src/forced_attacks.ts) of kind `enemyPhase`, `enemyAttack:<enemy>:<investigator>`; the one builder for every kind of attack, which `isEnemyAttackDecision` tells by the attack its option deals rather than by its id): its `attack` option resolves it at the printed damage and horror, lowered as assets soak part of it, and `skip` resolves a cancelled one with nothing dealt. An enemy whose card makes the attacked investigator discard at random, with a bonus if they cannot (`CardStats.attackDiscard`, Yithian Observer), splits `attack` in two, as the app doesn't track hands: `attack` first defers the random discard to the players, `attackHandEmpty` starts from the damage and horror plus the bonus. Both run `DealEnemyAttack` of kind `enemyPhase`, the one command for every kind of attack, which only for this kind takes the attack off the step's list and exhausts the enemy as its continuation (`exhaustAfterAttack`), after the abilities the attack triggered. An investigator who leaves the game takes the questions still asked of them along (the reducer drops every decision they decide), and an attack no longer due when its answer comes (its enemy left) only leaves the list.
The attack questions stand at step 3.3's player windows (`Decision.playerWindow`), so the board stays open while they are asked ([Decisions](decisions.md)); an attack no longer due (its enemy evaded, defeated or disengaged meanwhile) loses its question, and an enemy that engages meanwhile gets one in player order (`attackListEvents`, after every command). The step remembers the attacks it resolved, so none is asked twice.

Step 4.4 draws, then gains. In the app's games the players also say they drew in the upkeep before the resources come (`GameMeta.atTable`, set from `SetupOptions.atTable`, left out by the play tester and by tests that don't call the builder's `atTable()`): step 4.4 (`drawAndGainPlan`) stays current, marked `drawn` once the draws are deferred, then `asked` with `upkeepDrawDecision`, whose one answer is `NextPhase`, so the step goes on and ends the round. It gives no resource itself there: the question takes by-hand changes while it waits (`Decision.byHandWhileOpen`, like a `byHand` page), and the play screen's upkeep page (`isUpkeepDraw`) gives each investigator the resource the players ticked before it answers, as a card can skip one; one a card in play forbids to gain resources (`isRestrictedFor`, Xochimilco) gets none either way and a fixed row that says so.

Step 4.6 (`endRound`) first marks itself `begun`, which opens the `whenRoundEnds` window ("When the round ends", The Barrier); the round is over (`RoundEnded`), opening `roundEnds` ("At the end of the round"), only once that has resolved, after the next `NextPhase` when it asked something.

Turns ([`turns.ts`](../../packages/engine/src/turns.ts)) record who acts and the actions left. `EndTurn` forfeits the unused ones, and its `TurnEnded` names how many (`forfeitedActions`), so a log written before that replays with the actions it left.

```mermaid
flowchart TD
  SETUP["setup"] -- "NextPhase: round 1 skips mythos" --> INV
  MYTH["Mythos<br/>placeDoom, checkDoomThreshold,<br/>drawEncounterCard per investigator"] -- NextPhase --> INV
  INV["Investigation<br/>StartTurn → actions → EndTurn,<br/>the players pick who goes next"] -- "NextPhase, once every<br/>investigator took a turn" --> EN
  EN["Enemy<br/>huntersMove, enemiesAttack"] -- NextPhase --> UP
  UP["Upkeep<br/>resetActions, readyExhausted,<br/>drawAndGain, endRound"] -- "NextPhase: next round" --> MYTH
```

## Extension points

- **A new automated step:** a `PhaseStepId` with its title in `PHASE_STEP_TITLES`, in its phase's list.
