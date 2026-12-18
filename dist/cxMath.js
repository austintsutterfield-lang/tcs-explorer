// Example pump / filter curves describe the teaching skid only. Pressure
// examples are independent of the circulation model and its operating point.
export const defaults = {
  head:80, bore:50, length:12, headerID:150, headerLength:36, skidLitres:240,
  efficiency:90, elapsed:15, velocity:null, airTest:70, airHold:null,
  test:90, hold:null, facilityTest:null, facilityHold:null
}

// Effective lengths and losses for this training example, not site data.
// With water at 1000 kg/m³ and Darcy f = 0.025, ΔP [kPa] = k Q² for Q in L/min.
// Conductances G = 1/√k add for parallel paths with the same pressure drop.
function path(boreMM,lengthM,lossK) {
  const area=Math.PI*(boreMM/2000)**2
  const speed=1/(60000*area)
  const k=.5*(.025*lengthM/(boreMM/1000)+lossK)*speed**2
  return {k,G:1/Math.sqrt(k),speed,litres:1000*area*lengthM}
}
const end=path(80,3,24)
const cdu=path(100,4,20)

export function solve(p,s) {
  const rack=path(p.bore,p.length,20)
  const header=path(p.headerID,p.headerLength,9)
  const open=Array.from({length:8},(_,i)=>!s.branch||s.branch===i+1)
  const n=open.filter(Boolean).length

  // The two CDU jumpers connect at the skid side of the rack mains. The
  // common supply and return run feeds only the active racks and end loop.
  const outletsG=n*rack.G+end.G
  const mainG=1/Math.sqrt(header.k+1/outletsG**2)
  const systemG=mainG+2*cdu.G
  const kFilter=s.filter==='loaded'?.000095:.000015
  const Q=Math.sqrt(p.head/(.00006+kFilter+1/systemG**2))
  const headerRate=Q*mainG/systemG
  const cduRate=Q*cdu.G/systemG
  const endRate=headerRate*end.G/outletsG
  const perRack=headerRate*rack.G/outletsG
  const rates=open.map(active=>active?perRack:0)
  const velocities=rates.map(q=>q*rack.speed)
  const vMin=perRack*rack.speed
  const volume=n*rack.litres+header.litres+end.litres+2*cdu.litres+p.skidLitres
  const turns=Q*p.elapsed/volume
  return {
    Q,rates,velocities,vMin,volume,turns,headerRate,headerV:headerRate*header.speed,
    endRate,endVelocity:endRate*end.speed,cduRate,cduVelocity:cduRate*cdu.speed,
    branchDP:end.k*endRate**2,filterDP:kFilter*Q**2,headerDP:header.k*headerRate**2,
    pumpDP:p.head-.00006*Q**2,removed:100*(1-Math.exp(-p.efficiency/100*turns)),
    meets:p.velocity==null?null:vMin>=p.velocity
  }
}

// Animation seconds only. The two final tests run consecutively.
export const hydroRamp=3
export const hydroHoldEnd=hydroRamp+2
export const hydroWindow=hydroHoldEnd+2
export const hydroLeakStart=hydroRamp+.25
export function finalHydroTime(t,primary){
  return Math.max(0,Math.min(hydroWindow,t-(primary?0:hydroWindow)))
}

// Retain the original FAT and initial hydro timing. Only the final tests
// have a compressed hold followed by release before the other side starts.
export function testTrace(s,t) {
  if(s.phase==='repair')return 0
  const final=s.step===12
  const v=Math.max(0,Math.min(1,t/hydroRamp))
  const leak=s.step!==1&&s.fault&&s.phase==='test'
  const lossStart=final?hydroLeakStart:4,holdEnd=final?hydroHoldEnd:11
  const loss=leak?.27*Math.min(1,Math.max(0,(t-lossStart)/(holdEnd-lossStart))):0
  const pressure=v*v*(3-2*v)-loss
  if(!final||t<=holdEnd)return pressure
  const u=Math.min(1,(t-holdEnd)/(hydroWindow-holdEnd))
  return pressure*(1-u*u*(3-2*u))
}
