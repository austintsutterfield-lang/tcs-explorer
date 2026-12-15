const entries = {
 cdu:[
 'The CDU circulates coolant through the technology cooling system (TCS) and transfers rack heat to facility water.',
 'Warm coolant passes through a strainer. Two parallel pumps send it through a plate heat exchanger to the blue supply header.',
 'Shared headers let both CDUs carry the cooling load across the entire row.'
 ],
 train:[
 'Each train carries coolant through one CDU.',
 'Both trains are running. Each draws from the common return, cools its share of the flow and feeds the common supply.',
 'Parallel piping gives each CDU a direct path from the warm return, without passing through the other unit.'
 ],
 cdureturn:[
 'The return header divides flow from the buffer tank between the two CDUs.',
 'One drop feeds each CDU. Pump speed and resistance in each train determine how the flow splits.',
 'A header directly above the inlets allows short, straight drops. Fewer bends reduce pressure loss before the pumps.'
 ],
 filter:[
 'The strainer keeps debris out of both pumps.',
 'A screen traps larger particles as coolant passes through. Pressure drop rises as debris collects.',
 'One screen ahead of the split protects both pumps. If it clogs, both pumps can lose inlet pressure.'
 ],
 pump:[
 'The pumps create the pressure difference that drives flow around the loop.',
 'P1 and P2 share an inlet. Open the cutaway to see how the impeller in each pump adds energy to the coolant.',
 'Parallel pumps can deliver more flow at the same pressure rise. One exchanger cools their combined discharge.'
 ],
 hx:[
 'The plates transfer heat from TCS coolant to cooler facility water.',
 'Primary facility water flows down. Secondary TCS coolant rises in alternate channels. The plates keep the fluids apart.',
 'Downstream of the pumps, the exchanger removes both rack and pump heat before coolant reaches the supply header.'
 ],
 control:[
 'The controller regulates coolant flow and supply temperature.',
 'It varies pump speed to hold the pressure difference between headers and adjusts facility water flow to hold TCS supply temperature.',
 'Each controller uses its own CDU outlet temperature so the units can respond to different loads.'
 ],
 facility:[
 'Facility water carries heat from the CDU back to the cooling plant.',
 'Cool water enters the teal supply port, absorbs heat through the plates and leaves through the purple return port.',
 'The facility inlet sits beside the cooled TCS outlet. Opposing flows maintain a temperature difference along the plates.'
 ],
 supply:[
 'The blue header feeds all rack supply branches.',
 'Each rack draws a share of the cooled flow, leaving less in the main after each takeoff.',
 'Each parallel branch gets coolant directly from the supply. The lower header lets branches cross beneath the return.'
 ],
 branch:[
 'Two electric shutoffs isolate one rack. The Energy Valve regulates flow through it.',
 'Coolant enters through the blue supply shutoff. It returns through the Energy Valve and then the orange return shutoff above it.',
 'The two shutoffs sit side by side. Closing both cuts off the supply and prevents the return header from feeding a rack leak.'
 ],
 shut:[
 'The supply shutoff stops incoming coolant from reaching the rack.',
 'An electric actuator closes the blue supply drop. The shutoff beside it closes the return path.',
 'This valve sits upstream of the rack manifold so one closure stops supply to every cold plate. The return can still feed a leak until its own shutoff closes.'
 ],
 rshut:[
 'The return shutoff prevents coolant from flowing back into a leaking rack from the shared return header.',
 'Warm coolant normally flows up through the Energy Valve, then through this shutoff. Its electric actuator closes the return path during isolation.',
 'Placing the shutoff downstream of the Energy Valve keeps the meter and the rack between the two isolation points. The return shutoff sits beside the supply shutoff.'
 ],
 crope:[
 'The yellow sensing cable detects coolant that reaches the CDU collection tray.',
 'Liquid touching the sensing elements changes the electrical signal. The leak monitor can then report an alarm for this cabinet.',
 'The rope follows the tray below the pumps, strainer and heat exchanger. A drip from any of those connections can collect here.'
 ],
 rrope:[
 'The yellow sensing cable detects coolant that reaches the bottom of the IT rack.',
 'The monitor senses a change in the cable’s electrical signal when coolant wets it. This identifies the affected rack.',
 'The rope lies beneath both manifolds and the cold plate connections. The two electric shutoffs above the rack can isolate it from both headers.'
 ],
 rack:[
 'Coolant carries heat away from the processors in this rack.',
 'The blue manifold feeds the cold plates. The orange manifold collects warm coolant for the rack return.',
 'Parallel branches feed each plate from the supply manifold before another processor can warm the coolant.'
 ],
 plate:[
 'The copper plate draws heat from the processor beneath it.',
 'Open a cold plate to follow the coolant through its channels and see how heat reaches the liquid through the copper base.',
 'Direct contact with the processor shortens the heat path. Manifolds beside the plates keep the hoses short.'
 ],
 ev:[
 'The Energy Valve measures and regulates flow through one rack.',
 'The controller adjusts the valve to hold a target flow. It calculates heat removal from flow and the coolant temperature rise across the rack.',
 'The valve measures the combined return from this rack. The shutoff above it isolates the valve and rack from the shared return header.'
 ],
 return:[
 'The orange header collects warm coolant from the racks.',
 'Each rack adds flow. The combined return passes through the air separator, then the buffer tank, before the CDUs.',
 'The higher route leaves room for supply branches to cross underneath and creates a high point for venting air.'
 ],
 air:[
 'The separator removes small air bubbles from the coolant.',
 'Bubbles cling to the mesh and merge. Larger bubbles rise to the top, where a float vent releases the air.',
 'All rack returns meet on this high, horizontal run. Air rises to the vent before coolant drops to the buffer tank.'
 ],
 buffer:[
 'The extra coolant in the tank slows temperature swings as rack load changes.',
 'When servers draw more power, the extra heat spreads through a larger volume of coolant. That gives the CDUs time to respond.',
 'The tank steadies return temperature before flow splits between CDUs. Cooled supply goes straight to the racks.'
 ],
 exp:[
 'The tank limits pressure swings as coolant expands and contracts.',
 'Expanding coolant lifts the diaphragm and compresses the gas. As the loop cools, gas pressure pushes liquid back.',
 'A single branch at the end of the CDU return header gives both pump inlets a common pressure reference. Flow in this branch is intermittent.'
 ],
 vent:[
 'The automatic vent releases trapped air.',
 'As air collects, the coolant level falls. The float drops to open the vent and rises to close it.',
 'Air gathers at local high points. A vent here releases pockets that could restrict flow through the header.'
 ],
 drain:[
 'This valve drains the vessel during service.',
 'The drain normally stays closed. During service, air enters the isolated vessel through a vent as coolant drains.',
 'An outlet at the bottom of the vessel lets gravity drain the coolant below the main connections.'
 ],
 bypass:[
 'The bypass maintains minimum CDU flow when rack demand falls.',
 'If rack flow drops below the combined minimum for the running CDUs, the valve routes the difference from supply to return.',
 'Normally closed, the bypass sits beyond the last rack so flow reaches the ends of both headers when it opens.'
 ]
}
export function description(part,low){
 const [purpose,how,where]=entries[part.kind]
 let position=where
 if(part.kind==='bypass'&&low)position='The bypass is open. Coolant crosses to the return beyond the last rack, maintaining flow along both headers.'
 if(part.id==='vent-a')position='Above the return header, the vent releases air from the top of the separator before coolant drops to the buffer tank.'
 if(part.kind==='drain')position=where.replace('vessel',part.id==='drain'?'buffer tank':'air separator')
 return [purpose,how,position]
}
