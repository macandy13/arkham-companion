# Arkham Companion – Product

What the app is for, its requirements and the full plan: the screens, the milestones and the designs for what isn't built yet. Each milestone links to its task file with the concrete steps. How the code works today is in [architecture.md](architecture.md); comparing the two shows what is still to do.

## At a glance

- **The problem:** in Arkham Horror LCG the players also run the "game master" side: building and shuffling the encounter deck, counting doom, laying out and connecting locations, moving hunter enemies, remembering forced effects and keeping the campaign log. This bookkeeping is slow and error-prone, and mistakes change the outcome of a scenario.
- **The app:** a tablet companion that takes over exactly this scenario side, while players keep their own decks, skill tests and (optionally) the chaos bag in hand – the tactile, fun part stays physical.
- **How it gets built:** in milestones M0–M9 plus one MC milestone per campaign ("Plan" below), each a sequence of small tasks done in one Claude Code session per task.

## Requirements

*Why:* a tight scope keeps v1 shippable. The scenario side is where the bookkeeping pain is; player cards would mean modelling thousands of individual card effects for little gain at the table.

The app takes over the **scenario side** of Arkham Horror LCG: setup, agenda/act/doom, encounter deck, map with locations and enemies, threat areas and special mechanics. Players keep their own decks, skill tests and (optionally) the chaos bag in hand.

**In scope v1**

- Agenda, act and doom management incl. threshold checks and reverse-side effects
- Encounter deck: building from encounter sets, drawing, discard, reshuffle, surge/peril, set-aside cards
- Map: location graph with explicit connections, multiple maps/regions, locations added or replaced mid-scenario, scenario-book layout plus optional auto-layout, randomised location placement
- Enemies: spawn, hunter movement, engagement, exhaustion, damage; investigator positions
- Investigator tracking: health, horror, clues, resources, threat area, engaged enemies
- Campaign mode: campaign log across a campaign's scenarios, chaos bag carried forward
- Mid-scenario setup changes (replace locations, set-aside cards into play, cards into discard)
- Scenario-specific mechanics via scripts
- Card language configurable (English, German and the other languages ArkhamDB offers)
- Local persistence, refresh-proof, undo

**Not in scope v1:** player card logic, skill test resolution, deck building, multi-device sync and cloud storage (both planned, see "Cloud sync" below).

**Content order:** full campaigns, one after another: *Night of the Zealot* (the original Core Set, pack `core`; first scenario *The Gathering*), then the Chapter Two campaigns (Core Set (2026), pack `core_2026`, first scenario *Spreading Flames*; Children of Blood, `cob`), *The Dunwich Legacy*, *The Path to Carcosa*, *The Forgotten Age*, *The Innsmouth Conspiracy*, and the rest in release order. *Night of the Zealot* comes first because the engine already plays *The Gathering* in tests and its cards need most of the generic rules ([encounter-card-analysis.md](encounter-card-analysis.md#implementation-plan)).

## UI concept

*Why tablet landscape first:* the typical setup is one shared device in the middle of the table, replacing the physical scenario area. Large touch targets and drag-and-drop matter more than dense information.

Tablet landscape first. Header (round, phase, agenda/act, undo), map centre (pan/zoom, map tabs), investigator bar (steppers), encounter panel, decision dialog, card zoom, event log, campaign screen.

**Game management**

- **Home screen:** saved games and campaigns, newest first, each with scenario, investigators, round/phase and last played. Actions: resume, rename, duplicate, delete, export.
- **Two ways to start:** *New campaign* (campaign and difficulty → investigators → summary; plays the scenarios in order with a campaign log) and *One scenario* (any single scenario and difficulty → investigators → summary; standalone chaos bag, no log). Investigators are 1–4 in player order. Confirming runs the setup and opens the board.
- **Resume** restores the exact state (snapshot + replay). **Load** imports a JSON export as a new saved game.
- **Auto-save** on every command; there is no manual save.

**Investigator picker** (inspired by the Mansions of Madness app)

- Catalog of all investigators from ArkhamDB (`type_code = investigator`, all packs), deduplicated across true reprints (`duplicate_of_code`), parallel versions grouped with the original. Investigators revised for Chapter Two are **not** merged with their Chapter One version: both are listed, each with a chapter badge, and can be filtered by chapter.
- Pages of ten portraits (two rows of five, the art cut from the card's front, with the class symbol and the seat number on the portrait, health and sanity under the name), alphabetical, turned by swipe or arrows; a search box and one round filter button (like the play screen's menu) whose menu filters by class, cycle/pack, chapter and "my collection" (owned packs, set once in settings).
- Tap opens a dialog with front and back, health, sanity, skills and ability; select assigns the next seat in order round the table; a picked investigator's dialog makes them lead (turning the table to them) or removes them.
- In campaign play investigators come from the campaign log; the picker only opens to replace killed or insane ones.
- The catalog is fetched with the card data and cached in IndexedDB, so it works offline.

## Repository and publishing

Private GitHub repo, possibly public later. Before going public: no card text/images committed, MIT licence (`LICENSE`), an unofficial-fan-project notice, and the copyright checks of [M9](https://github.com/macandy13/arkham-companion/issues/372) (the bundled game symbols are traced from Fantasy Flight Games' icons, and the printed heart and brain pictures in `apps/web/src/symbols/`, and in the damage and horror tokens in `apps/web/src/tokens/enamel/`, are cut from card scans). Hosting via GitHub Pages or Cloudflare Pages.

## Plan

Each milestone is a parent issue on GitHub with its tasks as sub-issues, one task per Claude Code session (`docs/tasks/README.md`). Every milestone issue opens with *Why this milestone* (problem, gain, timing) and every task has a *Why* and a *Benefit* line.

**Ordering logic:** foundations → rules → screens → real content → polish → cloud. Rules come before screens because the screens only display engine state and send commands. Screens are built against a fake sandbox scenario so UI problems and real-data problems never have to be debugged at the same time. Comfort features and the cloud come last because none of them blocks playing.

```mermaid
flowchart LR
  M0[M0 Foundation] --> M1[M1 Engine] --> M1C[M1C Campaign engine] --> M1V[M1V Rules verification] --> M2[M2 Game management] --> M3[M3 Play screen] --> M4[M4 First scenario] --> MC1[MC1 Night of the Zealot]
  ME[ME Engine consistency] --> MC1
  MC1 --> MC2[MC2 Core Set 2026] --> MH[MH By-hand toolset] --> MU[MU Unify duplicate concepts] --> MI[MI UI consistency and flow] --> MCn[MC3–MC13 one campaign each]
  MC1 --> M6[M6 Comfort]
  MC1 --> M8[M8 Cloud and sync]
  MC1 --> M9[M9 Publication]
  M3 --> MD[MD Design language]
  MI --> ML[ML Landscape location tiles]
  MC1 --> MN[MN Story text, narration and music]
  MI --> MO[MO Notifications in one dialog]
  MO --> MT[MT Pinned notifications]
  ME --> MS[MS Streamlining]
  ME --> MF[MF Engine follow-ups]
  MU --> MG[MG Special cases into card data]
  M1V --> MP[MP Smarter play tester]
```

| Milestone | Content | Why at this point | What players get at the end |
| --- | --- | --- | --- |
| [M0 Foundation](tasks/done/M0-foundation.md) | Monorepo, CI, card import, domain model, `GameStore`, app shell | Everything builds on it; these are the expensive decisions to change later | An installable app that keeps a (still empty) game across refreshes |
| [M1 Generic engine](https://github.com/macandy13/arkham-companion/issues/261) | Agenda/act/doom, encounter deck, map graph, enemies, investigators, threat area, undo, phase assistant; sandbox scenario; no UI | The UI is defined by the engine's commands and state | Nothing visible yet – a rules core that plays a whole fake scenario in tests |
| [M1C Campaign engine](https://github.com/macandy13/arkham-companion/issues/262) | Campaign log aggregate, change notices, chaos bag, resolutions, scenario start from the log, campaign storage; tested with *Night of the Zealot*; no UI | The screens (M2 wizard, M3 board, MC1 campaign screen) display campaign state, so it must exist first | Nothing visible yet – The Gathering into The Midnight Masks runs in tests |
| [M1V Rules verification](https://github.com/macandy13/arkham-companion/issues/263) | Check the engine's timing choices (when forced effects resolve) against the Rules Reference; edge case tests for rule interactions; the continuous play tester; automating the encounter card effects its games show are worth automating (M1V.5, formerly M7) | The screens and real scenarios build on the resolution order, so it is cheapest to fix now | Nothing visible yet – fewer subtle rule bugs at the table later |
| [M2 Game management UI](https://github.com/macandy13/arkham-companion/issues/264) | Investigator catalog, home screen with saved games, new-game wizard with investigator picker, resume, export/import | Needs only engine setup, and gives M3 real saved games to work with | Pick investigators, start, leave and resume games on a tablet; back them up |
| [M3 Play screen UI](https://github.com/macandy13/arkham-companion/issues/265) | Header, map with pan/zoom, investigator bar, encounter panel, decision dialog, card zoom, event log; sandbox scenario playable on a tablet | Built on the proven engine with fake data, so only UI issues remain | A full game loop on a tablet (with the sandbox scenario) |
| [M4 Scenario data + first scenario](https://github.com/macandy13/arkham-companion/issues/266) | ArkhamCards layout import, connection symbol extraction, manual connection editor; the generic rules *Night of the Zealot* needs; *The Gathering* complete | Engine and UI are proven; now only data and scenario rules can break | The first real scenario, playable at the table; a recipe for every later one |
| [ME Engine consistency](https://github.com/macandy13/arkham-companion/issues/545) | Easy wins from the [encounter rule census](encounter-card-analysis.md#encounter-rule-census): existing commands usable by cards, symmetric conditions and references, keyword details, variants of supported rules; keeping the census current | Made the rules the engine already had work everywhere before new ones were added (done; later generic engine work goes to MF) | More encounter cards automated in every campaign, no new screens |
| [MF Engine follow-ups](https://github.com/macandy13/arkham-companion/issues/1847) | Generic engine work found after ME closed: follow-ups deferred until a supported card needs them, and gaps playtests find in the basic operations | ME is done; generic engine work still needs a home outside the campaign milestones | Engine rules ready as the campaigns that need them arrive |
| [MC1 Night of the Zealot](https://github.com/macandy13/arkham-companion/issues/552) | Done: *The Gathering*, *The Midnight Masks* and *The Devourer Below*, the remaining Night of the Zealot rules (scenario actions, constant modifiers, attachments, objectives), campaign screen, export, and the *Return to* box | Reuses the M4 recipe; the first campaign is the reference for every later one | The first complete campaign, with or without Return to, no paper log needed |
| [M6 Comfort](https://github.com/macandy13/arkham-companion/issues/268) | Chaos bag module, card and UI languages, auto-layout, offline preload, polish | Nice to have, nothing blocks play | Cards in the group's language, reliable offline play, tidier maps, smoother app |
| [MD Design language](https://github.com/macandy13/arkham-companion/issues/740) | One look for the whole app: playmat skins, campaign-guide paper for every dialog and screen, menus and toasts, welcome and loading screens, token sets | The campaign log brought the paper look; the other screens follow before more dialogs are built in the old style | A consistent, themed app with tokens like the ones on the table |
| [MS Streamlining](https://github.com/macandy13/arkham-companion/issues/1425) | Narrower interfaces and simpler code: one way to change the game from the screen, action costs paid by the engine, a smaller card vocabulary and export surface; tests checked once, in the layer that owns each claim | The engine, the play screen and two campaigns exist, so the duplication is visible; doing it before MC2.4a and the next campaigns keeps it from growing | Nothing new to see – faster, safer work on every later campaign |
| [MP Smarter play tester](https://github.com/macandy13/arkham-companion/issues/1534) | A lookahead bot that tries each step on a copy of the table, scores for scenario objectives beyond clues, the deck bot planning with its cards, and a few nightly games by an LLM player | The bots reach a resolution in about one game in a hundred, so the later acts, agendas and encounter cards are rarely tested; two campaigns are in, and each new one adds more of them | Nothing new to see – rule bugs late in a scenario are found before players reach them |
| [MH By-hand toolset](https://github.com/macandy13/arkham-companion/issues/1567) | About ten basic board operations on every card, the same way everywhere: tokens on any card, Move to…, put into play and remove, reminders that expire, turn over and swap, Advance to… with several act or agenda decks, exhaust, random pick and search, counters and the log during play; an imported card the game doesn't run shown with its whole text, ready to remind of or move, and a drawn one waiting until the players have done it | Full automation blocks each campaign for months (Carcosa: 231 of 339 encounter cards); with the basic operations every card can be played by hand, and today's card-by-card controls fold into fewer ones before more campaigns add special cases | Any campaign playable as soon as its cards are imported, with fewer, consistent controls |
| [MU Unify duplicate concepts](https://github.com/macandy13/arkham-companion/issues/1727) | One generic version for each concept built two or three times: investigator tokens through `MoveTokens`, one condition and step language for setup, resolutions and interludes, token values as data, one scenario registry, one dialog shell, menu and Adjust group, one event-log store, shared tooling for reading PRs | The 2026-12-17 review found parallel versions of the same ideas rather than copied lines; each new campaign would add to every one of them | Children of Blood and later campaigns written with less code, and one place to fix each behaviour |
| [MI UI consistency and flow](https://github.com/macandy13/arkham-companion/issues/1755) | Done: every dialog and screen in the design language: questions and card dialogs in one frame, one notification system, choice rows, ⋮ trays inside the paper, one brass step, one stat row, a chaos bag that opens on pulling tokens, location and card headers on the phone | The 2026-12-17 UI review found nine dialogs outside the shared frame, five notice kinds in three looks, browser radios and clipped menus | One look per kind of thing, fewer stacked dialogs and taps before Dunwich adds screens |
| [ML Landscape location tiles](https://github.com/macandy13/arkham-companion/issues/2021) | Map locations drawn as landscape art plates with a slim printed frame instead of whole portrait cards: name plate on top, shroud and clues on the lower corners, actions, forced effects and reminders as pills, attached cards tucked under the foot, and three levels of detail by drawn size (far for phones and crowded maps, near with the card's text, also in the details) ([design](https://claude.ai/artifact/Nwif16AoCyfQNf1dPDg4NT)) | Half of every portrait tile is an empty page and maps don't fit a tablet; the digital edition announced in 2026-12 shows locations as art plates, and Circle Undone and Dunwich bring large maps | About twice the art per tile, maps a third less tall, attachments where players put them, a readable map at any zoom |
| [MN Story text, narration and music](https://github.com/macandy13/arkham-companion/issues/2539) | Background music per campaign mood from Creative Commons tracks; every intro, resolution and interlude linked to its page in the official campaign guide; the passage itself cut from FFG's guide PDF on the device and shown as a paper card; read aloud with the device's voices while the music fades under it ([research](https://claude.ai/artifact/FvE83bDRtG9yAvx7VKMuKo)) | Five campaigns play start to finish; between their scenarios players still reach for the book and the table plays in silence. Music carries no FFG IP risk and ships first | The story read out at the table, with a soundtrack |
| [MO Notifications in one dialog](https://github.com/macandy13/arkham-companion/issues/2622) | Done: Everything that happens in a game told the same way: a step's changes, the encounter cards it drew and the players' jobs as pages of one dialog with pips, Undo and Continue; done jobs ticked rows; one page per encounter card drawn, also those the app resolves; bundled phase pages (upkeep's shared jobs once); map choices, a dragged pawn and a refused action on the same pages; the slips at the foot of the map retired ([concept](https://claude.ai/artifact/XifDz8EzrFTryCjbUDjR5r)) | Playing at the table, the small slip at the map's foot was easy to miss and hid behind dialogs, and drawn cards the app handled went unseen | One dialog that tells every change, card and job once, in order |
| [MT Pinned notifications on the table](https://github.com/macandy13/arkham-companion/issues/3490) | What the game did by itself told as small paper notes pinned where it happened (the agenda, an investigator, a location, an enemy, the chaos bag), closing by themselves after a few seconds unless held, a tap opening today's page; tags, then map places with edge arrows, trails and outlines for cards that leave play, waves in rules order, refusals and pawn moves ([designs](https://claude.ai/artifact/3jAhHZ87uevvSQUiRfePKT), design C) | A page for every small change stops play and sends the eye away from the table, while the players want to see where it happened | Small changes show on the table itself and go away by themselves; pages stay for what asks the players to act |
| [MG Special cases into card data](https://github.com/macandy13/arkham-companion/issues/2953) | The engine keeps a small set of general rules, each a closed type with parameters, and cards and scenarios declare which one applies as data: connection rules, replacement effects on "would" windows, chaos token rules, what an advancing agenda keeps, random targets, one declaration of a scenario's extra piles, step factories for resolutions and Return to setups ([review](https://claude.ai/artifact/5jWhiY78T1eH9UELuR2EYf)) | The 2026-12-29 review found 14 of 65 card fields serving one card each, with its own engine code; every campaign added more. It builds on MU's shared condition and step language and runs beside the campaign milestones, not before them: each task shrinks the engine for whichever campaign comes next | Nothing new to see; the next campaign's oddities become values of existing rules instead of new engine code |
| MC2–MC13, one per campaign | [MC2 Core Set (2026)](https://github.com/macandy13/arkham-companion/issues/554) (done), [MC3 Children of Blood](https://github.com/macandy13/arkham-companion/issues/555), [MC4 Dunwich](https://github.com/macandy13/arkham-companion/issues/556), [MC5 Carcosa](https://github.com/macandy13/arkham-companion/issues/557), [MC6 Forgotten Age](https://github.com/macandy13/arkham-companion/issues/558), [MC7 Innsmouth](https://github.com/macandy13/arkham-companion/issues/559) (then [MC7F Return to Innsmouth](https://github.com/macandy13/arkham-companion/issues/3430), fan-made by DerBK, once its reuse terms allow), then in release order [MC8 Circle Undone](https://github.com/macandy13/arkham-companion/issues/560), [MC9 Dream-Eaters](https://github.com/macandy13/arkham-companion/issues/561), [MC10 Edge of the Earth](https://github.com/macandy13/arkham-companion/issues/562), [MC11 Scarlet Keys](https://github.com/macandy13/arkham-companion/issues/563), [MC12 Hemlock Vale](https://github.com/macandy13/arkham-companion/issues/564), [MC13 Drowned City](https://github.com/macandy13/arkham-companion/issues/565); new products get the next MC number | From MC3 on, each follows the import-with-hints recipe (MH.9, `docs/tasks/README.md`): its extra play area first if it has one, then each scenario with its cards, setup, map and resolutions, cards the game doesn't run marked to be done by hand, played through by hand; afterwards a census run picks its most common by-hand steps to automate | One more full campaign at a time, playable as soon as it is imported |
| [M8 Cloud and sync](https://github.com/macandy13/arkham-companion/issues/271) | Login, games in the cloud, sync across devices at the table | Adds cost and operations; one tablet covers the core use case | Games backed up online, several devices showing the same live game |
| [M9 Publication](https://github.com/macandy13/arkham-companion/issues/372) | Copyright and licence checks of everything bundled or committed (game symbols, the printed heart and brain cut from scans, fonts, icons), then hosting and a public repo | The app bundles the game's symbols and the fan policy rules out apps, so it stays private until this is cleared | An app and repo that can be shared publicly |

## Versions

*Why:* a version number should tell players what they can do with the app, not how many features were merged. Release Please would bump the version on every `feat` commit, so it only bumps the patch number (setup in [automation.md](automation.md)); every step below is set by hand.

- **0.1.x – Engine and first screens (now):** start, save, resume and export games; the sandbox scenario's map with draggable investigators and enemies, agenda/act and doom on a tablet. Every merged release PR is a new 0.1.x.
- **0.2 – Sandbox game loop:** a whole sandbox game played on a tablet without paper: investigator bar, encounter panel, decision dialog, card zoom and event log ([M3](https://github.com/macandy13/arkham-companion/issues/265) done).
- **0.3 – First real scenario:** *The Gathering* from real card data, playable at the table from setup to resolution ([M4](https://github.com/macandy13/arkham-companion/issues/266)).
- **0.4 – First campaign:** *Night of the Zealot* end to end with the campaign screen and campaign log, no paper log needed ([MC1](https://github.com/macandy13/arkham-companion/issues/552)).
- **1.0 – Ready for the table:** decided by hand once *Night of the Zealot* has been playtested and works reliably; expected to include offline play and the group's card language from [M6](https://github.com/macandy13/arkham-companion/issues/268).

After 1.0, a new major version marks a change in what the app can do at the table, and saved games from the previous major version may no longer load:

- **2.0 – Several devices:** games in the cloud and several devices showing the same live game ([M8](https://github.com/macandy13/arkham-companion/issues/271)).

New campaigns (MC2 onwards) and comfort features are minor versions (1.1, 1.2 …); fixes are patch versions.

## Planned designs

Designs for parts that have a milestone but no code yet. The PR that builds one describes it on its component's page in [architecture](architecture.md) and removes it here.

### Campaign mode ([M1C](https://github.com/macandy13/arkham-companion/issues/262), [MC1](https://github.com/macandy13/arkham-companion/issues/552))

- **Campaign log:** investigators, trauma, XP, killed or insane, story records, chaos bag. `GameState.campaign` is a stub until then.
- **Chaos bag:** standalone uses the scenario default per difficulty; a campaign uses the log, modified by resolutions. Scenarios that build on earlier ones read the log in their setup (`when` steps).
- **Resolutions:** declarative steps (`record`, `addChaosToken`, `removeChaosToken`, `awardXp`, `addTrauma`), confirmed by the players. Deck upgrades stay with the players.
- **Campaign screen:** a clickable prototype is at [`/prototype/campaign_log/`](https://macandy13.github.io/arkham-companion/prototype/campaign_log/) ([source](../apps/web/public/prototype/campaign_log/index.html); `?demo=gatheringEnded`, `afterMasks`, `killed`, `over`, `newCampaign` pick an example state). The log is drawn after the Core Set's campaign log sheet: a collage of papers laid on the table, which look the same on every table, like the cards.
  - *Index card:* "Campaign Log:" and the campaign name in script, then four investigator columns as on the paper sheet, one per investigator and the rest left blank: player name, investigator, unspent XP (an old value is crossed out and the new one written next to it), physical and mental trauma as tally marks, earned story assets and weaknesses. Tapping a column opens the investigator: spend XP, correct the log (Done/Cancel, one undo step), leave the campaign (they stay in the log and may rejoin between scenarios), or pick a replacement for a killed or insane one.
  - *Napkin:* the scenarios as a hand-drawn flowchart with checkboxes and the resolution each ended with, and a log button beside each scenario that opens the game log of each game played of it; the next one opens the setup preview, which lists each log entry the setup reads and what it changes ("4 cultists got away → 2 doom on agenda 1a"), the team's unspent XP and the chaos bag.
  - *Notepad:* campaign notes (crossed out when a later scenario undoes them; tap shows the scenario that wrote it and the setups that read it) and the campaign's lists. *Clipping:* killed and insane investigators. *Chaos bag:* a sheet of its own, like on every official log (the research below).
  - *Resolution:* when a scenario ends, the players confirm the resolution the game proposes (or pick another), check the list of log changes and the steps left to do at the table, then the entries ink into the log with Undo. The screen says which part of the campaign guide to read aloud; with story passages on in Settings it shows the passage itself for campaigns whose guide the app knows (The Forgotten Age so far) ([MN](https://github.com/macandy13/arkham-companion/issues/2539) adds the passage, see "Story text, narration and music" below).
  - The log needs a player name per investigator, which `CampaignInvestigator` doesn't have yet.
  - Built so far ([Web app](architecture/web-app.md#campaign-log)): the index card's columns (blank ones up to four), the napkin, notepad pages with the campaign notes and the cultist lists, the killed and insane clipping and the chaos bag, read only, with a link back to the scenario in play; the resolution dialog with Undo; and a setup preview of the next scenario with the team's unspent XP, what the log changes in its setup and the replacement of killed or insane investigators; and how the campaign ended, on the index card; and the corrections of an investigator's column, each counter in the board's − / + bubble (XP earned and spent, trauma, supplies; MF.9a, MF.9c), and the players' own entries written into the notes or onto a name list's own line, counted and struck out (MF.9b), and a yellow table note of their own on every sheet, which the campaign never reads (MF.58). The rest above is still to do.
- **Reliance on the helpers** (M1C.2d, built: [Web app](architecture/web-app.md)): one level per campaign or quick game, taken from Settings when it starts (MD.3g) and changed in its game log. Today it only picks which notices show; with card effect automation ([M1V.5](https://github.com/macandy13/arkham-companion/issues/310)) the same level is to decide how much the app applies card effects by itself.
  - *Every campaign* (research from the Arkham Cards campaign data, 2026-10-30): all official logs share five sheets (team, scenario path, campaign notes, killed and insane, chaos bag); a campaign adds up to seven of its own, each one of eight kinds: name list, tally, checklist, investigator field, roster, track, assignment, glyph grid. Scenario paths take six shapes: chain, choice of order, parts, two halves played in turns, map, days. So the page is generic: each campaign lists its sheets as data (`CampaignLogLayout`) in one fixed order, and a campaign skin repaints the log page (desk, papers, inks, ornaments) but never moves sheets. Resolution, setup and other dialogs keep the app's one design for every campaign.

### Story text, narration and music ([MN](https://github.com/macandy13/arkham-companion/issues/2539))

- **No FFG text in the repository or the build.** FFG publishes its campaign guides as PDFs on `cdn.svc.asmodee.net`, which allows cross-origin requests (checked 2026-12-26). When the players turn story text on, the app fetches the campaign's guide on the device, caches it, and cuts each passage out with pdf.js. The scenario data only holds a `GuidePassage` per intro, resolution and interlude: the guide, its page, the region on the page (the pages are two-column) and the passage's label. Without the download, the passage reference still names the page and opens the PDF there.
- **Built so far:** resolution passages of The Forgotten Age, placed by a heading instead of a page region: the guides set story text in italics and instructions upright, so the passage is cut from its bold heading to the first step (docs/architecture/campaign.md, "Story passages"). Then the interludes' sections, picked by the guide's checks read from the log, with the sections only the table can pick offered closed; the interlude dialog walks through them one page each in the guide's order, each decision and change right after the section that leads to it. Then the scenario intros, read before the setup the same way, each setup question right after the section that ends on it and the sections its answer picks after that. Next: the guide's untitled story paragraphs between sections, then the other campaigns.
- **Passage card:** a paper card in the design language where the app already asks for the text (before setup, at the resolution, in interludes), with the unofficial-fan-project notice and FFG's copyright line.
- **Read aloud:** the browser's speech voices (`speechSynthesis`), paragraph by paragraph so pause works everywhere; the voice is picked in Settings. Neural voices in WebAssembly and human narration are optional later steps; audio of FFG text is never generated ahead or hosted.
- **Music:** Creative Commons tracks (Tabletop Audio CC BY-NC-ND 4.0, Kevin MacLeod CC BY 4.0), a few per mood, each scenario naming its mood; hosted outside git (release assets or the source site, decided in MN.1), loaded on demand and cached, credited in Settings, played unedited and never sold, as the NC-ND licence asks; the music fades under the narration.
- Asmodee's fan policy rules out apps and substantial copied game material; showing passages adds to the publication questions of [M9](https://github.com/macandy13/arkham-companion/issues/372).

### Continuous play tester ([M1V.4](https://github.com/macandy13/arkham-companion/issues/281))

*Why:* unit tests and the scripted end-to-end games check the paths we thought of. Bots playing thousands of games of the real scenarios find the paths we didn't: rare token draws, unusual orders of play, rule interactions. Every failing game is recorded, so the bug can be replayed step by step.

**What it plays**

- A **run** is one game: scenario, difficulty, 1–4 investigators in seat order, a game seed (the engine's shuffles) and a bot seed (the bot's choices and chaos tokens). The same run always plays the same game.
- **Scenarios:** only the real ones, every scenario the scenarios package exports (The Gathering today, each new one as it lands). No made-up boards: a finding then always happens in a game someone could play.
- **Investigators:** the real ones, plus blank investigators with random stats (down to sanity 1 and agility 0), so defeat and elimination happen often.
- **Bots** drive a `PlayTable` through its game-language verbs (`nextPhase`, `moveTo`, `investigate`, `fight`, `answer`/`answerOnly`, `spendCluesToAdvanceAct`, `useCardAction`, `undo`), like players at the table; corrections go through its `adjust*`/`placeDoom` verbs or `play(ManualAdjust)`. One player plays every game: the *deck* bot ([slice 8](https://github.com/macandy13/arkham-companion/issues/1038)) plays a hand of player cards, up to 3 a turn, each applied through the table's commands ([player-card-analysis.md](player-card-analysis.md) sorts the cards by what they change on the table), and leaves the other steps to the *lookahead* bot, which tries each step on a copy of the table to the end of the turn and takes the one that moves the game on most (go for clues, advance the act, fight or evade what is engaged), so games reach a resolution and the later acts and agendas. A play style sets how often the player takes a random step instead: *realistic* (four runs in five) now and then, like a group taking an odd branch; *wild* every other step, with undo, corrections and resigning early far more often, for the edge cases people seldom reach.
- **Chaos tokens:** the bot keeps its own bag (the scenario's or campaign's bag for the difficulty), draws a token, computes the result with `suggestSkillTest(ctx, state, decision, { tokens })` and answers pass, fail or `failedBy` from that. Tokens the engine can't value (elder sign) get a random modifier; a test decided by the lead or the group has no suggestion, so the bot answers it at random. Once the chaos bag module exists ([M6.1](https://github.com/macandy13/arkham-companion/issues/302)), the bot draws through it instead.
- A game ends at a resolution, when every investigator is out, or at a round cap (a "stuck" finding, see below).

**How it judges a game** (the main part). Each check has an id and, where it is a rule, the `docs/rules/` page it comes from. A failed check is a *finding*.

1. **Crash:** any error other than `CommandRejected` and `TableError` (a `TypeError`, a broken reducer case). `PlayTable` also throws `TableError` when the bot misuses it (undo at the start, a name that matches nothing); the bot only offers steps the board allows, and an invariant break is told apart by its own error type (check 3), which slice 1 adds.
2. **Refusals:** each rejection code is marked *expected* (the bot tried a move that isn't connected) or *never* (`unknownCard`, `invalidDecisionOptions`, a decision whose offered option is refused). A *never* refusal is a finding; the share of expected ones is only reported. The table is an exhaustive `switch` over the `Rejection` codes, so a new code fails typecheck until it is marked.
3. **Invariants after every command:** `checkInvariants` (already run by `PlayTable`), plus new ones that hold in every state, added to `checkInvariants` itself so unit tests and the app get them too: cards are conserved (only setup and set-aside cards add any), an engaged enemy is at its investigator's location, the current agenda and act are in play (stricter than "a known card" today).
4. **Rule oracles per step:** small checks that compare the board before and after one step against a rule, written from the rules summary (`docs/rules/`) and read only through `BoardView`, never through the engine's rule helpers (otherwise a bug passes its own check). Examples:
   - Round structure: phases go mythos, investigation, enemy, upkeep; round 1 has no mythos; the round number only grows by 1.
   - Mythos: 1 doom on the agenda, the threshold check, then one encounter draw per active investigator (plus surges).
   - Agenda: it advances at the threshold check exactly when doom in play (on the agenda and every other card) is at or above its threshold, flat or per investigator, and the agenda has no "Objective –".
   - Upkeep: actions back to 3, each active investigator gets 1 resource, enemies and investigators ready.
   - Hunter: a ready, unengaged hunter with no investigator at its location moves 1 step along a shortest path towards the nearest investigator (prey, then the lead, picks between equally near ones), and stays when that step is blocked; a hunter that should have moved and didn't is a finding too.
   - Act: a clue advance takes exactly the requirement from the investigators (clues on the act don't count towards it); an objective advance takes none; either clears the act's tokens.
   - Defeat is already an invariant (`investigatorErrors`), so it needs no oracle.
5. **Replay and undo (differential checks):**
   - `replay(events)` equals the live state (the end-to-end test checks this once at the end; the tester checks it after every step).
   - Running the same run twice gives the same events (`commandId` and event; the clock's timestamps are left out).
   - Undo right after a step gives back exactly the state before it.
   - `PlayTable.resume` from the log at any step, then playing on, gives the same game as playing straight through.
   - The same steps through the web app's `GameSession` (on `IndexedDbStore` over fake-indexeddb, as the web tests do) give the same events and undo groups as through `PlayTable`, and the log survives the export and import round trip (`serialiseGameExport`, `parseGameExport`). These live in `apps/web`, and a package must not depend on the app, so this check is a script in `apps/web` (`pnpm --filter @arkham/web playtest`) that the nightly run calls on a few of the night's runs and the `findings/` records. It is not part of `pnpm test`.
6. **Liveness:** there is always a next step (an answer or "Next"), every offered option of a pending decision is accepted, "Next" never leaves the board unchanged, and the game ends before the round cap.
7. **Statistics (reported, never a failure):** wins per scenario and difficulty, rounds per game, how often each encounter card is drawn compared with its share of the deck (a shuffle bias shows here), and which card abilities never fired (untested paths; decisions are not counted, as the cards don't list the ones they can ask).

**Recording and replay**

- Only **failing games are recorded.** A passing game needs no file: its run (scenario, difficulty, seats, both seeds, bot) plays it again, and every run's report lists its runs.
- A **record** (`*.arkham-run.json`) holds the tester version and git commit, the run, the failed check with its step and `formatBoard` before and after, the steps as `PlayTable` calls with arguments by name (`moveTo('Daisy Walker', 'Attic')`), and the event log in the export format.
- **Replay** a record two ways: the steps through a fresh `PlayTable` (works on a newer engine, shows what it does now), or the event log through `replay` (shows what happened then). Comparing the two shows how the engine's behaviour changed.
- Beside each record the tester writes its game in the app's export format (`.arkham-game.json`), so it **opens in the app** with "Import game" and can be clicked through on the board, and a Markdown report of the finding.
- **Shrinking:** before saving, the tester cuts the game down (drop steps, drop investigators, end earlier) while the same check still fails, so the record is the shortest game that breaks.
- **From finding to test:** the fix PR adds the shrunk game as an example-based test (in `timing.test.ts` or a scenario's end-to-end test) with named cards. Random play stays in the tester and never runs in `pnpm test`, so the rule "no property-based testing" in unit tests still holds.

**Who runs it and where it writes**

The tester is a Node script in a new package, `packages/play_tester` (CI tooling like `review_digest`; it may use the clock and the file system, the engine stays pure). It runs in three ways:

- **A developer or a Claude session**, on their machine: `pnpm playtest --games 500 --seed 7`. It prints a summary (games, wins, findings per check) and writes failing records to `packages/play_tester/.runs/` (gitignored). `pnpm playtest --replay <record>` replays one and stops at its failing step.
- **A smoke run on every PR that changes the code games run on** (`ci.yml` → `smoke`, about a minute): 100 games from a fixed seed, which `main` passes, so a finding is the PR's own. It is a required check, so a PR that merges on the session's verdict instead of the owner's review still shows the rules work together (MA.5).
- **A nightly GitHub Action** (`play_tester.yml`, scheduled, ~15 minutes, about 450 of the 2,000 free minutes a month): fresh seeds from the date, so each night plays new games. It also replays every record in `packages/play_tester/findings/` (the committed shrunk records of fixed bugs, steps and card codes only, never card text), so a fixed bug that comes back is found the next night. It writes:
  - the summary to the job summary page,
  - the failing records as a workflow artifact (kept 90 days),
  - one GitHub issue per new finding signature (check id plus step kind), labelled `play-tester`, opened with the workflow's `GITHUB_TOKEN` (`issues: write`). The issue names the check, its `docs/rules/` page, the run, the shrunk steps and the replay command, and links the artifact. A signature that already has an open issue gets a comment with the night's count instead, so the same bug is not reported twice.

A session fixing an issue downloads the record, replays it, adds the test, and commits the record to `findings/` so the nightly run keeps checking it.

### Scenario data pipeline ([M4](https://github.com/macandy13/arkham-companion/issues/266))

No single source has everything, so each field comes from the first source that has it, with a manual override on top:

1. **ArkhamDB:** card stats and text, encounter sets and quantities, agenda and act order, doom and clue values, victory points, investigators. No connection symbols and no layout.
2. **ArkhamCards campaign data** ([zzorba/arkham-cards-data](https://github.com/zzorba/arkham-cards-data)): setup steps including `location_setup` grids (the book layout), chaos bags per difficulty, campaign log entries and resolutions. Imported at build time and not committed, since that repo carries no licence.
3. **Card images:** connection symbols are only printed on the cards. A dev-time extraction step (a Claude Code task or a vision-model script) writes them to `packages/scenarios/data/connections/<pack>.json`, card codes and symbol names only, reviewed once against a contact sheet. The symbols each campaign uses, from a scan of every location picture, are in [location-symbols.md](location-symbols.md).
4. **Manual:** the board's edit mode adds or removes connections and moves slots, saved as a scenario override file that can be committed.

The engine then builds edges from the revealed state. The setup DSL gains `randomLocations(pool, slots)` (seeded RNG) and `replaceLocation`.

### Encounter card special cases ([M4](https://github.com/macandy13/arkham-companion/issues/266), [ME](https://github.com/macandy13/arkham-companion/issues/545), MC1–MC13)

[encounter-card-analysis.md](encounter-card-analysis.md) lists what the encounter cards need beyond the generic rules (new keywords, location modifiers, scenario actions, skill test margins, timing windows, blood tokens), sorted into auto, assist and display. Its coverage table counts every encounter card per rule as covered or planned. Its implementation plan orders the primitives by campaign: steps 1–12 for Night of the Zealot (M4, MC1), the rest per campaign in the MC milestones. Its [encounter rule census](encounter-card-analysis.md#encounter-rule-census) counts, for every encounter card, which rules it uses and whether the engine supports them; each MC milestone starts by re-running it to file its gaps.

### Board rendering ([M3](https://github.com/macandy13/arkham-companion/issues/265), [M6](https://github.com/macandy13/arkham-companion/issues/268))

The book layout is stored as slots (a grid or free positions); the map is SVG with pan and zoom, several maps as tabs or side by side; elkjs auto-layout for maps without a book layout; dnd-kit for dragging locations on a tablet.

### Card themes ([M3.10](https://github.com/macandy13/arkham-companion/issues/289))

*Why:* the card faces should look like the cards on the table, and players differ in how close to the print they want them. Every face is drawn from one geometry per card type, measured from the printed cards, so a theme only changes the skin.

**Geometry (shared by all themes).** Each card type is drawn as SVG on the printed card's grid, in scan units (portrait 300 × 419, landscape 419 × 300), measured from the ArkhamDB scans and checked by laying the face over the scan at half opacity:

- **Enemy:** a paper lens over the art (arc of radius 200 centred at 150, 48), fight, health and evade on three chevrons, the traits, text and victory under them, the damage and horror it deals as hearts and brains beside the set medallion.
- **Treachery:** the art in a keyhole window with bead chains and scrolls, the set medallion on its plate, the name strip and text below.
- **Location:** the art under the name plate, shroud and clue value as discs on the arched edge, six connection sockets at the foot.
- **Agenda and act:** an open book beside the art (the act mirrored), a stack of pages, the threshold on a disc at the page's corner (the act's with a magnifier handle).
- **Investigator:** full-card art, the name banner, the four skills on a linked chain, the text on a notebook page, health as an anatomical heart and sanity as a brain.
- **Scenario reference:** the title under the serpent arch, one row per chaos token beside its text.

Text sits on the printed baselines at the printed size, wrapped by measuring the words in the real font; `**bold**` runs (Revelation, Prey) stay bold.

**Live values on the printed ones.** Each printed value carries its live count, so one element shows both: the big number is the threshold or maximum, a small circle on its lower right holds the current count. Doom on the agenda's threshold, clues on the act's clue threshold and on the location's clue value, damage on the enemy's health, damage on the investigator's heart and horror on the brain. The investigator also shows clues and resources as the game's tokens (a teal clue token, a gold resource coin) with one number each. Buttons (the act's Advance) sit on the card.

**Symbols.** Chaos tokens, skills, the class and the per-investigator mark use the bundled game symbols (`apps/web/src/symbols/`). The other icons are revisited once all themes are built.

**The four themes** (a setting, default *Exact*):

1. **Exact:** the printed frames redrawn: three-layer sage scrolls (dark outline, pale body, highlight), wood-grain stone around the treachery window, paper grain and the faint star watermark.
2. **Night and brass:** the same frames for the night playmat: sea-green card stock, brass ornaments and plates, bone text, the card type's colour as the outer edge with a brass hairline inside.
3. **Eldritch:** the layout as a skeleton: scrolls become tapered tentacles with a glowing outline, medallions become eyes, the paper is the void with stars and a vignette, titles in a blackletter.
4. **Card pictures:** the card's ArkhamDB picture (M3.10c2), with the live counts on top; without a picture the face falls back to Exact. Map locations are the exception since their tiles became landscape (ML.1): a tile has no room for the portrait card, so it keeps the Exact frame over the art in this theme too.

The theme setting replaces today's "Card pictures" setting: *frames with card art* becomes Exact with the art crop, *full card faces* becomes Card pictures.

In every theme the art area shows the card's picture crop when it loads and a pattern per card type otherwise. A theme is a set of values (colours, ornament style, paper, edge, effects) over the same templates, so a new theme adds values, not layouts. The Exact frames copy the game's trade dress and go on the [M9.1](https://github.com/macandy13/arkham-companion/issues/373) copyright check.

The mockup of all card types in the three drawn themes, with the measuring overlays, is in the project library (`design/card_templates/exact_templates.html`, sources in `exact_src/`).

### Design language ([MD](https://github.com/macandy13/arkham-companion/issues/740))

*Why:* dialogs, menus and screens each grew their own style; the campaign log prototype set the look the rest should follow. A clickable mockup of the first version's screens, whose layout still holds, is at [`/prototype/design_language/`](https://macandy13.github.io/arkham-companion/prototype/design_language/) ([source](../apps/web/public/prototype/design_language/index.html)): `?s=` picks the screen (`welcome`, `loading`, `home`, `confirm`, `settings`, `collection`, `newgame`, `skilltest`, `aoo`, `clues`, `discard`, `enemy`, `location`, `log`, `menu`), `&d=phone` the phone layout, `&skin=stars` or `&skin=rlyeh` a table skin, `&t=day` the day table. The review page with before/after screenshots and the generators for playmats and tokens are in the project library (`design/design_language/`).

**Three materials.**

- **Table:** the playmat. It carries the game screen, the app bar, the campaign log's sheets and the loading screen. A *skin* is a playmat plus the table tokens (background tones, an accent with light and deep shades, text, lines, header shade): From the deep (the default: bronze and sea-green tentacles coiling out of dark water), Night and brass, The Stars Are Right (a dark star chart with a nebula), Sunken R'lyeh (a drowned city with tentacles) and Parchment, the one light table for a bright room. The resource colour gets its own token instead of the accent. What lies on the table lies there without panels: the numbers and words of the game screen stand straight on the playmat, with a dark halo.
- **Paper:** the case file (`#dccaa2`, ink `#2c2216`), the same on every table. Every dialog and every screen's content is written on a page torn from it (`torn_page.webp`); small slips, such as a menu, a bubble, a notice or an ally's row, are cut from the same paper with a straight edge. In play the papers take the shape of what they are: the agenda a newspaper clipping, the act a telegram, the scenario card the case folder they came out of, a location a photograph pinned to the table and joined to the next by red string, a card in a dialog a photograph held by a paper clip.
- **Cards:** the [card themes](#card-themes-m310) for the printed cards a dialog shows. Paper, ink, cards and game colours never change with the skin.

**Ornaments, sparingly.** The painted ornaments are organic, never geometric frames, and all our own renders: bronze tentacles, roots, amber. They mark what matters and nothing else: the deck, the portrait of whose turn it is, and the buttons that act. A card dialog gets one tentacle that grips the page's corner, with the × in its hollow, and one drawn as the rule under its title, never more; a phone's sheet keeps only the grip, and a plain question has neither.

**Type.** IM Fell Double Pica for titles, kickers (its small capitals), buttons and big numbers, with Alegreya's lining figures, since its own old-style 1 reads as an I; Alegreya for body and controls; Libre Caslon Text for labels in spaced capitals; Caveat for what is written by hand (a photograph's name, what the players wrote); Limelight and Special Elite only for the header's clipping and telegram; Federant on the campaign log's sheets; Cinzel Decorative and Cinzel only in home's title. All are open fonts (SIL Open Font License, Special Elite Apache 2.0), bundled from Fontsource.

**Buttons.** Two looks, so the eye finds the way on: a *gem*, amber held by roots, for the view's one central action (Done, End turn, Next once no turn runs), and a *word* in the title's italic with a thin pen outline for everything else that can be pressed. Whatever can be pressed on paper shows it: a pen outline round a word, a pen ring round a − or +, pencil dashes round a choice not taken (a skill, Passed or Failed), which turns to ink or is ringed in red pencil once picked, in Settings and the wizard as in a skill test; ×, the lay-down sign and the status row's tools are signs that need none. Words without an outline are only read. Cards, photographs, tokens, piles and portraits are things lying on the table with a shadow, picked up by touching them. Among a card's actions only the ones that start a test are gems (Fight and Investigate amber, Evade green), each with the symbol of the skill it tests; a red gem confirms that something is removed for good, and nothing else. The turn's basic actions are icons in rings of roots.

**Dialogs.** A kicker over a title, step dots in flows. Answers are choice rows (a key column for a symbol, R1–R3, ✓/✗ or a chaos token, then what and why); the engine's suggestion is tagged "from the game"; plain rows answer on tap, rows with steppers wait for the primary. Buttons and checkboxes never look alike: only what answers and closes the page wears an outline, drawn by pen (the likely answer, as the draw's outcome, washed in amber; the one Done takes in red pencil); a pick or a tick that waits for the footer is a ring or box drawn by hand at the start of a ruled line, the app's own done jobs a printed tick without a box, and what is only read a plain line. A by-hand strip says what the players do themselves. Content actions (Fight, Investigate) stay in the content; the footer is one row: one gem, the rest outlined words. × only outside flows. Three widths (about 440, 600 and 880 px; the mockup rounds some dialogs to their content), generous spacing (34–40 px padding, 12 px between choices); on phones dialogs are bottom sheets. Stats show as numbers beside their printed icons (combat and agility symbols, shroud and clue), an enemy's health as the printed heart with the points left on it, in a ring of pips that go dark with each damage; investigators show their faces in setup and clue payment.

**In-game dialogs** ([MD.9](https://github.com/macandy13/arkham-companion/issues/761)). Every in-game dialog shows the card it is about; all of them, tablet and phone, are drawn at [`/prototype/dialogs/`](https://macandy13.github.io/arkham-companion/prototype/dialogs/) ([source](../apps/web/public/prototype/dialogs/index.html), generated from the project library's `design/dialogs/`).

- **Subject card.** The location for Investigate, the enemy for Fight, Evade and attacks of opportunity (up to three attackers fanned), the treachery for a revelation test, the card whose text asks for other decisions, the act for clue payment. Who acts is a round portrait in the kicker; an investigator never shows as a whole card, so a skill test from the investigator panel shows a large round portrait over the page.
- **Tablet.** The card lies beside the page (a spread, about 330 px card and a 600 px page); landscape cards (act, agenda) lie on top of it. Card details and decisions share the spread, so Fight in the enemy details turns the same dialog into the fight while the card stays put.
- **Phone.** Every dialog, card details included, is a bottom sheet; the card lies on it as a thumbnail left of the kicker and the title, reaching over the sheet's top edge, and a tap shows it whole. Only a sheet that can be lowered shows a grab handle. Sheets and footer buttons use the full width; × top right.
- **Skill test block**, the same in every test (Investigate, Fight, Evade, revelations, Test to discard, the panel's skill test): the four skills as toggles with the investigator card's glyphs in one colour (tap a second to add it), a Modifier stepper for committed cards and card effects, then the result strip: skill value calculation left, the drawn tokens in the middle (the draw button stands there until a token is out; a symbol token shows its effect under it; several fit; with more than one a line sums them, "Tokens +2 −2 −1 = −1"), the difficulty right, and "total ≥ difficulty" with the margin under them, then Passed and Failed as two stamps, the picked one inked, with the clues or damage under theirs.
- **Outcome rows** carry their amounts as steppers: clues discovered on Passed, damage dealt on a fight (raised for weapons), damage and horror on an attack, a fail's choice (discard an asset or take 2 damage) under its row. On phones a stepper's label sits above it.
- **Footer.** Undo, Pick on the map for location choices (lowers the dialog and lights the allowed locations), and the primary. Corrections happen on the game screen, in the bubble of the count they change, never from a dialog, so an open decision lowers out of the way for them.
- **Card actions.** One row of outlined words and gems: each action arrow is one action spent (two when a card raises the cost, as Frozen in Fear does), free ones carry the game's free-ability symbol. By-hand fixes stay a separate row under one name in every details view, "Adjust" ("Anpassen"), never Correct. Location clues read left / printed.
- **Game log** is a page of its own, not a dialog: the full tablet height at the wide width, the whole phone screen, scrolling inside.

**Screens.** App bar on the table, one paper page, the next step pinned at the bottom. Home lies on the table: the app's title (worn capitals under a brass arch, a COMPANION ribbon, tentacles), a tagline and New campaign, One scenario and Load a saved game, then the games with row actions in a ⋮ menu; Settings has the table skin, token set and card style; the collection (owned campaigns) is its own settings page. The loading screen fills the app mark's ring of 36 ticks as start-up steps finish. The app mark (brass ring with zodiac ticks and an eight-point star) becomes the PWA icon.

**Tokens and icons.** Clue, doom, damage, horror and resource tokens and the chaos tokens are our own drawings after the game's tokens (magnifier, tentacle, heart, brain, crate), in two token sets chosen in Settings: *enamel and bronze* (default: dark enamel in a thin bronze rim, damage and horror the printed heart and brain) and *cardboard* (matte, die-cut, hexagon resources). One token shows a count in a small disc instead of stacks; below 32 px a plainer face with a larger glyph takes over. Clues stay teal. Stat and count icons become the token glyphs in one colour; the game symbols stay. Our own icons for actions and tools ([MD.15a](https://github.com/macandy13/arkham-companion/issues/3550)) are even round strokes cast in the bronze of the tentacle ornaments, with a slight relief; on paper a dark, old bronze pressed into the page, as the light one fades there; only an icon whose colour means something keeps it (a destructive menu entry's red, a key's colour, a symbol inside a line of text in the ink around it). A card with a back turns over by a dog-eared page corner in its lower right corner ([MD.15b](https://github.com/macandy13/arkham-companion/issues/3551)), lifted as if to turn a page.
**Card backs.** Each deck is a relief in bronze, silver or vine on dark slate, told apart by its middle: an open eye among tentacles for the encounter deck, a hooded figure for the cultists, a skull behind silver bars for the Spectral deck, a compass in vines for the exploration deck, a star for the heretics and the elder sign for player cards (the Cosmos's empty space).
**Numbers.** What a card has left and what it took never look alike: the bare printed heart or brain with a number, in a ring of a pip per point, is health or sanity left; the heart or brain set in a token, with a count, is damage or horror dealt. A number that something in play changes shows the printed one struck through and beside it the one that counts now, green where the change helps the players and red where it hurts them, with its reasons in words near it wherever there is room (a test names each card and its change).

### Cloud sync ([M8](https://github.com/macandy13/arkham-companion/issues/271))

A second `GameStore` (`CloudStore`) next to `IndexedDbStore`; sync through the append-only event log with optimistic concurrency (`expectedSeq`); login; backend to be decided (Supabase, Firebase or Cloudflare). Already prepared: UUID game IDs, timestamped events, no device-bound IDs.

## Decisions and open questions

**Decided** (with the main reason)

- One device in v1, sync in M8 – a backend adds cost and accounts; one shared tablet covers the main use case.
- Investigator tracking (health, horror, clues, resources) – removes most physical tokens, and enemy rules (prey) need these values.
- Encounter automation starts with display + keywords – keywords are generic and cover most rules; individual card scripts are added where playtests show they pay off.
- Card language configurable – groups want screen text that matches their cards; ArkhamDB offers several languages.
- Campaign mode in v1 – the game is played in campaigns; standalone-only would miss its point.
- Night of the Zealot first, then Chapter Two, Dunwich, Carcosa, The Forgotten Age, Innsmouth and the rest in release order – the first campaign's cards need most of the generic rules, so every later campaign mostly adds data.
- GitHub, possibly public – free CI and hosting; nothing copyrighted is committed, so going public stays possible.
- Connection data from ArkhamDB → ArkhamCards layouts + image extraction → manual editor – no single source has connections, and hand-typing does not scale.
- MIT licence – simple and permissive for a fan project.
- Game management (M2) and play screen (M3) before the first real scenario – UI problems and real-data problems are then never debugged at the same time.

**Open**

1. Network for cloud sessions: allow `arkhamdb.com`, `de.arkhamdb.com` and `raw.githubusercontent.com` in the Claude Code environment so sessions can fetch card data and images (needed from M2 on).
2. Import investigators from an ArkhamDB deck link in the new-game wizard?
