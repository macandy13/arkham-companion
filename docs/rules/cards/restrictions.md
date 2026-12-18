# Restrictions ("cannot")

Card rulings for [Card abilities and modifiers](../card-abilities-and-modifiers.md).
"Cannot" is absolute: no ability or effect overrides it ([Cannot](https://arkhamdb.com/rules#Cannot)).
Each ruling below says what the card refuses, whom it binds and what still happens.

- The Parlor's unrevealed side ("You cannot move into the Parlor") refuses every move there, the move action and a card effect alike, until act 2 reveals it.
  Test: [`packages/engine/src/restrictions.test.ts › a location nobody may move into while it is unrevealed (the Parlor) › rejects $move into it while unrevealed`](../../../packages/engine/src/restrictions.test.ts#L50)
  Test: [`packages/engine/src/restrictions.test.ts › a location nobody may move into while it is unrevealed (the Parlor) › lets alice in once it is revealed`](../../../packages/engine/src/restrictions.test.ts#L63)
- Locked Door ("The attached location cannot be investigated") refuses every investigation there while it is attached, the action or a card ability that investigates.
  Test: [`packages/engine/src/restrictions.test.ts › a treachery whose attached location cannot be investigated (Locked Door) › rejects investigating the hall while the door is attached to it`](../../../packages/engine/src/restrictions.test.ts#L93)
  Test: [`packages/engine/src/restrictions.test.ts › a treachery whose attached location cannot be investigated (Locked Door) › lets alice investigate the hall while the door is set aside`](../../../packages/engine/src/restrictions.test.ts#L106)
  - Clues there can still be discovered by an ability that doesn't investigate (RR "Clues").
- The Masked Hunter ("While you are engaged with The Masked Hunter, you cannot discover or spend clues") binds only the investigator engaged with it.
  Test: [`packages/engine/src/restrictions.test.ts › an enemy whose engaged investigator cannot discover or spend clues (The Masked Hunter) › rejects alice discovering a clue while the hunter is engaged with her`](../../../packages/engine/src/restrictions.test.ts#L143)
  - Their investigation can still succeed but discovers nothing.
    Test: [`packages/engine/src/restrictions.test.ts › an enemy whose engaged investigator cannot discover or spend clues (The Masked Hunter) › lets alice’s passed investigation end with $clues clues while the hunter is $hunter`](../../../packages/engine/src/restrictions.test.ts#L165)
  - A card effect's "discover N clues" discovers none for them either ("cannot" is absolute, RR "Cannot").
    Test: [`packages/engine/src/investigator_effects.test.ts › card effects that discover clues › discovers nothing for an investigator an engaged enemy forbids to discover clues`](../../../packages/engine/src/investigator_effects.test.ts#L184)
  - Their clues can't pay a cost, the act's group spend included, while the others' still can.
    Test: [`packages/engine/src/restrictions.test.ts › an enemy whose engaged investigator cannot discover or spend clues (The Masked Hunter) › counts only bob’s 2 clues toward the act while the hunter is engaged with alice`](../../../packages/engine/src/restrictions.test.ts#L180)
    Test: [`packages/engine/src/restrictions.test.ts › an enemy whose engaged investigator cannot discover or spend clues (The Masked Hunter) › rejects alice paying for the act while the hunter is engaged with her`](../../../packages/engine/src/restrictions.test.ts#L188)
    Test: [`packages/engine/src/restrictions.test.ts › an enemy whose engaged investigator cannot discover or spend clues (The Masked Hunter) › neither offers nor accepts alice an action that costs her own clue`](../../../packages/engine/src/restrictions.test.ts#L235)
  - Placing their clues by an effect (False Lead's "place 1 of your clues on your location") is not spending, so it still happens (our reading: the Rules Reference spends clues only to pay costs).
- Dissonant Voices ("You cannot play assets or events") stops its investigator from playing any card, since only assets and events are played, fast ones and asset or event weaknesses included (skills are committed to tests, RR "Play", "Weakness").
  Test: [`packages/engine/src/restrictions.test.ts › a treachery whose investigator cannot play assets or events (Dissonant Voices) › rejects alice playing a card, and leaves bob’s play to the players`](../../../packages/engine/src/restrictions.test.ts#L270)
  - Committing skills is still allowed, and so is a card an effect puts into play, which isn't played.
- The Return to Guest Hall ("Investigators in this location cannot take draw actions") forbids the basic draw action to each investigator in it; a card effect that draws still draws, as it is no draw action, while a free draw action is still one (RR "Cannot", "Actions").
  Test: [`packages/engine/src/restrictions.test.ts › a location whose investigators cannot take draw actions (the Guest Hall) › rejects alice’s draw action and lets bob spend an action on his`](../../../packages/engine/src/restrictions.test.ts#L327)
  Test: [`packages/engine/src/restrictions.test.ts › a location whose investigators cannot take draw actions (the Guest Hall) › rejects alice’s free draw action too, as it is still a draw action`](../../../packages/engine/src/restrictions.test.ts#L351)
  Test: [`packages/engine/src/restrictions.test.ts › a location whose investigators cannot take draw actions (the Guest Hall) › shows the draw action forbidden on alice only`](../../../packages/engine/src/restrictions.test.ts#L373)
  Test: [`packages/engine/src/restrictions.test.ts › a location whose investigators cannot take draw actions (the Guest Hall) › leaves a card effect’s draw for alice to the players`](../../../packages/engine/src/restrictions.test.ts#L364)
  Test: [`packages/scenarios/src/return_to_the_gathering/return_to_the_gathering.test.ts › Return to the Gathering location and enemy abilities › forbids tank the draw action in the Guest Hall, not seeker elsewhere`](../../../packages/scenarios/src/return_to_the_gathering/return_to_the_gathering.test.ts#L336)
- Narôgath ("While Narôgath is ready, each investigator at its location or a connecting location cannot Parley") forbids every action with the Parley designator, such as Jeremiah Pierce's, to each investigator at its location or one connected to it; an engaged Narôgath is at its investigator's location (RR "Engaged"), and once exhausted, by an evasion for example, it forbids nothing until it readies.
  Test: [`packages/engine/src/restrictions.test.ts › an enemy that forbids Parley at and next to its location while ready (Narôgath) › offers alice $offered $where`](../../../packages/engine/src/restrictions.test.ts#L420)
  Test: [`packages/engine/src/restrictions.test.ts › an enemy that forbids Parley at and next to its location while ready (Narôgath) › rejects alice’s Parley next to the brute`](../../../packages/engine/src/restrictions.test.ts#L428)
  Test: [`packages/engine/src/restrictions.test.ts › an enemy that forbids Parley at and next to its location while ready (Narôgath) › lets alice Parley once the brute is exhausted`](../../../packages/engine/src/restrictions.test.ts#L441)
  Test: [`packages/scenarios/src/return_to_the_midnight_masks/cards.test.ts › Narôgath › keeps alice from parleying with Jeremiah Pierce $where`](../../../packages/scenarios/src/return_to_the_midnight_masks/cards.test.ts#L175)
  Test: [`packages/scenarios/src/return_to_the_midnight_masks/cards.test.ts › Narôgath › lets alice parley with Jeremiah Pierce two locations away from Narôgath`](../../../packages/scenarios/src/return_to_the_midnight_masks/cards.test.ts#L187)
  Test: [`packages/scenarios/src/return_to_the_midnight_masks/cards.test.ts › Narôgath › lets alice parley once she has evaded Narôgath and it is exhausted`](../../../packages/scenarios/src/return_to_the_midnight_masks/cards.test.ts#L196)
- Languor ("After your turn begins: Discard the top card of your deck. If it is a weakness, draw it. Otherwise, you cannot play or commit cards of that type (asset, event, or skill) this round") asks its holder, as each of their turns begins, what they discarded:
  - A weakness they draw, and nothing is forbidden.
    Test: [`packages/scenarios/src/queen_of_ash/cards.test.ts › Queen of Ash card abilities › Languor › asks alice what she discarded as her turn begins; a $answer forbids her $forbids this round`](../../../packages/scenarios/src/queen_of_ash/cards.test.ts#L722)
  - Otherwise, until the round ends (after the upkeep phase, RR "Round"), they cannot play cards of that type or commit them to a skill test: an asset or event is neither played nor committed for its icons, a skill is not committed.
    Test: [`packages/engine/src/lasting_restrictions.test.ts › RestrictInvestigator › shows alice what she cannot do this round: $name`](../../../packages/engine/src/lasting_restrictions.test.ts#L59)
    Test: [`packages/engine/src/lasting_restrictions.test.ts › RestrictInvestigator › lifts the restriction as the round ends`](../../../packages/engine/src/lasting_restrictions.test.ts#L69)
  - The app keeps the card type in the game log; it cannot refuse the play or the commit, since it sees no player cards.
  - Limit 1 per investigator: a second copy drawn by its holder stays where it is and is discarded (RR "Limits and Maximums", FAQ v2.5 §2.3).
    Test: [`packages/engine/src/encounter.test.ts › DrawCard › a treachery in the threat area, limit 1 per investigator › is discarded while the drawer already has a copy in their threat area`](../../../packages/engine/src/encounter.test.ts#L186)
- Barricade ("Non-Elite enemies cannot move into attached location") keeps every non-Elite enemy out of its location ([Barricade FAQ](https://arkhamdb.com/card/01038)):
  Test: [`packages/engine/src/player_cards.test.ts › a location closed to enemies (Barricade) › $name`](../../../packages/engine/src/player_cards.test.ts#L198)
  - A hunter whose step on its shortest route would go there stays; distance still counts through the location, and with another equally short step open it takes that one (RR "Hunter"; the other step is our reading).
    Test: [`packages/engine/src/player_cards.test.ts › a location closed to enemies (Barricade) › sends a hunter along the other equally short way, round the hall`](../../../packages/engine/src/player_cards.test.ts#L206)
    Test: [`packages/engine/src/player_cards.test.ts › a location closed to enemies (Barricade) › lets the hunter in again once Barricade is discarded`](../../../packages/engine/src/player_cards.test.ts#L266)
  - A card effect that moves an enemy there, or one location towards somewhere through it, leaves it where it is (our reading, by analogy with RR "Hunter").
    Test: [`packages/engine/src/player_cards.test.ts › a location closed to enemies (Barricade) › keeps a card effect from $name`](../../../packages/engine/src/player_cards.test.ts#L290)
  - An enemy may still spawn there: spawning is not moving in (FAQ).
  - An investigator who moves in leaves an engaged non-Elite enemy behind, disengaged at the location they left, after its attack of opportunity (FAQ).
    Test: [`packages/engine/src/player_cards.test.ts › a location closed to enemies (Barricade) › when Alice moves in from the study, engaged with the ghoul › $name`](../../../packages/engine/src/player_cards.test.ts#L311)
    Test: [`packages/engine/src/player_cards.test.ts › a location closed to enemies (Barricade) › when Alice moves in from the study, engaged with the ghoul › has the ghoul left behind engage Bob, still at the study`](../../../packages/engine/src/player_cards.test.ts#L319)
    - When the location they leave is removed from play (`RemoveLocation`), a non-Elite enemy can stay neither there nor move in, so it is discarded (our ruling; see "Being at no location" in spawn-and-engagement); an Elite one comes along engaged.
      Test: [`packages/engine/src/board.test.ts › RemoveLocation › into a hall a card keeps enemies out of, as Barricade does › moves alice to the hall and discards the rat engaged with her, as it has nowhere to go`](../../../packages/engine/src/board.test.ts#L428)
      Test: [`packages/engine/src/board.test.ts › RemoveLocation › into a hall a card keeps enemies out of, as Barricade does › moves alice to the hall with the elite_rat engaged with her, as it keeps out only non-Elite enemies`](../../../packages/engine/src/board.test.ts#L470)
  - It is discarded when any investigator leaves the location (its Forced text), and with the location if it leaves play (RR "Attach To").
    Test: [`packages/engine/src/player_cards.test.ts › AttachPlayerCard › leaves play with its host`](../../../packages/engine/src/player_cards.test.ts#L133)
- Handcuffs ("If the attached enemy is non-Elite, it cannot ready and doom cannot be placed on it") keeps a non-Elite enemy exhausted through the upkeep phase and any card effect that readies it, and no doom goes on it; an Elite enemy is not held ([Handcuffs FAQ](https://arkhamdb.com/card/04265)):
  Test: [`packages/engine/src/enemy_attachments.test.ts › Handcuffs on an exhausted enemy at the hall › $name`](../../../packages/engine/src/enemy_attachments.test.ts#L68)
  Test: [`packages/engine/src/enemy_attachments.test.ts › Handcuffs on an exhausted enemy at the hall › keeps doom off it`](../../../packages/engine/src/enemy_attachments.test.ts#L79)
  - Flipping clues to their doom side is not placing doom.
  - Effects that don't ready the enemy still work on it: Dance of the Yellow King still moves it, engages it and has it attack.
- A Gathering and A Ritual ("Each enemy at a location with a copy of Fire! attached cannot be damaged") deal no damage to an enemy at a burning location while either is the current agenda:
  Test: [`packages/engine/src/enemy_damage_restrictions.test.ts › an enemy that cannot be damaged at a location with Fire! attached › deals the ghoul $where $damage damage`](../../../packages/engine/src/enemy_damage_restrictions.test.ts#L55)
  - A fight against it can still be made and still succeeds or fails; a hit deals nothing, and so does Fire!'s own damage as the investigation phase ends, or any effect that damages each enemy.
  - It counts only where the enemy is when the damage would be dealt: once the Fire! is discarded, or the enemy moves away, it takes damage again.
    Test: [`packages/engine/src/enemy_damage_restrictions.test.ts › an enemy that cannot be damaged at a location with Fire! attached › damages the ghoul in the hall again once the agenda has left play`](../../../packages/engine/src/enemy_damage_restrictions.test.ts#L83)
  - "After you successfully attack" reactions still trigger, since success is decided before the damage (FAQ v2.5 §1.7); "after damage is dealt" ones don't, as none was dealt ([Dealing Damage/Horror](https://arkhamdb.com/rules#Dealing_Damage_Horror)).
  - Damage moved onto such an enemy doesn't land either and stays where it was: our reading of "cannot be damaged" as no damage on it at all (no ruling says whether moving is damaging; no Core Set (2026) card does it).
    Test: [`packages/engine/src/enemy_damage_restrictions.test.ts › an enemy that cannot be damaged at a location with Fire! attached › keeps damage moved off a wounded rat off the ghoul in the burning hall, leaving it on the rat`](../../../packages/engine/src/enemy_damage_restrictions.test.ts#L63)
- Elokoss ("cannot move, and cannot make attacks of opportunity") stays where she spawned:
  - No card effect moves her, forced or not, and she takes no hunter step or elusive retreat: "cannot" is absolute ([Cannot](https://arkhamdb.com/rules#Cannot)), and a hunter whose move a card ability blocks does not move ([Hunter](https://arkhamdb.com/rules#Hunter)).
    Test: [`packages/engine/src/enemy_move_restrictions.test.ts › an enemy that cannot move › stays in the hall after $name`](../../../packages/engine/src/enemy_move_restrictions.test.ts#L57)
  - She is massive, so she never moves with an investigator anyway; an ordinary enemy that cannot move and is engaged with a moving investigator stays behind and disengages, as Barricade's FAQ rules for an enemy that cannot enter (unverified for this wording).
  - An action of an investigator at her location provokes no attack of opportunity from her; she still attacks in the enemy phase and retaliates (RR "Massive", "Retaliate").
    Test: [`packages/engine/src/enemy_move_restrictions.test.ts › an enemy that cannot make attacks of opportunity › when alice, engaged with it, takes the resource action, $name`](../../../packages/engine/src/enemy_move_restrictions.test.ts#L89)
    Test: [`packages/engine/src/enemy_move_restrictions.test.ts › an enemy that cannot make attacks of opportunity, attacking otherwise › still attacks alice in the enemy phase`](../../../packages/engine/src/enemy_move_restrictions.test.ts#L119)
    Test: [`packages/engine/src/enemy_move_restrictions.test.ts › an enemy that cannot make attacks of opportunity, attacking otherwise › still retaliates when alice fails to hit it`](../../../packages/engine/src/enemy_move_restrictions.test.ts#L127)
- Corpse-Ridden Clearing ("Each enemy at this location cannot take more than 1 damage from each attack performed against it") caps the damage of a fight against an enemy there at 1: the hit deals 1 whatever the weapon, and the players can't add more.
  Test: [`packages/engine/src/enemy_damage_restrictions.test.ts › an enemy that cannot take more than 1 damage from each attack › deals the ghoul $where $damage damage from a 2-damage attack`](../../../packages/engine/src/enemy_damage_restrictions.test.ts#L117)
  Test: [`packages/engine/src/enemy_damage_restrictions.test.ts › an enemy that cannot take more than 1 damage from each attack › rejects the players adding damage to the attack in the clearing`](../../../packages/engine/src/enemy_damage_restrictions.test.ts#L131)
  Test: [`packages/scenarios/src/return_to_the_devourer_below/cards.test.ts › Arkham Woods (Corpse-Ridden Clearing) › rejects the players dealing 2 damage with alice’s hit on a ghoul there`](../../../packages/scenarios/src/return_to_the_devourer_below/cards.test.ts#L33)
  - Damage a card effect deals to an enemy there is no attack and is not capped.
    Test: [`packages/engine/src/enemy_damage_restrictions.test.ts › an enemy that cannot take more than 1 damage from each attack › deals the ghoul in the clearing all 2 damage of a card effect, which is no attack`](../../../packages/engine/src/enemy_damage_restrictions.test.ts#L137)
  - A failed fight's damage to another investigator engaged with the enemy is not the enemy's to take, so it is not capped either.
- Hiding Spot ("Each non-Elite enemy at attached location gains aloof") makes each non-Elite enemy at its location aloof ([Hiding Spot FAQ](https://arkhamdb.com/card/03038), RR "Aloof", "Gains"):
  Test: [`packages/engine/src/enemy_attachments.test.ts › Hiding Spot at the hall, where Alice is › $name`](../../../packages/engine/src/enemy_attachments.test.ts#L116)
  - It does not engage when it readies, spawns there or an investigator enters, and while unengaged it cannot be attacked.
    Test: [`packages/engine/src/enemy_attachments.test.ts › Hiding Spot at the hall, where Alice is › keeps Alice from fighting the evaded, unengaged enemy`](../../../packages/engine/src/enemy_attachments.test.ts#L127)
  - An enemy already engaged stays engaged: aloof only stops engaging.
  - Once Hiding Spot leaves play, a ready enemy at the location engages an investigator there (RR "Enemy Engagement").
    Test: [`packages/engine/src/enemy_attachments.test.ts › Hiding Spot at the hall, where Alice is › has a ready enemy engage Alice once Hiding Spot is discarded`](../../../packages/engine/src/enemy_attachments.test.ts#L148)
  - Its Forced discard ("at the end of the enemy phase, if a ready enemy is at attached location") is left to the players.
