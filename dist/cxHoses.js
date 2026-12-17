// The skid unions point toward -X and the collector stubs face -Z.
// A single Bézier curve lets each hose rise through a broad sweep, with
// no internal corners. The discharge sits farther out than the return.
export function serviceRoute(a,b,x,filling,feed){
 const [u,h,z]=a, [,H,Z]=b
 const width=filling?1.05:feed?1.63:.943
 const controls=[
  [u-.14,h,z],[u-.75*width,h,z],[u-1.12*width,h+.28,z+.06],
  [u-1.23*width,h+1.35,z+.28],[u-.93*width,H-1.42,Z-1.56],
  [x,H-.59,Z-1.16],[x,H,Z-.79],[x,H,Z-.14]
 ]
 // Keep straight relief sections where the hose meets the ferrules.
 function sample(t){
  const work=controls.map(p=>p.slice())
  for(let n=work.length-1;n>0;n--)for(let j=0;j<n;j++){
   for(let i=0;i<3;i++)work[j][i]+=(work[j+1][i]-work[j][i])*t
  }
  return work[0]
 }
 return [a,...Array.from({length:25},(_,i)=>sample(i/24)),b]
}
