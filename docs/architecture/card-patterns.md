# Card patterns

How card text becomes card data: one example per pattern, from the Night of the Zealot cards in [`packages/scenarios`](../../packages/scenarios/src/).
The mechanisms are described in [Triggers and card effects](triggers-and-card-effects.md); the rulings behind each card are in the rules' [card rulings](../rules.md#card-rulings).
Entering a new campaign starts here: find the pattern that reads like the card, copy its shape, and add a new pattern only when no existing one fits.

Groups follow the rules' card rulings, so a card's ruling and its data are found under the same name.

## Restrictions ("cannot")

A "cannot" is a `CardStats.restrictions` entry, never an ability.

- Parlor, unrevealed side, "You cannot move into the Parlor":
  `restrictions: [{ cannot: 'moveInto', of: 'self', unrevealed: true }]`.
- Locked Door, "The attached location cannot be investigated":
  `restrictions: [{ cannot: 'investigate', of: 'host' }]`.
- In Pursuit of the Living, "Clues cannot be discovered at non-[[Spectral]] locations":
  `restrictions: [{ cannot: 'discoverClues', of: 'eachLocation', matching: { withoutTrait: trait('Spectral') } }]`.
- The Masked Hunter, "While you are engaged with The Masked Hunter, you cannot discover or spend clues":
  `restrictions: [{ cannot: ['discover', 'spend'], what: 'clues', of: 'threatArea' }]`.
- Dissonant Voices, "You cannot play assets or events":
  `restrictions: [{ cannot: ['play'], what: 'cards', of: 'threatArea', cards: { types: ['asset', 'event'] } }]`.
- Words of Power, "If there are 1 or more enemies at your location with doom on them, you cannot damage those enemies or discover clues at your location": one restriction per noun, each held only while such an enemy is there (`whileEnemyHereWith`), which also narrows "those enemies" and "your location":
  `restrictions: [{ cannot: ['damage'], what: 'enemies', of: 'threatArea', whileEnemyHereWith: 'doom' }, { cannot: ['discover'], what: 'clues', of: 'threatArea', whileEnemyHereWith: 'doom' }]`.
- Yithian Presence, "If there is a [[Yithian]] enemy at your location, you cannot investigate that location or trigger [action] abilities on encounter cards": one restriction per noun, each held only while such an enemy is there (`whileEnemyHere`).
  `restrictions: [{ cannot: ['investigate'], what: 'self', of: 'threatArea', whileEnemyHere: { trait: yithian } }, { cannot: ['trigger'], what: 'actions', of: 'threatArea', whileEnemyHere: { trait: yithian } }]`.

## Modifiers

A buff or nerf of a number is a `CardStats.modifiers` entry, named by the value it changes.

- Obscuring Fog, "Attached location gets +2 shroud": `modifiers: [{ value: 'shroud', of: 'host', by: 2 }]`.
- "Each enemy at this location gets +1 fight": `modifiers: [{ value: 'fight', of: 'enemiesHere', by: 1 }]`.
- Whippoorwill, "Each investigator at Whippoorwill's location gets -1 to each skill": `modifiers: SKILL_NAMES.map((skill) => ({ value: skill, of: 'investigatorsHere', by: -1 }))`.
- The Arkham Woods' Old House, "This location is investigated using [willpower] instead of the skill indicated by the investigation attempt": no modifier, as it changes a skill and not a number, but `investigatedWith: 'willpower'` on the location; `Investigate` tests that skill once the location is revealed (`investigationSkill`).
- Frozen in Fear, "The first move, fight, or evade action you perform each round costs 1 additional action":
  `modifiers: [{ value: 'actionCost', of: 'threatArea', actions: ['move', 'fight', 'evade'], limit: { per: 'round' }, by: 1 }]`.
- Waterfront District, "As an additional cost to investigate Waterfront District, you must spend 1 action": `modifiers: [{ value: 'actionCost', of: 'self', actions: ['investigate'], by: 1 }]`;
  Arcane Lock, "As an additional cost to enter or leave attached location, you must spend 1 action": `{ value: 'actionCost', of: 'host', actions: ['enter', 'leave'], by: 1 }`.
- Underground Cistern, "As an additional cost to enter Underground Cistern, investigators must spend 3 [per_investigator] clues, as a group" (its unrevealed side): `enterCost: { spend: 'groupClues', amount: perInvestigator(3) }`.

## Objectives and special acts and agendas

An objective is an ability of its act or agenda, with a window that opens only while that card is current.

- "If the Ghoul Priest is defeated, advance": `whenEnemyDefeated(codes.ghoulPriest, advanceAct())`.
- "If an investigator enters the Ritual Site, advance": `whenAnInvestigatorEnters(codes.ritualSite, advanceAct())`.
- "If each undefeated investigator is at Miskatonic Quad, advance": `...whenEachInvestigatorIsAt(codes.miskatonicQuad, advanceAct())`, checked as one enters the Quad and as one is eliminated.
- "If each surviving investigator is at the Descent to Yoth and there is no doom on it, you may advance" (Descent into Dark): an offer, not an objective that fires by itself, so a free action of the act with the condition `allOf` `eachInvestigatorIsAt(codes.descentToYoth)` and `thereAre(eachInPlay({ code: codes.descentToYoth, holding: { token: 'doom', max: 0 } }), { min: 1 })`, and the effect `advanceAct()`.
- "If each undefeated investigator has resigned, advance": `whenEachUndefeatedInvestigatorResigned(advanceAct())`, met as the last investigator leaves once someone resigned; the act's back then names the resolution (The Doom of Eztli's act 3).
- "Put the set-aside Dr. Henry Armitage story asset into play under any investigator's control": `move(setAsideCopy(codes.drHenryArmitage), playAreaOf(anyInvestigator()))`; the lead picks, as for any choice the group can't agree on.
- "If there are 6 unique Cultist enemies in the victory display, advance":
  `whenVictoryDisplayHolds({ trait: trait('Cultist'), unique: true }, 6, advanceAct())`.
- "If there are 6 Elite enemies beneath this act and/or in the victory display, advance" (Augurs of Flame):
  `whenVictoryDisplayHolds(eachInZone([victoryDisplay, beneath(self())], { trait: trait('Elite') }), 6, advanceAct())`; its action that draws the facedown card beneath your location is `drawCard(beneath(yourLocation()))`, a `DrawCard` from `beneath(yourLocation())`. A location dealt beneath another that puts itself into play when drawn (Blood on the Altar's The Hidden Chamber) has `whenRevealed(...putIntoPlayConnectedToYourLocation(map))`: a drawn card that has left the resolving zone is not placed again, so it stays on the map, face up as drawn, connected to the drawer's location. A single-sided location shuffled into the encounter deck that puts itself into play (Lost in Time and Space's Tear Through Space) has `whenRevealed(...putIntoPlayAsDrawn(map))`: face up, as drawn, with its printed clues placed (`PutLocationIntoPlay.withClues`), connected by its printed symbols; "discard it" or "shuffle it into the encounter deck" is a `RemoveLocation` `to` the encounter discard pile (on top) or the encounter deck (shuffled, face down), from where it is drawn anew. "Put locations from the top of the Tidal Tunnel deck into play below, to the left, and to the right of that location" after any location is revealed (The Pit of Despair's act 2, The Escape) is `afterALocationIsRevealed(putTopLocationsBeside(deck, itsLocation(), ['below', 'left', 'right']))`: every card in play hears a location's `revealed` window, which names it as the window's location (its own card's window does not, so its "it" stays as before). Two locations no printed symbol connects ("Black Cave and Town Hall are connected to one another") get `connectedToOneAnother(map, one, other)`, an `AddConnection` between their only copies. "Farthest from all investigators" is a `PickMeasure` `distance` `from: 'investigators'`, the shortest distance to any active investigator: `locationFarthestFromAllInvestigators()` and `enemyFarthestFromAllInvestigators(filter)` pick by it, the lead breaking ties.
- An act that advances on the clues on it (Disrupting the Ritual): `whenTokensOnSelf('clue', perInvestigator(2), advanceAct())`, and its action places them with `placeCluesOnSelf(1)`.
- A location topping up its clues at round end (Ritual Site): `atEndOfRound(placeCluesOnSelfUpTo(perInvestigator(2)))`.
- The card's wording picks the helper: `whenRoundEnds` for "When the round ends", `atEndOfRound` for "At the end of the round", which comes after it.
- Doom per enemy (They're Getting Out!): `forEachEnemy({ trait: trait('Ghoul'), at: [onlyCopy(codes.hallway), onlyCopy(codes.parlor)] }, atEndOfRound(placeDoomOnSelf(1)))`.
- A forced move toward a location that takes engaged enemies along (Stop the Rite, "When the round ends: Each [[Cultist]] enemy moves once toward Underground Cistern"): `whenRoundEnds(moveEnemyTowards(eachEnemy({ trait: trait('Cultist') }), onlyCopy(codes.undergroundCistern), { forced: true }))`; without `forced`, an engaged enemy is refused, so a card that moves only unengaged ones filters `unengaged: true`.
- Sewer Tunnels, "When you end your turn at this location": `atEndOfTurn(takeHorror(1))` (Flooded Crypt), `atEndOfTurn(discardFromHand(1))` (Toxic Waste Pit); Smuggler's Cache's is a reaction, `reaction(atEndOfTurn(gainResources(1)))`. Infested Pipes, "After you enter this location: discard … until an enemy is discarded and draw it": `afterEntering(drawDiscardingUntil({ typeCode: 'enemy' }))`.
- Underground Cistern: "If there are no clues on it: place clues up to its clue value" waits for the discovery that takes the last one, `ifValue(tokensOn(self(), 'clue'), { max: 0 }, afterDiscoveringClues(placeCluesOnSelfUpTo(perInvestigator(2))))`; "discard each ready non-Elite [[Cultist]] enemy at this location, 1 doom on the agenda for each" is two abilities over one filter, `forEachEnemy(filter, atEndOfPhase('investigation', placeDoomOnAgenda(1)))` and `atEndOfPhase('investigation', discardEachEnemy(filter))`, both counted as the phase ends.
- Arkham locations' reactions (Smoke and Mirrors): Easttown's "After you discover the last clue from Easttown: search your deck for an [[Ally]] asset and play it (Limit once per game)" is `reaction(ifValue(tokensOn(self(), 'clue'), { max: 0 }, afterDiscoveringClues(searchDeck([trait('Ally')], { play: true }))), { per: 'game' })`; Arkham Sanatorium's "heal 1 horror from an investigator or [[Ally]] asset at this location" is a `youMustEither` between `heal('horror', 1, anInvestigator({ at: thisLocation() }))` and `healAsset('horror', 1, trait('Ally'))`, the ally left to the players.
- The suspects' reactions (Smoke and Mirrors) end in "([codex] N)", `codex(N)`, which the players read from the campaign guide: David Renfield's "after you successfully investigate [his] location" is `reaction(afterSucceedingHere({ action: 'investigate' }, codex(1)))`, Margaret Liu's "after you succeed at a skill test by 2 or more at [her] location" `reaction(afterSucceedingHere({ by: 2 }, codex(6)))`, Cornelia Akely's "after you successfully evade [her]: Ready her" `reaction(afterEvadingSuccessfully(readyCard(self()), codex(2)))`.
- A free move for small groups (Miskatonic Quad, Merchant District): "[fast] During your turn, if there are exactly 1 or 2 investigators in the game: Move to a connecting location" is `{ free: true, limit: { per: 'round', group: true }, condition: { kind: 'allOf', conditions: [{ kind: 'turn', of: you() }, { kind: 'countOf', of: eachInvestigator(), min: 1, max: 2 }] }, effects: [moveTo(locationWith({ connected: true }))] }`, the District's limit without `group`. Blaze of Glory's "[fast] Spend 1 [per_investigator] clues, as a group: Deal 1 [per_investigator] damage to an enemy at your location" is a free action with a `groupClues` cost and `dealDamageTo(anEnemy({ at: yourLocation() }), perInvestigator(1))`.
- Enemies' after-attack and after-engage effects: Hellhound's "after it attacks you during the enemy phase: choose and discard 1 asset you control" is `duringPhase('enemy', afterAttacking(discardAsset()))`, the asset left to the players; Rogue Gangster's "lose 1 resource; if you cannot, it attacks you" is two abilities read as it engages, `ifYouHave('resources', { min: 1 }, afterEngaging(loseResources(1)))` and `ifYouHave('resources', { max: 0 }, afterEngaging(enemyAttacks()))`.
- "After doom is placed on the agenda" on the agenda itself (Wild Flames) opens with each placement on it, the mythos phase's included: `afterTokensPlaced('doom', drawCard(encounterDiscard, { match: { name: 'Fire!' }, who: lead() }))`, the discard read top down for "the topmost copy".
- Elokoss's "[fast] Spend 1 [per_investigator] clues: place 1 clue on Elokoss. If she has 5 clues, (→R2)": a free card action whose taker pays the clues alone (no "as a group"), `{ free: true, cost: { spend: 'clues', amount: perInvestigator(1) }, effects: [placeCluesOnSelf(1)] }`, and `whenTokensOnSelf('clue', fixed(5), endScenario(…))`.
- Two-action abilities: Orne Library's "[action][action]: Draw 3 cards. (Limit once per game.)" is `{ actions: 2, limit: { per: 'game' }, effects: [drawCards(3)] }`, the cards left to the players; the "[action][action]: Discard [this card]" of Unspeakable Truths, Mark of Elokoss and Languor in a threat area is `{ actions: 2, effects: [discardSelf()] }`, which anyone at its holder's location may take.
- Aerial Pursuit, "The nearest non-[[Elite]] enemy moves once toward your location. If it engages an investigator, it makes an immediate attack": `whenRevealed(moveEnemyTowards(nearestEnemy({ withoutTrait: trait('Elite') }), yourLocation(), { forced: true, attacksIfItEngages: true }))`. `attacksIfItEngages` follows the engagement on arrival with the enemy's attack, and adds it to each option when the players pick whom it engages.
- Hunted Down, "each of them moves 1 location toward you. Each [[Criminal]] enemy that engages you as a result of this effect makes an immediate attack": `moveEnemyTowards(eachEnemy({ trait: trait('Criminal'), unengaged: true }), yourLocation(), { attacksIfItEngages: you() })`. Naming an investigator limits the attack to an engagement with them (`MoveEnemy.attacksIfItEngages`), so a Criminal that stops beside someone else on its way engages them and attacks nobody.
- Raising Suspicions, "Place 1 doom on the nearest enemy with no doom on it. If no doom was placed by this effect, Raising Suspicions gains surge": `whenRevealed(placeDoomOn(nearestEnemy({ withoutToken: 'doom' }), 1))` and `ifNoCandidate(nearestEnemy({ withoutToken: 'doom' }), whenRevealed(gainSurge()))`. Arousing Suspicions, "Place 1 doom on each [[Criminal]] enemy at your location. If no doom was placed by this effect, lose 2 resources", reads the condition off the enemies that can take doom: `ifThereAre(eachEnemy({ at: yourLocation(), trait, takesDoom: true }), { max: 0 }, whenRevealed(loseResources(2)))`.
- One card as act and agenda (Vengeance Awaits): `whenAdvanced(becomeActAndAgenda())`; the next agenda as both (Queen of Ash's A Ritual, "special agenda 3a replaces the current act and agenda"): `whenAdvanced(nextAgendaBecomesActAndAgenda())`. The other deck jumping to its stage 3 (The Boundary Beyond's act and agenda 2): `whenAdvanced(replaceStageDeck('act', onlyCopy(codes.theReturnTrip)))`. An act that sends the investigators back to its front side each level deeper (The Depths of Yoth's Journey to the Nexus): `whenAdvanced(changeCounter(depth, 1), leadDecides(…, [{ when: …, effects: [endScenario(R2)] }, { when: not …, effects: [flipBackOver()] }]))`, the options' `when` read after the counter changed.
- Set-aside copies another card may have taken first (Lit Up, "place 4 set-aside copies of Fire! in the encounter discard pile"): `whenAdvanced(...fromSetAside(Array<CardCode>(4).fill(codes.fire), { kind: 'encounterDiscard' }))`, which places whatever copies are left.
- A test each investigator makes on a reverse side (A Gathering, "each investigator tests willpower (4)"): `forEachInvestigator(whenAdvanced(skillTest('willpower', 4, { onFail: [takeHorror(1)] })))`.
- Reverse sides that hit each investigator (Smoke and Mirrors): "each investigator draws 1 copy of the set-aside Mark of Elokoss" is `whenAdvanced(...fromSetAside([codes.markOfElokoss], { kind: 'threatArea', investigatorId: { ref: 'eachInvestigator' } }))`, and "each investigator immediately resigns" is `whenAdvanced(eachInvestigatorResigns())`.
- A reverse side that depends on the current act: `duringAct([codes.trapped, codes.theBarrier], whenAdvanced(…))`.

## Costs of card actions

A cost is `CardAction.cost`, paid before the effects.

- Stop the Rite's "[fast] The investigators spend 1 [per_investigator] clues, as a group: discard the Fire! at your location": `{ free: true, cost: { spend: 'groupClues', amount: perInvestigator(1) }, effects: [discard(eachInPlay({ code: fire, at: yourLocation() }))] }`. Without a Fire! there the discard would change nothing, so the action is neither offered nor taken (`changesNothing`).

- "The investigators spend 2 clues per investigator, as a group" (Uncovering the Conspiracy):
  `cost: { spend: 'groupClues', amount: perInvestigator(2) }`.
- "Choose and discard 4 cards from your hand" (Herman Collins' Parley):
  `parleyAction({ cost: { spend: 'handCards', amount: 4 }, effects: [move(self(), victoryDisplay)] })`.

- "[action] If you are at an [[Ancient]] location, exhaust Alejandro Vela: Draw 2 cards":
  `{ whileControlled: true, cost: { spend: 'exhaust' }, condition: thereAre(eachInvestigator({ controlling: self(), atLocationWith: … }), { min: 1 }), effects: [drawCards(2)] }`.

## Story assets and earned cards

- Lita Chantler's Parley: `parleyAction({ effects: [skillTest('intellect', 4, { onPass: [takeControl()] })] })`.
- "Spend 1 [per_investigator] resources: Parley" (Naomi O'Bannion), paid by the taker alone: `parleyAction({ cost: { spend: 'resources', amount: perInvestigator(1) }, effects: [codex(3)] })`.
- "If you control Lita Chantler:" (Umôrdhoth): Lita is a player card by The Devourer Below, which the game doesn't track, so the action has no condition and asks its taker instead: `youMustEither(LITA_SACRIFICE_DECISION, prompt, [{ id: 'sacrifice', …, effects: [endScenario(…litaSacrificed)] }, { id: 'noLita', …, effects: [] }])`.

## Searching, drawing and attaching encounter cards

- Locked Door, "Attach to the location with the most clues and without a copy of Locked Door attached. If there is no such location, Locked Door gains surge":
  - `limit: 'onePerLocation'`, which `locationWithMost` respects (`limit: 'onePerInvestigator'` for a card put into a threat area),
  - `whenRevealed(attachTo(locationWithMost('clue')))`,
  - `ifNoCandidate(locationWithMost('clue'), whenRevealed(gainSurge()))`.
- Fire!, "Attach to the nearest location without Fire! attached. Forced – When the investigation phase ends: each non-[[Elite]] card with health at this location takes 1 direct damage":
  - `limit: 'onePerLocation'` and `whenRevealed(attachTo(nearestLocation()))`, counted from the drawer's location, which is nearest when it has no Fire!,
  - `atEndOfPhase('investigation', direct(takeDamage(1, eachInvestigator({ at: thisLocation() }))), dealDamageTo(eachEnemy({ at: thisLocation(), withoutTrait: trait('Elite') }), 1))`; the direct damage stays on each investigator, and the players place each ally's own 1 damage by hand.
- Mysterious Chanting's search: `ifThereAre(eachEnemy({ trait: trait('Cultist') }), { max: 0 }, whenRevealed(searchAndDraw({ trait: trait('Cultist'), typeCode: 'enemy' })))`, then `whenRevealed(shuffleEncounterDeck())` as its own ability.
- A search for several copies (Searching for Dr. Armitage, "the lead investigator must search … for 1 [per_investigator] copies of Fire! and draw them"): `whenAdvanced(searchAndDrawCopies(codes.fire, perInvestigator(1), lead()), shuffleEncounterDeck())`. The copies are found at once (`eachInZone(…, { code, first })`) and each is drawn by its ID (`DrawCard` with `pick: { card }`), so one whose revelation is cancelled isn't found again.
- The Midnight Masks' Cultist deck: a `scenarioDeck` setup step, drawn by the act's action with `drawCard(scenarioDeck(CULTIST_DECK))`, a `DrawCard` that resolves the card as an encounter draw.
- Rise of the Ghouls: `whenAdvanced(shuffleEncounterDiscard(), drawDiscardingUntil({ trait: trait('Ghoul'), typeCode: 'enemy' }, lead()))`.
- Discard until an enemy turns up and spawn it (The Devourer Below's agenda 1 and act 2): `discardEncounterCardsUntil(match, count)` (`DiscardEncounterCardsUntil`) leaves the matches the topmost ones of their kind in the discard, then `forEachCard(eachInZone(encounterDiscard, { ...match, first: fixed(count) }), spawnEnemyAt(thatCard(), …), placeDoomOn(thatCard(), 1))`, and last `refillEncounterDeck()`: a deck the search emptied takes the discard back only once the effect is over (FAQ on Smite the Wicked), after the spawns. "2 instead if there are 3 or more players" is two abilities on `{ kind: 'countOf', of: eachInvestigator(), … }`, which counts only the investigators still in the game (Rules Reference, "Elimination").
- "Place it on the bottom of the Tekeli-li deck", "on top of the encounter deck": `move(self(), deck, 'bottom' | 'top')`, a `MoveCard` to the end of the deck; the revealed card then isn't discarded, as it left `resolving`.
- "Look at the top 3 cards of the exploration deck. Place 1 on the bottom and the other 2 on top, in any order" (Expedition Camp, Mouth of K'n-yan; `lookAtTheTopThreeWith` in `the_forgotten_age/supply_checks.ts`): two moves of a picked card, `move({ ref: 'pick', among: eachInZone(deck, { top: 3 }), chooser: 'you' }, deck)`, then the same among the top 2 with `'top'`. The question names the cards looked at and says which end it asks for (`decision.chooseCardForDeckBottom`, `…DeckTop`).
- "Discard the top 3 cards of the encounter deck" (Out of This World): `discardEncounterTop(3)`, a `discard` for each of `eachInZone(encounterDeck, { top: 3 })`; one per point failed by (The Witching Hour's skull token): `forEachPoint(discardEncounterTop(1))`.
- False Lead's surge when its drawer has no clues: `ifYouHave('clues', { max: 0 }, whenRevealed(gainSurge()))`.

## Resolution order

- An effect after a test that resolves either way (On Wings of Darkness's "Then, …") is the next effect of the same ability, after the `skillTest`: `disengageFromEachEnemy(…)`, `moveTo(locationWith({ trait: trait('Central') }))`, `engageReadyEnemies()`.
- A per-point cost or reward: an entry of the outcome that resolves once for each point failed (or succeeded) by, `skillTest('intellect', 4, { onFail: [forEachPoint(placeYourClues(1))] })` (False Lead); a choice repeats per point too (`forEachPoint(youMustEither(…))`, Umôrdhoth's Wrath), and so does an effect that picks its target (`forEachPoint(placeDoomOn(anEnemy(doomlessCultist), 1))`, Blasphemous Invocation). "If you fail and no doom was placed, …" splits into two abilities on whether such an enemy is in play (`ifThereAre(eachEnemy(doomlessCultist), { min: 1 }, …)` and `{ max: 0 }`).
- "Whichever you have more of": a choice whose options each hold only while their stat is at least the other (`when: atLeast(statOf(you(), 'damage'), statOf(you(), 'horror'))`, Ashen Rebirth); the one that holds applies unasked, and a tie asks.
- A symbol that passes the test ("If a [cultist] symbol is revealed during this test, you automatically succeed", Ichtaca): `skillTest('intellect', 5, { succeedsOn: ['cultist'], … })`; one that fails it ("If you reveal a [cultist] token during this test, you automatically fail", Macabre Memento): `{ failsOn: ['cultist'] }`.
- A difficulty that depends on the table: `skillTest('willpower', 2, { difficultyChanges: [plusDifficultyPer(statOf(you(), 'damage'))] })` (Eager for Death), `plusDifficultyIf({ kind: 'valueOf', value: statOf(you(), 'clues'), min: 2 }, 2)` (Red Herring), `plusDifficultyIf({ kind: 'countOf', of: eachEnemy({ at: yourLocation() }), min: 1 }, 2)` (Mutated!); lowered by a count on the card, `plusDifficultyPer(tokensOn(self(), 'damage'), -1)` (Sgt. Earl Monroe), or an X counted where the card is, `skillTest('intellect', 0, { difficultyChanges: [plusDifficultyPer(tokensOn(thisLocation(), 'clue'))] })` (Abigail Foreman). A count the app doesn't track, entered by the tester as they pick the skill: `skillTestOfEither(id, ['willpower', 'intellect'], cardsInYourHand, outcomes)` (Extraplanar Visions).
- A choice whose answer the players carry out ("choose a cardtype … discard", Dissonance, Torment): options with no effects, each label naming what to do, so the decision records the pick; "place 1 doom on an asset you control" is `placeDoomOnYourAsset(1)` (doom on player cards, counted toward the threshold).
- An outcome that changes with the margin: `skillTest(…, { onFail: [byMargin({ 0: [takeDamage(1)], 2: [takeDamage(2)] })] })` (Blood and Rust), the same in `onPass` for "if you succeed by N or more". The highest tier reached runs alone, so a card that adds to the base effects lists them in the higher tier too; effects next to the `byMargin` entry always run.
- An ability after the enemy is evaded (Ruth Turner): `afterEvaded(move(self(), victoryDisplay))`.
- "Spawn it engaged with you" (The Depths of Yoth's Serpent's Ire): `spawnEnemyEngagedWith(enemy, who)` (`SpawnEnemy` `engagedWith`) puts the enemy into the investigator's threat area whatever its spawn instruction and prey say and without asking whom it engages; `spawnEnemyAt(enemy, yourLocation())` would ask while another investigator is there. A test against "that enemy's fight value" follows inside the same `onChosen` with `plusDifficultyPer(enemyValueOf(thatCard(), 'fight'))`, which reads the enemy once it is in play.
