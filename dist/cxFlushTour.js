import {pod} from './cxPod.js'
import {headerDebris,filterDebris} from './cxDebris.js'

// The world-space targets are a straight section of the return header
// and the filter housing on the temporary skid, after the skid rotation.
const header=[2.81,5.28,.42],filter=[-3.75-1.043,1.05,-5.1+.417]
export const tourSeconds=24
export const shots=['Whole pod','Return header','Skid filter']
export const shotTimes=[.45,6.25,17.6]
const ease=n=>n<=0?0:n>=1?1:n*n*n*(10+n*(6*n-15))

// One timeline drives camera, geometry and captions. A full-pod pause
// separates the two cutaways, including at the end of each circuit.
export function flushFrame(time){
 const t=time%tourSeconds
 const part=t>=5&&t<11?1:t>=16&&t<22?2:0
 if(part){
  const local=t-(part===1?5:16)
  return {part,local,zoom:.85+.15*ease(Math.min(local,6-local)/.86),weight:0}
 }
 const h=t<14
 const u=h?Math.min((t-3)/2,(13-t)/2):Math.min((t-14)/2,(24-t)/2)
 const w=ease(u)
 return {part,local:t,target:h?header:filter,zoom:Math.pow(h?4.5:5.25,w),weight:1-(1-w)**1.65}
}
export function flushCue(t){
 if(t<3)return 'Water circulates through all eight loops'
 if(t<5)return 'Following the return header'
 if(t<8.6)return 'Loose chips lift off the pipe wall'
 if(t<11)return 'Debris travels toward the flush skid'
 if(t<14)return 'The U-bends keep both CDUs bypassed'
 if(t<16)return 'Following the return hose to the skid'
 if(t<19.4)return 'The skid filter traps the debris'
 if(t<22)return 'Filtered water returns to the tank'
 return 'The skid recirculates the water'
}
export function flushTour(s){
 const models=[pod(s),headerDebris(s),filterDebris(s)]
 return {models,part:0,manual:false}
}
