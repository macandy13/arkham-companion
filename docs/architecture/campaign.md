# Campaign

A campaign is its own event-sourced aggregate in [`campaign/`](../../packages/engine/src/campaign/) with its own commands, events and reducer, so a game command can never change it.

[`CampaignLog`](../../packages/engine/src/campaign/campaign_log.ts) holds:

- the team (keyed by `InvestigatorCode`) with trauma, XP, fate, the story cards each earned (`earnedCards`, `EarnCard`: Lita Chantler) and the supplies each carries (`supplies`, a count per `SupplyId`: The Forgotten Age's Provisions, Rope; `GainSupplies`, and `UseSupplies` to cross them off, never below none),
- story records,
- chaos bag,
- and scenario order.

A game keeps a copy in `GameState.campaign`.
Reached through the `campaign` namespace (`campaign.handleCommand`).
Definitions: [Night of the Zealot](../../packages/scenarios/src/night_of_the_zealot/campaign.ts) and [Brethren of Ash](../../packages/scenarios/src/brethren_of_ash/campaign.ts) (Spreading Flames and Smoke and Mirrors so far).

## Lifecycle

A campaign log and each game are separate event logs; the game reads a copy of the log, and only a confirmed resolution writes back.

```mermaid
flowchart TD
  DEF["CampaignDefinition<br/>scenario order, chaos bags"] --> START["StartCampaign<br/>(compileStart)"]
  START --> LOG[("CampaignLog<br/>team, trauma, XP, records, chaos bag")]
  LOG --> SETUP["compileSetup with the log<br/>next scenario, living team"]
  SETUP --> GAME["game: StartScenario … ScenarioEnded<br/>GameState.campaign = copy of the log"]
  GAME --> PROP["campaign.proposeResolution<br/>reads the ended game"]
  PROP --> EDIT["players confirm or edit<br/>the proposed commands"]
  EDIT --> APPLY["campaign.applyResolution<br/>confirmed commands (EndCampaign on the last scenario),<br/>then AdvanceScenario; all or none"]
  APPLY --> LOG
  APPLY -- "after EndCampaign" --> END["CampaignLog.result set:<br/>won, lost or survived"]
```

## Resolutions

Resolutions and interludes speak one step language, `CampaignStep<S>` ([`campaign_step.ts`](../../packages/engine/src/campaign/campaign_step.ts)), compiled by one `proposeSteps` into `ProposedChange`s. `S` says what the steps read: `'game'`, the game that just ended (a resolution, `ResolutionStep`), or `'log'`, the campaign log alone (an interlude, `InterludeStep`). The type keeps a step that needs a table out of an interlude: it names only `each`, asks a `LogCondition` and has no `recordNames` or table XP. Both have `decide`, the players' pick among options. A `StepReader` answers what the steps read (conditions, targets, table XP, card names) for the game or the log.

Scenarios write the common steps with factories ([`story_steps.ts`](../../packages/engine/src/campaign/story_steps.ts)), as abilities use the card vocabulary: `record(key)` (a `yes` flag, or a given value such as `no`), `logSays(key)` for a flag condition, which setup, interludes, resolutions and card abilities all ask, `byHand(textKey)`, and for resolutions only `victoryXp(bonus)`. Each returns plain step data, so `record`, `logSays` and `byHand` serve setup, resolution and interlude steps alike; a step only a few scenarios use stays an object literal.

A scenario's resolutions are data on `ScenarioDefinition.resolutions` ([`resolution.ts`](../../packages/engine/src/campaign/resolution.ts)): per resolution id, plus "no resolution", a list of `ResolutionStep`s:

- record,
- chaos tokens,
- XP: an `amount`, the [victory points](../../packages/engine/src/victory.ts), plus 1 per card the `perCardIn` reference names (`eachInZone(beneath(onlyCopy(act)))` for "1 bonus experience for each enemy beneath the act", counted by `countOnTable`),
- trauma, of one kind or `physicalOrMental`, a `choice` of the two for each investigator ("suffers 1 physical or 1 mental trauma"),
- killed/insane/devoured,
- a story card earned (`earnCard`),
- a supply recorded in investigators' supplies (`gainSupply`, 1 each; with `choose` "in any one investigator's supplies"),
- the end of the campaign,
- the scenario to play next (`playNext`, inside a `decide`: "choose which scenario to play first", The Dunwich Legacy's prologue), which proposes `PlayNextScenario`: that scenario moves to the current position and the others ahead keep their order (`ScenarioOrderChanged`); one already reached is refused (`scenarioNotAhead`),
- a record the players pick among `values` (`recordChoice`, a `choice`, when a draw at the table decides),
- vengeance (`addVengeance`, The Forgotten Age): a count record (Yig's Fury) raised by the vengeance points of the victory display as the scenario ends (`vengeancePoints`, the same cards `victoryPoints` counts, `CardStats.vengeance`, plus a location that counts as there while its card says so, `CardStats.vengeanceInDisplayWhile`: an enemy or an investigator there, no clues on it, or doom on it),
- the tokens on one card written as a count record (`recordTokensOn`, a resolution's: "the Harbinger is still alive, with the damage on it in parentheses"), read off the card the filter names while it is in play, set aside or in the pursuit area (`StepReader.tokensOn`) and replacing the number an earlier scenario wrote; nothing is written when the card is elsewhere,
- the copies of a card still at large written as a count record (`recordCopies`, a resolution's: "record that X brood escaped into the wild"), counting those in play or set aside, not those in the victory display or out of the game (`StepReader.copiesAtLarge`) and replacing the number an earlier scenario wrote,
- a count record raised by a printed amount (`addToCount`, "record three tally marks under Yig's Fury"); raises of one record add up within a proposal, each writing the total so far,
- names added to a list record (`addToList`, "under 'Mementos Discovered', record Gilman's Journal"), keeping the names earlier scenarios wrote and each name once; two adds in a proposal build on each other the same way,
- supplies crossed off (`useSupplies`, read from the log a resolution's game copied, `StepReader.carried`): one each or with `choose` by one the players pick ("any one investigator must cross off one gasoline"), all of it, or `perInvestigator` one per investigator from the group's pool, offered as a `choice` of `UseGroupSupplies` splits (the most even first) when more than one is possible and proposed directly when the split is forced, its `short` steps following once for each one missing ("choose an investigator to read Low on Rations"); whoever carries none is passed over,
- one investigator the lead investigator picks, changed one way if they carry a supply and another if not (`pickBySupply`, an interlude's; Restless Nights' lookout earns 2 experience with binoculars, 1 mental trauma without),
- or a step the players do by hand.

An investigator step changes each investigator its target names or, with `choose`, offers a `choice` of one of them. An interlude's target is the living team (`each`) or those of them who carry a supply or carry none (`{ carrying }`, `{ lacking }`: "each investigator without a blanket").

Steps that read the ended game:

- `when` picks its steps by an [`AbilityCondition`](triggers-and-card-effects.md), the conditions abilities use, read on the ended game's table outside any timing window (`conditionHolds` without a window): `thereAre(eachInZone(victoryDisplay, { code }), { min: 1 })` for a card in the victory display, `eachInPlay` for one in play, `eachInZone` over `setAside`, `scenarioDeck(deck)`, `outOfGame` (an agenda or act that advanced) or `beneath(onlyCopy(act))` (beneath an act that left the game), `{ min: 6 }` with a trait for "6 Elite enemies", `currentCard` for the current agenda, `story` (the `LogCondition` setup and interludes ask) for the game's copy of the log (`atLeastCount` for "four or more tally marks under Yig's Fury"), `difficulty` for the game's difficulty, `supply` for a supply a living team member carries, also one who left the game (Return to The Depths of Yoth: "if any investigator has sticky goop"), `earnedCard` for a story card a living team member earned (Threads of Fate: "if Alejandro Vela is not already part of an investigator's deck"), `played` for a scenario the campaign has completed (Extracurricular Activity: "if the players have completed The House Always Wins"), and `anyOf` and the rest to combine them. `left` (`LeftCondition`) asks how the investigators left the game: anyone, or with `each` everyone, `resigned` or `defeated` (The Doom of Eztli's Investigator Defeat section). A reference to the window's card or investigator names nothing there, and a picked reference has no candidates
- and `recordNames` writes the names of the cards whose condition holds as a list record.

Steps name their target (`each`, `lead`, `notResigned`, `resigned`, `defeated` for an "Investigator Defeat" section) instead of investigators, so `campaign.proposeResolution` reads the ended game and turns them into campaign commands. In a campaign game they come after an `AddChaosToken` or `RemoveChaosToken` for each chaos bag change a card made "permanently" during the scenario (the game's `ChangeChaosBag` with `lasts: 'campaign'`, kept in `GameState.chaosBagChanges`; a change for the scenario only stays out of the log, and so does every bless and curse change, which `ChangeChaosBag` keeps for the scenario since those tokens never carry over). Those changes happened first, so a step can take out a token the game put in; any removal of a token the bag won't hold by then is dropped, as it takes nothing and the campaign would reject it. The steps are followed by the trauma of each defeat:

- 1 physical for damage,
- 1 mental for horror,
- a `choice` between them for both at once (`damageAndHorror`),
- and what a card effect names (`Investigator.defeat`, e.g. `defeatEachInvestigator({ trauma: 'physical' })`); a card effect that kills (`killInvestigator`, `Defeat.killed`) proposes `MarkKilled` instead of trauma.

An investigator the proposal kills, drives insane, or gives trauma up to their health or sanity on the log gets no change after that one, since the campaign rejects commands for them.

Before the resolution's steps come the story records the players wrote during the game (MH.7e): a card's "record in your campaign log" or a tally such as Doubt or supplies, for a campaign whose own records the app doesn't know yet. A "remember that …" lasts only for its scenario and its resolution and is no campaign log entry (RR glossary), so the players keep it as a reminder instead. `RecordCampaignStory` writes such a record into the game's copy of the log (`GameState.campaign`) and notes its key in `GameState.storyRecordedInGame`; a card can ask for it too (`recordStory` as an ability effect, or `addToStoryList` for a flashback's "under 'Memories Recovered,' record …", whose names join the list, `RecordCampaignStory.adds`), which then records nothing in a standalone game or when the copy holds the value already, instead of refusing the card's other effects; the proposal turns each into a `RecordStory` with the value the copy holds at the end. A supply works the same way: "record 'sticky goop' in your supplies" (`recordInYourSupplies(supply)`, `RecordSupply` → `SupplyRecorded`) adds it to the investigator's supplies in that copy, where the cards' supply checks read it, and to `GameState.supplyChangesInGame`, and the proposal turns it into a `GainSupplies`; "cross medicine off from your supplies" (`crossOffSupply(supply)`, `CrossOffSupply` → `SupplyCrossedOff`) takes one out the same way, and the proposal turns it into a `UseSupplies`. The steps read that copy, so a step builds on them. Trauma a card gives without a defeat (`sufferTrauma(kind)`, `SufferTrauma` → `TraumaSuffered`) is kept in `GameState.traumaSufferedInGame` only, not in the copy, and proposed as an `AddTrauma` after the supplies; an investigator whose trauma reaches their health or sanity this way plays on until the resolution, whose proposal then ends with it for them. Records the players type use keys starting `byHand:` (`campaign.handWrittenRecord`, `handWrittenText`, `handWrittenRecords`), so they never clash with the campaign's own keys. Where an entry of theirs goes is a `LogSection`, the notes or one of the campaign's sheets, and `campaign.sectionEntry` says what writing words there writes (a hand-written line, a name added to the sheet's list, one more mark on its tally), so the log page and a game write into the same places. The log page lists them after the campaign notes, a line while its flag is set and a tally with its count, and the resolution dialog words them the same way.

A resolution with a `decide` step asks before it proposes (Union and Disillusion's Resolution 1: "Is Carl Sanford good?", "Yes" taking Resolution 2's steps and "No" Resolution 3's): `campaign.askResolution(ctx, game, resolutions, outcome, answers)` returns its next question (`StepProposal` `question`) until each has an answer, then the changes, as `proposeInterlude` does. `campaign.proposeResolution` is the same for a resolution that asks nothing and throws for one that asks.

`campaign.proposeResolution` only proposes: the players confirm or edit the list, and `campaign.applyResolution` applies the confirmed commands in one step, all or none (`campaign.executeCommands`), followed by `AdvanceScenario`, which adds the scenario and its outcome to `CampaignLog.playedScenarios` and moves on. A resolution's `replay` step ("the investigators must replay this scenario") proposes `ReplayScenario` instead: confirmed, it takes the place of `AdvanceScenario`, adds the game to `playedScenarios` as `replayed` and keeps the position, so the same scenario is next and no interlude is due (`findDueInterlude`); its proposal leaves out what the game wrote (its records and chaos bag changes) and keeps the resolution's own steps and all trauma, the game's and the defeats'.

Both read the resolution the game ended with (`gameOutcome`) unless the players pass another `ScenarioOutcome`, for a table that played the ending differently (`sameOutcome` compares two); the defeat trauma still comes from the game.

Each campaign event has a cause beside it (`CampaignExecuteResult.causes`, M1C.2), the counterpart of the game's `ChangeCause`: the resolution (`{ kind: 'resolution', scenarioId, outcome }`) for everything `applyResolution` writes, the defeats' trauma included, and the players for every other command. [`campaignNotices`](../../packages/engine/src/campaign/campaign_notices.ts) groups the resolution's entries by `CampaignNoticeKind` (chaos bag, XP, trauma, fate, story, cards, team, scenario) for the screens.

The last scenario's `endCampaign` step proposes `EndCampaign`, which sets `CampaignLog.result` (`won`, `lost`, or `survived` for an ending that is neither); a log without a result is still running.
A killed, insane or devoured member (`InvestigatorFate`; devoured is the 2026 Core Set's, `MarkDevoured`) keeps their seat until `ReplaceInvestigator` puts a newcomer in it, before the next scenario; when no investigator is left to choose, the players end the campaign as lost with `EndCampaign`.

Between scenarios a player may leave and another join (Rules Reference, "Joining or Leaving a Campaign"). `LeaveCampaign` moves a team member to `formerInvestigators` with their trauma, XP and story cards (the last one may not leave). `JoinCampaign` seats an investigator last: one the campaign hasn't had starts fresh, and a former one who left alive returns with their entry; a full team, a current member and an eliminated former one are refused.

Some scenarios are played by stand-ins instead of the team (`ScenarioDefinition.standIns`, The Circle Undone's prologue: "each player must choose one of the following neutral investigators"). Each player picks a different one, so `compileSetup` seats as many stand-ins as the team has members, without the team's trauma (also a stand-in who is on the team), and refuses any other investigator and a stand-in seated twice. The team is chosen when the campaign starts, before the prologue, which the guide leaves until after it; the number of players comes out the same. The resolution leaves the team untouched: `proposeResolution` reads `standIns` on the game's scenario and drops every change that names an investigator (XP, trauma, fate, story cards), also for a stand-in who is on the team as well, so only the log's records and chaos bag changes stay.

A scenario can instead have each investigator play in another body (`ScenarioDefinition.investigatorBody`, The City of Archives' Body of a Yithian): `compileSetup` seats the team as usual, with their own name, picture and trauma, but takes health, sanity and skills from the body card, which the scenario's cards hold, and records it as `Investigator.body` (shown on `InvestigatorView.body`), the card whose printed abilities and elder sign apply. Nothing else changes: the game, the resolution and the log still name the investigators themselves.

## Interludes

An interlude is story read between two scenarios that writes to the log (MC1.6e). `CampaignDefinition.interludes` lists them ([`interlude.ts`](../../packages/engine/src/campaign/interlude.ts)), each after the scenario it follows (`afterScenario`; several for an interlude that follows whichever of them came last, its `when` asking that all were played: The Dunwich Legacy's Armitage's Fate after the second of its two openers), or with none as a prologue before the first scenario (The Forgotten Age's supplies); `campaign.findDueInterlude` names the one due before the next scenario: after the last played scenario, not yet in `CampaignLog.playedInterludes`, its `when` (a `LogCondition`) holding if it has one, and the campaign not over. `when` is how a resolution's "Skip Interlude II" is modelled: the interlude asks for the note only the other resolutions leave out (The Circle Undone's The Price of Progress needs "escaped the spectral realm"), so the skipping resolution writes nothing extra. An interlude with `skipsTo` takes the place of the scenario after the one it follows (Heart of the Elders, Part 1: "If 6 paths are known to you, skip this scenario and proceed immediately to Resolution 1"): its `when` says when to skip, its steps are what that resolution writes without a game, and `applyInterlude` ends with `AdvanceScenario` to that resolution, so the campaign moves past the scenario.

Its `InterludeStep`s are a resolution's steps that need no ended game (record, a record choice, chaos tokens, XP, trauma, story cards, killed/insane/devoured, the end of the campaign, by hand), where `each` is the living team (with `choose`, one of them), plus:

- `when`, which picks its steps by a `LogCondition`, like setup's: a `story` condition on the log, `players` for the team's size, `difficulty` for the campaign's difficulty or `chaosBag` for how many of a token the campaign's bag holds (exactly `count`, `atLeast` that many, or `moreThan` another token's count: Shattered Aeons gathers its sets by whether the bag holds more cultist or more tablet tokens, and a tie answers no both ways), every seat counting (a killed investigator's player stays and picks a newcomer), `supply` for a living investigator carrying a supply ("if any investigator has a map"; `LogFacts` carries the team, which setup and a game's `story` condition read too), `earnedCard` for a living investigator who earned a story card ("if it is not already in an investigator's deck", Expedition's End's Alejandro Vela), `played` for a scenario the campaign has completed, a replayed one not counting (`PlayedScenario.replayed`), `anyOf` for either of several ("if the players have completed The House Always Wins" in a campaign that may play Return to The House Always Wins instead), or `allOf` for several at once ("if the investigators rescued Josef and told the Lodge about the coven", The Inner Circle); also an interlude's `when` that needs two records;
- `decide`, the guide's "the investigators must decide": the steps of the option the players pick;
- `supplyShop`, "each investigator must choose supplies": a `supplyShop` change for each living investigator with the points the team's size grants (`SupplyShop`, [`supply_shop.ts`](../../packages/engine/src/campaign/supply_shop.ts): points for 1–4 investigators, offers with a cost, some `repeatable`). The interlude dialog shows each as a shop (`SupplyShopPicker`) that refuses what the points left can't pay (`canBuyAnother`), and the picks become `GainSupplies` (`purchaseCommands`); points left over are lost, as the guide says.

`campaign.proposeInterlude(log, interlude, answers)` reads the steps in order with the players' answers to the `decide` steps so far. It asks the first one without an answer (`StepProposal` `question`), since a later question can hang on an earlier answer, and else proposes the changes, filtered like a resolution's (`withoutChangesForEliminated`). `campaign.applyInterlude` writes the confirmed commands and `CompleteInterlude` in one step, all or none, each with the cause `{ kind: 'interlude', interludeId }`.

Story keys of a campaign live next to its definition ([`story.ts`](../../packages/scenarios/src/night_of_the_zealot/story.ts)), so the scenario that writes a record and the one that reads it share the key. What several of a campaign's scenarios say in the same words sits beside them: conditions on a record (`yigsFuryAtLeast`, `sacrificedAtLeast`) in its `story.ts`, steps their resolutions share (`vengeanceVictoryAndPoison`, `yogSothothBreaksThrough`) in its `resolution_steps.ts`.

`CampaignDefinition.log` (`CampaignLogLayout`) says how the log page shows those records: which flags are campaign notes, in the guide's order, the campaign's own sheets (`LogSheet`: `nameList`, and `tally` for a count drawn as tally marks such as Yig's Fury), and with `supplies` the campaign's supplies, a Supplies field in each investigator's column that the log page's − / + bubble corrects. Every campaign's log is the same five shared sheets plus sheets of a few kinds, so a campaign adds data, not a page; a record that no note or sheet names stays hidden.

## Extension points

- **A new campaign:** a `CampaignDefinition` next to its scenarios, with its `log` layout.
- **A new kind of log sheet** (tally, checklist, roster, track; see docs/product.md "Campaign screen"): a `LogSheet` case and its drawing in the web app's `CampaignSheets.tsx`.
- **A new command or record:** add it in `campaign/` with its events, reducer case and invariant.
- **A new correction:** a `CampaignAdjustment` case in `handle_campaign_adjustment.ts` that produces the regular event. The log page's corrections of an investigator go through [`correctionCommands`](../../packages/engine/src/campaign/investigator_corrections.ts), which turns the totals the players want (`InvestigatorTotals`) into regular commands: XP as `AdjustCampaign` (earned raised before spent, lowered after it), trauma a living member gains as `AddTrauma` (so reaching the limit kills or drives insane), other trauma changes as `AdjustCampaign`, supplies as `GainSupplies` and `UseSupplies`.
- **A new kind of resolution or interlude step:** a `CampaignStep` case and its command in `campaign_step.ts`'s `proposeStep`; a step that reads the table takes a `GameOnly` field or a new `StepReader` method. A new target is a `StepTarget` case, read in `resolution.ts`'s `targetInvestigators`.
- **A new question about the ended game:** usually a new reference or `Quantity` the condition reads, as for abilities.
