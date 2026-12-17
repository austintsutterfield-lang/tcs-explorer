// SI internally. Geometry and the three pressure-loss coefficients describe
// this teaching skid only. They are not a design curve or field limits.
export const defaults = {
  head:80, bore:50, length:12, headerID:150, headerLength:36, skidLitres:240,
  efficiency:90, elapsed:15, velocity:null, test:null, hold:null, facilityTest:null, facilityHold:null,
  cleanPct:null, cleanTemp:null, cleanTime:null, passPct:null, passTemp:null, passTime:null,
  rinseMax:null, rinseResult:null, coolantMax:null, coolantResult:null
}
const area = mm => Math.PI * (mm / 2000) ** 2
export function solve(p, s) {
  // Branch resistance consists of distributed friction and local losses.
  // Darcy f=0.025 and sum(K)=20, density=1000 kg/m³. Q in L/min, head in kPa.
  const A=area(p.bore), Ah=area(p.headerID)
  const k=(.025*p.length/(p.bore/1000)+20)*.5/(60000*A)**2
  const weights=Array.from({length:8},(_,i)=>s.branch && i+1!==s.branch?0:s.fault && s.step===4 && i===7?.25:1)
  const total=weights.reduce((a,b)=>a+b,0)
  const kFilter=s.filter==='loaded'?0.000095:0.000015
  const kHeader=.5*(.025*p.headerLength/(p.headerID/1000)+9)/(60000*Ah)**2
  const Q=Math.sqrt(p.head/(.00006+kHeader+kFilter+k/total**2))
  const rates=weights.map(w=>Q*w/total), qMin=Math.min(...rates.filter(q=>q>0))
  const volume=1000*(A*p.length*totalOpen(weights)+Ah*p.headerLength)+p.skidLitres
  const turns=Q*p.elapsed/volume
  const vMin=qMin/60000/A, velocities=rates.map(q=>q/60000/A)
  return {Q,rates,velocities,vMin,volume,turns,headerV:Q/60000/Ah,
    branchDP:k*(Q/total)**2,filterDP:kFilter*Q**2,headerDP:kHeader*Q**2,
    pumpDP:p.head-.00006*Q**2,removed:100*(1-Math.exp(-p.efficiency/100*turns)),
    meets:p.velocity===null?null:vMin>=p.velocity}
}
const totalOpen = weights=>weights.filter(Boolean).length

// Synthetic trace. After the ramp, 8 animation seconds represent one hold.
export function testTrace(s,t) {
  if(s.phase==='repair')return 0
  const v=Math.max(0,Math.min(1,t/3))
  return v*v*(3-2*v)-(s.fault && s.phase==='test'?.27*Math.min(1,Math.max(0,(t-4)/7)):0)
}
export function labCheck(p,step) {
  const [max,reading]=step===9?[p.rinseMax,p.rinseResult]:[p.coolantMax,p.coolantResult]
  return max==null||reading==null?'pending':reading>max?'hold':'pass'
}
