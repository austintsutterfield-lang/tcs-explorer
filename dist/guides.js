// The reading order stays fixed. These keys also identify the corresponding
// pickable meshes and set the order of Previous part and Next part.
import {filterGuide} from './filter.js'
import {plcGuide} from './plc.js'
import {vfdGuide} from './vfd.js'
export const guides={
 filter:filterGuide,plc:plcGuide,vfd:vfdGuide,
 plate:{
  summary:'White arrows follow the coolant as it warms from blue to orange. Select Heat path to separate the layers. Gold arrows trace heat from the chip.',
  parts:{
   inlet:['Supply inlet','Cool liquid spreads across the inlet chamber.'],
   channels:['Coolant channels','Coolant absorbs heat in parallel passages.'],
   fins:['Copper fins','Fins expose more copper to the coolant.'],
   outlet:['Return outlet','Warm streams rejoin on the way to the rack return manifold.'],
   base:['Copper base','The base conducts heat to the fins and keeps coolant off the electronics.'],
   tim:['Thermal interface','This layer fills tiny gaps between the processor lid and the base to improve heat transfer.'],
   chip:['Processor','The metal lid spreads heat from the chip.']
  }
 },
 buffer:{
  summary:'Warm return coolant mixes with the coolant already in the tank. When rack load changes, the outlet temperature changes more slowly than the inlet temperature.',
  parts:{
   inlet:['Return inlet','Warm coolant enters from the air separator. Brighter orange shows a hotter return.'],
   baffle:['Inlet deflector','The deflector turns the incoming flow downward so it mixes before reaching the outlet.'],
   bulk:['Mixing volume','With more coolant in the loop, the same heat input causes a smaller temperature rise.'],
   outlet:['Outlet to the CDUs','The pumps draw mixed coolant from the top.'],
   shell:['Tank shell','The shell holds coolant at loop pressure.'],
   drain:['Low-point drain','The drain empties the tank below the inlet.']
  }
 },
 exp:{
  summary:'As the loop warms, expanding coolant enters the tank and compresses the gas above the diaphragm. When the loop cools, the gas expands and pushes coolant back into the return header.',
  parts:{
   branch:['Header connection','Coolant moves in and out through the same branch. Flow stops when pressures balance.'],
   water:['Coolant chamber','The lower chamber takes up the extra liquid volume as the loop warms.'],
   rubber:['Flexible diaphragm','The center flexes while the rim stays clamped, keeping coolant and gas apart.'],
   gas:['Gas cushion','The gas cushion limits the pressure rise.'],
   shell:['Pressure vessel','The shell holds both chambers together. Its center joint grips the diaphragm.']
  }
 },
 air:{
  summary:'Warm return flow slows as it enters the wider chamber. Small bubbles collect on the mesh and merge. Larger bubbles rise to the vent while coolant flows on to the buffer tank.',
  parts:{
   inlet:['Return inlet','The common return brings coolant from all rack branches into the separator.'],
   media:['Coalescing mesh','Fine strands give small bubbles a surface to cling to until they grow large enough to rise.'],
   vent:['Automatic air vent','A float opens the vent as air collects and closes it as coolant rises.'],
   outlet:['Outlet to buffer tank','Coolant exits below the air pocket.'],
   body:['Separator body','The wider body gives bubbles time to rise.'],
   drain:['Low-point drain','The drain empties the space below the mesh.']
  }
 },
 vent:{
  summary:'Trapped air pushes the coolant level down. The float drops, opening the vent so air can escape. As coolant refills the chamber, the float rises and closes the vent.',
  parts:{
   inlet:['Loop connection','Air rises into the vent from the high point in the pipe.'],
   float:['Float','The float follows the liquid level as the air pocket grows and shrinks.'],
   link:['Pivot and lever','The lever transfers the motion of the float to the needle.'],
   seat:['Needle and seat','The needle lifts into the seat to close the outlet before coolant escapes.'],
   body:['Vent body','The chamber holds a small air pocket above the coolant when the vent closes.']
  }
 },
 ev:{
  summary:'The Energy Valve measures rack flow and adjusts its opening to meet the flow target. It also uses the temperature rise across the rack and the measured flow to calculate how much heat the coolant carries away.',
  parts:{
   return:['Rack return','Warm coolant enters from the rack and flows upward through the valve.'],
   meter:['Ultrasonic flow meter','Sound pulses travel faster downstream than upstream. The meter uses that time difference to calculate flow.'],
   drive:['Electric actuator','The motor turns the stem when measured flow differs from the target.'],
   ball:['Control ball','Turning the ball changes how much of its passage lines up with the pipe.'],
   probe:['Return temperature probe','The controller compares this reading with the supply temperature to find the rise across the rack.']
  }
 },
 bypass:{
  summary:'When rack flow falls below the combined minimum for the running CDUs, the bypass opens. It routes enough supply coolant into the return to make up the difference. As rack flow recovers, the valve closes.',
  parts:{
   inlet:['Supply connection','The bypass takes coolant from the supply header beyond the last rack branch.'],
   drive:['Electric actuator','A geared motor positions the disc in response to the flow controller.'],
   stem:['Valve stem','The stem transfers torque from the actuator to the disc.'],
   disc:['Butterfly disc and seat','The closed disc seals against the liner. As it turns, flow passes on both sides.'],
   outlet:['Return connection','The bypass stream joins the warm rack return on its way back to the CDUs.']
  }
 },
 drain:{
  summary:'The drain stays closed during normal operation. During service, a quarter turn aligns the passage through the ball with the drain. Air enters through a vent as gravity empties the isolated vessel.',
  parts:{
   inlet:['Vessel connection','The branch sits below the main connections so the remaining coolant can drain.'],
   handle:['Handle and stem','The handle turns the stem and ball together through 90 degrees.'],
   ball:['Bored ball','When the valve closes, the passage turns across the pipe and the solid face blocks flow.'],
   seats:['Body and seats','Two seats seal against the curved surface of the ball.'],
   outlet:['Drain outlet','The elbow directs coolant into the collection line.']
  }
 },
 pump:{
  summary:'Coolant enters the center of the spinning impeller. The vanes accelerate it outward into a widening spiral passage, where the flow slows and static pressure rises. Coolant then leaves through the top outlet.',
  parts:{
   eye:['Suction inlet and eye','Coolant from the strainer enters the eye, the low-pressure center of the impeller.'],
   drive:['Motor and shaft','The motor behind the casing drives the impeller through the shaft.'],
   impeller:['Impeller vanes','The curved vanes transfer energy from the rotating shaft to the coolant.'],
   scroll:['Volute casing','The widening spiral collects flow at the impeller rim and converts kinetic energy into pressure.'],
   outlet:['Discharge','Both pumps feed one header leading to the plate heat exchanger.']
  }
 },
 hx:{
  summary:'Warm TCS coolant flows up as cooler facility water flows down. Heat crosses the plates without the fluids mixing.',
  parts:{
   primary:['Primary channels','Facility water enters at the teal port and leaves warmer through the purple port.'],
   secondary:['Secondary channels','TCS coolant enters at the orange port and leaves cooler through the blue port.'],
   plates:['Corrugated plates','Ridges increase the surface area for heat transfer.'],
   seals:['Port gaskets','Gaskets direct each fluid into alternate channels and keep the circuits separate.'],
   frame:['Frame and tie rods','Tie rods clamp the plates to seal the gaskets.'],
   heat:['Heat transfer','Gold marks trace heat crossing the plates. White arrows trace fluid flow.']
  }
 }
}
