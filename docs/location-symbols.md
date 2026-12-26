# Location symbols

Every location card prints a symbol in its upper left corner, in a colour fixed per symbol, and lists the symbols of the locations it connects to. ArkhamDB's card data has no field for either, so the app enters them by hand with the scenario's cards: the own symbol (`CardStats.symbol`, added in M3.14d) and the symbols it connects to (`CardStats.connectsTo`, M4.2a), read from the card pictures; the engine builds the map's connections from them. This page lists which symbols exist and which campaign needs which, so each one is drawn once, when the first scenario that uses it is built.

## How the list was made

On 2026-10-28 every location picture on ArkhamDB (`https://arkhamdb.com/bundles/cards/<code>.png` and its `b` side) was scanned: 2,177 of the 2,303 location sides had a picture. A script finds the symbol disc in the upper left corner, cuts out its glyph and groups the glyphs by shape and fill colour; the groups were then checked by hand. The per-card list (code, name, pack, front and back symbol) and the scripts are in the project library under `analysis/location_symbols/`, not in the repo, because they are derived from ArkhamDB data.

Front and back are ArkhamDB's sides: for most packs the back is the unrevealed side (all Arkham Woods show a square on the back), but check each pack against the card.

## The symbols

Fifteen glyphs, each always in the same colour. The hex values are the ones the app uses, sampled from Night of the Zealot's pictures, heart and star from Return to the Night of the Zealot's (Bedroom, Bathroom), comma from its Corpse-Ridden Clearing, spade and clover from the Core Set (2026)'s (Your Friend's Room, Sewer Tunnels). The name is the suggested `LocationSymbol` value.

| Symbol         | Glyph       | Colour                | Sides | First needed by                                 | Task            |
| -------------- | ----------- | --------------------- | ----- | ----------------------------------------------- | --------------- |
| `circle`       | circle      | gold `#a78f32`        | 143   | The Gathering                                   | M3.14d ([#448]) |
| `square`       | square      | red `#8f2e2f`         | 163   | The Gathering                                   | M3.14d ([#448]) |
| `triangle`     | triangle    | blue `#3b5775`        | 154   | The Gathering                                   | M3.14d ([#448]) |
| `plus`         | plus        | dark red `#4a2219`    | 105   | The Gathering                                   | M3.14d ([#448]) |
| `diamond`      | diamond     | green `#557f47`       | 138   | The Gathering                                   | M3.14d ([#448]) |
| `tilde`        | squiggle    | brown `#5c4a2e`       | 125   | The Midnight Masks (Your House)                 | [#626]          |
| `moon`         | crescent    | purple-pink `#74404f` | 148   | The Midnight Masks (Easttown)                   | [#626]          |
| `hourglass`    | hourglass   | maroon `#3e1f28`      | 87    | The Midnight Masks (Graveyard)                  | [#626]          |
| `t`            | T           | navy `#1d2129`        | 83    | The Midnight Masks (Northside)                  | [#626]          |
| `double_slash` | two slashes | dark green `#2f3f2c`  | 96    | The Devourer Below (Arkham Woods)               | [#626]          |
| `heart`        | heart       | orange `#ad6335`      | 80    | Core Set (2026) (Miskatonic Quad's connections) | [#638]          |
| `star`         | star        | dark purple `#322331` | 88    | Core Set (2026) (Sewer Tunnels)                 | [#638]          |
| `comma`        | curl        | rust `#764729`        | 36    | Return to the Devourer Below (Arkham Woods)     | [#637]          |
| `spade`        | spade       | pink `#ab629b`        | 15    | Core Set (2026) (Your Friend's Room)            | [#638]          |
| `clover`       | clover      | sage `#82946d`        | 31    | Core Set (2026) (Sewer Tunnels)                 | [#638]          |

Two more cases are not glyphs:

- **Blank disc:** 14 unrevealed sides print an empty disc: the Exhibit Halls of The Miskatonic Museum and the altered paths of Where Doom Awaits ([#640]). The app draws it as a disc in parchment `#e3d8bd` with no glyph (`blank`), so those cards look alike until revealed.
- **No symbol:** 671 sides print none. Most are locations that connect by position instead, like the Essex County Express train cars, In Too Deep's rows, and many locations of the Edge of the Earth, Scarlet Keys, Hemlock Vale and Drowned City boxes. Their tiles draw no disc.

## Symbols per campaign

Once comma is in (Return to the Night of the Zealot) the app draws all fifteen glyphs, so later campaigns only enter their data (recipe step 2 in [tasks/README.md](tasks/README.md#recipe-per-new-scenario)).

| Campaign                  | Location cards | Glyphs beyond the first five                                 | New for the app                             | Sides differ | No symbol |
| ------------------------- | -------------- | ------------------------------------------------------------ | ------------------------------------------- | ------------ | --------- |
| Night of the Zealot       | 24             | tilde, moon, hourglass, t, double_slash                      | those five (built, [#626])                  | 6            | 0         |
| Return to NotZ            | 17             | heart, star, comma, t, moon, tilde                           | comma ([#637]); heart, star built in [#638] | 4            | 0         |
| Core Set (2026)           | 26             | spade, clover, star, heart, hourglass, t, moon, double_slash | spade, clover, star, heart ([#638])         | 5            | 0         |
| Children of Blood         | 42             | t, moon, hourglass, heart, star (from the guide, [#639])     | none                                        | ?            | 2+        |
| The Dunwich Legacy        | 109            | all but spade                                                | blank disc ([#640])                         | 3            | 15        |
| The Path to Carcosa       | 119            | all but spade                                                | none                                        | 0            | 16        |
| The Forgotten Age         | 114            | all but spade, clover                                        | none                                        | 0            | 5         |
| The Innsmouth Conspiracy  | 101            | all but spade                                                | none                                        | 9            | 68        |
| The Circle Undone         | 131            | all but comma                                                | none                                        | 14           | 13        |
| The Dream-Eaters          | 93             | all but spade, clover                                        | none                                        | 10           | 16        |
| The Edge of the Earth     | 74             | all ten                                                      | none                                        | 0            | 42        |
| The Scarlet Keys          | 93             | all but comma, clover                                        | none                                        | 12           | 17        |
| The Feast of Hemlock Vale | 102            | all but t, tilde, comma                                      | none                                        | 0            | 67        |
| The Drowned City          | 93             | all but tilde, hourglass, clover                             | none                                        | 0            | 56        |

"Location cards" counts each campaign's packs including its Return to box; "sides differ" counts cards with a different glyph on each side (a blank disc, no symbol or a missing picture doesn't count) (Arkham Woods, Sewer Tunnels, Enchanted Woods …), which need `unrevealedSymbol` ([#626]); "no symbol" counts fronts without one. Standalone scenarios (Curse of the Rougarou, Carnevale of Horrors, The Labyrinths of Lunacy …) use the same fifteen glyphs.

## Children of Blood, from the campaign guide

ArkhamDB still has no Children of Blood pictures (2026-12-22), so these were read from the "Suggested Location Placement" pages of the official [campaign guide](https://images-cdn.fantasyflightgames.com/filer_public/a8/9c/a89c98b9-9de4-4b6c-8110-80fedbdcdb60/ahc106_campaign_guide-web.pdf) (pp. 9, 15, 24; [#639]). Each page shows the starting locations with their symbol, their connection row and arrows between connected locations; the arrows match the symbols on every page. The guide shows one version of each location, mostly its unrevealed side (traits and flavour text, no shroud), so two assumptions carry the rest until a picture confirms them: the revealed side prints the same symbols, and the other version of a location (River of Blood's Dusk cards, New Horizons' Night cards, placed in the same cell by the ArkhamCards layouts) prints the same symbols as the pictured one.

| Scenario       | Location (codes)                         | Symbol      | Connects to                                     |
| -------------- | ---------------------------------------- | ----------- | ----------------------------------------------- |
| River of Blood | Waterfront Warehouse (13020, Dusk 13021) | `heart`     | triangle, square                                |
| River of Blood | Garrison Street (13010, Dusk 13011)      | `square`    | circle, triangle, heart                         |
| River of Blood | Water Street (13008, Dusk 13009)         | `triangle`  | circle, square, heart                           |
| River of Blood | Erwin Bridge (13016, Dusk 13017)         | `circle`    | triangle, square, t, moon                       |
| River of Blood | River Docks (13012, Dusk 13013)          | `t`         | circle, moon, hourglass                         |
| River of Blood | Main Street (13014, Dusk 13015)          | `moon`      | circle, t, hourglass                            |
| River of Blood | Back Alley (13022, Dusk 13023)           | `hourglass` | t, moon                                         |
| River of Blood | Unvisited Isle (13018, Dusk 13019)       | none        | none (its own text and River Docks' connect it) |
| New Horizons   | Factory Floor, West (13039, Night 13044) | `star`      | triangle, t, square                             |
| New Horizons   | Factory Floor, East (13040, Night 13045) | `triangle`  | star, t, moon                                   |
| New Horizons   | Manager's Office (13041, Night 13046)    | `square`    | t, star                                         |
| New Horizons   | Loading Dock (13042, Night 13047)        | `t`         | square, star, triangle, moon                    |
| New Horizons   | Storage (13043, Night 13048)             | `moon`      | t, triangle, hourglass                          |
| Blood Money    | Foyer (13076, Boring Party side)         | `circle`    | square, t                                       |
| Blood Money    | Office (13081)                           | `hourglass` | t                                               |
| Blood Money    | Study (13078)                            | `t`         | circle, square, triangle, hourglass             |
| Blood Money    | Dining Hall (13077)                      | `square`    | circle, t, triangle, diamond                    |
| Blood Money    | Kitchen (13080)                          | `diamond`   | square                                          |

Not pictured, because they start set aside: New Horizons' caves (Cavern Entrance 13049/13050, Descending Tunnel / Zburamoarte's Lair 13051, the Side Chambers 13052–13057) and Blood Money's Master Bedroom (13079) and Balcony (13082). What the cards say instead: Storage connects to an hourglass, which no starting location has, and the first act puts Cavern Entrance into play next; the Side Chambers are entered from Cavern Entrance; Study and Dining Hall connect to a triangle that no starting location has (Master Bedroom, entered from a connecting location). When the scenarios are built (MC3.6, MC3.7) they enter these as the most likely reading and say so in their doc comments (New Horizons: Cavern Entrance `hourglass` connecting to moon, diamond and circle; the Side Chambers `diamond` and the Descending Tunnel `circle`, each connecting to hourglass; Blood Money: Master Bedroom `triangle` connecting to t and square, the Balcony without symbols); until a picture shows the card, a wrong guess is fixed at the table with the board edits (`AddConnection`, `RemoveConnection`).

## Known gaps in the scan

- 126 sides had no picture on ArkhamDB, most of them Children of Blood (84, still none on 2026-12-22; read from the campaign guide instead, see above), The Feast of Hemlock Vale (18, so its no-symbol count may be off) and the second sides of the Core Set (2026) Arkham locations (12145–12156); rescan them when ArkhamDB has them.
- The Return to Dunwich Exhibit Halls (51021, 51022) read as having no unrevealed symbol, while the originals show a blank disc; check the pictures ([#640]).

[#448]: https://github.com/macandy13/arkham-companion/issues/448
[#626]: https://github.com/macandy13/arkham-companion/issues/626
[#637]: https://github.com/macandy13/arkham-companion/issues/637
[#638]: https://github.com/macandy13/arkham-companion/issues/638
[#639]: https://github.com/macandy13/arkham-companion/issues/639
[#640]: https://github.com/macandy13/arkham-companion/issues/640
