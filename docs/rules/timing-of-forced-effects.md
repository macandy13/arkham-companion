# Timing of forced effects

[Forced abilities](https://arkhamdb.com/rules#Forced_Abilities), [At](https://arkhamdb.com/rules#At), [Effects](https://arkhamdb.com/rules#Effects), [FAQ v2.5](https://images-cdn.fantasyflightgames.com/filer_public/c1/d0/c1d0fab6-7fa6-4ce2-af6a-16416381a19b/ahc_faq_v25_february_2026-web.pdf) §1.4 (nested sequences).

- Each triggering condition runs "when" → the condition resolves → "after".
  - A forced "When…" starts before the condition takes effect; a forced "After…" starts once its effect has fully resolved.
  - "At …" and "If …" abilities (also "at the end of the turn/round") resolve between the two. The app keeps "when the round ends" and "at the end of the round" apart; each looks at the table as it is when its moment comes.
    Test: [`packages/engine/src/triggers.test.ts › trigger bus › “when the round ends” on the storm and “at the end of the round” on the clock › discards the storm before the clock, which was in play first, looks for one`](../../packages/engine/src/triggers.test.ts#L668)
- Every part of an effect resolves before the "after" triggers it causes. So an engine command that is one effect may run its "after" abilities once all its events are done.
- Forced abilities on a timing point resolve before reactions to it. The engine asks a reaction only after the forced effects of the whole command that triggered it, which the players see as one timing point.
  Test: [`packages/engine/src/triggers.test.ts › a reaction the investigator may use or pass › resolves a forced ability on the same discovery before it asks about the reaction`](../../packages/engine/src/triggers.test.ts#L5014)
- A forced ability that causes a new trigger opens a nested sequence. It finishes, choices included, before the sequence it interrupted goes on (last in, first out).
  - A forced ability's question asked again while the same question is still open is asked once the open one is answered, so neither resolution is lost (each forced ability must resolve).
    Test: [`packages/engine/src/decisions.test.ts › decisions raised by card abilities › asks a decision an ability raises again once its open copy is answered`](../../packages/engine/src/decisions.test.ts#L720)
- Once an ability starts, as much of it as possible resolves, in order, before the next one starts ([Triggered Abilities](https://arkhamdb.com/rules#Triggered_Abilities)).
  Test: [`packages/engine/src/timing.test.ts › a forced effect that asks two questions › asks the second question only once the first is answered`](../../packages/engine/src/timing.test.ts#L274)
  - A choice that is part of an effect is part of that effect, so it comes before "after" triggers on it.
  - The one exception is a skill test: "after you succeed/fail" triggers in step 6, before the results (FAQ v2.5 §1.7).
    Test: [`packages/engine/src/triggers.test.ts › trigger bus › abilities after a basic action's test › fires for the investigated location and its attachment, before the clue`](../../packages/engine/src/triggers.test.ts#L1005)
  - When only one option of a card's choice applies and nothing is asked, its effects resolve in order too: a later pick is made from what the earlier effects left.
    Test: [`packages/engine/src/triggers.test.ts › a choice whose options are offered only while their condition holds › resolves the effects of the one option left in turn: the second relic is picked from what the first left set aside`](../../packages/engine/src/triggers.test.ts#L4274)
- A [Revelation](https://arkhamdb.com/rules#Revelation_Abilities) starts as the card is drawn: before an enemy spawns and before a treachery is placed or discarded.
  Test: [`packages/engine/src/encounter.test.ts › revelation before the drawn card is placed › resolves the revelation of $drawn.code before placing it`](../../packages/engine/src/encounter.test.ts#L1492)
  Test: [`packages/engine/src/encounter.test.ts › revelation before the drawn card is placed › keeps the card in the resolving zone while its revelation resolves`](../../packages/engine/src/encounter.test.ts#L1503)
- "When … enters play" fires when the card comes from out of play (set aside, a deck) into play, such as a set-aside enemy spawning, and not for a move within play; a card attached to it enters play with it and hears it too (Vault of Earthly Demise on Umôrdhoth; our reading, after RR [Keys](https://arkhamdb.com/rules#Keys) "enter play attached to their bearer" and the 50032a setup text). "For each act remaining in the act deck" counts the current act, the top of that deck, too.
  Test: [`packages/engine/src/triggers.test.ts › abilities of a card attached to a set-aside enemy, when the enemy enters play › places 1 resource on the vault for each of the 2 acts when the devourer spawns`](../../packages/engine/src/triggers.test.ts#L6425)
  Test: [`packages/engine/src/triggers.test.ts › abilities of a card attached to a set-aside enemy, when the enemy enters play › places nothing when the devourer, already in play, moves to the cellar`](../../packages/engine/src/triggers.test.ts#L6433)
  Test: [`packages/scenarios/src/return_to_the_devourer_below/return_to_the_devourer_below.test.ts › the Vault of Earthly Demise › gets 1 resource for each of the 3 acts as Umôrdhoth enters play, giving him +3 fight and +3 health`](../../packages/scenarios/src/return_to_the_devourer_below/return_to_the_devourer_below.test.ts#L122)
- "Forced – When you move out of this location: Test [intellect] (3). If you fail, cancel the effects of the move" (Arkham Woods, Twisting Paths) asks its test as the investigator would leave, after the move action's cost and any attack of opportunity; a fail leaves them where they are, the action still spent. It asks of a card effect's move too ([FAQ 01151](https://arkhamdb.com/card/01151)), but not of moving in.
  Test: [`packages/engine/src/leave_test.test.ts › a test to move out of a location › asks alice for an intellect (3) test about the woods as she moves to the path`](../../packages/engine/src/leave_test.test.ts#L36)
  Test: [`packages/engine/src/leave_test.test.ts › a test to move out of a location › asks the test only after the ghoul engaged with alice makes its attack of opportunity`](../../packages/engine/src/leave_test.test.ts#L92)
  Test: [`packages/engine/src/leave_test.test.ts › a test to move out of a location › leaves alice at the $at after a $result, her move action spent either way`](../../packages/engine/src/leave_test.test.ts#L55)
  Test: [`packages/engine/src/leave_test.test.ts › a test to move out of a location › asks for the test when a card effect moves her out too (FAQ 01151)`](../../packages/engine/src/leave_test.test.ts#L67)
  Test: [`packages/engine/src/leave_test.test.ts › a test to move out of a location › asks nothing of alice moving into the woods`](../../packages/engine/src/leave_test.test.ts#L76)
  - Swapping places with an enemy (Ethereal Slip) isn't a move for card effects ([Switch and Swap](https://arkhamdb.com/rules#Switch_and_Swap_Abilities), FAQ 2.26), so it asks no test.
    Test: [`packages/engine/src/leave_test.test.ts › a test to move out of a location › asks nothing as alice swaps places with the ghoul on the path, a swap being no move`](../../packages/engine/src/leave_test.test.ts#L111)
  - While the location's text box is blank ([Blank](https://arkhamdb.com/rules#Blank)), moving out asks no test.
    Test: [`packages/engine/src/leave_test.test.ts › a test to move out of a location › asks nothing as alice moves out of the woods while their text box is blank`](../../packages/engine/src/leave_test.test.ts#L128)
- Forced abilities that resolve at the same time are ordered by the lead investigator (see [Precedence](precedence.md)).
