/* Private organiser console. Only the isolated server accepts keeper commands. */
(() => {
  'use strict';
  const API='https://mmheljndcdhzzuobjaxz.supabase.co/functions/v1/larp-portal?view=inventory';
  const $=id=>document.getElementById(id),ui=window.CrossingUI,clock=ui.createClock(),STORE='larp_keeper_session';
  let secret='',snapshot=null,working=false,refreshing=false,listSignature='',editingId=null,serial=0,appliedSerial=0;
  function message(text,auth=false){$(auth?'authFeedback':'feedback').textContent=text}
  function connection(online){$('connection').classList.toggle('online',online);$('connection').classList.toggle('offline',!online);$('connection').title=online?'Connected to portal':'Connection unavailable'}
  function countdown(){
    if(!snapshot)return;
    const remaining=clock.seconds(performance.now()),s=snapshot.session;
    $('sessionTimer').textContent=ui.formatTime(remaining);
    $('nextLoss').textContent=s.next_elimination_seconds==null?'—':ui.formatTime(Math.max(0,Number(s.next_elimination_seconds)-(Number(s.remaining_seconds)-remaining)));
  }
  function switchAuth(ok){$('loginView').hidden=ok;$('dashboard').hidden=!ok;if(!ok){$('accessCode').value='';$('accessCode').focus()}}
  function updateControls(){
    const s=snapshot?.session,alive=snapshot?.relics.filter(r=>r.active).length||0;
    const states={startBtn:s?.status!=='ready',pauseBtn:s?.status!=='running',resumeBtn:s?.status!=='paused',stopBtn:!['running','paused'].includes(s?.status),restoreAllBtn:alive===snapshot?.relics.length,resetBtn:!s,resetViewBtn:!s};
    for(const [id,disabled]of Object.entries(states))$(id).disabled=working||disabled;
    for(const b of document.querySelectorAll('[data-command]'))b.disabled=working||(b.dataset.command==='eliminate'&&alive<=1);
    $('editSave').disabled=working;
  }
  function eventLabel(e,names){
    const name=names.get(e.item_id)||'Relic';
    return ({hourly:'Hour '+e.hour_number+' — '+name+' vanished',bonus:'Double hour '+e.hour_number+' — '+name+' vanished',restore:name+' restored to play',manual:name+' manually eliminated',inventory:name+' details updated',start:'Seven-hour crossing began',pause:'The portal clock was paused',resume:'The portal clock resumed',stop:'The keeper stopped this session',scene:'Player recalled to the opening portal',end:'Seven-hour window closed'})[e.kind]||e.kind;
  }
  function renderInventory(force=false){
    if(!snapshot)return;
    const query=$('itemSearch').value.trim().toLowerCase(),filter=$('itemFilter').value;
    const signature=JSON.stringify([snapshot.relics,snapshot.places,query,filter]);
    if(!force&&signature===listSignature)return;listSignature=signature;
    const list=$('relicList');list.replaceChildren();const places=new Map(snapshot.places.map(p=>[p.id,p.name]));
    for(const item of snapshot.relics){
      if(query&&!item.name.toLowerCase().includes(query))continue;
      if(filter==='active'&&!item.active||filter==='lost'&&item.active)continue;
      const row=document.createElement('div');row.className='relic-row'+(item.active?'':' eliminated');row.dataset.itemId=item.id;
      const art=ui.createIcon(item.id,item.name),info=document.createElement('div');info.className='relic-info';
      const name=document.createElement('strong');name.textContent=item.name;
      const status=document.createElement('small');status.textContent=(item.active?'AVAILABLE':'ELIMINATED')+' · '+(places.get(item.place_id)||item.place_id);
      const details=document.createElement('details');details.className='relic-details';
      const summary=document.createElement('summary');summary.textContent='DESCRIPTION & DRAWBACK';
      const lore=document.createElement('p');lore.textContent=item.power;
      const drawback=document.createElement('p');drawback.textContent='Drawback: '+item.catch;
      details.append(summary,lore,drawback);info.append(name,status,details);
      const actions=document.createElement('div');actions.className='item-actions';
      const toggle=document.createElement('button');toggle.type='button';toggle.className='mini-btn'+(item.active?'':' restore');toggle.textContent=item.active?'ELIMINATE':'RESTORE';toggle.dataset.command=item.active?'eliminate':'restore';
      toggle.addEventListener('click',()=>{if(item.active&&!confirm('Eliminate '+item.name+' now?'))return;send(toggle.dataset.command,item.id)});
      const edit=document.createElement('button');edit.type='button';edit.className='mini-btn edit';edit.textContent='EDIT';edit.dataset.command='edit';edit.addEventListener('click',()=>openEditor(item.id));
      actions.append(toggle,edit);row.append(art,info,actions);list.appendChild(row);
    }
    if(!list.children.length){const p=document.createElement('p');p.className='hint';p.textContent='No items match this filter.';list.appendChild(p)}
    updateControls();
  }
  function render(data){
    if(!data?.session||!Array.isArray(data.relics)||!Array.isArray(data.places))return;
    snapshot=data;clock.update(data.session,performance.now());connection(true);
    const s=data.session,admin=data.admin||{};
    $('phaseBadge').textContent=s.status.toUpperCase();$('phaseBadge').className='phase '+s.status;
    $('doubleHour').textContent=admin.bonus_hour?'HOUR '+String(admin.bonus_hour).padStart(2,'0'):'SEALED';
    const alive=data.relics.filter(r=>r.active).length;$('relicCounter').textContent=alive+' / '+data.relics.length+' SURVIVING';
    const marks=$('hourMarks');marks.replaceChildren();
    for(let h=1;h<=7;h++){const mark=document.createElement('div');mark.className='hour-mark'+(h<=s.processed_hours?' done':'')+(admin.bonus_hour===h?' double':'');mark.textContent=(h<=s.processed_hours?'◆ ':'◇ ')+h;marks.appendChild(mark)}
    renderInventory();
    const events=$('eventList');events.replaceChildren();const names=new Map(data.relics.map(r=>[r.id,r.name]));
    for(const e of data.events||[]){const row=document.createElement('div');row.className='event-row';const time=document.createElement('time');time.textContent=new Date(e.created_at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});const text=document.createElement('span');text.textContent=eventLabel(e,names);row.append(time,text);events.appendChild(row)}
    if(!events.children.length){const p=document.createElement('p');p.className='event-empty';p.textContent='The crossing has not begun.';events.appendChild(p)}
    countdown();updateControls();
  }
  async function request(command,item_id,patch){
    const order=++serial;
    const res=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify({action:'admin',command,secret,item_id:item_id||null,...(patch?{patch}:{})}),signal:AbortSignal.timeout(11000)});
    const data=await res.json().catch(()=>({ok:false,error:'Invalid response'}));
    if(!res.ok||!data.ok)throw Object.assign(new Error(data.error||'Control request failed'),{denied:res.status===401});
    return {data,order};
  }
  function apply(result){if(result.order<appliedSerial)return;appliedSerial=result.order;render(result.data)}
  function denied(){secret='';sessionStorage.removeItem(STORE);snapshot=null;switchAuth(false)}
  async function login(code){
    if(working)return;secret=code;working=true;message('Connecting to the crossing…',true);
    try{const result=await request('login');sessionStorage.setItem(STORE,secret);switchAuth(true);apply(result);message('',true);message('')}
    catch(e){connection(false);denied();message(e.denied?'Access code not recognised.':'Connection unavailable. Check network and retry.',true)}
    finally{working=false;updateControls()}
  }
  async function send(command,item_id,patch){
    if(working||!secret)return false;
    const prompts={start:'Start the seven-hour clock now? The random double-elimination hour will be locked in.',stop:'Stop this session now? The current remaining time and inventory will be kept. Reset is required for a new run.',reset:'Reset the session? All ten relics return and the clock resets to 07:00:00.',reset_scene:'Return the player to the purple portal? The clock will continue.',restore_all:'Restore every eliminated relic? The clock and event history will be kept.'};
    if(prompts[command]&&!confirm(prompts[command]))return false;
    working=true;updateControls();message('Applying change…');
    try{apply(await request(command,item_id,patch));message('Updated.');return true}
    catch(e){connection(false);if(e.denied){denied();message('Access expired. Unlock again.',true)}else message('Could not apply change. Check the connection and retry.');return false}
    finally{working=false;updateControls()}
  }
  function openEditor(id){
    const item=snapshot?.relics.find(r=>r.id===id);if(!item||working)return;editingId=id;
    $('editName').value=item.name;$('editDescription').value=item.power;$('editDrawback').value=item.catch;
    $('editLocation').replaceChildren();for(const place of snapshot.places){const option=document.createElement('option');option.value=place.id;option.textContent=place.name;$('editLocation').appendChild(option)}
    $('editLocation').value=item.place_id;$('editFeedback').textContent='';$('editItemDialog').showModal();
  }
  async function poll(){
    if(!secret||refreshing||working)return;refreshing=true;
    try{apply(await request('login'))}catch(e){connection(false);if(e.denied){denied();message('Access expired. Unlock again.',true)}}finally{refreshing=false}
  }
  $('loginForm').addEventListener('submit',e=>{e.preventDefault();login($('accessCode').value.trim())});
  $('logout').addEventListener('click',()=>{denied();message('')});
  for(const [id,command]of [['startBtn','start'],['pauseBtn','pause'],['resumeBtn','resume'],['stopBtn','stop'],['resetBtn','reset'],['resetViewBtn','reset_scene'],['restoreAllBtn','restore_all']])$(id).addEventListener('click',()=>send(command));
  $('itemSearch').addEventListener('input',()=>renderInventory());$('itemFilter').addEventListener('change',()=>renderInventory());
  $('editCancel').addEventListener('click',()=>$('editItemDialog').close());
  $('editItemForm').addEventListener('submit',async e=>{
    e.preventDefault();
    const ok=await send('update_item',editingId,{name:$('editName').value.trim(),power:$('editDescription').value.trim(),catch:$('editDrawback').value.trim(),place_id:$('editLocation').value});
    if(ok)$('editItemDialog').close();else $('editFeedback').textContent='Item was not saved. Check the connection, then retry.';
  });
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll()});window.addEventListener('online',poll);
  setInterval(poll,2600);setInterval(countdown,250);
  const saved=sessionStorage.getItem(STORE);if(saved)login(saved);else switchAuth(false);
})();

