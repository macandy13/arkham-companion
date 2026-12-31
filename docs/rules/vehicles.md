# Vehicles

Devil Reef and Horror in High Gear (The Innsmouth Conspiracy), from their Campaign Guide setup ("Vehicles"): "An asset with the vehicle keyword represents a vehicle that the investigators may enter or leave."

- "As a [fast] ability, an investigator may enter or leave a vehicle at their location." "An investigator who is in a vehicle is also at that vehicle's location."
  Test: [`packages/engine/src/vehicles.test.ts › getting into and out of a vehicle › shows Alice in the Fishing Vessel once she gets in`](../../packages/engine/src/vehicles.test.ts#L80)
  Test: [`packages/engine/src/vehicles.test.ts › vehicles an investigator cannot get into › refuses Alice the Fishing Vessel at the Dock once she stands at the Salt Marshes`](../../packages/engine/src/vehicles.test.ts#L164)
  Test: [`packages/engine/src/vehicles.test.ts › vehicles an investigator cannot get into › refuses Alice a crate at the Dock, which is no vehicle`](../../packages/engine/src/vehicles.test.ts#L195)
  Test: [`packages/engine/src/vehicles.test.ts › vehicles an investigator cannot get into › refuses Alice the Fishing Vessel she is in already`](../../packages/engine/src/vehicles.test.ts#L186)
  Test: [`packages/engine/src/vehicles.test.ts › getting into and out of a vehicle › refuses Bob, in no vehicle, the ability to get out of one`](../../packages/engine/src/vehicles.test.ts#L156)
  Test: [`packages/engine/src/vehicles.test.ts › getting into and out of a vehicle › lists the Fishing Vessel at the Dock with Alice in it and Bob, who stayed out, not`](../../packages/engine/src/vehicles.test.ts#L88)
- Being a [fast] ability, any investigator at the location may use it on anyone's turn, without spending an action and without provoking attacks of opportunity (RR "Fast").
  Test: [`packages/engine/src/vehicles.test.ts › getting into and out of a vehicle › lets Alice, engaged with a ready Deep One, get in without spending an action or provoking its attack`](../../packages/engine/src/vehicles.test.ts#L98)
  Test: [`packages/engine/src/vehicles.test.ts › getting into and out of a vehicle › refuses Alice to get out in the round she got in, while Bob still gets in`](../../packages/engine/src/vehicles.test.ts#L108)
- "Each investigator may perform this ability only once each round": entering and leaving count together, for each investigator on their own.
  Test: [`packages/engine/src/vehicles.test.ts › getting into and out of a vehicle › refuses Alice to get out in the round she got in, while Bob still gets in`](../../packages/engine/src/vehicles.test.ts#L108)
  Test: [`packages/engine/src/vehicles.test.ts › getting into and out of a vehicle › lets Alice get out in round 2 after getting in in round 1`](../../packages/engine/src/vehicles.test.ts#L118)
- A card effect that puts an investigator into a vehicle ("Each investigator begins play in the Fishing Vessel") or takes them out ("If you are in a vehicle, leave it", Dragged Under) is no use of the ability; taking out one who is in no vehicle does nothing.
  Test: [`packages/engine/src/vehicles.test.ts › getting into and out of a vehicle › lets Alice still get out by her ability after a card effect put her in`](../../packages/engine/src/vehicles.test.ts#L135)
  Test: [`packages/engine/src/vehicles.test.ts › getting into and out of a vehicle › takes Alice out of her vehicle by a card effect, and does nothing to Bob who is in none`](../../packages/engine/src/vehicles.test.ts#L144)
  Test: [`packages/engine/src/vehicles.test.ts › effects on the investigators in a vehicle or in none › puts Bob, the other investigator, in the Fishing Vessel by a card effect Alice set off`](../../packages/engine/src/vehicles.test.ts#L345)
- "Limit N investigators in this vehicle" (Horror in High Gear's cars) refuses one more.
  Test: [`packages/engine/src/vehicles.test.ts › vehicles an investigator cannot get into › refuses Bob a rowboat for 1 investigator while Alice sits in it`](../../packages/engine/src/vehicles.test.ts#L173)
- "You cannot enter vehicles" (Dragged Under, Hunting Deep One) refuses every way in, a card effect's too.
  Test: [`packages/engine/src/vehicles.test.ts › vehicles an investigator cannot get into › refuses Alice the Fishing Vessel, even by a card effect, while Dragged Under says she cannot enter vehicles`](../../packages/engine/src/vehicles.test.ts#L201)
- "As a vehicle moves from one location to another, all investigators in the vehicle also move with the vehicle." Each of them moves on their own, so revealing the location and "after you enter" happen as for any move; those outside the vehicle stay.
  Test: [`packages/engine/src/vehicles.test.ts › moving with a vehicle › carries Alice and Bob in the Fishing Vessel along to the Salt Marshes, each with a move of their own`](../../packages/engine/src/vehicles.test.ts#L274)
  Test: [`packages/engine/src/vehicles.test.ts › moving with a vehicle › leaves Bob, who stayed out of the Fishing Vessel, at the Dock as it sails off with Alice`](../../packages/engine/src/vehicles.test.ts#L288)
- "While an investigator is in a vehicle, that investigator cannot move independently of the vehicle", by their own action or by a card effect; the cards that want them out say "leave your vehicle" first. Only a location leaving play moves them off it and out of the vehicle, as an effect never leaves an investigator at no location (RR "Being at No Location").
  Test: [`packages/engine/src/vehicles.test.ts › moving while in a vehicle › refuses Alice a move action away from the Dock while she sits in the Fishing Vessel`](../../packages/engine/src/vehicles.test.ts#L217)
  Test: [`packages/engine/src/vehicles.test.ts › moving while in a vehicle › refuses a card effect that moves Alice alone to the Hidden Cove while she sits in the Fishing Vessel`](../../packages/engine/src/vehicles.test.ts#L224)
  Test: [`packages/engine/src/vehicles.test.ts › moving while in a vehicle › takes Alice out of the Fishing Vessel as the Dock leaves play, moving her to the Salt Marshes`](../../packages/engine/src/vehicles.test.ts#L240)
- The ability enters a vehicle from the location or leaves one onto it ("Move that investigator's mini-card onto the vehicle or off of the vehicle and onto their location"), so an investigator in one vehicle leaves it before getting into another; a card effect that puts them into another takes them out of the first.
  Test: [`packages/engine/src/vehicles.test.ts › getting into another vehicle › refuses Alice the rowboat by her ability while she sits in the Fishing Vessel, as she must get out first`](../../packages/engine/src/vehicles.test.ts#L252)
  Test: [`packages/engine/src/vehicles.test.ts › getting into another vehicle › moves Alice from the Fishing Vessel into the rowboat by a card effect`](../../packages/engine/src/vehicles.test.ts#L261)
- A vehicle that leaves its location for anything but another location (out of play, or into a play area) leaves its investigators at that location ("An investigator who is in a vehicle is also at that vehicle's location", and only "as a vehicle moves from one location to another" do its investigators move with it; RR "Being at No Location").
  Test: [`packages/engine/src/vehicles.test.ts › moving with a vehicle › takes Alice out of the Fishing Vessel as it leaves play, leaving her at the Dock`](../../packages/engine/src/vehicles.test.ts#L318)
  Test: [`packages/engine/src/vehicles.test.ts › moving with a vehicle › takes Alice out of the Fishing Vessel as a card puts it into her play area, leaving her at the Dock`](../../packages/engine/src/vehicles.test.ts#L308)
- "In a vehicle" and "not in a vehicle" in card text (Devil Reef's tablet, Stowaway) pick the investigators by whether they are in any vehicle.
  Test: [`packages/engine/src/vehicles.test.ts › effects on the investigators in a vehicle or in none › deals 1 damage to $hurt`](../../packages/engine/src/vehicles.test.ts#L333)
- "Vehicles do not alter enemy movement or enemy engagement in any way unless otherwise noted": enemies move and engage as if there were none.
  Test: [`packages/engine/src/vehicles.test.ts › moving with a vehicle › has the ready Deep One at the Salt Marshes engage Alice as the Fishing Vessel carries her there`](../../packages/engine/src/vehicles.test.ts#L297)
