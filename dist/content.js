const entries = {
 cdu:[
 'The coolant distribution unit (CDU) circulates coolant through the racks and transfers heat to facility water.',
 'Warm coolant passes through a strainer. Two parallel pumps send it through a plate heat exchanger to the blue supply header.',
 'Shared headers let both CDUs carry the cooling load across the entire row.'
 ],
 train:[
 'Each train carries coolant through one CDU.',
 'Both trains are running. Each draws from the common return, cools its share of the flow and feeds the common supply.',
 'Parallel piping gives each CDU a direct path from the warm return, without passing through the other unit.'
 ],
 cdusupply:[
 'This header collects cooled liquid from both CDUs.',
 'Coolant rises from each heat exchanger. The two streams meet at the tee and flow straight into the rack supply main.',
 'Keeping the header level with the supply main eliminates two bends. The warm return passes above it, leaving room for the supply branches to cross underneath.'
 ],
 cdureturn:[
 'The return header divides flow from the buffer tank between the two CDUs.',
 'One drop feeds each CDU. Pump speed and resistance in each train determine how the flow splits.',
 'A header directly above the inlets allows short, straight drops. Fewer bends reduce pressure loss before the pumps.'
 ],
 filter:[
 'The Y-strainer catches debris in warm coolant returning from the racks.',
 'Coolant passes through the screen. Larger particles stay inside it. As debris builds up, the pressure drop across the screen rises.',
 'Both pumps draw through this strainer. A blockage here can reduce inlet pressure at both pumps at once.'
 ],
 pump:[
 'The pumps create the pressure difference that drives flow around the loop.',
 'Each spinning impeller pushes coolant outward. The casing slows the flow and converts some of that speed into pressure.',
 'Parallel pumps can deliver more flow at the same pressure rise. One exchanger cools their combined discharge.'
 ],
 hx:[
 'The plates transfer heat from TCS coolant to cooler facility water.',
 'Primary facility water flows down. Secondary TCS coolant rises in alternate channels. The plates keep the fluids apart.',
 'Downstream of the pumps, the exchanger removes both rack and pump heat before coolant reaches the supply header.'
 ],
 plc:[
 'The control panel distributes power, protects the pump circuits and houses the programmable logic controller (PLC).',
 'In this example, a transfer switch selects feed A or B. Each pump drive has its own breaker. A 24 V DC supply powers the controls.',
 'The PLC reads the pressure difference across the rack loop to set pump speed. It also uses supply temperature to adjust how much facility water passes through the heat exchanger.'
 ],
 vfd:[
 'Each pump has a variable frequency drive (VFD) that sets the speed of its motor.',
 'Each breaker feeds fixed-frequency, three-phase AC to L1, L2 and L3. The drive converts it to DC, then sends pulses through U, V and W to control motor voltage and frequency.',
 'The PLC sends a speed request over the green control cable. Follow the amber input and blue output bands to trace power from the control panel through each drive to its own pump.'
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
 'These two electric valves isolate one rack from both headers.',
 'Coolant flows down the blue supply and back up the orange return. In this example, a leak alarm tells both actuators to close together.',
 'The supply valve sits before the rack manifold. The return valve sits downstream of the Energy Valve, keeping the meter and the rack inside the isolated section.'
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
 'Heat passes through the copper base into the fins. Coolant flowing between the fins carries the heat away.',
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
 'The buffer tank adds coolant volume to the return side of the loop.',
 'Warm return coolant mixes with liquid already in the tank. The larger volume heats up more slowly than the incoming stream.',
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
 'This valve lets coolant out of the vessel during service.',
 'The drain normally stays closed. During service, air enters the isolated vessel through a vent as coolant drains.',
 'An outlet at the bottom of the vessel lets gravity drain the coolant below the main connections.'
 ],
 bypass:[
 'The bypass connects the supply and return headers beyond the last rack.',
 'If rack flow drops below the combined minimum for the running CDUs, the valve routes the difference from supply to return.',
 'Normally closed, the bypass sits beyond the last rack so flow reaches the ends of both headers when it opens.'
 ]
}
// One system-level consequence per equipment type, separate from the
// operating principle and the reason for the location shown in the model.
const importance={
 cdu:'The CDU lets the rack loop run at a different temperature and pressure from the facility water loop.',
 train:'With separate paths, one CDU can still serve the racks while the other is offline, up to its available capacity.',
 cdusupply:'Both CDUs feed the same header, so either one can send coolant to every rack.',
 cdureturn:'A restriction in the common return can limit flow to both CDUs at once.',
 filter:'Catching debris here protects the pumps and keeps particles out of narrow cold plate passages.',
 pump:'If flow falls too low, the chips can overheat even when the supply coolant is cold.',
 hx:'Keeping the two fluids separate lets the TCS use coolant suited to the cold plates.',
 plc:'A backup feed can take over if the active source fails. A fault on one pump circuit can trip its breaker while the other circuit stays powered.',
 vfd:'When fewer racks need coolant, slowing the pumps can save power and prevent excess pressure across the rack branches.',
 facility:'If facility water stops flowing, heat builds up even while the CDU pumps keep running.',
 supply:'The last rack gets cooled liquid directly from the CDUs, just like the first.',
 branch:'The crew can adjust flow or isolate one rack while the others keep cooling.',
 shut:'Closing the supply alone can leave a leak fed by pressure in the return header. Closing both valves blocks both paths.',
 crope:'An early alarm gives the crew a chance to catch a small leak before it spreads beyond the cabinet.',
 rrope:'A rack-specific alarm helps the crew find a leak quickly in a long row of identical racks.',
 rack:'Each rack needs enough flow to cool its processors, even when total flow through the system looks normal.',
 plate:'Good contact between the chip and the plate keeps the processor cooler at the same coolant temperature.',
 ev:'Limiting flow through one rack helps prevent it from taking coolant that other racks need.',
 return:'A restriction here can reduce flow through several racks at once, even when the supply temperature looks normal.',
 air:'Removing bubbles helps prevent air pockets from blocking coolant flow through the cold plates.',
 buffer:'When rack load rises suddenly, the extra coolant slows the temperature rise and gives the CDUs time to respond.',
 exp:'Without room for the coolant to expand, even a small rise in temperature can cause a sharp pressure increase.',
 vent:'Trapped air can leave part of the loop short of coolant after filling. The vent gives that air a way out.',
 drain:'Once the vessel is isolated, the crew can empty it for maintenance without draining the whole loop.',
 bypass:'The CDUs still need a minimum flow when rack demand drops. The bypass gives that flow a path back to the CDUs.'
}
export function description(part,low){
 const kind=part.kind==='rshut'?'shut':part.kind
 const [purpose,how,where]=entries[kind]
 let position=where
 if(part.kind==='bypass'&&low)position='The bypass is open. Coolant crosses to the return beyond the last rack, maintaining flow along both headers.'
 if(part.id==='vent-a')position='Above the return header, the vent releases air from the top of the separator before coolant drops to the buffer tank.'
 if(part.kind==='drain')position=where.replace('vessel',part.id==='drain'?'buffer tank':'air separator')
 return [purpose,how,position,importance[kind]]
}
