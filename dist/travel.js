// Smooth orthographic travel. Interpolate the world span and the distance
// along the flight together, so a long pan between small valves first
// pulls back to keep the intervening piping in frame.
const mix=(a,b,t)=>a+(b-a)*t
export function ease(t){
 const x=Math.max(0,Math.min(1,t))
 return x*x*(3-2*x)
}
export function flight(start,end,windowSize){
 const distance=start.target.distanceTo(end.target)
 const a=windowSize/start.scale,b=windowSize/end.scale
 const angle=Math.atan2(Math.sin(start.yaw-end.yaw),Math.cos(start.yaw-end.yaw))
 const travel=1.5*distance
 const arc=travel>.003*Math.min(a,b)
 const r0=arc?-Math.asinh((b*b-a*a+travel*travel)/(2*a*travel)):0
 const r1=arc?-Math.asinh((b*b-a*a-travel*travel)/(2*b*travel)):0
 const length=arc?r1-r0:Math.abs(Math.log(b/a))
 const duration=Math.min(1130,515+115*length+75*Math.abs(angle))
 function pose(f){
   if(f>=1)return end
   if(f<=0)return start
   const s=ease(f),r=mix(r0,r1,s)
   const u=arc?a*Math.sinh(r-r0)/(travel*Math.cosh(r)):s
   const scale=arc?start.scale*Math.cosh(r)/Math.cosh(r0):start.scale*Math.pow(end.scale/start.scale,s)
   return {
     target:start.target.clone().lerp(end.target,u),scale,
     yaw:end.yaw+angle*(1-s),el:mix(start.el,end.el,s),
     cx:mix(start.cx,end.cx,s),cy:mix(start.cy,end.cy,s)
   }
 }
 return {pose,duration}
}

// Anchor the navigation row. Measure the live panel again after its
// contents change, so interrupted changes start at the displayed height.
let resizing
export function panelChange(panel){
 const initial=panel.hidden?0:panel.offsetHeight
 resizing?.cancel()
 resizing=null
 return (focusMs=0)=>{
   if(!initial||panel.hidden||matchMedia('(prefers-reduced-motion: reduce)').matches)return
   const final=panel.offsetHeight
   if(Math.abs(final-initial)<2)return
   resizing=panel.animate([{height:initial+'px'},{height:final+'px'}],
     // Match the cutaway camera's smoothstep when the model shares this space.
     focusMs?{duration:focusMs,easing:'cubic-bezier(.333333,0,.666667,1)'}:
       {duration:290,easing:'cubic-bezier(.2,.68,.29,1)'})
 }
}
