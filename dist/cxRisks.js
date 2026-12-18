// Key by scene or lineup, independent of the displayed page number.
// Each example is a possible consequence, not a prediction of service life.
const risk=(title,intro,shots,related=[])=>({title,intro,shots:shots.map(([part,detail])=>({part,detail})),related})
export const parts={
 leak:'Joint leak',strainer:'CDU strainer',plate:'Cold plate',exchanger:'Heat exchanger',valve:'Energy valve',
 air:'Trapped air',bypass:'End bypass',warm:'CDU heat exchanger',coolant:'PG25 samples'
}
export const risks={
 1:risk('A leak in service','A defect in a fabricated section can go unnoticed until the finished system is full of coolant.',[
  ['leak','A small leak can require isolating and draining the pod to repair a joint that was accessible in the shop.']
 ],[2,12]),
 open:risk('A branch left out of the test','The header held pressure, but a closed valve kept test water out of one branch.',[
  ['leak','When the branch opens, its untested joints see system pressure for the first time. A leak can interrupt cooling to that row.']
 ],[2,'restore']),
 2:risk('A missed field joint','A joint made during installation was outside the factory test.',[
  ['leak','This joint could spill cleaner during treatment or leak PG25 after filling. A repair can put the entire pod back on hold.']
 ],[1,'open',12]),
 4:risk('Follow the debris','Once the equipment is connected, coolant can carry leftover chips to several locations. Watch where debris can settle and how it affects cooling.',[
  ['strainer','Chips cover the screen upstream of the CDU pump. As the open area shrinks, less coolant may reach both rows.'],
  ['valve','Chips lodge in the valve seat. The actuator can indicate open while the branch still gets too little flow.'],
  ['exchanger','Debris collects between the exchanger plates. Less heat reaches the facility water, so warmer coolant returns to the racks.'],
  ['plate','Once IT equipment is connected, chips can plug individual cold plate channels and leave hot spots over the processor.']
 ],[5,7,8]),
 5:risk('Follow the oil','Oil left in the piping can travel with the coolant. Even a thin film on the cold plate or CDU heat exchanger can reduce cooling efficiency.',[
  ['plate','Oil coats the cold plate fins. Heat from the processor has to cross that film to reach the coolant, so the processor can run hotter.'],
  ['exchanger','Oil coats the coolant side of the CDU heat exchanger. The film slows heat transfer to facility water, leaving the supply coolant warmer.']
 ],[4,6,7]),
 6:risk('Cleaner left in the loop','Residual cleaner can change the chemistry of the passivation bath. Corrosion on poorly treated surfaces can release particles later.',[
  ['strainer','Corrosion particles accumulate on the CDU strainer. The added resistance can reduce coolant flow to the pod.'],
  ['valve','Particles at an energy valve can narrow the flow path and leave the branch short of coolant.']
 ],[5,7,8]),
 7:risk('Follow the rust particles','Free iron left on stainless pipe can rust. Circulating coolant can carry those particles to sensitive components.',[
  ['valve','Rust at the valve seat can restrict branch flow even when the actuator opens.'],
  ['plate','Once racks are connected, rust particles can block the narrow cold plate channels and create a hot spot.']
 ],[5,6,8]),
 8:risk('Treatment residue in PG25','Residual chemicals can shift coolant pH and weaken corrosion protection. Over time, the resulting corrosion products can circulate through the pod.',[
  ['strainer','Deposits collect on the strainer and increase resistance at the pump inlet. Flow to both rows can fall.'],
  ['exchanger','Deposits insulate the exchanger plates. The CDU may deliver warmer coolant at the same heat load.']
 ],[6,7,9]),
 15:risk('Water left during a delay','Standing water can support microbial growth. When PG25 is added, residual water also dilutes the premix.',[
  ['coolant','Both samples look clear. The sample on hold illustrates how dilution can put the glycol concentration outside the approved range.'],
  ['strainer','If deposits form during storage, they can break loose at startup and restrict flow into the CDU pump.']
 ],[8,11,9]),
 10:risk('A leaking tie-in','Each permanent supply and return pipe introduces joints that were absent while the U-bends were installed.',[
  ['leak','Loss of glycol at a new joint can force a CDU offline. The remaining equipment may have too little capacity for the full pod load.']
 ],[2,12]),
 11:risk('An air pocket at a high point','Air trapped above the flow path reduces the space available for coolant.',[
  ['air','A large pocket can restrict flow through a branch. The affected rack can run hot even if coolant at the CDU outlet is cold enough.']
 ],['open',13]),
 9:risk('An off-spec fill','Dilution can leave too little corrosion inhibitor in the final mix. A clear sample alone cannot confirm protection.',[
  ['coolant','PG25-010 is on hold because its glycol concentration is outside the approved range. The lab also checks inhibitor condition separately.'],
  ['exchanger','If corrosion develops, deposits on the exchanger plates can reduce the heat the CDU transfers to facility water.'],
  ['plate','Corrosion particles in the TCS loop can eventually reach a cold plate, restrict flow and leave part of a processor too hot.']
 ],[8,15,11]),
 12:risk('A leak on either circuit','The primary and secondary circuits carry different fluids. Each set of new joints needs its own test.',[
  ['leak','A leaking primary joint can interrupt facility water flow. On the secondary side, escaping PG25 can leave the racks short of coolant.']
 ],[2,10]),
 restore:risk('Flow takes the bypass','A manual override leaves the bypass open while the racks need cooling.',[
  ['bypass','Supply coolant takes a shortcut into the return header. Less flow is available to carry heat away from the racks.']
 ],['open',13,14]),
 13:risk('Warm coolant at startup','If the supply target is set too high, the CDU can appear to be running normally while it delivers coolant that is too warm.',[
  ['warm','Warmer supply coolant reduces the temperature difference that drives heat out of the processor. An incorrect pressure setting can also leave branches short of flow.']
 ],['restore',14]),
 14:risk('Insufficient cooling capacity','If the applied heat exceeds what the CDUs can remove at the tested conditions, heat accumulates in the loop.',[
  ['warm','The CDU outlet gets warmer under sustained load. Both rows can exceed their supply temperature limit even if the pumps maintain flow.']
 ],['restore',13])
}
export const riskFor=s=>risks[s.lineup||s.step]
export const shotSeconds=6.8

const clear={
 strainer:'An open screen lets coolant reach the CDU pump without the extra resistance of a debris buildup.',
 valve:'With the seat clear, coolant can pass through the valve opening as the actuator adjusts branch flow.',
 exchanger:'Clean plates let heat pass from the returning coolant to the facility water while the two fluids remain separate.',
 plate:'Coolant reaches all the channels and absorbs heat directly from the clean metal fins.',
 air:'With air removed, coolant can use the full cross section of the high point.'
}
export const riskCaption=(s,shot)=>s.fault?shot.detail:clear[shot.part]||shot.detail
