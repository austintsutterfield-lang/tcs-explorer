import assert from 'node:assert/strict'
import {riskFor,risks,parts} from '../dist/cxRisks.js'
import {rinsePhase,rinseCue,transfer,undocked} from '../dist/cxRecovery.js'
import {stages} from '../dist/cxGuide.js'
import {flushFrame,flushCue,tourSeconds,shotTimes} from '../dist/cxFlushTour.js'
import {headerDebris,filterDebris} from '../dist/cxDebris.js'
import {Group,Vector3,CatmullRomCurve3,Mesh,BoxGeometry,MeshPhongMaterial} from '../dist/three.js'
import {dryDetail} from '../dist/cxDryDetail.js'
import {dryingKit} from '../dist/cxDrying.js'
import {loadbanks} from '../dist/cxLoadbanks.js'
import {valveMotion} from '../dist/cxValves.js'
import {serviceRoute} from '../dist/cxHoses.js'
import {connections} from '../dist/cxConnections.js'
import {defaults as p,solve,testTrace,hydroWindow,finalHydroTime} from '../dist/cxMath.js'

const near=(x,y)=>assert(Math.abs(x-y)<1e-7, x+' differs from '+y)
const area=bore=>Math.PI*(bore/2000)**2
const loss=(bore,length,K,v)=>.5*(.025*length/(bore/1000)+K)*v**2

// All eight together and each possible single rack branch. The end loop
// and both CDU jumpers must remain open for every temporary flush lineup.
for(const head of [10,80,180])for(const bore of [25,50,80])for(const branch of [0,1,2,3,4,5,6,7,8])for(const filter of ['clean','loaded']){
 const z=solve({...p,head,bore},{step:4,branch,filter})
 const n=branch?1:8
 const rackRate=z.rates.reduce((a,b)=>a+b,0)
 assert.equal(z.rates.length,8)
 assert.equal(z.velocities.length,8)
 assert(z.removed>=0&&z.removed<=100&&z.Q>0&&z.volume>0)
 assert(z.endRate>0&&z.cduRate>0&&rackRate>0)
 near(rackRate+z.endRate,z.headerRate)
 near(z.headerRate+2*z.cduRate,z.Q)
 near(z.volume,p.skidLitres+1000*(n*area(bore)*p.length+area(p.headerID)*p.headerLength+area(80)*3+2*area(100)*4))
 near(z.vMin,rackRate/n/60000/area(bore))
 near(z.headerV,z.headerRate/60000/area(p.headerID))
 near(z.endVelocity,z.endRate/60000/area(80))
 near(z.cduVelocity,z.cduRate/60000/area(100))
 for(let i=0;i<8;i++){
  const active=!branch||i+1===branch
  near(z.rates[i],active?rackRate/n:0)
  near(z.velocities[i],active?z.vMin:0)
 }
 // Independent pressure balance for each path from the skid and back.
 near(z.headerDP,loss(p.headerID,p.headerLength,9,z.headerV))
 near(z.branchDP,loss(bore,p.length,20,z.vMin))
 near(z.branchDP,loss(80,3,24,z.endVelocity))
 near(z.filterDP+z.branchDP+z.headerDP,z.pumpDP)
 near(z.filterDP+loss(100,4,20,z.cduVelocity),z.pumpDP)
}
assert(solve(p,{branch:8}).vMin>solve(p,{branch:0}).vMin)
assert(solve(p,{filter:'loaded'}).Q<solve(p,{filter:'clean'}).Q)
near(solve({...p,efficiency:0},{}).removed,0)
near(solve({...p,elapsed:0},{}).removed,0)
assert.equal(solve(p,{}).meets,null)
assert.equal(solve({...p,velocity:.01},{}).meets,true)
assert.equal(solve({...p,velocity:20},{}).meets,false)
assert.equal(p.airTest,70)
assert.equal(p.test,90)
assert.equal(p.facilityTest,null)
assert.equal(p.airHold,null)
for(const t of [3,4,5,6,8,12,30])near(testTrace({step:1,fault:true,phase:'test'},t),1)
near(testTrace({step:2,fault:true,phase:'test'},12),.73)
near(testTrace({step:12,fault:true,phase:'repair'},12),0)
near(testTrace({step:12,fault:true,phase:'retest'},11),1)
// The guide can reuse a model with a different valve lineup. Keep the
// view order and treatment sequence stable even when the text changes.
assert.equal(stages.length,16)
assert.deepEqual(stages.map(s=>s.step),[1,2,2,4,5,6,7,8,15,10,11,9,12,11,13,14])
assert.match(stages[6].title,/passivation/i)
assert.match(stages[4].why,/oil.*cold plates.*heat exchanger/i)
assert.match(stages[15].why,/CDU cooling capacity/i)
assert.equal(Object.keys(risks).length,stages.length)
for(const s of stages){
 const risk=riskFor(s)
 assert(risk?.shots.length>0 && risk.intro && risk.title)
 for(const shot of risk.shots)assert(parts[shot.part]&&shot.detail)
 for(const key of risk.related)assert(stages.some(item=>(item.lineup||item.step)===key))
}
assert.deepEqual(riskFor(stages[3]).shots.map(o=>o.part),['strainer','valve','exchanger','plate'])
assert.deepEqual(riskFor(stages[4]).shots.map(o=>o.part),['plate','exchanger'])
assert.deepEqual([0,2,7,11,13,16,18].map(rinsePhase),[0,1,2,3,4,5,0])
assert.match(rinseCue(2),/full tote/i)
assert.match(rinseCue(7),/empty tote/i)
near(transfer(13),0);near(transfer(17.95),1)
for(let frame=0;frame<18*60;frame++){
 const t=frame/60
 if(undocked(t)>0)near(transfer(t),0)
}
for(let frame=0;frame<=2*hydroWindow*60;frame++){
 const t=frame/60
 const pressures=[true,false].map(first=>testTrace({step:12},finalHydroTime(t,first)))
 assert.equal(pressures[t<hydroWindow?1:0],0)
 if(t%hydroWindow>=3&&t%hydroWindow<=11)near(Math.max(...pressures),1)
}
assert.equal(stages[1].lineup,'open')
assert.equal(stages[13].lineup,'restore')
assert.equal(stages[2].lineup,undefined)
assert.equal(stages[4].defect,'')
assert.match(stages[5].title,/rinse/i)
assert.match(stages[7].title,/final flush/i)
assert.match(stages[8].title,/dry/i)
assert.match(stages[8].phase,/delayed/i)
assert.match(stages[9].title,/connect/i)
assert.match(stages[10].body,/255-gallon/)
assert.match(stages[11].title,/glycol quality/i)
assert.match(stages[12].title,/hydrostatic/i)
assert.match(stages[12].body,/primary/i)
assert.match(stages[12].body,/secondary/i)
for(const step of [2,3,4,5,6,7,8,15]){
 const {uPaths}=connections({step})
 assert.equal(uPaths.length,2)
 for(const [i,path] of uPaths.entries()){
  near(path[0][2],i===0?1.82:-1.82)
  near(path[0][0],-5.98)
  near(path.at(-1)[0],-5.16)
  near(path[0][2],path.at(-1)[2])
  assert(path.every(point=>point[1]>3),'Bypass clears the protected roof connections')
 }
}
// Drying is optional between the accepted rinse and the CDU tie-in.
// Droplets and the pool disappear before any storage covers move.
const detail=dryDetail({})
const pool=detail.group.children.find(m=>m.geometry?.type==='PlaneGeometry')
const covers=detail.group.children.filter(m=>m.userData.ignoreFit)
assert(covers.length>=2)
const wet=pool.geometry.attributes.position.array.slice()
for(const [t,water,sealed] of [[0,true,false],[5,true,false],[8,false,false],[11,false,true],[0,true,false]]){
 detail.update(t)
 assert.equal(pool.visible,water)
 assert(covers.every(c=>c.visible===sealed))
 const positions=pool.geometry.attributes.position.array
 assert(positions.every(Number.isFinite))
 if(t===5)assert.notDeepEqual(positions,wet)
 if(t===0)assert.deepEqual(positions,wet)
}
const inlet=[-5.98,4.6,-2.44],outlet=[-5.16,5.28,-2.44]
const kit=dryingKit(inlet,outlet)
const [[feed],[vent]]=kit.paths
assert(feed.at(-1).distanceTo(new Vector3(...inlet))<1e-6)
assert(vent[0].distanceTo(new Vector3(...outlet))<1e-6)
assert(vent.at(-1).x>10)
assert(feed.every(a=>vent.every(b=>a.distanceTo(b)>.14)))
for(const [t,num] of [[4,1],[11,2],[0,1]]){
 kit.update(t)
 assert.equal(kit.group.children.filter(o=>o.visible).length,num)
}
const swap=connections({step:10,tie:'animate'})
const visible=scene=>scene.group.children.filter(o=>o.visible).length
for(const [t,tie] of [[0,'before'],[6,'after'],[0,'before']]){
 swap.update(t)
 assert.equal(visible(swap),visible(connections({step:10,tie})))
}
for(const step of [11,12])assert.equal(connections({step}).uPaths.length,0)
const fws=connections({step:12,primary:true})
const [[,valve],[,main]]=fws.labels
assert(main<valve&&valve<fws.primaryPort[0],'The test connection is on the CDU side of the valve')
assert.match(stages[14].title,/start.*CDU/i)
assert.match(stages[15].title,/load bank/i)

// Position flags should rotate on both rows, then start from the original
// position again. Assert the angle of the needle, not just the indicator color.
for(const lineup of ['open','restore']){
 const group=new Group(),ticks=[]
 valveMotion(group,{lineup},ticks)
 const needles=group.children.map(g=>g.getObjectByName('Position'))
 assert.equal(needles.length,8)
 const frame=t=>{ticks.forEach(f=>f(t));return needles.map(n=>n.rotation.z)}
 const first=frame(0),end=frame(5)
 assert(end.every((angle,i)=>Math.abs(angle-first[i])>1))
 assert.deepEqual(frame(0),first)
}
// Check the actual service runs for kinks and intersections. These are
// clearances for the illustrated geometry only.
const runs=[]
for(const [a,b,filling,feed] of [
 [[-5.41,1.089,-5.522],[-5.98,4.6,-2.44],false,true],
 [[-5.41,1.089,-4.683],[-5.16,5.28,-2.44],false,false],
 [[-6.32,.72,-5.26],[-5.98,4.6,-2.44],true,true]
]){
 const curve=new CatmullRomCurve3(serviceRoute(a,b,b[0],filling,feed).map(v=>new Vector3(...v)))
 const pts=curve.getSpacedPoints(400)
 for(let i=1;i<pts.length-1;i++){
  const x=pts[i-1],y=pts[i],z=pts[i+1]
  const radius=x.distanceTo(y)*y.distanceTo(z)*z.distanceTo(x)/(2*x.clone().sub(y).cross(z.clone().sub(y)).length())
  assert(radius>.45)
 }
 runs.push(pts)
}
assert(runs[0].every(a=>runs[1].every(b=>a.distanceTo(b)>.174)))
const banks=loadbanks({})
assert.deepEqual(banks.labels.map(a=>a[0]),['Load bank A','Load bank B'])
const hoses=banks.group.children.filter(m=>m.geometry?.type==='TubeGeometry')
assert.equal(hoses.length,16)
for(const dir of [1,-1]){
 const row=hoses.filter(h=>h.geometry.parameters.path.v0.z*dir>0)
 assert.equal(row.length,8)
 for(const color of [0x2081bf,0xd2673c])assert.equal(row.filter(h=>h.material.color.getHex()===color).length,4)
 assert(row.every(h=>h.geometry.parameters.path.v3.z*dir>0))
}
const arrows=banks.group.children.find(m=>m.isInstancedMesh&&m.userData.ignoreFit)
const initial=arrows.instanceMatrix.array.slice()
banks.update(3.4)
assert.notDeepEqual(arrows.instanceMatrix.array,initial)
banks.update(12)
assert.deepEqual(arrows.instanceMatrix.array,initial)
console.log('Commissioning sequence, drying, interfaces, EVs, hoses, flow, pressure traces and both load banks passed.')

// The flush tour always returns through the pod before changing details.
assert.match(stages[3].body,/both CDUs are bypassed/i)
assert.match(stages[3].body,/skid filter/i)
assert.doesNotMatch(stages[3].why,/bypassed|skid filter/i)
assert.match(stages[3].why,/coolant flow/i)
assert.match(stages[11].body,/DV-02.*AS-01/)
assert.match(stages[14].body,/CDU A/)
assert.deepEqual([0,4,7,12,13.5,15,19,23,24].map(t=>flushFrame(t).part),[0,0,1,0,0,0,2,0,0])
assert.deepEqual(flushFrame(0),flushFrame(tourSeconds))
for(const [i,t] of shotTimes.entries())assert.equal(flushFrame(t).part,i)
assert.match(flushCue(17),/skid filter/i)
for(let i=0;i<=tourSeconds*30;i++){
 const f=flushFrame(i/30)
 assert(f.zoom>=.84&&f.zoom<=5.26)
 assert(f.weight>=0&&f.weight<=1)
 if(f.part)assert(f.local>=0&&f.local<=6)
}
const header=headerDebris({}),skid=filterDebris({})
const solids=m=>m.group.children.filter(o=>o.visible&&['IcosahedronGeometry','DodecahedronGeometry'].includes(o.geometry?.type))
assert(solids(header).length>30)
header.update(5.9)
assert.equal(solids(header).length,0)
const initialChips=solids(skid).length
skid.update(5.9)
assert(solids(skid).length>initialChips+25)
assert(solids(skid).every(c=>c.position.x>0),'Chips stay on the inlet side of the skid filter')
skid.update(0)
assert.equal(solids(skid).length,initialChips)
const both=connections({step:12,primary:true,both:true})
const probes=[0,1].map(i=>new Mesh(new BoxGeometry(),new MeshPhongMaterial()))
probes.forEach((o,i)=>both.highlights.bind(o,i===0))
for(const t of [2,8,15,22]){
 both.update(t)
 const active=t%(2*hydroWindow)<hydroWindow?0:1
 assert.equal(probes[1-active].material.emissive.getHex(),0)
 assert.notEqual(probes[active].material.emissive.getHex(),0)
}
assert.equal(typeof arrows.orientFlow,'function')
assert.equal(arrows.geometry.type,'BufferGeometry')
console.log('Flush camera loop, debris capture, directional arrows and alternating hydro boundaries passed.')
