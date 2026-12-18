// A risk belongs to one stage. A stage with no dedicated example has no
// secondary action. The key includes the valve lineup for reused scenes.
const risk=(title,intro,shots)=>({title,intro,shots:shots.map(([part,detail])=>({part,detail}))})
export const parts={
 shopWeld:'Shop weld',fieldFlange:'Flange gasket',riserWeld:'CDU A supply weld',
 strainer:'CDU strainer',plate:'Cold plate',exchanger:'Heat exchanger',valve:'Energy valve',
 oilyPlate:'Oil on the cold plate',oilyExchanger:'Oil on the heat exchanger',
 air:'High point without a vent',airPlate:'Air in the cold plate',bypass:'End bypass',warm:'CDU heat exchanger'
}
export const risks={
 1:risk('A leaking shop weld','A defect in the shop weld goes undetected until the finished pod is filled with coolant.',[
  ['shopWeld','The crew now has to isolate and drain the affected section, repair the weld and repeat the test. Work that could have been done in the shop delays startup.']
 ]),
 2:risk('A leaking flange','The crew joined these header sections in the field. After tie-in, coolant seeps past the gasket and drips from the bottom of the flange.',[
  ['fieldFlange','The crew has to isolate and drain the section, repair the joint and repeat the test. Refilling the pod and rechecking the coolant can delay handover.']
 ]),
 4:risk('Follow the debris','Once the equipment is connected, coolant can carry leftover chips to several locations. Watch where debris can settle and how it affects cooling.',[
  ['strainer','Chips cover the screen upstream of the CDU pump. As the open area shrinks, less coolant may reach both rows.'],
  ['valve','Chips lodge in the valve seat. The actuator can indicate open while the branch still gets too little flow.'],
  ['exchanger','Debris collects between the exchanger plates. Less heat reaches the facility water, so warmer coolant returns to the racks.'],
  ['plate','Once IT equipment is connected, chips can plug individual cold plate channels and leave hot spots over the processor.']
 ]),
 5:risk('Follow the oil','Oil left in the piping can travel with the coolant. Even a thin film on the cold plate or CDU heat exchanger can reduce cooling efficiency.',[
  ['oilyPlate','Oil coats the cold plate fins. Heat from the processor has to cross that film to reach the coolant, so the processor can run hotter.'],
  ['oilyExchanger','Oil coats the coolant side of the CDU heat exchanger. The film slows heat transfer to facility water, leaving the supply coolant warmer.']
 ]),
 11:risk('Where trapped air goes','Without a high-point vent, air collects at the top of the pipe. Once the racks are connected, flowing coolant can carry bubbles into a cold plate.',[
  ['air','The pocket reduces the space available for coolant. As the stream passes under it, bubbles break away and travel downstream.'],
  ['airPlate','Bubbles displace coolant along the fins. With less liquid touching the metal, the cold plate removes heat less efficiently and the processor can run hotter.']
 ]),
 12:risk('A leak above CDU A','The temporary U-bend was still in place during the first hydro. This supply riser weld was added when CDU A was connected.',[
  ['riserWeld','A leak here puts CDU A on hold for weld repair and a repeat test. That can delay startup and the two-row load test.']
 ]),
 restore:risk('Flow takes the bypass','A manual override leaves the bypass open while the racks need cooling.',[
  ['bypass','Supply coolant takes a shortcut into the return header. Less flow is available to carry heat away from the racks.']
 ]),
 14:risk('Insufficient cooling capacity','If the applied heat exceeds what the CDUs can remove at the tested conditions, heat accumulates in the loop.',[
  ['warm','The CDU outlet gets warmer under sustained load. Both rows can exceed their supply temperature limit even if the pumps maintain flow.']
 ])
}
export const riskFor=s=>risks[s.lineup||s.step]
export const shotSeconds=6.8
const clear={
 strainer:'An open screen lets coolant reach the CDU pump without the extra resistance of a debris buildup.',
 valve:'With the seat clear, coolant can pass through the valve opening as the actuator adjusts branch flow.',
 exchanger:'Clean plates let heat pass from the returning coolant to the facility water while the two fluids remain separate.',
 plate:'Coolant reaches all the channels and absorbs heat directly from the clean metal fins.',
 oilyPlate:'A clean fin surface puts the coolant in direct contact with the copper, so heat can pass from the processor into the liquid.',
 oilyExchanger:'With no oil film on the plates, heat passes from the returning coolant through the plate wall to the facility water.'
}
export const riskCaption=(s,shot)=>s.fault?shot.detail:clear[shot.part]||shot.detail
