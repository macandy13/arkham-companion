# Tasks

The plan lives in GitHub issues, as a tree of sub-issues:

- **Milestone** – a parent issue with the `milestone` label: [M1](https://github.com/macandy13/arkham-companion/issues/261), [M1C](https://github.com/macandy13/arkham-companion/issues/262), [M1V](https://github.com/macandy13/arkham-companion/issues/263), [M2](https://github.com/macandy13/arkham-companion/issues/264) (done), [M3](https://github.com/macandy13/arkham-companion/issues/265), [M4](https://github.com/macandy13/arkham-companion/issues/266), [M5](https://github.com/macandy13/arkham-companion/issues/267) (done), [M6](https://github.com/macandy13/arkham-companion/issues/268), [M7](https://github.com/macandy13/arkham-companion/issues/270) (folded into M1V), [M8](https://github.com/macandy13/arkham-companion/issues/271), [M9](https://github.com/macandy13/arkham-companion/issues/372); [ME](https://github.com/macandy13/arkham-companion/issues/545) for engine consistency (done); [MF](https://github.com/macandy13/arkham-companion/issues/1847) for engine follow-ups; [MD](https://github.com/macandy13/arkham-companion/issues/740) for the design language; [MS](https://github.com/macandy13/arkham-companion/issues/1425) for streamlining interfaces and tests; [MP](https://github.com/macandy13/arkham-companion/issues/1534) for a smarter play tester; [MH](https://github.com/macandy13/arkham-companion/issues/1567) for the by-hand toolset, before MC4; [MU](https://github.com/macandy13/arkham-companion/issues/1727) for unifying duplicate concepts, before MC4; and one milestone per campaign, in play order: [MC1](https://github.com/macandy13/arkham-companion/issues/552) Night of the Zealot, [MC2](https://github.com/macandy13/arkham-companion/issues/554) Core Set (2026), [MC3](https://github.com/macandy13/arkham-companion/issues/555) Children of Blood, [MC4](https://github.com/macandy13/arkham-companion/issues/556) Dunwich, [MC5](https://github.com/macandy13/arkham-companion/issues/557) Carcosa, [MC6](https://github.com/macandy13/arkham-companion/issues/558) Forgotten Age, [MC7](https://github.com/macandy13/arkham-companion/issues/559) Innsmouth, [MC8](https://github.com/macandy13/arkham-companion/issues/560) Circle Undone, [MC9](https://github.com/macandy13/arkham-companion/issues/561) Dream-Eaters, [MC10](https://github.com/macandy13/arkham-companion/issues/562) Edge of the Earth, [MC11](https://github.com/macandy13/arkham-companion/issues/563) Scarlet Keys, [MC12](https://github.com/macandy13/arkham-companion/issues/564) Hemlock Vale, [MC13](https://github.com/macandy13/arkham-companion/issues/565) Drowned City. Its body says why the milestone exists and in which order its tasks go.
- **Task** – a sub-issue of its milestone, titled with its ID (`MC1.6 Campaign mode UI`). The body is self-contained: a `**Model:** Opus · **Area:** engine` line, **Why**, **Benefit**, references and a checklist.
- **Slice** – a sub-issue of its task (`M1C.4c …`), one PR each. Follow-ups found while working are sub-issues too.

The milestone's sub-issue list is the task order. Finished tasks before 2026-10-24 and the Done notes written so far are archived in `done/`, one file per milestone.

## Campaign milestones

Each campaign is one `MCx` milestone (tasks `MCx.1`, `MCx.2` …). Generic engine work that several campaigns need goes to MF instead, so a campaign milestone only holds what is new for it.

Since the by-hand toolset (MH) every card can be played by hand, so a scenario is playable once its cards, setup, map and resolutions are in, and its rules come later. A campaign milestone therefore goes in this order:

1. **Extra play area**, if the campaign has one (the train, the Catacombs, the exploration deck, the Cosmos, the road, the expedition map, mini-cards, enemy-locations): the one thing the basic operations can't show.
2. **Scenarios via the recipe below**, one task each, in campaign order, then the campaign flow (interludes, branching order) and a playtest of the whole campaign by hand.
3. **Automation:** re-run the encounter rule census ([encounter-card-analysis.md](../encounter-card-analysis.md#encounter-rule-census)) on the campaign and file one task per by-hand step the players meet most, most common first. These never block play.

### Recipe per new scenario

A fixed recipe keeps each new scenario small and predictable, and forces shared mechanics into the engine instead of copy-pasted scenario code. Rules are not part of it: a card the game doesn't run is played with the basic operations.

1. **Import (Sonnet):** `pnpm carddata:fetch <pack>`; `pnpm carddata:campaign <campaign>` (the ArkhamCards import, M4.1) for the scenario's layouts, chaos bags and encounter sets.
2. **Connections (Opus):** connection symbol extraction and review (M4.2) for the pack's locations. The symbols each campaign needs are listed in [location-symbols.md](../location-symbols.md).
3. **Definition (Opus):** `ScenarioDefinition` with its cards, setup steps, map, act and agenda decks and resolutions, plus a setup test. Only what the game needs to run a round is written as rules: printed values, keywords and act and agenda advancing.
4. **Hints (Sonnet):** a treachery whose text the game doesn't run gets `byHand` (the `treachery` builder's option), so drawn it waits on its by-hand page (MH.8b) with its text, Remind, Move to and Done. Enemies, locations, acts and agendas need no mark and get no prompt: the players play their text from their details, where Remind, Move to, Turn over and Advance to apply.
5. **Playtest by hand (Sonnet):** play the scenario through with the basic operations only, following the playtest checklist in `docs/playtests/` ([the-gathering.md](../playtests/the-gathering.md) is the first). Each step that can't be done by hand is a gap in the basic operations and becomes a task under MF, which holds generic engine work since ME closed; each step that is tedious by hand goes on the campaign's automation list.

Automating a card later replaces its `byHand` mark with abilities, written as card abilities; anything a second scenario needs becomes an engine primitive. The scenario's golden replay (`end_to_end.test.ts`) comes with its automation.
