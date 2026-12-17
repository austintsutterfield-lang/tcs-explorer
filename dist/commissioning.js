import {stages,impacts,references} from './cxGuide.js'
import {makeView} from './cxView.js'
import {defaults,solve,testTrace,labCheck} from './cxMath.js'

const glyph={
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
const metrics=rows=>`<div class="cxMetrics">${rows.map(([label,value])=>`<div>${label}<b>${value}</b></div>`).join('')}</div>`
const fresh=step=>({step,fault:false,branch:0,filter:'clean',dosing:false,sample:step===9,compare:step===7,primary:step===12,tie:'animate',whole:false,leak:'clamp',phase:'test',lab:'pending',impact:'',review:0,custom:false})
const configGroups=[
 ['Flush model',[
  ['head','Pump shutoff head · kPa',10,180],['bore','Branch bore · mm',20,100],['length','Branch length · m',1,100],['headerID','Header bore · mm',100,350],['headerLength','Total header length · m',2,500],['skidLitres','Skid and hoses · L',1,3000],['efficiency','Capture per pass · %',0,100],['elapsed','Recirculation · min',0,1440],['velocity','Minimum branch velocity · m/s',0,100]]],
 ['Pressure tests',[
  ['airTest','Pneumatic FAT · psig',.01,10000],['airHold','FAT hold · min',.01,10000],
  ['test','TCS test pressure · psig',.01,10000],['hold','TCS hold · min',.01,10000],['facilityTest','Facility test · psig',.01,10000],['facilityHold','Facility hold · min',.01,10000]]],
 ['Treatment records',[
  ['cleanPct','Cleaner · % by mass',0,100],['cleanTemp','Cleaning · °C',0,100],['cleanTime','Contact · min',0,10000],['passPct','Passivant · % by mass',0,100],['passTemp','Passivation · °C',0,100],['passTime','Contact · min',0,10000]]],
 ['Sample review',[
  ['rinseMax','Rinse limit · µS/cm',0,1e7],['rinseResult','Rinse reading · µS/cm',0,1e7]]]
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
 <div class="cxLegend" role="group" aria-label="Zoom to a component"></div><div class="cxTools">${tool('motion','pause','Pause animation')}${tool('replay','replay','Replay animation')}<i></i>${tool('out','minus','Zoom out')}${tool('in','plus','Zoom in')}${tool('fit','fit','Fit to view')}<i></i>${tool('tags','tags','Toggle labels')}</div>
 </div>
 <aside class="cxAside"><div class="cxRail"><span></span>${action('stages',icon('list')+'All stages')}</div><div class="cxRead"></div></aside>
 </div>
 <div class="cxFooter">${action('prev',icon('left')+'Previous','navButton')}
 <div class="cxDots" role="group" aria-label="Walkthrough stages">${stages.map(({title},i)=>action('go-'+(i+1),pad(i+1),'dot',`title="${title}" aria-label="Stage ${i+1} · ${title}"`)).join('')}</div>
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
  if(s.step===1)return t<3?'Air compressor connected':t<3.5?'Test section isolated':t<4.5?'Relieving pressure on the hose side':t<5?'Hose side verified at zero':t<6?'Removing the air hose':'Hose removed · gauge remains on test'
  if(s.step===6)return t<4?'Recovering spent cleaner from the pod':t<6.55?'Rinsing the headers and branches':t<8?'Draining the rinse water':t<9.8?'Refilling the drained loop':'Adding passivation chemicals'
  if(s.step===9)return s.lab!=='pending'||s.fault||t>=4?'Draw complete · IT-A1':t<1?'Positioning the bottle':'Drawing from the branch isolation valve'
  if(s.step===10)return s.tie==='before'||s.tie==='animate'&&t<.5?'U-bend installed · CDU disconnected':s.tie==='after'||t>=6?'Supply and return connected':t<2.65?'Removing the U-bend':t<3.5?'Removing the nozzle covers':'Fitting the two permanent pipes'
  if(s.step===11)return t<3?'Filling from the skid':s.fault?'Air pocket at the high point':t<7?'Venting at the high points':'Fill and vent cycle complete'
  return ''
 }
 function onTick(t){
  const el=q('#cxCue')
  if(el){
   const msg=cue(t)
   if(el.textContent!==msg)el.textContent=msg
  }
  const span=q('#cxPressure')
  if(!span||t>=11&&span.dataset.complete)return
  span.dataset.complete=t>=11?'yes':''
  const p=state.target,h=state.step===1?cfg.airHold:state.primary?cfg.facilityHold:cfg.hold
  const v=testTrace(state,t)
  span.textContent=p===null?format(v*100)+'%':format(v*p,1)+' psig'
  q('#cxClock').textContent=state.phase==='repair'?'Zero pressure':t<3?'Ramp':h===null?(t>=11?'End of hold':'Hold'):format(h*Math.min(1,(t-3)/8),1)+' / '+h+' min'
  q('#cxCurve').setAttribute('points',Array.from({length:67},(_,i)=>{
   const x=Math.min(i/6,t,11);return (2+x*26)+','+(49-testTrace(state,x)*43)
  }).join(' '))
 }
 function sync(){
  const s=state
  const current=stages[s.step-1],impact=impacts[s.impact],name=impact?impact[0]:s.step===12?(s.primary?'Facility water':'Technology cooling'):current.subject
  const example=!impact&&[1,2].includes(s.step)?' · '+s.target+' psig example':''
  const cap=impact?'Contamination':current.phase
  q('.cxHead').innerHTML=`<div class="cxSubject"><b></b>${name}${example}</div>`+
    (impact||current.defect&&!s.whole?choice('condition',[['good',impact?'Clean':'As planned'],['fault',impact?'Fouled':current.defect]],s.fault?'fault':'good'):'')
  q('.cxRail span').textContent=`${pad(s.step)} / ${stages.length}   ·   ${cap}`
  const title=impact?impact[0]:current.title
  stage.setAttribute('aria-label',title+' • '+(s.fault?'Fault':'Normal')+'. Drag to rotate, scroll to zoom.')
  const issue=s.fault&&(s.impact||s.phase==='test'&&!s.compare)
  let copy=impact?impact[1]:current.body
  let note=impact?impact[2]:issue?current.problem:current.why
  if(s.phase==='repair')note='The isolated boundary is at zero pressure in this example. Only authorized personnel can verify safe conditions and complete a repair.'
  if(s.phase==='retest')note='The repaired joint is included in a new witnessed test. Keep the original failure, repair and retest records together.'
  if(s.step===5&&s.compare&&!impact)copy='Compare the treated surface on the left with the missed treatment on the right. '+copy
  const subhead=impact?'If debris gets through':s.phase==='repair'?'Repair hold point':s.phase==='retest'?'Witness the retest':issue?'What went wrong':'Why it matters'
  const intro=`<h1 tabindex="-1" aria-live="polite">${title}</h1><p>${copy}</p>
  <div class="cxNote ${issue?'warn':''}"><h3>${icon(issue?'alert':'info')}${subhead}</h3><p>${note}</p></div>`
  const extras=impact?impactControls():(cue(0)?'<div id="cxCue" class="cxCue"></div>':'')+stageControls()
  const tail=impact?'':expand('What to verify','<p>'+current.check+'</p>')+
   ([3,4,5,6,8,9].includes(s.step)?action('impact',icon('pulse')+'See downstream effects'+icon('arrow'),'cxLink'):'')
  const scroll=read.scrollTop,open=Array.from(read.querySelectorAll('details[open] summary'),x=>x.textContent)
  read.innerHTML=intro+extras+tail
  if(scroll>0)for(const el of read.querySelectorAll('details'))if(open.includes(el.querySelector('summary').textContent))el.open=true
  read.scrollTop=scroll
  q('.cxCompact').innerHTML=pad(s.step)+' / '+stages.length+' '+icon('down')
  root.querySelectorAll('.dot').forEach((b,i)=>{
    b.classList.toggle('past',i+1<s.step);b.setAttribute('aria-current',s.step===i+1?'step':'false')
  })
  btn('prev').disabled=s.step===1&&!s.impact
  btn('next').innerHTML=s.impact?'Back to guide'+icon('right'):s.step===stages.length?'Restart'+icon('replay'):'Next stage'+icon('right')
 }
 function show(keep=false){
  state.pressure=t=>testTrace(state,t)
  state.target=state.step===1?cfg.airTest:state.primary?cfg.facilityTest:cfg.test
  state.flow=solve(cfg,state);state.rate=state.flow.Q
  state.sampleID='TCS-'+String(state.step+(state.revision||0)*20).padStart(3,'0')
  sync();view.load(state,keep);motion()
 }
 function impactControls(){
  return `<h3>Follow the debris</h3><div class="cxGrid">${Object.entries(impacts).map(([k,[title]])=>action('part-'+k,title,state.impact===k?'selected':'')).join('')}</div>${action('backGuide',icon('left')+'Back to stage '+pad(state.step),'cxLink')}`
 }
 const rack=n=>(n>4?'B':'A')+((n-1)%4+1)
 function flowInfo(){
  const m=state.flow
  const capture=m.removed>99.9?'>99.9':format(m.removed,1)
  const branch=state.branch?'Branch '+rack(state.branch):'Each branch'
  const v=metrics([['Skid flow',format(m.Q)+' L/min'],[branch,format(m.vMin,2)+' m/s'],['Filter ΔP',format(m.filterDP,1)+' kPa']])
  const detail=metrics([['Active volume',format(m.volume)+' L'],['Pump ΔP',format(m.pumpDP,1)+' kPa'],['Inlet speed',format(m.headerV,2)+' m/s']])+
   `<p>After ${cfg.elapsed} min, ${format(m.turns,1)} turnovers remove an estimated ${capture}% of the modeled particle class under ideal mixing. Deposits and dissolved chemicals are excluded.</p>`+
   `<table><thead><tr><th>Flow path</th><th>L/min</th><th>m/s</th></tr></thead><tbody>${m.rates.map((r,i)=>`<tr><td>${rack(i+1)}</td><td>${format(r,1)}</td><td>${format(m.velocities[i],2)}</td></tr>`).join('')}<tr><td>End loop</td><td>${format(m.endRate,1)}</td><td>${format(m.endVelocity,2)}</td></tr><tr><td>Each CDU bypass × 2</td><td>${format(m.cduRate,1)}</td><td>${format(m.cduVelocity,2)}</td></tr></tbody></table>`+
   action('settings','Change assumptions','cxLink')
  return v+(m.meets===null?'':`<p class="small">${m.meets?'Open rack branches meet':'An open rack branch is below'} the ${cfg.velocity} m/s example minimum.</p>`)+expand('Flow and filtration',detail)
 }
 function stageControls(){
  const s=state,k=s.step
  if([1,2,12].includes(k)){
   const p=s.target
   return (k===12?choice('side',[['fws','Primary · FWS'],['tcs','Secondary · TCS']],s.primary?'fws':'tcs'):'')+
    `<div class="cxPlot"><div><b id="cxPressure"></b><span id="cxClock"></span></div><svg viewBox="0 0 290 52" preserveAspectRatio="none" aria-label="Illustrative hold pressure over time"><path d="M2 6H288 M2 49H288" stroke-dasharray="3 4" stroke="#a7c1c9" stroke-width="1"/><polyline id="cxCurve" stroke="${s.fault&&s.phase==='test'?'#c05a23':'#058579'}" stroke-width="2.5"/></svg>
    <small>${p===null?'Relative pressure · target unset':'Example target '+p+' psig'} · time compressed</small></div>`+
    (s.fault?choice('leak',[['clamp','Clamp'],['weld','Weld'],['gasket','Gasket']],s.leak)+action('repair',s.phase==='test'?'Show safe repair state':s.phase==='repair'?'Watch retest':'Replay leak','cxAction'):'')+
    action('settings','Test pressure and duration'+icon('arrow'),'cxLink')+(k===1?action('refs','FAT standards'+icon('arrow'),'cxLink'):'')
  }
  if(k===3)return `<div class="cxGrid">${action('filter',s.fault?'Change filter':'Load filter')}${action('dosing',s.dosing?'Stop dosing demo':'Show dosing',s.dosing?'selected':'')}${action('go-9','Branch sampling')}${action('settings','Adjust flow')}</div>`+flowInfo()
  if(k===4||k===8){
   return `<div class="cxRow"><label for="cxBranch">Flush path</label><select id="cxBranch">${Array.from({length:9},(_,i)=>`<option value="${i}" ${s.branch===i?'selected':''}>${i?'Branch '+rack(i):'All branches'}</option>`).join('')}</select></div>`+flowInfo()
  }
  if(k===5){
   const pre='clean',a=cfg[pre+'Pct'],b=cfg[pre+'Temp'],c=cfg[pre+'Time']
   return action('whole',icon('cube')+(s.whole?'See inside the pipe':'Show the whole pod'),'cxAction')+
    (s.whole?'':action('compare',icon('compare')+(s.compare?'Show single surface':'Compare surfaces'),'cxLink'))+
    ((a??b??c)!=null?metrics([['Mass fraction',a==null?'—':a+'%'],['Temperature',b==null?'—':b+' °C'],['Contact',c==null?'—':c+' min']]):'')+
    action('settings','Treatment records'+icon('arrow'),'cxLink')
  }
  if(k===6)return action('replay','Replay drain and dosing'+icon('replay'),'cxAction')+action('settings','Treatment records'+icon('arrow'),'cxLink')
  if(k===9)return labControls()
  if(k===10)return choice('tie',[['before','U-bend'],['animate','Changeover'],['after','Connected']],s.tie)
  if(k===11)return action('replay','Replay fill'+icon('replay'),'cxAction')
  return ''
 }
 function labControls(){
  const s=state,ref=s.sampleID,v=labCheck(cfg)
  const test='Conductivity at 25 °C',unit='µS/cm'
  const a=cfg.rinseResult,b=cfg.rinseMax
  const caption=s.fault?'Hold · resolve sample identity':s.lab==='pending'?'Lab report pending':s.lab==='hold'?'Hold · review and resample':s.review?'Example signoff recorded':'Lab review complete'
  const labInfo=s.fault?'Bottle TCS-081 differs from report '+ref+'.':s.custom?test+' · '+(a??'—')+' / limit '+(b??'—')+' '+unit+'.':
   s.lab==='pass'?'The example report meets the specified criteria.':s.lab==='hold'?'The example report is outside the specified criteria.':'Try either sample outcome or enter a result in Settings.'
  const controls=s.fault?action('resolve','Resolve ID and recollect','cxAction'):
    s.lab==='hold'?action('resample','Show a new collection','cxAction'):
    s.lab==='pass'?(s.review?action('resetLab','Replay demo','cxAction'):action('sign','Show example signoff','cxAction')):
    `<div class="cxGrid">${action('pass','Example pass')}${action('hold','Example hold')}</div>`+
    (v==='pending'?'':action('evaluate','Check entered result','cxAction'))
  return `<div class="cxRecord"><small>DEMO RECORD · ${ref}${s.revision?' / draw '+(1+s.revision):''}</small><b>${caption}</b><p>${labInfo}</p>${s.review?`<p>Rinse report filed · QA witness released the loop for CDU connections.</p>`:''}</div>${controls}`+action('settings','Sample limits and results'+icon('arrow'),'cxLink')
 }
 function modal(kind){
  const title={stages:'All stages',settings:'Simulation settings',refs:'References and limits'}[kind]
  let content=''
  if(kind==='stages')content=stages.map((s,i)=>action('go-'+(i+1),`<span>${pad(i+1)}</span>${s.title}${icon('arrow')}`,'cxStageLink '+(state.step===i+1?'selected':''))).join('')
  if(kind==='refs')content=`<p>This walkthrough illustrates one project sequence. It cannot authorize a pressure test, chemical treatment or equipment startup.</p>
   <p>The inspection and test plan defines factory acceptance. Have the design authority confirm the governing code, edition, jurisdiction, test boundaries and OEM limits. The ASME references describe different scopes.</p>`+
   references.map(({title,body,url})=>`<a href="${url}" target="_blank" rel="noopener noreferrer"><b>${title} ↗</b>${body}</a>`).join('')+
   `<p>External references require internet access. The models and examples work offline.</p>`
  if(kind==='settings'){
   const groupIndex=[1,2,12].includes(state.step)?1:[5,6,7].includes(state.step)?2:state.step===9?3:0
   content=`<p>Session only. Use approved records for project-specific values. Blank fields have no assumed limit. These entries do not establish code compliance.</p><form id="cxForm">`+
    configGroups.map(([title,fields],i)=>expand(title,`<div class="cxFields">${fields.map(([id,label,min,max])=>`<label>${label}<input name="${id}" type="number" autocomplete="off" min="${min}" max="${max}" step="any" value="${cfg[id]??''}" ${defaults[id]!=null?'required':''} placeholder="Unset"></label>`).join('')}</div>`+
    `<p class="small">${['Lengths include supply and return. Head changes the modeled pump curve. Filter capture applies to one particle class.','FAT, TCS and facility targets are independent. The preset air and TCS values are examples only. Each hold takes eight seconds in the demo.','For comparison with the treatment record only. This model does not predict reaction rates or prescribe a recipe.','The demo compares rinse conductivity at 25 °C with the entered maximum. The full acceptance criteria come from the project plan.'][i]}</p>`,i===groupIndex)).join('')+
    expand('How the model works',`<p>Eight parallel rack branches share the mains with the end loop (80 mm, 3 m, K = 24). Two CDU U-bends (each 100 mm, 4 m, K = 20) connect across the skid side of the mains. For water at 1,000 kg/m³, each open path uses ΔP = ½ρv²(fL/D + K), f = 0.025, branch K = 20 and header K = 9. The header is a lumped common path. Velocity equals volume flow divided by area.</p>
    <p>With Q in L/min, the example pump delivers its shutoff head minus 0.00006 Q² in kPa. Filter loss is 0.000015 Q² clean or 0.000095 Q² loaded. The model solves for the flow at equal pump and system head.</p>
    <p>Active volume includes open branches, end loop, CDU bypasses, headers and skid. Ideal particle removal is 1 − exp(−ηQt/V), where η is single-pass capture. Isolated volumes, new debris and chemistry are excluded. Flow arrows illustrate direction. The pressure trace, corrosion and equipment effects are illustrative.</p>`)+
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
    for(const k of Object.keys(cfg))cfg[k]=data.get(k)===''?null:Number(data.get(k))
    if(state.custom){state.custom=false;state.lab='pending';state.review=0}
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
  state.impact='';state.fault=beforeImpact
  read.scrollTop=0;show()
 }
 function handle(id){
  const s=state,[key,part]=id.split('-')
  if(key==='go'){go(+part);return}
  if(['refs','settings','stages'].includes(id)){modal(id);return}
  if(id==='close'){dialog.close();return}
  if(id==='resetSettings'){
   for(const [k,v] of Object.entries(defaults))q('#cxForm').elements.namedItem(k).value=v??''
   return
  }
  if(id==='prev'||id==='next'){
   if(s.impact){back();return}
   go(id==='prev'?s.step-1:s.step%stages.length+1);return
  }
  if(id==='equipment'){changeMode(false);return}
  if(id==='guide'){modal('stages');return}
  if(s.step===7&&['motion','replay'].includes(id))return
  if(id==='motion'){view.toggle();motion();return}
  if(id==='replay'){view.restart();motion();return}
  if(id==='in'||id==='out'){view.magnify(id==='in'?1.2:1/1.2);return}
  if(id==='fit'){view.reset();return}
  if(id==='tags'){btn('tags').setAttribute('aria-pressed',view.labels());return}
  if(id==='impact'){beforeImpact=s.fault;s.impact='strainer';s.fault=true;read.scrollTop=0;show();return}
  if(id==='backGuide'){back();return}
  if(key==='part'){s.impact=part;show();return}
  if(key==='condition'||id==='filter'){
   s.fault=id==='filter'?!s.fault:part==='fault'
   if(!s.impact){
    s.phase='test';s.compare=false
    if([3,8].includes(s.step))s.filter=s.fault?'loaded':'clean'
    if(s.step===9){s.lab='pending';s.sample=true;s.review=0;s.custom=false}
   }
  }
  if(key==='side'){s.primary=part==='fws';s.phase='test';show();return}
  if(key==='tie'){s.tie=part;show();if(part==='animate'){view.restart();motion()}return}
  if(id==='whole'){s.whole=!s.whole;s.compare=s.fault=false;show();return}
  if(key==='leak'){s.leak=part;s.phase='test'}
  if(id==='repair')s.phase=({test:'repair',repair:'retest',retest:'test'})[s.phase]
  if(id==='dosing')s.dosing=!s.dosing
  if(id==='compare'){s.compare=!s.compare;s.fault=false}
  if(id==='resetLab'){state=fresh(s.step);show();return}
  if(['resolve','resample'].includes(id)){
   s.revision=(s.revision||0)+1;cfg.rinseResult=null
   s.sample=true;s.fault=false;s.lab='pending';s.custom=false;s.review=0
  }
  if(id==='hold'||id==='pass'){s.lab=id;s.custom=false}
  if(id==='evaluate'){s.lab=labCheck(cfg);s.custom=true}
  if(id==='sign')s.review=1
  show(id!=='compare')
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
 root.onchange=e=>{
  if(e.target.id==='cxBranch'){state.branch=Number(e.target.value);show(true);q('#cxBranch').focus({preventScroll:true})}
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

