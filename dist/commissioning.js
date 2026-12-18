import {stages,references} from './cxGuide.js'
import {parts,riskFor,riskCaption,shotSeconds} from './cxRisks.js'
import {rinseCue,rinsePhase} from './cxRecovery.js'
import {flushCue,flushFrame} from './cxFlushTour.js'
import {makeView} from './cxView.js'
import {defaults,solve,testTrace,hydroWindow,finalHydroTime} from './cxMath.js'

const glyph={
 insight:'M8.5 16c0-3.4-3.5-3.6-3.5-8a7 7 0 0 1 14 0c0 4.4-3.5 4.6-3.5 8zM9.5 19h5M11 22h2M10 9l2 2 2-2M12 11v5',
 trace:'M2 12h5l3-8 4 16 3-8h5',
 checklist:'M9 5h10a2 2 0 0 1 2 2v13H5V9M3 5l2 2 4-5M9 12h8M9 16h6',
 cube:'m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5',
 refs:'M12 6Q8 3 2 5v14q5-2 10 1 5-3 10-1V5q-6-2-10 1v14',
 gear:'M3 6h5m4 0h9M3 18h10m4 0h4M3 12h12m4 0h2M8 4v4h4V4ZM13 16v4h4v-4zM15 10v4h4v-4z',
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
const pad=n=>String(n).padStart(2,'0')
const format=(n,d=0)=>n.toLocaleString('en-US',{maximumFractionDigits:d,minimumFractionDigits:d})
const expand=(title,body,open=false)=>`<details ${open?'open':''}><summary>${title}${icon('down')}</summary><div>${body}</div></details>`
const choice=(id,values,value)=>`<div class="cxChoice">${values.map(([key,title])=>action(id+'-'+key,title,'','aria-pressed="'+(value===key)+'"')).join('')}</div>`
// Keep the visible page number independent of the 3D scene used to render it.
function fresh(page){
 const {step,lineup}=stages[page-1]
 return {page,step,lineup,fault:false,branch:0,filter:'clean',sample:step===9,sampleID:'PG25-009',
   compare:false,tie:'animate',whole:false,leak:'clamp',phase:'test',impact:false}
}
// Labels show the five work phases. Each section contains a direct
// navigation target for every demonstration in that phase.
const phases=[['Pressure tests',1,3],['Cleaning',4,9],['Fill & sample',10,12],['Verification',13,14],['Startup & load',15,16]]
const sequence=phases.map(([name,first,last])=>{
 const segment=stages.slice(first-1,last).map(({title},i)=>action('go-'+(first+i),'<i></i>','cxStop',`aria-label="Stage ${first+i} · ${title}" title="${title}"`)).join('')
 return `<div class="cxSection" data-start="${first}" data-end="${last}"><span>${name}</span><div>${segment}</div></div>`
}).join('')
const configGroups=[
 ['Pressure tests',[
  ['airTest','Pneumatic FAT · psig',.01,10000],['airHold','FAT hold · min',.01,10000],
  ['test','TCS test pressure · psig',.01,10000],['hold','TCS hold · min',.01,10000],['facilityTest','Facility test · psig',.01,10000],['facilityHold','Facility hold · min',.01,10000]]],
]
export function commissioning(resizeEquipment){
 const root=document.getElementById('cx'),resume=document.getElementById('cxResume'),main=document.querySelector('main')
 const q=x=>root.querySelector(x)
 let state=fresh(1),cfg={...defaults},beforeImpact=false
 root.innerHTML=`<div class="cxTop">
 <div class="cxBrand"><svg viewBox="0 0 36 36" aria-hidden="true"><path fill="#123b51" stroke="none" d="M18 1 33 9.5V26L18 35 3 26V9.5Z"/><path stroke="#68e4d3" stroke-width="3" d="m10 14 8-4.5 8 4.5-8 4.5-8-4.5Zm0 6 8 4.5 8-4.5"/></svg>TCS Explorer</div>
 <div class="cxModes">${action('equipment','Equipment')}${action('guide','Commissioning','isActive')}</div>
 <div class="cxSettings">${action('refs',icon('refs')+'<span>References</span>','','aria-label="References"')}${action('settings',icon('gear')+'<span>Settings</span>','','aria-label="Settings"')}</div></div>
 <div class="cxWork">
 <div class="cxScene"><div class="cxHead"></div>
 <div class="cxStage" role="group" aria-label="3D demonstration"><div class="cxShadow"></div><canvas></canvas><div class="cxTags"></div></div>
 <div class="cxLegend" role="group" aria-label="Zoom to a component"></div><div class="cxTools">${tool('motion','pause','Pause animation')}<i></i>${tool('out','minus','Zoom out')}${tool('in','plus','Zoom in')}${tool('fit','fit','Fit to view')}<i></i>${tool('tags','tags','Toggle numbered markers')}</div>
 </div>
 <aside class="cxAside"><div class="cxRail"><span></span>${action('stages',icon('list')+'All stages')}</div><div class="cxRead"></div></aside>
 </div>
 <div class="cxFooter">${action('prev',icon('left')+'Previous','navButton')}
 <div role="navigation" class="cxSequence" aria-label="Walkthrough phases">${sequence}</div>
 ${action('stages','','cxCompact')}${action('next','Next stage'+icon('right'),'navButton solid')}</div>
 <dialog class="cxModal" aria-labelledby="cxModalTitle"></dialog>`
 const read=q('.cxRead'),dialog=q('dialog'),stage=q('.cxStage')
 const view=makeView(stage,onTick)
 const btn=id=>q('[data-cx="'+id+'"]')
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
  if(s.step===12){
   if(s.phase==='repair')return 'Secondary side isolated for repair'
   const primary=t<hydroWindow,tau=finalHydroTime(t,primary)
   const side=primary?'Primary':'Secondary'
   return side+' · '+(tau<3?'Pumping':tau>=11?'Releasing pressure':!primary&&s.fault&&s.phase==='test'&&tau>4?'Pressure loss':primary?'Holding at the facility boundary':'Holding at the CDU joints and pod')
  }
  if(s.step===15)return t<2?'Rinse water remains at low points':t<5?'Dry gas sweeps through the piping':t<8?'Moisture leaves through the outlet':t<10.25?'Checking dryness and sealing the ports':'Piping sealed until tie-in'
  if(s.step===13)return ['Reviewing the approved profile','Adjusting supply temperature','Adjusting differential pressure','Applying the settings','Starting CDU A','Checking CDU A running status'][Math.min(5,Math.floor(t/2))]
  if(s.step===14)return t<2?'Circulating through both banks':t<6?'Adding heat to both rows':t<9?'Holding the test load':'Reducing the heat load'
  if(s.step===1)return t<3?'Air compressor connected':t<3.5?'Test section isolated':t<4.5?'Relieving pressure on the hose side':t<5?'Hose side verified at zero':t<6?'Removing the air hose':'Hose removed · gauge remains on test'
  if(s.step===6)return rinseCue(t)
  if(s.step===7)return s.compare||t>=9?'Teal shows the enlarged protective film':t<3.5?'Adding passivation chemicals':'Circulating through the pod'
  if(s.step===9)return s.compare?'':t>=4?'PG25-009 collected at DV-02':t<1?'Positioning the sample bottle':'Drawing PG25 from the air separator drain'
  if(s.step===10)return t<.5?'U-bend installed · CDU disconnected':t>=6?'Supply and return connected':t<2.65?'Removing the U-bend':t<3.5?'Removing the nozzle covers':'Fitting the two permanent pipes'
  if(s.step===11)return t<3?'Drawing PG25 from the tote':s.fault?'Air pocket at the high point':t<7?'Venting at the high points':'Fill and vent cycle complete'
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
  if(state.step===7&&!state.compare){
   const heading=index?'Passivated and untreated pipe':state.whole?'Whole pod':'Passivation loop'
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
  if(state.step===12&&!state.impact){
   for(const [key,c,h] of [['facility',state.facility,cfg.facilityHold],['secondary',state,cfg.hold]]){
    const primary=key==='facility',tau=state.phase==='repair'?0:finalHydroTime(t,primary)
    const box=q('#cx-'+key),v=c.pressure(tau)
    const focus=state.phase==='repair'?'secondary':t<hydroWindow?'facility':'secondary'
    box.classList.toggle('highlight',key===focus)
    if(el)el.parentElement.classList.toggle('secondary',focus==='secondary')
    box.querySelector('b').textContent=c.target===null?format(v*100)+'%':format(v*c.target,1)+' psig'
    box.querySelector('i').style.transform='scaleX('+v+')'
    const msg=state.phase==='repair'?'Depressurized':!primary&&tau===0?'Waiting':tau>=hydroWindow?'Complete':tau>=11?'Releasing':tau<3?'Rising':c.fault&&c.phase==='test'&&tau>4?'Pressure loss':h==null?'Holding':format(h*(tau-3)/8,1)+' / '+h+' min'
    box.querySelector('small').textContent=msg
   }
   return
  }
  const span=q('#cxPressure')
  if(!span||t>=11&&span.dataset.complete)return
  span.dataset.complete=t>=11?'yes':''
  const p=state.target,h=state.step===1?cfg.airHold:cfg.hold
  const v=testTrace(state,t)
  span.textContent=p===null?format(v*100)+'%':format(v*p,1)+' psig'
  q('#cxClock').textContent=state.phase==='repair'?'Zero pressure':t<3?'Ramp':h===null?(t>=11?'End of hold':'Hold'):format(h*Math.min(1,(t-3)/8),1)+' / '+h+' min'
  q('#cxCurve').setAttribute('points',Array.from({length:67},(_,i)=>{
   const x=Math.min(i/6,t,11);return (2+x*26)+','+(49-testTrace(state,x)*43)
  }).join(' '))
 }
 function sync(){
  const s=state
  const current=stages[s.page-1],risk=riskFor(s)
  const name=s.impact?partName(risk.shots[0]):s.step===15?(s.whole?'CDUs bypassed':'Stainless pipe'):
    s.step===7&&s.compare?'Passivated and untreated pipe':current.subject
  const example=!s.impact&&!s.lineup&&[1,2].includes(s.step)?' · '+s.target+' psig example':''
  const air=s.step===11&&!s.lineup,canCompare=s.impact&&([4,5,6,7,8].includes(s.step)||air)
  q('.cxHead').innerHTML=`<div class="cxSubject"><b></b>${name}${example}</div>`+
    (canCompare||!s.impact&&current.defect&&!s.whole?choice('condition',[['good',s.impact?air?'Vented':'Clean':'As planned'],['fault',s.impact?air?'Air pocket':s.step===5?'Oil film':'Deposits':current.defect]],s.fault?'fault':'good'):'')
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
  if(s.step===7&&s.compare)copy='The teal layer represents the protective film on treated stainless pipe. On the untreated surface, residual free iron has started to rust.'
  const subhead=s.phase==='repair'?'Repair hold point':s.phase==='retest'?'Witness the retest':issue?'What went wrong':'Why it matters'
  const intro=s.impact?impactControls(current,risk):`<h1 tabindex="-1" aria-live="polite">${title}</h1><p class="cxIntro">${copy}</p>
  ${s.step===15?'<p class="cxDelay">'+icon('info')+'<span>Dry the piping only if the PG25 fill will be delayed after the final flush and drain.</span></p>':''}
  <div class="cxNote ${issue?'warn':''}"><div class="cxMedallion">${icon(issue?'alert':'insight')}</div><div><h3>${subhead}</h3><p>${note}</p></div></div>`
  const status=s.impact?'':(cue(0)?`<div class="cxNow">${icon('trace')}<span id="cxCue" class="cxCue">${cue(0)}</span></div>`:'')
  const riskButton=s.impact?'':action('impact','<span>'+icon('pulse')+'</span>See risks after tie-in'+icon('right'),'cxRiskButton')
  const tail=s.impact?'':stageControls()+expand(icon('checklist')+'What to verify','<p>'+current.check+'</p>')
  const scroll=read.scrollTop,open=Array.from(read.querySelectorAll('details[open] summary'),x=>x.textContent)
  read.innerHTML=intro+status+riskButton+tail
  if(scroll>0)for(const el of read.querySelectorAll('details'))if(open.includes(el.querySelector('summary').textContent))el.open=true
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
  btn('next').innerHTML=s.impact?'Back to guide'+icon('right'):s.page===stages.length?'Restart'+icon('replay'):
    'Next stage'+icon('right')
 }
 function show(keep=false){
  state.pressure=t=>testTrace(state,t)
  state.target=state.step===1?cfg.airTest:cfg.test
  if(state.step===12){
   const facility={step:12,target:cfg.facilityTest,fault:false,phase:'test'}
   facility.pressure=t=>testTrace(facility,t)
   state.facility=facility
  }
  state.flow=solve(cfg,state);state.rate=state.flow.Q
  sync();view.load(state,keep);motion()
 }
 function partName(shot){
  return !state.fault&&shot.part==='air'?'Vented high point':parts[shot.part]
 }
 function impactControls(current,risk){
  const first=risk.shots[0]
  const links=risk.related.map(key=>{
   const i=stages.findIndex(item=>(item.lineup||item.step)===key)
   return action('go-'+(i+1),stages[i].title+icon('arrow'),'cxRelated')
  }).join('')
  const track=risk.shots.length>1?`<div class="cxRiskTrack" aria-hidden="true">${risk.shots.map(()=>'<span><i></i></span>').join('')}</div>`:''
  return `<div class="cxSource">${icon('cube')}${current.title}</div>
   <h1 tabindex="-1" aria-live="polite">${risk.title}</h1>
   <p class="cxIntro">${risk.intro}</p>
   ${track}
   <div class="cxNote ${state.fault?'warn':''} cxRiskCard" data-index="0"><div class="cxMedallion">${icon(state.fault?'alert':'check')}</div>
    <div><h3>${partName(first)}</h3><p>${riskCaption(state,first)}</p></div></div>
   ${action('backGuide',icon('left')+'Back to '+current.title,'cxAction cxBack')}
   ${expand(icon('list')+'Related stages',links)}`
 }
 function gauges(){
  return '<div class="cxGauges">'+[['facility','Primary'],['secondary','Secondary']].map(([id,title])=>
   `<div id="cx-${id}"><span>${title}</span><b></b><div><i></i></div><small></small></div>`).join('')+'</div>'+
   '<p class="small">'+(cfg.facilityTest===null?'Primary shown as a percentage of its own target. ':'')+'Illustrative pressures. Time is compressed.</p>'
 }
 function stageControls(){
  const s=state,k=s.step
  if(s.lineup)return '<div class="cxFlowKey valveKey '+s.lineup+'"><span>'+(s.lineup==='open'?'Closed':'Automatic')+'</span><span>Manual open</span></div>'
  if([1,2,12].includes(k)){
   const p=s.target
   return (k===12?gauges():
    `<div class="cxPlot"><div><b id="cxPressure"></b><span id="cxClock"></span></div><svg viewBox="0 0 290 52" preserveAspectRatio="none" aria-label="Illustrative hold pressure over time"><path d="M2 6H288 M2 49H288" stroke-dasharray="3 4" stroke="#a7c1c9" stroke-width="1"/><polyline id="cxCurve" stroke="${s.fault&&s.phase==='test'?'#c05a23':'#058579'}" stroke-width="2.5"/></svg>
    <small>${p===null?'Relative pressure · target unset':'Example target '+p+' psig'} · time compressed</small></div>`)+
    (s.fault?choice('leak',[['clamp','Clamp'],['weld','Weld'],['gasket','Gasket']],s.leak)+action('repair',s.phase==='test'?'Show safe repair state':s.phase==='repair'?'Watch retest':'Replay leak','cxAction'):'')+
    action('settings','Test pressure and duration'+icon('arrow'),'cxLink')+(k===1?action('refs','FAT standards'+icon('arrow'),'cxLink'):'')
  }
  if(k===15)return choice('dry',[['pipe','Pipe cutaway'],['pod','Whole pod']],s.whole?'pod':'pipe')
  if(k===4||k===8)return '<div class="cxFlowKey"><span>Supply</span><span>Hose loops</span><span>Return</span></div>'
  if(k===5||k===6||k===7){
   const whole=action('whole',icon('cube')+(s.whole?(k===5?'See inside the pipe':k===6?'Show the tote exchange':'Show chemical dosing'):'Show the whole pod'),'cxAction')
   if(k===6)return '<div class="cxCycle" aria-hidden="true"><i class="active"></i>'+('<i></i>'.repeat(5))+'</div>'+whole
   if(k===7)return (s.compare?'':whole)+action('surface',icon(s.compare?'left':'compare')+(s.compare?'Back to passivation':'Compare pipe surfaces'),'cxAction')
   return whole
  }
  if(k===9)return choice('sample',[['draw','Collect sample'],['results','Compare results']],s.compare?'results':'draw')+
    (s.compare?'<div class="cxResults"><div><b>PG25-009</b><span>Within spec</span></div><div><b>PG25-010</b><span>Hold for review</span></div></div>':'')
  if(k===14)return '<div class="cxFlowKey cxBanks"><span>Supply</span><span>Return</span></div>'
  return ''
 }
 function modal(kind){
  const title={stages:'All stages',settings:'Simulation settings',refs:'References and limits'}[kind]
  let content=''
  if(kind==='stages')content=stages.map((s,i)=>action('go-'+(i+1),`<span>${pad(i+1)}</span>${s.title}${s.step===15?' · If delayed':''}${icon('arrow')}`,'cxStageLink '+(state.page===i+1?'selected':''))).join('')
  if(kind==='refs')content=`<p>This walkthrough illustrates one project sequence. It cannot authorize a pressure test, chemical treatment or equipment startup.</p>
   <p>The inspection and test plan defines factory acceptance. Have the design authority confirm the governing code, edition, jurisdiction, test boundaries and OEM limits. The ASME references describe different scopes.</p>`+
   references.map(({title,body,url})=>`<a href="${url}" target="_blank" rel="noopener noreferrer"><b>${title} ↗</b>${body}</a>`).join('')+
   `<p>External references require internet access. The models and examples work offline.</p>`
  if(kind==='settings'){
   content=`<p>Session only. Use approved records for project-specific values. Blank fields have no assumed limit. These entries do not establish code compliance.</p><form id="cxForm">`+
    configGroups.map(([title,fields])=>expand(title,`<div class="cxFields">${fields.map(([id,label,min,max])=>`<label>${label}<input name="${id}" type="number" autocomplete="off" min="${min}" max="${max}" step="any" value="${cfg[id]??''}" ${defaults[id]!=null?'required':''} placeholder="Unset"></label>`).join('')}</div>`+
    '<p class="small">Presets are examples only. The facility target is separate. The demo compresses each hold into eight seconds.</p>',true)).join('')+
    `<div class="cxSave">${action('resetSettings','Restore defaults')}<button class="solid" type="submit">Apply settings</button></div></form>`
  }
  dialog.innerHTML=`<div class="cxDialogTitle"><h2 id="cxModalTitle">${title}</h2>${tool('close','close','Close')}</div><div class="cxDialogBody">${content}</div>`
  dialog.showModal()
  if(kind==='stages')q('.cxStageLink.selected').scrollIntoView({block:'nearest'})
  if(kind==='settings'){
   const form=q('#cxForm')
   form.addEventListener('invalid',e=>{e.target.closest('details').open=true},true)
   form.onsubmit=e=>{
    e.preventDefault()
    const data=new FormData(form)
    for(const [k,v] of data)cfg[k]=v===''?null:Number(v)
    dialog.close();show(true)
   }
  }
 }
 function go(n){
  if(n<1||n>stages.length)return
  dialog.close()
  state=fresh(n)
  read.scrollTop=0;show()
  read.querySelector('h1').focus({preventScroll:true})
 }
 function changeMode(training){
  document.body.classList.toggle('training',training)
  main.inert=training;root.hidden=!training;resume.hidden=training
  view.setActive(training)
  if(training)btn('equipment').focus()
  else{resizeEquipment();document.getElementById('stage').focus()}
 }
 resume.onclick=()=>changeMode(true)
 function back(){
  state.impact=false;state.fault=beforeImpact
  read.scrollTop=0;show()
 }
 function handle(id){
  const s=state,[key,part]=id.split('-')
  if(key==='go'){go(+part);return}
  if(['refs','settings','stages'].includes(id)){modal(id);return}
  if(id==='close'){dialog.close();return}
  if(id==='resetSettings'){
   for(const input of q('#cxForm').querySelectorAll('input'))input.value=defaults[input.name]??''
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
  if(id==='impact'){beforeImpact=s.fault;s.impact=true;s.fault=true;read.scrollTop=0;show();return}
  if(id==='backGuide'){back();return}
  if(key==='condition'){
   s.fault=part==='fault'
   if(!s.impact){
    s.phase='test'
    if(s.step===4)s.filter=s.fault?'loaded':'clean'
   }
  }
  if(key==='dry'){s.whole=part==='pod';show();return}
  if(id==='surface'){s.compare=!s.compare;s.whole=false;show();return}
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
  const id={ArrowRight:'next',ArrowLeft:'prev','+':'in','=':'in','-':'out',Escape:state.impact?'backGuide':'fit',' ':'motion'}[e.key]
  if(!id||e.key===' '&&e.target.closest('button,summary'))return
  e.preventDefault();handle(id)
 })
 main.inert=true
 show()
}

