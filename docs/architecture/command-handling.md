# Command handling

[`handle`](../../packages/engine/src/handle.ts) turns one command into the complete list of events it causes; [`apply`](../../packages/engine/src/reducer.ts) (with the map events in `reducer_map.ts` the round, turn and queue events in `reducer_rounds.ts`, and the card and investigator updates they share in `reducer_updates.ts`) folds an event into the state.
All logic lives in `handle`: `apply` never validates, generates IDs or draws random numbers, so replaying a log needs neither card data nor the RNG.

```ts
function handle(ctx: EngineContext, state: GameState, command: Command): Event[];  // throws CommandRejected
function apply(state: GameState, event: Event): GameState;
interface EngineContext { cards: CardDb; scenario?: ScenarioDefinition; }  // code and lookup data, never saved
```

A player's action command first pays what it costs (`actionPayment`, a `SpendActions` with the action's cost and what it pays for, [Triggers and card effects](triggers-and-card-effects.md)); one it can't pay is refused. Inside one call a command then resolves as a queue of steps, depth first:

1. the command's own events,
2. then the forced effects its events trigger (see [Triggers and card effects](triggers-and-card-effects.md)); once an event has ended the scenario nothing triggers any more, though the rest of the chain still resolves (`triggeredSteps`),
3. then its continuations:
   - an agenda's reverse side before the next agenda;
   - a drawn card's revelation before its placement;
   - surge.

A step that raises a decision stops the queue and stores the rest in `GameMeta.queue`; the answer resumes it, whatever older decisions still wait (`QueuedStep.over`).
An action that provokes attacks of opportunity is held until those are answered; it has paid already, so it doesn't pay again when it resumes. A card action pays its own costs (`CardAction.cost`) and records its use before the attacks too (`CommandSpec.paysBeforeAttacks`), and so does a card played from hand its resource cost (`PlayCard.cost`), so only leaving the card to the players waits (`playByHand`); the held step is then `paid`, so only its effects are left and nothing is checked again: they resolve even when the card has left play. A cost paid by card effects (`payWith(takeHorror(1))`, `CommandSpec.costSteps`) can ask something, so the attacks are a step of their own after it (`attacksOfOpportunity`), which holds the action if anybody attacks (`payThenProvoke`).
A refused follow-up refuses the whole command, and so does a trigger loop, so bad card data cannot hang the app or leave half an effect behind.

Every command type has one entry in [`COMMAND_SPECS`](../../packages/engine/src/command_specs.ts): its handler (in a `handle_<area>.ts` file or a rule module) plus its policies:

- fires no triggers,
- allowed while a decision is pending or after the end,
- taken while the pending decision stands at a player window (`byHand`, `inPlayerWindow`; [Decisions](decisions.md)),
- provokes,
- continues.

Once the scenario has ended, only `ManualAdjust` is allowed.
Handlers never import each other; shared queries live with their entity.
All events of one player command share a `commandId`, so [undo](../../packages/engine/src/undo.ts) removes a command with its whole chain.

Every event also has a cause (`ChangeCause`, M1C.2): `handleWithCauses` (and `execute`) return one per event, next to the events rather than in them, so replay never needs them.
The player's command is the cause of its own events and of what follows from them; a card's forced ability is the cause of its effects (`{ kind: 'card', cardId, window }`); a phase step is the cause of what the rules do between turns (`{ kind: 'rule', step }`).
A card's action (`UseCardAction`) is the player's doing. A step passes its cause on to the steps it queues; a step stored for an answer keeps it in the state (`QueuedStep.cause`).
[`changeNotices`](../../packages/engine/src/change_notices.ts) groups the events the players didn't cause into notices of one `NoticeKind` (tokens, chaos bag, board, investigator, enemy, encounter, by hand) and one cause, for the screens to word and filter; the grouping itself (`groupNotices`) is the campaign's too (`campaignNotices`). [`showsNotice`](../../packages/engine/src/reliance.ts) says which kinds the players' level of reliance on the helpers (`Reliance`) shows: `display` every kind, `assist` the chaos bag, investigator, enemy, encounter and by-hand ones (the board shows no bag), `auto` only the by-hand ones. [`noticePlaceOf`](../../packages/engine/src/notice_places.ts) says where on the table each event happened (a card, an investigator, a pile, the chaos bag, the scenario card, between two places), one exhaustive switch like `noticeKindOf`, for the play screen to pin its notes there (MT.1).

```ts
function handleWithCauses(ctx, state, command): { events: Event[]; causes: ChangeCause[] };
function changeNotices(caused: CausedEvents): ChangeNotice[];  // { kind, cause, events }
```

## Extension points

- **A new command:** add it to the `Command` union in [`commands.ts`](../../packages/engine/src/commands.ts), its handler in a `handle_<area>.ts` and its `COMMAND_SPECS` entry. A step the players do with their own cards joins `PlayerCardCommand` instead, which `Command` and the commands of card data (`AbilityCommand`) include, and its spec is `deferToPlayers`. An action command extends `ActionCommand`, gets a case in `basicActionOf` ([`action_costs.ts`](../../packages/engine/src/action_costs.ts)), without which it is never charged, and its spec uses `provokes: asAction`; `UseCardAction` is the exception, as the printed ability decides whether it is an action (`CardAction.free`).
- **A new event:** reuse one if you can; otherwise add it in [`events.ts`](../../packages/engine/src/events.ts) with a non-validating case in `apply`.
- **A new refusal:** add a `RejectionCode` in [`rejection.ts`](../../packages/engine/src/rejection.ts). A handler checks an amount with `requirePositiveAmount` (takes, pays, deals) or `requireTokenDelta` (a by-hand signed change) from there instead of its own `Number.isInteger` test.
