# Vehicles

Devil Reef and Horror in High Gear (The Innsmouth Conspiracy), from their Campaign Guide setup ("Vehicles"): "An asset with the vehicle keyword represents a vehicle that the investigators may enter or leave."

- "As a [fast] ability, an investigator may enter or leave a vehicle at their location." "An investigator who is in a vehicle is also at that vehicle's location."
  Test: [`packages/engine/src/vehicles.test.ts › getting into and out of a vehicle › shows Alice in the Fishing Vessel once she gets in`](../../packages/engine/src/vehicles.test.ts#L94)
  Test: [`packages/engine/src/vehicles.test.ts › vehicles an investigator cannot get into › refuses Alice the Fishing Vessel at the Dock once she stands at the Salt Marshes`](../../packages/engine/src/vehicles.test.ts#L178)
  Test: [`packages/engine/src/vehicles.test.ts › vehicles an investigator cannot get into › refuses Alice a crate at the Dock, which is no vehicle`](../../packages/engine/src/vehicles.test.ts#L209)
  Test: [`packages/engine/src/vehicles.test.ts › vehicles an investigator cannot get into › refuses Alice the Fishing Vessel she is in already`](../../packages/engine/src/vehicles.test.ts#L200)
  Test: [`packages/engine/src/vehicles.test.ts › getting into and out of a vehicle › refuses Bob, in no vehicle, the ability to get out of one`](../../packages/engine/src/vehicles.test.ts#L170)
  Test: [`packages/engine/src/vehicles.test.ts › getting into and out of a vehicle › lists the Fishing Vessel at the Dock with Alice in it and Bob, who stayed out, not`](../../packages/engine/src/vehicles.test.ts#L102)
- Being a [fast] ability, any investigator at the location may use it on anyone's turn, without spending an action and without provoking attacks of opportunity (RR "Fast").
  Test: [`packages/engine/src/vehicles.test.ts › getting into and out of a vehicle › lets Alice, engaged with a ready Deep One, get in without spending an action or provoking its attack`](../../packages/engine/src/vehicles.test.ts#L112)
  Test: [`packages/engine/src/vehicles.test.ts › getting into and out of a vehicle › refuses Alice to get out in the round she got in, while Bob still gets in`](../../packages/engine/src/vehicles.test.ts#L122)
- "Each investigator may perform this ability only once each round": entering and leaving count together, for each investigator on their own.
  Test: [`packages/engine/src/vehicles.test.ts › getting into and out of a vehicle › refuses Alice to get out in the round she got in, while Bob still gets in`](../../packages/engine/src/vehicles.test.ts#L122)
  Test: [`packages/engine/src/vehicles.test.ts › getting into and out of a vehicle › lets Alice get out in round 2 after getting in in round 1`](../../packages/engine/src/vehicles.test.ts#L132)
- A card effect that puts an investigator into a vehicle ("Each investigator begins play in the Fishing Vessel") or takes them out ("If you are in a vehicle, leave it", Dragged Under) is no use of the ability; taking out one who is in no vehicle does nothing.
  Test: [`packages/engine/src/vehicles.test.ts › getting into and out of a vehicle › lets Alice still get out by her ability after a card effect put her in`](../../packages/engine/src/vehicles.test.ts#L149)
  Test: [`packages/engine/src/vehicles.test.ts › getting into and out of a vehicle › takes Alice out of her vehicle by a card effect, and does nothing to Bob who is in none`](../../packages/engine/src/vehicles.test.ts#L158)
  Test: [`packages/engine/src/vehicles.test.ts › effects on the investigators in a vehicle or in none › puts Bob, the other investigator, in the Fishing Vessel by a card effect Alice set off`](../../packages/engine/src/vehicles.test.ts#L359)
  - The setup boards them the same way: "Put the Fishing Vessel story asset into play at Churning Waters. Each investigator begins play in the Fishing Vessel" (Devil Reef).
    Test: [`packages/engine/src/setup.test.ts › compileSetup › puts the Fishing Vessel into play at the dock with every investigator in it`](../../packages/engine/src/setup.test.ts#L394)
- "Limit N investigators in this vehicle" (Horror in High Gear's cars) refuses one more.
  Test: [`packages/engine/src/vehicles.test.ts › vehicles an investigator cannot get into › refuses Bob a rowboat for 1 investigator while Alice sits in it`](../../packages/engine/src/vehicles.test.ts#L187)
- "You cannot enter vehicles" (Dragged Under, Hunting Deep One) refuses every way in, a card effect's too.
  Test: [`packages/engine/src/vehicles.test.ts › vehicles an investigator cannot get into › refuses Alice the Fishing Vessel, even by a card effect, while Dragged Under says she cannot enter vehicles`](../../packages/engine/src/vehicles.test.ts#L215)
- "As a vehicle moves from one location to another, all investigators in the vehicle also move with the vehicle." Each of them moves on their own, so revealing the location and "after you enter" happen as for any move; those outside the vehicle stay.
  Test: [`packages/engine/src/vehicles.test.ts › moving with a vehicle › carries Alice and Bob in the Fishing Vessel along to the Salt Marshes, each with a move of their own`](../../packages/engine/src/vehicles.test.ts#L288)
  Test: [`packages/engine/src/vehicles.test.ts › moving with a vehicle › leaves Bob, who stayed out of the Fishing Vessel, at the Dock as it sails off with Alice`](../../packages/engine/src/vehicles.test.ts#L302)
- "While an investigator is in a vehicle, that investigator cannot move independently of the vehicle", by their own action or by a card effect; the cards that want them out say "leave your vehicle" first. Only a location leaving play moves them off it and out of the vehicle, as an effect never leaves an investigator at no location (RR "Being at No Location").
  Test: [`packages/engine/src/vehicles.test.ts › moving while in a vehicle › refuses Alice a move action away from the Dock while she sits in the Fishing Vessel`](../../packages/engine/src/vehicles.test.ts#L231)
  Test: [`packages/engine/src/vehicles.test.ts › moving while in a vehicle › refuses a card effect that moves Alice alone to the Hidden Cove while she sits in the Fishing Vessel`](../../packages/engine/src/vehicles.test.ts#L238)
  Test: [`packages/engine/src/vehicles.test.ts › moving while in a vehicle › takes Alice out of the Fishing Vessel as the Dock leaves play, moving her to the Salt Marshes`](../../packages/engine/src/vehicles.test.ts#L254)
- The ability enters a vehicle from the location or leaves one onto it ("Move that investigator's mini-card onto the vehicle or off of the vehicle and onto their location"), so an investigator in one vehicle leaves it before getting into another; a card effect that puts them into another takes them out of the first.
  Test: [`packages/engine/src/vehicles.test.ts › getting into another vehicle › refuses Alice the rowboat by her ability while she sits in the Fishing Vessel, as she must get out first`](../../packages/engine/src/vehicles.test.ts#L266)
  Test: [`packages/engine/src/vehicles.test.ts › getting into another vehicle › moves Alice from the Fishing Vessel into the rowboat by a card effect`](../../packages/engine/src/vehicles.test.ts#L275)
- A vehicle that leaves its location for anything but another location (out of play, or into a play area) leaves its investigators at that location ("An investigator who is in a vehicle is also at that vehicle's location", and only "as a vehicle moves from one location to another" do its investigators move with it; RR "Being at No Location").
  Test: [`packages/engine/src/vehicles.test.ts › moving with a vehicle › takes Alice out of the Fishing Vessel as it leaves play, leaving her at the Dock`](../../packages/engine/src/vehicles.test.ts#L332)
  Test: [`packages/engine/src/vehicles.test.ts › moving with a vehicle › takes Alice out of the Fishing Vessel as a card puts it into her play area, leaving her at the Dock`](../../packages/engine/src/vehicles.test.ts#L322)
- "In a vehicle" and "not in a vehicle" in card text (Devil Reef's tablet, Stowaway) pick the investigators by whether they are in any vehicle.
  Test: [`packages/engine/src/vehicles.test.ts › effects on the investigators in a vehicle or in none › deals 1 damage to $hurt`](../../packages/engine/src/vehicles.test.ts#L347)
- "Vehicles do not alter enemy movement or enemy engagement in any way unless otherwise noted": enemies move and engage as if there were none.
  Test: [`packages/engine/src/vehicles.test.ts › moving with a vehicle › has the ready Deep One at the Salt Marshes engage Alice as the Fishing Vessel carries her there`](../../packages/engine/src/vehicles.test.ts#L311)
- Fishing Vessel: "While you are in this vehicle, treat your location as if it were unflooded." Every card that asks whether your location is flooded, or how flooded, reads it as unflooded for an investigator in the vessel, and as it is for one beside the vessel at the same location.
  Test: [`packages/engine/src/vehicles.test.ts › a vehicle that keeps its investigators dry › deals Alice, in $vessel at the fully flooded Dock, $damage damage`](../../packages/engine/src/vehicles.test.ts#L392)
  Test: [`packages/engine/src/vehicles.test.ts › a vehicle that keeps its investigators dry › lets Bob, beside the vessel at the partially flooded Dock, take an action "if your location is $level flooded"`](../../packages/engine/src/vehicles.test.ts#L422)
  Test: [`packages/engine/src/vehicles.test.ts › a vehicle that keeps its investigators dry › refuses $floodedFor at the partially flooded Dock an action "if your location is $level flooded"`](../../packages/engine/src/vehicles.test.ts#L436)

## Drivers and running cars

Horror in High Gear's setup ("Choose drivers", "Running / Stopped") and its cars. Only cars have drivers (`vehicle.driven`): Devil Reef's Fishing Vessel has none.

- "One investigator in each vehicle must be designated as the driver of that vehicle. There must always be a driver for each vehicle with at least one investigator in it. If the driver leaves the vehicle or is eliminated, choose another investigator in that vehicle to become the new driver." Whoever gets into an empty car drives it, and a second one in changes nothing. When the setup boards two into one car, the players choose its driver (asked by the scenario's setup once it is imported; a by-hand step until then). With a car's limit of 2 the one left in is the only choice when the driver goes, and they keep the wheel when the old driver gets back in.
  Test: [`packages/engine/src/vehicles.test.ts › drivers and running cars › keeps Bob, who got into the empty car first, at the wheel as Alice gets in after him`](../../packages/engine/src/vehicles.test.ts#L475)
  Test: [`packages/engine/src/vehicles.test.ts › drivers and running cars › lets the players make Bob the driver of the car Alice and Bob boarded together`](../../packages/engine/src/vehicles.test.ts#L484)
  Test: [`packages/engine/src/vehicles.test.ts › drivers and running cars › hands the wheel back to Alice once Bob, the chosen driver, gets out`](../../packages/engine/src/vehicles.test.ts#L504)
  Test: [`packages/engine/src/vehicles.test.ts › drivers and running cars › keeps Bob at the wheel Alice handed him by getting out as she gets back in a round later`](../../packages/engine/src/vehicles.test.ts#L515)
  Test: [`packages/engine/src/vehicles.test.ts › drivers and running cars › hands the wheel to Alice once Bob, the chosen driver, is defeated`](../../packages/engine/src/vehicles.test.ts#L534)
  Test: [`packages/engine/src/vehicles.test.ts › drivers and running cars › refuses Bob as the driver of a car he is not in`](../../packages/engine/src/vehicles.test.ts#L545)
  Test: [`packages/engine/src/vehicles.test.ts › drivers and running cars › has no driver for the Fishing Vessel, a vehicle without drivers`](../../packages/engine/src/vehicles.test.ts#L494)
- "This vehicle is running. Investigators cannot enter or leave it." refuses the Vehicles rule's [fast] ability. The setup still boards them, as "Each vehicle begins play with its (Running) side faceup" and "Each investigator begins play in the vehicle they chose to board" (our reading: no card in the scenario has an investigator enter or leave a car otherwise; Cliffside Road removes the car itself).
  Test: [`packages/engine/src/vehicles.test.ts › drivers and running cars › refuses Alice the running car by her ability`](../../packages/engine/src/vehicles.test.ts#L552)
  Test: [`packages/engine/src/vehicles.test.ts › drivers and running cars › refuses Alice to get out of the running car by her ability after the setup boarded her`](../../packages/engine/src/vehicles.test.ts#L558)
- "[action] If you are this vehicle's driver: You stop the car. Flip this vehicle over.": only the driver takes the car's actions, and the flip turns it to its stopped side, a card of its own.
  Test: [`packages/engine/src/vehicles.test.ts › drivers and running cars › refuses Bob, who only rides along, the running car's action and lets Alice, the driver, stop it`](../../packages/engine/src/vehicles.test.ts#L567)
- "Each vehicle that is running must move to a connecting [[Road]] location of the driver's choice" (Pedal to the Metal): the driver of each car chooses where it goes.
  Test: [`packages/engine/src/vehicles.test.ts › drivers and running cars › asks Bob, the driver, where each running car goes as a card moves it to a connecting location`](../../packages/engine/src/vehicles.test.ts#L582)
