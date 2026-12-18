// Automatic close-ups use the pod's actual horizontal return span and the
// centre of its AV-02 high-point vent. Keep ease, cue and scene time together.
const pipe=[2.88,5.28,.42], vent=[5.30,5.64,.42]
const ease=u=>u<=0?0:u>=1?1:u*u*u*(10+u*(6*u-15))
export const drySeconds=18,fillSeconds=16

function frame(t,begin,end,approach,depart,target,zoom,clock){
 if(t>=begin&&t<end){
  const gain=ease(Math.min(t-begin,end-t)/.78)
  return {part:1,local:t-begin,weight:0,zoom:.86+.14*gain}
 }
 const w=ease(t<begin?(t-approach)/(begin-approach):(depart-t)/(depart-end))
 return {part:0,local:clock,target,weight:1-(1-w)**2,zoom:Math.pow(zoom,w)}
}
export function dryFrame(time){
 const t=time%drySeconds
 // The gas cart stays attached. The detail has its own moisture timeline.
 return frame(t,4.8,13.6,2.55,16.25,pipe,7.35,t<4.8?t+.85:5.6+t-13.6)
}
export function fillFrame(time){
 const t=time%fillSeconds
 // When the view pulls back, the pod fades to its unfilled state. No
 // backwards flow is shown and the fill pump stays off during the reset.
 return frame(t,6.25,12.25,4,15.15,vent,8.3,t<6.25?Math.max(-.5,t-.9):6+t-12.25)
}
export function dryCue(t){
 if(t<1.15)return 'Drying hoses connected to the pod'
 if(t<4.8)return 'Dry gas enters the headers'
 if(t<6.95)return 'Rinse water remains inside the pipe'
 if(t<11.9)return 'Dry gas carries moisture out'
 if(t<13.6)return 'The remaining droplets clear'
 return t<16?'Dry gas passes through the connected loop':'Drying hoses remain connected'
}
export function fillCue(t){
 if(t<.9)return 'The drained pod is ready for PG25'
 if(t<4)return 'PG25 fills the headers and branches'
 if(t<6.25)return 'Following air to the high-point vent'
 if(t<8.65)return 'Air escapes through the open vent'
 if(t<11.5)return 'The float rises with the coolant'
 if(t<12.25)return 'The float closes the vent outlet'
 return 'Returning to the empty pod'
}
