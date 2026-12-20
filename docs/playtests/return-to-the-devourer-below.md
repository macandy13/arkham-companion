# Playtest: Return to The Devourer Below

A checklist for playing _Return to The Devourer Below_ at the table with the app, from setup to the campaign's end.
The app runs the scenario side; the players play their own cards and tell the app what they did.
Everything in [The Devourer Below's checklist](the-devourer-below.md) holds too, except where the new cards below replace it. The play tester's run of the whole Return to campaign ([`campaign_run.test.ts`](../../packages/play_tester/src/campaign_run.test.ts)) ends with this scenario in every unit test run.

## Before the game

- Continue _Return to the Night of the Zealot_ after _Return to The Midnight Masks_, or start a standalone game.
- Set up the physical table as the app shows it: 4 of the 10 Arkham Woods (the core 6 and the Return to 4) at random around the Main Path, and the Vault of Earthly Demise set aside with the Ritual Site.

## What to check, in game order

**Setup**

- [ ] The Woods connect by their printed symbols, the Return to ones too (Great Willow with Lakeside, Corpse-Ridden Clearing with Wooden Bridge).
- [ ] The Vault of Earthly Demise is attached to the set-aside Umôrdhoth. When Umôrdhoth enters play it gets 1 resource for each act left in the act deck (the current one counts), and Umôrdhoth gets +X fight and +X health per investigator for its X resources.

**Locations and encounter cards**

- [ ] Arkham Woods (Great Willow): after an investigator there succeeds at a test on a treachery, that treachery gains surge, once per round for the group.
- [ ] Arkham Woods (Corpse-Ridden Clearing): enemies there take at most 1 damage from each attack.
- [ ] Arkham Woods (Lakeside) and (Wooden Bridge): the app's chaos bag draws one more token, and resolves it, for an investigation at the Lakeside or an evasion at the Wooden Bridge.
- [ ] Umôrdhoth's Hunger: each investigator discards 1 random card by hand and is asked whether their hand is now empty (then they are killed); each enemy in play heals 1 damage.

## Left to the players

- Arkham Woods (Lakeside) and (Wooden Bridge): the extra chaos token while investigating or evading there, when the tokens come from a real bag.
- Everything The Devourer Below's checklist leaves to the players.

## Reporting a problem

Note the round, the phase and what the app showed against what the rules say, and open an issue under [MC1.13 (#587)](https://github.com/macandy13/arkham-companion/issues/587).
