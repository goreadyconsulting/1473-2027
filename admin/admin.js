/* Keeper key stays in this closure and the current browser session. */
(() => {
'use strict';
const API='https://mmheljndcdhzzuobjaxz.supabase.co/functions/v1/larp-portal?view=inventory';
const $=id=>document.getElementById(id),ui=window.CrossingUI,clock=ui.createClock(),STORE='larp_keeper_session';
let secret='',snapshot=null,working=false,refreshing=false,listSignature='',editingId=null,serial=0,appliedSerial=0;
function message(t,auth=false){$(auth?'authFeedback':'feedback').textContent=t}
function connection(ok){$('connection').classList.toggle('online',ok);$('connection').classList.toggle('offline',!ok)}
function countdown(){
 if(!snapshot)return;const remaining=clock.seconds(performance.now()),s=snapshot.session;
 $('sessionTimer').textContent=ui.formatTime(remaining);
 const elapsed=s.duration_seconds-remaining;
 const cues=[...(snapshot.admin?.settings?.schedule||[]).map(e=>({sec:e.at_seconds,label:e.label+' · Malfunction: destroy '+e.required})),{sec:22500,label:'20:15 · Omkar appearance and negotiations'},{sec:27000,label:'21:30 · Negotiations end'},{sec:snapshot.admin?.settings?.final_choice_seconds??27600,label:'Final choice opens'},{sec:28800,label:'22:00 · Keeper transfer and closure'}].sort((a,b)=>a.sec-b.sec);
 const cue=cues.find(x=>x.sec>elapsed);
 $('keeperCue').textContent=s.status==='ready'?'14:00 UK · Start the live event':s.phase==='confirmed'?'Final object confirmed · Transfer when ready':s.phase==='closed'?'The crossing has closed':cue?'NEXT CUE · '+cue.label+' — '+ui.formatTime(cue.sec-elapsed):'Main countdown ended · Transfer when ready';
 const next=s.next_malfunction_seconds??s.next_elimination_seconds;
 $('nextLoss').textContent=next==null?'—':ui.formatTime(Math.max(0,Number(next)-(Number(s.remaining_seconds)-remaining)));
}
function switchAuth(ok){$('loginView').hidden=ok;$('dashboard').hidden=!ok;if(!ok){$('accessCode').value='';$('accessCode').focus()}}
function updateControls(){
 const s=snapshot?.session,alive=snapshot?.relics.filter(r=>r.active).length||0;
 const disabled={startBtn:s?.status!=='ready',pauseBtn:s?.status!=='running',resumeBtn:s?.status!=='paused',stopBtn:!['running','paused'].includes(s?.status),restoreAllBtn:alive===snapshot?.relics.length,resetBtn:!s,resetViewBtn:!s};
 for(const [id,no]of Object.entries(disabled))$(id).disabled=working||no;
 document.querySelectorAll('[data-command]').forEach(b=>b.disabled=working||(b.dataset.command==='eliminate'&&alive<=1));
 $('editSave').disabled=working;$('addItemBtn').disabled=working;
 window.dispatchEvent(new CustomEvent('keeperbusy',{detail:working}));
}
function renderInventory(){
 if(!snapshot)return;const query=$('itemSearch').value.trim().toLowerCase(),filter=$('itemFilter').value;
 const items=filter==='archived'?(snapshot.admin?.archived_relics||[]):snapshot.relics;
 const signature=JSON.stringify([items,snapshot.places,query,filter]);if(signature===listSignature)return;listSignature=signature;
 const list=$('relicList');list.replaceChildren();const places=new Map(snapshot.places.map(p=>[p.id,p.name]));
 for(const item of items){
  if(query&&!item.name.toLowerCase().includes(query)||filter==='active'&&!item.active||filter==='lost'&&item.active)continue;
  const archived=filter==='archived',row=document.createElement('div');row.className='relic-row'+(!item.active||archived?' eliminated':'');row.dataset.itemId=item.id;
  const art=ui.createIcon(item.icon_key||item.id,item.name),info=document.createElement('div');info.className='relic-info';
  const name=document.createElement('strong');name.textContent=item.name;
  const status=document.createElement('small');status.textContent=(archived?'REMOVED':item.active?'AVAILABLE':'DESTROYED')+' · '+(places.get(item.place_id)||item.place_id);
  const details=document.createElement('details'),summary=document.createElement('summary');details.className='relic-details';summary.textContent='DESCRIPTION & LIMITATION';
  const lore=document.createElement('p'),catchText=document.createElement('p');lore.textContent=item.power;catchText.textContent='Limitation: '+item.catch;details.append(summary,lore,catchText);info.append(name,status,details);
  const actions=document.createElement('div');actions.className='item-actions';
  const button=(label,command,fn)=>{const b=document.createElement('button');b.type='button';b.className='mini-btn';b.textContent=label;b.dataset.command=command;b.addEventListener('click',fn);actions.append(b)};
  const cmd=archived?'restore_archived':item.active?'eliminate':'restore';
  button(archived?'RESTORE TO GAME':item.active?'DESTROY':'RESTORE',cmd,()=>{if(item.active&&!archived&&!confirm('Destroy '+item.name+'?'))return;send(cmd,item.id)});
  if(!archived){button('EDIT','edit',()=>openEditor(item.id));button('REMOVE','archive_item',()=>{if(confirm('Remove '+item.name+' from the game? It can be recovered from Removed.'))send('archive_item',item.id)})}
  row.append(art,info,actions);list.append(row);
 }
 if(!list.children.length){const p=document.createElement('p');p.className='hint';p.textContent='No objects match this filter.';list.append(p)}
 updateControls();
}
function render(data){
 if(!data?.session||!Array.isArray(data.relics))return;snapshot=data;clock.update(data.session,performance.now());connection(true);
 const s=data.session;$('phaseBadge').textContent=(s.phase==='exploring'?s.status:s.phase).replaceAll('_',' ').toUpperCase();$('phaseBadge').className='phase '+s.status;
 $('doubleHour').textContent=(s.portal_status||'Stable').toUpperCase();$('relicCounter').textContent=data.relics.filter(r=>r.active).length+' / '+data.relics.length+' AVAILABLE';
 const marks=$('hourMarks');marks.replaceChildren();
 for(const e of data.admin?.settings?.schedule||[]){const mark=document.createElement('div');mark.className='hour-mark'+(s.elapsed_seconds>=e.at_seconds?' done':'');const mins=14*60+Math.floor(e.at_seconds/60);mark.textContent=String(Math.floor(mins/60)).padStart(2,'0')+':'+String(mins%60).padStart(2,'0')+' / '+e.required;marks.append(mark)}
 renderInventory();const events=$('eventList');events.replaceChildren();const names=new Map(data.relics.map(r=>[r.id,r.name]));
 const labels={start:'Eight-hour crossing began',pause:'Clock paused',resume:'Clock resumed',stop:'Session stopped',scene:'Player recalled to the portal',end:'Main countdown ended',player:'Object destroyed by players',failure:'Object lost to malfunction',manual:'Object destroyed by keeper',restore:'Object restored',malfunction:'Malfunction triggered',glitch:'Visual glitch',final_choice:'Final choice opened',final_confirm:'Final choice confirmed',transfer:'Transfer started',closed:'Connection ended',inventory:'Object details updated'};
 for(const e of data.events||[]){const row=document.createElement('div');row.className='event-row';const time=document.createElement('time');time.textContent=new Date(e.created_at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});const text=document.createElement('span');text.textContent=(labels[e.kind]||e.kind.replaceAll('_',' '))+(e.item_id?' · '+(names.get(e.item_id)||e.item_id):'');row.append(time,text);events.append(row)}
 countdown();updateControls();window.dispatchEvent(new CustomEvent('keeperstate',{detail:data}));
}
async function request(command,item_id,patch){
 const order=++serial,res=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify({action:'admin',command,secret,item_id:item_id||null,...(patch?{patch}:{})}),signal:AbortSignal.timeout(11000)});
 const data=await res.json().catch(()=>({ok:false,error:'Invalid response'}));
 if(!res.ok||!data.ok)throw Object.assign(Error(data.error||'Control request failed'),{status:res.status});return{data,order};
}
function apply(r){if(r.order<appliedSerial)return;appliedSerial=r.order;render(r.data)}
function denied(){secret='';sessionStorage.removeItem(STORE);snapshot=null;switchAuth(false);window.dispatchEvent(new Event('keeperlocked'))}
async function login(code){
 if(working)return;secret=code;working=true;message('Connecting…',true);
 try{const r=await request('login');sessionStorage.setItem(STORE,secret);switchAuth(true);apply(r);message('',true)}
 catch(e){connection(false);denied();message(e.status===401?'Access code not recognised.':'Connection unavailable. Check network and retry.',true)}
 finally{working=false;updateControls()}
}
async function send(command,item_id,patch){
 if(working||!secret)return false;
 const prompts={start:'Start the eight-hour clock now? Start at 14:00 UK for the planned timetable.',stop:'Stop this session? Time and inventory will be kept. Reset prepares a new run.',reset:'Reset to 08:00:00 and restore every retained object?',reset_scene:'Return the iPad to the purple portal? The clock continues.',restore_all:'Restore every destroyed object?',begin_final:'Open or reopen final choice for the players?',set_final:'Confirm this object as the final choice?',close_portal:'Begin the final transfer and close the portal in ten seconds?'};
 if(prompts[command]&&!confirm(prompts[command]))return false;working=true;updateControls();message('Applying change…');
 try{apply(await request(command,item_id,patch));message('Updated.');return true}
 catch(e){if(e.status===401){denied();message('Access expired. Unlock again.',true)}else if(e.status===409)message(e.message);else{connection(false);message('Response unavailable. Check the shared state before retrying.')}return false}
 finally{working=false;updateControls()}
}
function openEditor(id=null){
 if(working)return;const item=snapshot?.relics.find(r=>r.id===id);if(id&&!item)return;editingId=id;
 $('editItemTitle').textContent=id?'Edit object':'Add object';$('editName').value=item?.name||'';$('editSummary').value=item?.short_description||'';$('editDescription').value=item?.power||'';$('editDrawback').value=item?.catch||'';
 $('editExistingLocation').hidden=!id;$('editNewLocation').hidden=!!id;$('editLocationName').required=!id;$('editLocationName').value='';
 $('editLocation').replaceChildren();for(const p of snapshot.places){const o=document.createElement('option');o.value=p.id;o.textContent=p.name;$('editLocation').append(o)}
 $('editLocation').value=item?.place_id||'';$('editIcon').value=item?.icon_key||item?.id||'relic';$('editFeedback').textContent='';$('editItemDialog').showModal();
}
$('editIcon').replaceChildren();for(const id of ['relic',...ui.items]){const o=document.createElement('option');o.value=id;o.textContent=ui.emoji(id)+' '+(id==='relic'?'Generic relic':ui.category(id)+' · '+id);$('editIcon').append(o)}
$('loginForm').addEventListener('submit',e=>{e.preventDefault();login($('accessCode').value.trim())});
$('logout').addEventListener('click',()=>{denied();message('')});
for(const [id,cmd]of [['startBtn','start'],['pauseBtn','pause'],['resumeBtn','resume'],['stopBtn','stop'],['resetBtn','reset'],['resetViewBtn','reset_scene'],['restoreAllBtn','restore_all']])$(id).addEventListener('click',()=>send(cmd));
$('itemSearch').addEventListener('input',renderInventory);$('itemFilter').addEventListener('change',renderInventory);
$('addItemBtn').addEventListener('click',()=>openEditor());$('editCancel').addEventListener('click',()=>$('editItemDialog').close());
$('editItemForm').addEventListener('submit',async e=>{
 e.preventDefault();const patch={name:$('editName').value.trim(),short_description:$('editSummary').value.trim(),icon_key:$('editIcon').value,power:$('editDescription').value.trim(),catch:$('editDrawback').value.trim(),...(editingId?{place_id:$('editLocation').value}:{location_name:$('editLocationName').value.trim()})};
 if(await send(editingId?'update_item':'add_item',editingId,patch))$('editItemDialog').close();else $('editFeedback').textContent='Check the status message and retry when ready.';
});
async function poll(){if(!secret||refreshing||working)return;refreshing=true;try{apply(await request('login'))}catch(e){connection(false);if(e.status===401)denied()}finally{refreshing=false}}
window.CrossingKeeper={getState:()=>snapshot,send,isWorking:()=>working};
document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll()});window.addEventListener('online',poll);
setInterval(poll,2600);setInterval(countdown,250);const saved=sessionStorage.getItem(STORE);if(saved)login(saved);else switchAuth(false);
})();