import {stages,references} from './cxGuide.js'
import {parts,riskFor,riskCaption,shotSeconds} from './cxRisks.js'
import {rinseCue,rinsePhase} from './cxRecovery.js'
import {fillCue,dryCue} from './cxFocusTour.js'
import {flushCue,flushFrame} from './cxFlushTour.js'
import {makeView} from './cxView.js'
import {defaults,solve,testTrace,hydroWindow,hydroRamp,hydroHoldEnd,hydroLeakStart,finalHydroTime} from './cxMath.js'

const glyph={
 gauge:'M3 18a10 10 0 1 1 18 0M5 12H3m18 0h-2M12 5V3m-5 5L5.5 6.5M12 14l5-6M9.8 15a2.2 2.2 0 1 0 4.4 0 2.2 2.2 0 1 0-4.4 0M6 21h12',
 drop:'M12 2C10 5.5 4.8 10 4.8 14.5a7.2 7.2 0 0 0 14.4 0C19.2 10 14 5.5 12 2ZM8.4 14.4q0 3.1 3.2 3.7',
 flask:'M8 3h8m-6 0v6l-6.3 9.4A1.7 1.7 0 0 0 5.2 21h13.6a1.7 1.7 0 0 0 1.5-2.6L14 9V3M7 14h10',
 verified:'M12 2 4 5v6c0 5.8 4.4 9 8 11 3.6-2 8-5.2 8-11V5ZM8.5 11.7l2.4 2.5 4.9-5.1',
 power:'M12 2v9M6.7 5.3a9 9 0 1 0 10.6 0',
 expand:'M4 10V4h6m4 0h6v6m0 4v6h-6M4 14v6h6M4 4l6 6m4 4 6 6',
 shrink:'M10 4v6H4m10 10v-6h6M4 4l6 6m4 4 6 6',
 insight:'M8.5 16c0-3.4-3.5-3.6-3.5-8a7 7 0 0 1 14 0c0 4.4-3.5 4.6-3.5 8zM9.5 19h5M11 22h2M10 9l2 2 2-2M12 11v5',
 trace:'M2 12h5l3-8 4 16 3-8h5',
 checklist:'M9 5h10a2 2 0 0 1 2 2v13H5V9M3 5l2 2 4-5M9 12h8M9 16h6',
 cube:'m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5',
 refs:'M12 6Q8 3 2 5v14q5-2 10 1 5-3 10-1V5q-6-2-10 1v14',
 list:'M4 5h1m5 0h10M4 12h1m5 0h10M4 19h1m5 0h10',
 left:'M20 12H4m7-7-7 7 7 7',right:'M4 12h16m-7-7 7 7-7 7',play:'M6 4v16l14-8z',pause:'M8 5v14M16 5v14',
 replay:'M4 11a8 8 0 1 1 2 7M4 4v7h7',fit:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6M8 8h8v8H8z',
 plus:'M4 12h16m-8-8v16',minus:'M4 12h16',tags:'M3 4h9l9 9-8 8-10-10zM8 8h.5',
 down:'m6 9 6 6 6-6',close:'M5 5l14 14M5 19 19 5',check:'M4 12l5 5L20 6',
 alert:'M12 3 2 20h20zM12 9v4m0 3v.5',info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5m0-9v.5',
 arrow:'m9 6 6 6-6 6',compare:'M12 3v18M8 6H3v12h5M16 6h5v12h-5',pulse:'M2 12h6l2-7 4 14 2-7h6',
}
const icon=k=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${glyph[k]}"/></svg>`
const action=(id,inside,cls='',attrs='')=>`<button type="button" data-cx="${id}" class="${cls}" ${attrs}>${inside}</button>`
const tool=(id,k,title)=>action(id,icon(k),'tool',`title="${title}" aria-label="${title}"`)
const expand=(title,body,open=false)=>`<details ${open?'open':''}><summary>${title}${icon('down')}</summary><div>${body}</div></details>`
const choice=(id,values,value)=>`<div class="cxChoice">${values.map(([key,title])=>action(id+'-'+key,title,'','aria-pressed="'+(value===key)+'"')).join('')}</div>`
// Keep the visible page number independent of the 3D scene used to render it.
function fresh(page){
 const {step,lineup}=stages[page-1]
 return {page,step,lineup,fault:false,branch:0,filter:'clean',sample:step===9,sampleID:'PG25-009',
   compare:false,tie:'animate',whole:false,leak:'weld',phase:'test',impact:false}
}
// Labels show the five work phases. Each section contains a direct
// navigation target for every demonstration in that phase.
const phases=[['Pressure tests',1,3,'gauge'],['Cleaning',4,9,'drop'],['Fill & sample',10,12,'flask'],['Verification',13,14,'verified'],['Startup & load',15,16,'power']]
function stageGroups(page){
 return phases.map(([name,first,last,symbol])=>{
  const links=stages.slice(first-1,last).map((s,i)=>{
   const here=first+i===page
   const note=s.step===15?'<small>If delayed</small>':''
   return action('go-'+(first+i),s.title+note+icon('arrow'),'cxStageLink'+(here?' selected':''),here?'aria-current="step"':'')
  }).join('')
  return `<div class="cxStageGroup" role="group" aria-labelledby="phase-${first}"><h3 id="phase-${first}">${icon(symbol)}${name}</h3><div>${links}</div></div>`
 }).join('')
}
const sequence=phases.map(([name,first,last])=>{
 const segment=stages.slice(first-1,last).map(({title},i)=>action('go-'+(first+i),'<i></i>','cxStop',`aria-label="Stage ${first+i} · ${title}" title="${title}"`)).join('')
 return `<div class="cxSection" data-start="${first}" data-end="${last}"><span>${name}</span><div>${segment}</div></div>`
}).join('')
export function commissioning(resizeEquipment){
 const root=document.getElementById('cx'),resume=document.getElementById('cxResume'),main=document.querySelector('main')
 const q=x=>root.querySelector(x)
 let state=fresh(1),beforeImpact=false
 const phone=matchMedia('(max-width:760px), (max-width:960px) and (max-height:540px), (pointer:coarse) and (orientation:landscape) and (max-height:540px)')
 let checking=false,expanded=false
 root.innerHTML=`<div class="cxTop">
 <div class="cxBrand"><svg viewBox="0 0 36 36" aria-hidden="true"><path fill="#123b51" stroke="none" d="M18 1 33 9.5V26L18 35 3 26V9.5Z"/><path stroke="#68e4d3" stroke-width="3" d="m10 14 8-4.5 8 4.5-8 4.5-8-4.5Zm0 6 8 4.5 8-4.5"/></svg>TCS Explorer</div>
 <div class="cxModes" role="group" aria-label="Explorer view">${action('equipment','TCS','isActive','aria-pressed="true"')}${action('guide','Commissioning'+icon('down'),'','aria-pressed="false"')}</div>
 <div class="cxSettings">${action('refs',icon('refs')+'<span>References</span>','','aria-label="References"')}</div></div>
 <div class="cxWork">
 <div class="cxScene"><div class="cxFullTitle"></div><div class="cxHead"></div>
 <div class="cxStage" role="group" aria-label="3D demonstration"><div class="cxShadow"></div><canvas></canvas><div class="cxTags"></div></div>
 <div class="cxLegend" role="group" aria-label="Zoom to a component"></div><div class="cxTools">${tool('motion','pause','Pause animation')}<i></i>${tool('out','minus','Zoom out')}${tool('in','plus','Zoom in')}${tool('fit','fit','Fit to view')}<i></i>${tool('tags','tags','Toggle numbered markers')}${tool('expand','expand','Expand model')}</div>
 </div>
 <aside class="cxAside">
 <div class="cxPhoneTabs" role="group" aria-label="Stage details">
 ${action('overview',icon('refs')+'Overview')}
 ${action('verify',icon('checklist')+'Verify','','aria-label="What to verify"')}
 ${action('risks',icon('pulse')+'Tie-in risks','','aria-label="See risks after tie-in"')}
 </div>
 <div class="cxRail"><span></span>${action('stages',icon('list')+'All stages')}</div><div class="cxRead"></div></aside>
 </div>
 <div class="cxFooter">${action('prev',icon('left')+'Previous','navButton')}
 <div role="navigation" class="cxSequence" aria-label="Walkthrough phases">${sequence}</div>
 ${action('stages','','cxCompact')}${action('backGuide','<span>'+icon('left')+'</span><span><small>Back to</small><strong></strong></span>','cxBack')}${action('stages',icon('list')+'All stages','cxPhoneList','aria-haspopup="dialog"')}${action('next','Next stage'+icon('right'),'navButton solid')}</div>
 <dialog class="cxModal" aria-labelledby="cxModalTitle"></dialog>`
 const read=q('.cxRead'),dialog=q('dialog'),stage=q('.cxStage')
 let view=null
 const btn=id=>q('[data-cx="'+id+'"]')
 // The mobile layout uses the existing cue, choices and verification text.
 // Only move controls at layout changes so camera and playback are uninterrupted.
 const scene=q('.cxScene'),head=q('.cxHead')
 function setExpanded(value){
  expanded=value&&phone.matches
  root.classList.toggle('cxFull',expanded)
  const b=btn('expand')
  b.title=expanded?'Return to stage details':'Expand model'
  b.setAttribute('aria-label',b.title)
  b.setAttribute('aria-pressed',String(expanded))
  b.innerHTML=icon(expanded?'shrink':'expand')
 }
 function arrange(){
  const small=phone.matches
  root.classList.toggle('cxPhone',small)
  if(!small&&expanded)setExpanded(false)
  if(!small)checking=false
  const pane=state.impact?'risks':checking?'verify':'overview'
  root.dataset.pane=pane
  root.style.setProperty('--cxProgress',(100*state.page/stages.length)+'%')
  const status=q('.cxNow'),condition=q('.cxScenario')
  const detail=read.querySelector('details')
  if(small){
   for(const b of q('.cxPhoneTabs').children)b.setAttribute('aria-pressed',String(b.dataset.cx===pane))
   btn('risks').hidden=!riskFor(state)
   if(detail)detail.open=checking
   if(status)head.append(status)
   if(condition){
    if(expanded)head.append(condition)
    else read.querySelector('h1').after(condition)
   }
   q('.cxFullTitle').textContent=read.querySelector('h1').textContent
   btn('prev').setAttribute('aria-label','Previous stage')
  }else{
   if(status&&status.parentElement!==read)read.querySelector('.cxNote').after(status)
   if(condition&&condition.parentElement!==head)head.append(condition)
   btn('prev').removeAttribute('aria-label')
  }
  scene.classList.toggle('cxHasCue',!!status)
  if(small)requestAnimationFrame(scrollHint)
 }
 function scrollHint(){
  if(!phone.matches)return
  read.parentElement.classList.toggle('moreBelow',read.scrollHeight-read.clientHeight-read.scrollTop>4)
 }
 read.addEventListener('scroll',scrollHint,{passive:true})
 new ResizeObserver(scrollHint).observe(read)
 phone.addEventListener('change',()=>{
  if(!view)return
  const detail=read.querySelector('details')
  if(detail)detail.open=false
  arrange();read.scrollTop=0
 })
 if(phone.matches)setExpanded(false)
 function motion(){
  const b=btn('motion')
  b.title=view.running?'Pause animation':'Play animation'
  b.setAttribute('aria-label',b.title);b.innerHTML=icon(view.running?'pause':'play')
 }
 function cue(t){
  const s=state
  if(s.lineup==='open')return t<4?'Opening the branch valves and bypass':'Manual open · flow paths connected'
  if(s.lineup==='restore')return t<3?'Energy valves returning to automatic control':t<4?'Releasing the end bypass':'Automatic control · valves modulating'
  if(s.step===4)return s.fault&&t>=16&&t<22?'Chips build up on the loaded skid filter':flushCue(t)
  if(s.step===2){
   if(s.phase==='repair')return 'Test boundary isolated for repair'
   if(t<3)return 'Pressurizing the installed pod'
   if(s.fault&&s.phase==='test'&&t>4)return 'Pressure loss at the '+s.leak
   return t<11?'Checking the field joints':'Inspection complete'
  }
  if(s.step===12){
   if(s.phase==='repair')return 'Secondary side isolated for repair'
   const primary=t<hydroWindow,tau=finalHydroTime(t,primary)
   const side=primary?'Primary':'Secondary'
   return side+' · '+(tau<hydroRamp?'Pumping':tau>=hydroHoldEnd?'Releasing pressure':!primary&&s.fault&&s.phase==='test'&&tau>hydroLeakStart?'Pressure loss':primary?'Holding at the facility boundary':'Holding at the CDU joints and pod')
  }
  if(s.step===15)return dryCue(t)
  if(s.step===13)return ['Reviewing the approved profile','Adjusting supply temperature','Adjusting differential pressure','Applying the settings','Starting CDU A','Checking CDU A running status'][Math.min(5,Math.floor(t/2))]
  if(s.step===14)return t<2?'Circulating through both banks':t<6?'Adding heat to both rows':t<9?'Holding the test load':'Reducing the heat load'
  if(s.step===1)return t<3?'Air compressor connected':t<3.5?'Test section isolated':t<4.5?'Relieving pressure on the hose side':t<5?'Hose side verified at zero':t<6?'Removing the air hose':'Hose removed · gauge remains on test'
  if(s.step===6)return rinseCue(t)
  if(s.step===7)return t<3.5?'Adding passivation chemicals':t<9?'Circulating through the pod':t<10?'Teal marks the protective film':t<13.8?'Rust grows on the untreated surface':'Protected and untreated stainless pipe'
  if(s.step===9)return s.compare?'':t>=4?'PG25-009 collected at DV-02':t<1?'Positioning the sample bottle':'Drawing PG25 from the air separator drain'
  if(s.step===10)return t<.5?'U-bend installed · CDU disconnected':t>=6?'Supply and return connected':t<2.65?'Removing the U-bend':t<3.5?'Removing the nozzle covers':'Fitting the two permanent pipes'
  if(s.step===11)return fillCue(t)
  return ''
 }
 function onTick(t,index){
  if(state.impact){
   const risk=riskFor(state),tile=q('.cxRiskCard'),shot=risk.shots[index]
   if(+tile.dataset.index!==index){
    tile.dataset.index=index
    tile.querySelector('h3').textContent=partName(shot)
    tile.querySelector('p').textContent=riskCaption(state,shot)
    q('.cxSubject').innerHTML='<b></b>'+partName(shot)
    stage.setAttribute('aria-label',risk.title+' · '+parts[shot.part])
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
     tile.animate([{opacity:.28},{opacity:1}],{duration:450,easing:'ease-out'})
   }
   q('.cxRiskTrack')?.querySelectorAll('i').forEach((bar,i)=>{
    const progress=i<index?1:i>index?0:t/shotSeconds-index
    bar.style.transform='scaleX('+progress+')'
   })
   return
  }
  if(state.step===7||state.step===15||state.step===11&&!state.lineup){
   const heading=state.step===7?(index?'Passivated and untreated pipe':'Passivation loop'):
     state.step===15?(index?'Inside the return header':'Drying the pod'):
     index?'High-point vent · AV-02':'PG25 fill pump'
   const subject=q('.cxSubject')
   if(subject.textContent!==heading)subject.innerHTML='<b></b>'+heading
  }
  const el=q('#cxCue')
  if(el){
   const msg=cue(t)
   if(el.textContent!==msg){
    el.textContent=msg
    const cycle=q('.cxCycle')
    if(cycle){
     const phase=rinsePhase(t)
     Array.from(cycle.children).forEach((item,i)=>item.classList.toggle('active',i===phase))
    }
   }
  }
  if(state.step===4&&!state.impact){
   const header=q('.cxSubject')
   const {part}=flushFrame(t)
   const subject=['Whole pod · CDUs bypassed','Return header','Temporary skid filter'][part]
   if(header.textContent!==subject){
    header.innerHTML='<b></b>'+subject
    const key=q('.cxFlowKey')
    key.dataset.part=part
    key.innerHTML=[['Supply','Hose loops','Return'],['Flush water','Loose chips'],['Skid inlet','Filter media','Clean outlet']][part].map(text=>'<span>'+text+'</span>').join('')
   }
  }
  if(state.step===12&&el){
   el.parentElement.classList.toggle('secondary',state.phase==='repair'||t>=hydroWindow)
  }
 }
 function sync(){
  const s=state
  const current=stages[s.page-1],risk=riskFor(s)
  const name=s.impact?partName(risk.shots[0]):s.step===15?'Drying the pod':current.subject
  const canCompare=s.impact&&[4,5].includes(s.step)
  // A condition button can live in the phone reading panel until the next sync.
  head.innerHTML=`<div class="cxSubject"><b></b>${name}</div>`+
    (canCompare||!s.impact&&current.defect&&!s.whole?choice('condition',[['good',s.impact?'Clean':'As planned'],['fault',s.impact?s.step===5?'Oil film':'Debris':current.defect]],s.fault?'fault':'good'):'')
  head.querySelector('.cxChoice')?.classList.add('cxScenario')
  q('.cxRail span').textContent=s.impact?'After tie-in':current.phase
  const title=s.impact?risk.title:current.title
  stage.setAttribute('aria-label',title+' · '+name+'. Drag to rotate, scroll to zoom.')
  const issue=s.fault&&s.phase==='test'&&!s.compare
  let copy=current.body,note=issue?current.problem:current.why
  if(s.phase==='repair')note='The isolated boundary is at zero pressure in this example. Only authorized personnel can verify safe conditions and complete a repair.'
  if(s.phase==='retest')note='The repaired joint is included in a new witnessed test. Keep the original failure, repair and retest records together.'
  if(!s.impact&&s.step===9&&s.compare){
   copy='Sample PG25-009 from the air separator drain meets the specified checks. PG25-010 is on hold because its glycol concentration falls outside the approved range.'
   note='Two clear samples can have different glycol concentrations. A lab check catches dilution that could weaken corrosion protection and allow deposits to form.'
  }
  const subhead=s.phase==='repair'?'Repair hold point':s.phase==='retest'?'Witness the retest':issue?'What went wrong':'Why it matters'
  const intro=s.impact?impactControls(current,risk):`<h1 tabindex="-1" aria-live="polite">${title}</h1><p class="cxIntro">${copy}</p>
  ${s.step===15?'<p class="cxDelay">'+icon('info')+'<span>Dry the piping only if the PG25 fill will be delayed after the final flush and drain.</span></p>':''}
  <div class="cxNote ${issue?'warn':''}"><div class="cxMedallion">${icon(issue?'alert':'insight')}</div><div><h3>${subhead}</h3><p>${note}</p></div></div>`
  const status=s.impact?'':(cue(0)?`<div class="cxNow">${icon('trace')}<span id="cxCue" class="cxCue">${cue(0)}</span></div>`:'')
  const riskButton=s.impact||!risk?'':action('impact','<span>'+icon('pulse')+'</span>See risks after tie-in'+icon('right'),'cxRiskButton')
  const tail=s.impact?'':stageControls()+expand(icon('checklist')+'What to verify','<p>'+current.check+'</p>')
  const scroll=read.scrollTop,open=Array.from(read.querySelectorAll('details[open] summary'),x=>x.textContent)
  read.innerHTML=intro+status+riskButton+tail
  if(scroll>0)for(const el of read.querySelectorAll('details'))if(open.includes(el.querySelector('summary').textContent))el.open=true
  arrange()
  read.scrollTop=scroll
  root.querySelectorAll('.cxSection').forEach(el=>{
   const active=s.page>=+el.dataset.start&&s.page<=+el.dataset.end
   el.classList.toggle('current',active)
   el.classList.toggle('past',s.page>+el.dataset.end)
   if(active)q('.cxCompact').innerHTML=el.firstChild.textContent+icon('down')
  })
  root.querySelectorAll('.cxStop').forEach((b,i)=>{
    b.classList.toggle('past',i+1<s.page)
    b.setAttribute('aria-current',s.page===i+1?'step':'false')
  })
  btn('prev').disabled=s.page===1&&!s.impact
  if(s.impact)q('.cxBack strong').textContent=current.title
  btn('next').innerHTML=s.page===stages.length?'Restart'+icon('replay'):
    'Next stage'+icon('right')
 }
 function show(keep=false){
  state.pressure=t=>testTrace(state,t)
  state.target=state.step===1?defaults.airTest:defaults.test
  if(state.step===12){
   const facility={step:12,target:defaults.facilityTest,fault:false,phase:'test'}
   facility.pressure=t=>testTrace(facility,t)
   state.facility=facility
  }
  state.flow=solve(defaults,state);state.rate=state.flow.Q
  sync();view.load(state,keep);motion()
 }
 function partName(shot){
  if(!state.fault&&shot.part==='oilyPlate')return 'Clean cold plate'
  if(!state.fault&&shot.part==='oilyExchanger')return 'Clean heat exchanger'
  return parts[shot.part]
 }
 function impactControls(current,risk){
  const first=risk.shots[0]
  const track=risk.shots.length>1?`<div class="cxRiskTrack" aria-hidden="true">${risk.shots.map(()=>'<span><i></i></span>').join('')}</div>`:''
  return `<div class="cxSource">${icon('cube')}${current.title}</div>
   <h1 tabindex="-1" aria-live="polite">${risk.title}</h1>
   <p class="cxIntro">${risk.intro}</p>
   ${track}
   <div class="cxNote ${state.fault?'warn':''} cxRiskCard" data-index="0"><div class="cxMedallion">${icon(state.fault?'alert':'check')}</div>
    <div><h3>${partName(first)}</h3><p>${riskCaption(state,first)}</p></div></div>`
 }
 function stageControls(){
  const s=state,k=s.step
  if(s.lineup)return '<div class="cxFlowKey valveKey '+s.lineup+'"><span>'+(s.lineup==='open'?'Closed':'Automatic')+'</span><span>Manual open</span></div>'
  if(k===1)return action('refs','FAT standards'+icon('arrow'),'cxLink')
  if(k===2||k===12){
   if(!s.fault)return ''
   return choice('leak',[['clamp','Clamp'],['weld','Weld'],['gasket','Gasket']],s.leak)+
    action('repair',s.phase==='test'?'Show safe repair state':s.phase==='repair'?'Watch retest':'Replay leak','cxAction')
  }
  if(k===4)return '<div class="cxFlowKey"><span>Supply</span><span>Hose loops</span><span>Return</span></div>'
  if(k===5||k===6){
   const whole=action('whole',icon('cube')+(s.whole?(k===5?'See inside the pipe':'Show the tote exchange'):'Show the whole pod'),'cxAction')
   if(k===6)return '<div class="cxCycle" aria-hidden="true"><i class="active"></i>'+('<i></i>'.repeat(5))+'</div>'+whole
   return whole
  }
  if(k===9)return choice('sample',[['draw','Collect sample'],['results','Compare results']],s.compare?'results':'draw')+
    (s.compare?'<div class="cxResults"><div><b>PG25-009</b><span>Within spec</span></div><div><b>PG25-010</b><span>Hold for review</span></div></div>':'')
  if(k===14)return '<div class="cxFlowKey cxBanks"><span>Supply</span><span>Return</span></div>'
  return ''
 }
 function modal(kind){
  const title={stages:'All stages',refs:'References and limits'}[kind]
  let content=''
  dialog.classList.toggle('cxStages',kind==='stages')
  if(kind==='stages')content=stageGroups(state.page)
  if(kind==='refs')content=`<p>This walkthrough illustrates one project sequence. It cannot authorize a pressure test, chemical treatment or equipment startup.</p>
   <p>The inspection and test plan defines factory acceptance. Have the design authority confirm the governing code, edition, jurisdiction, test boundaries and OEM limits. The ASME references describe different scopes.</p>`+
   references.map(({title,body,url})=>`<a href="${url}" target="_blank" rel="noopener noreferrer"><b>${title} ↗</b>${body}</a>`).join('')+
   `<p>External references require internet access. The models and examples work offline.</p>`
  dialog.innerHTML=`<div class="cxDialogTitle"><h2 id="cxModalTitle">${title}</h2>${tool('close','close','Close')}</div><div class="cxDialogBody">${content}</div>`
  dialog.showModal()
  if(kind==='stages'){
   const current=q('.cxStageLink.selected')
   current.focus({preventScroll:true})
   current.scrollIntoView({block:'center'})
  }
 }
 function go(n){
  if(n<1||n>stages.length)return
  dialog.close()
  checking=false;state=fresh(n)
  read.scrollTop=0;show()
  if(!expanded)read.querySelector('h1').focus({preventScroll:true})
 }
 const modes=q('.cxModes'),settings=q('.cxSettings')
 const tcs=btn('equipment'),guide=btn('guide')
 function changeMode(training){
  if(training)settings.before(modes)
  else resume.append(modes)
  tcs.classList.toggle('isActive',!training)
  guide.classList.toggle('isActive',training)
  tcs.setAttribute('aria-pressed',String(!training))
  guide.setAttribute('aria-pressed',String(training))
  if(training)guide.setAttribute('aria-haspopup','dialog')
  else guide.removeAttribute('aria-haspopup')
  document.body.classList.toggle('training',training)
  main.inert=training;root.hidden=!training;resume.hidden=training
  // Create the walkthrough on first use, then retain its current stage.
  if(training&&!view){
   view=makeView(stage,onTick)
   show()
  }else view?.setActive(training)
  if(!training)resizeEquipment()
  const activeMode=training?guide:tcs
  activeMode.focus({preventScroll:true})
 }
 resume.onclick=e=>{if(guide.contains(e.target))changeMode(true)}
 function back(){
  checking=false;state.impact=false;state.fault=beforeImpact
  read.scrollTop=0;show()
  if(!expanded)read.querySelector('h1').focus({preventScroll:true})
 }
 function handle(id){
  const s=state,[key,part]=id.split('-')
  if(key==='go'){go(+part);return}
  if(['refs','stages'].includes(id)){modal(id);return}
  if(id==='close'){dialog.close();return}
  if(id==='expand'){
   setExpanded(!expanded);arrange()
   return
  }
  if(id==='overview'||id==='verify'||id==='risks'){
   if(id==='risks'){
    if(!s.impact)handle('impact')
   }else{
    if(s.impact)back()
    checking=id==='verify'
    arrange()
   }
   read.scrollTop=0
   return
  }
  if(id==='prev'||id==='next'){
   if(s.impact){back();return}
   go(id==='prev'?s.page-1:s.page%stages.length+1);return
  }
  if(id==='equipment'){changeMode(false);return}
  if(id==='guide'){modal('stages');return}
  if(id==='motion'){view.toggle();motion();return}
  if(id==='in'||id==='out'){view.magnify(id==='in'?1.2:1/1.2);return}
  if(id==='fit'){view.reset();return}
  if(id==='tags'){btn('tags').setAttribute('aria-pressed',view.labels());return}
  if(id==='impact'&&riskFor(s)){checking=false;beforeImpact=s.fault;s.impact=true;s.fault=true;read.scrollTop=0;show();return}
  if(id==='backGuide'){back();return}
  if(key==='condition'){
   s.fault=part==='fault'
   if(!s.impact){
    s.phase='test'
    if(s.step===4)s.filter=s.fault?'loaded':'clean'
   }
  }
  if(key==='sample'){s.compare=part==='results';show();return}
  if(id==='whole'){s.whole=!s.whole;s.compare=s.fault=false;show();return}
  if(key==='leak'){s.leak=part;s.phase='test'}
  if(id==='repair')s.phase=({test:'repair',repair:'retest',retest:'test'})[s.phase]
  show(true)
 }
 root.onclick=e=>{
  if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();return}
  const target=e.target.closest('[data-cx]')
  if(target){
   const id=target.dataset.cx
   handle(id)
   if(e.detail===0&&!target.isConnected&&!dialog.open&&!id.startsWith('go-'))(btn(id)||read.querySelector('h1')).focus({preventScroll:true})
  }
 }
 document.addEventListener('keydown',e=>{
  if(root.hidden||dialog.open||e.ctrlKey||e.metaKey||e.altKey||['SELECT','INPUT'].includes(e.target.tagName))return
  if(expanded&&e.key==='Escape'){e.preventDefault();handle('expand');return}
  const id={ArrowRight:'next',ArrowLeft:'prev','+':'in','=':'in','-':'out',Escape:state.impact?'backGuide':'fit',' ':'motion'}[e.key]
  if(!id||e.key===' '&&e.target.closest('button,summary'))return
  e.preventDefault();handle(id)
 })
 resume.append(modes)
}

