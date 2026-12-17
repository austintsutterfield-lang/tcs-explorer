import assert from 'node:assert/strict'
import {defaults as p,solve,testTrace,labCheck} from '../dist/cxMath.js'
const near=(x,y)=>assert(Math.abs(x-y)<1e-7, x+' differs from '+y)
for(const head of [10,80,180])for(const bore of [25,50,80])for(const branch of [0,1,8])for(const fault of [false,true])for(const filter of ['clean','loaded']){
 const z=solve({...p,head,bore},{step:4,branch,fault,filter})
 near(z.rates.reduce((a,b)=>a+b),z.Q)
 near(z.filterDP+z.branchDP+z.headerDP,z.pumpDP)
 assert(z.removed>=0&&z.removed<=100&&z.Q>0&&z.volume>0)
 if(branch)assert(z.rates.filter(Boolean).length===1)
 else near(z.rates[7],z.rates[0]*(fault?.25:1))
 if(!branch&&!fault)near(z.vMin,z.Q/8/60000/(Math.PI*(bore/2000)**2))
}
assert(solve(p,{branch:8,step:4,fault:true}).Q<solve(p,{branch:8,step:4}).Q)
assert(solve(p,{filter:'loaded'}).Q<solve(p,{filter:'clean'}).Q)
near(solve({...p,efficiency:0},{}).removed,0)
near(testTrace({fault:true,phase:'test'},12),.73)
near(testTrace({fault:true,phase:'repair'},12),0)
near(testTrace({fault:true,phase:'retest'},11),1)
assert.equal(labCheck(p,9),'pending')
assert.equal(labCheck({...p,rinseMax:10,rinseResult:15},9),'hold')
assert.equal(labCheck({...p,coolantMax:5,coolantResult:5},13),'pass')
console.log('Commissioning flow balance, pressure losses, volume, filtration, pressure trace and sample checks passed.')
