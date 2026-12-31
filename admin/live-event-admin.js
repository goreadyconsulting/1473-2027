(() => {
'use strict';
const $=id=>document.getElementById(id),keeper=window.CrossingKeeper;
let state=null,dirty=false,mediaId=null,mediaSignature='',finalSignature='',pairRun=null,pairCode='';
const time=sec=>{const m=14*60+Math.floor(sec/60);return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')};
const seconds=t=>{const [h,m]=t.split(':').map(Number);return(h*60+m-14*60)*60};
function scheduleRow(at=3600,required=1){
 const row=document.createElement('div');row.className='schedule-row';
 const t=document.createElement('input');t.type='time';t.value=time(at);t.required=true;t.setAttribute('aria-label','Malfunction time');
 const n=document.createElement('input');n.type='number';n.min=1;n.max=10;n.value=required;n.required=true;n.setAttribute('aria-label','Objects required');
 const b=document.createElement('button');b.type='button';b.className='tiny-button';b.textContent='REMOVE';b.addEventListener('click',()=>{row.remove();dirty=true});
 row.append(t,n,b);$('scheduleEditor').append(row);
}
function controls(){
 const busy=keeper.isWorking(),s=state?.session;
 for(const id of ['triggerGlitch','beginFinalBtn','setFinalBtn','saveMedia','addMediaBtn'])$(id).disabled=busy||!s;
 $('revealPlayerCode').disabled=busy||!s;
 $('triggerMalfunction').disabled=busy||s?.status!=='running'||s?.phase!=='exploring'||!!state?.malfunction;
 $('cancelMalfunction').disabled=busy||!state?.malfunction;
 $('closePortalBtn').disabled=busy||s?.phase!=='confirmed';
}
function render(data){
 state=data;
 if(pairRun!==data.session.run_id){pairRun=data.session.run_id;pairCode='';$('playerAccessPanel').hidden=true;$('keeperPlayerCode').value=''}
 if(data.pairing_code){pairCode=data.pairing_code;$('keeperPlayerCode').value=pairCode;$('playerAccessPanel').hidden=false;$('pairFeedback').textContent='Share only with the designated player. Pair again after a reset.'}const c=data.admin?.settings||{};
 if(!dirty){
  $('settingChallenge').value=c.malfunction_seconds??120;$('settingLosses').value=c.failure_losses??2;$('settingFinalTime').value=time(c.final_choice_seconds??27600);
  $('settingRandom').checked=c.random_glitches!==false;$('settingGlitchMin').value=c.glitch_min_seconds??180;$('settingGlitchMax').value=c.glitch_max_seconds??480;
  $('scheduleEditor').replaceChildren();for(const e of c.schedule||[])scheduleRow(e.at_seconds,e.required);
 }
 $('malfunctionStatus').textContent=data.malfunction?'MALFUNCTION · '+data.malfunction.remaining+' object(s) still required · '+Math.ceil(data.malfunction.remaining_seconds)+' seconds remain.':'Portal stable.';
 const chosen=data.relics.find(r=>r.id===data.session.final_item_id);
 $('endingStatus').textContent=({exploring:'Exploration in progress.',final_choice:'Players may choose their final object.',confirmed:'Confirmed: '+(chosen?.name||'object')+'. Waiting for your transfer command.',transferring:'Transfer in progress.',closed:'Connection ended. Reset to restart.'})[data.session.phase]||data.session.phase;
 const fs=JSON.stringify([data.relics.filter(r=>r.active).map(r=>[r.id,r.name]),data.session.final_item_id]);
 if(fs!==finalSignature){finalSignature=fs;const old=$('keeperFinalItem').value;$('keeperFinalItem').replaceChildren();for(const r of data.relics.filter(r=>r.active)){const o=document.createElement('option');o.value=r.id;o.textContent=r.name;$('keeperFinalItem').append(o)}$('keeperFinalItem').value=data.session.final_item_id||old||data.relics.find(r=>r.active)?.id||''}
 const ms=JSON.stringify(data.admin?.media||[]);
 if(ms!==mediaSignature){
  mediaSignature=ms;const old=$('manualMedia').value;$('manualMedia').replaceChildren();const any=document.createElement('option');any.value='';any.textContent='Random enabled content';$('manualMedia').append(any);$('mediaList').replaceChildren();
  for(const m of data.admin?.media||[]){
   if(m.enabled){const o=document.createElement('option');o.value=m.id;o.textContent=m.title;$('manualMedia').append(o)}
   const row=document.createElement('div');row.className='media-row';const p=document.createElement('p');p.textContent=m.title+' · '+m.kind+' · '+(m.enabled?'ENABLED':'DISABLED');
   const edit=document.createElement('button');edit.type='button';edit.className='tiny-button';edit.textContent='EDIT';edit.addEventListener('click',()=>openMedia(m));
   const toggle=document.createElement('button');toggle.type='button';toggle.className='tiny-button';toggle.textContent=m.enabled?'DISABLE':'ENABLE';toggle.addEventListener('click',()=>keeper.send('save_media',null,{...m,media_id:m.id,enabled:!m.enabled}));
   row.append(p,edit,toggle);$('mediaList').append(row);
  }
  $('manualMedia').value=old;
 }
 controls();
}
$('revealPlayerCode').addEventListener('click',()=>keeper.send('pair_player'));
async function copyPair(value){
 try{await navigator.clipboard.writeText(value);$('pairFeedback').textContent='Copied.'}
 catch{$('keeperPlayerCode').focus();$('keeperPlayerCode').select();$('pairFeedback').textContent='Select and copy the code manually.'}
}
$('copyPlayerCode').addEventListener('click',()=>{if(pairCode)copyPair(pairCode)});
$('copyPlayerLink').addEventListener('click',()=>{if(pairCode){const url=new URL('../',location.href);url.hash='pair='+encodeURIComponent(pairCode);copyPair(url.href)}});
window.addEventListener('keeperlocked',()=>{pairCode='';$('playerAccessPanel').hidden=true;$('keeperPlayerCode').value=''});
$('triggerMalfunction').addEventListener('click',()=>keeper.send('trigger_malfunction',null,{required:Number($('malfunctionRequired').value)}));
$('cancelMalfunction').addEventListener('click',()=>keeper.send('cancel_malfunction'));
$('triggerGlitch').addEventListener('click',()=>keeper.send('trigger_glitch',null,{media_id:$('manualMedia').value||null}));
$('beginFinalBtn').addEventListener('click',()=>keeper.send('begin_final'));
$('setFinalBtn').addEventListener('click',()=>keeper.send('set_final',$('keeperFinalItem').value));
$('closePortalBtn').addEventListener('click',()=>keeper.send('close_portal'));
$('settingsForm').addEventListener('input',()=>dirty=true);
$('addScheduleRow').addEventListener('click',()=>{scheduleRow();dirty=true});
$('settingsForm').addEventListener('submit',async e=>{
 e.preventDefault();const final=seconds($('settingFinalTime').value),schedule=[...$('scheduleEditor').children].map(row=>({label:row.children[0].value,at_seconds:seconds(row.children[0].value),required:Number(row.children[1].value)})).sort((a,b)=>a.at_seconds-b.at_seconds);
 const min=Number($('settingGlitchMin').value),max=Number($('settingGlitchMax').value);
 if(final<=0||final>28800||schedule.some((s,i)=>s.at_seconds<=0||s.at_seconds>=final||i>0&&s.at_seconds===schedule[i-1].at_seconds)||max<min){$('settingsFeedback').textContent='Use unique malfunction times after 14:00 and before final choice. Final choice must be by 22:00. Maximum interval must be at least the minimum.';return}
 const ok=await keeper.send('save_settings',null,{duration_seconds:28800,malfunction_seconds:Number($('settingChallenge').value),failure_losses:Number($('settingLosses').value),final_choice_seconds:final,random_glitches:$('settingRandom').checked,glitch_min_seconds:min,glitch_max_seconds:max,schedule});
 if(ok){dirty=false;render(keeper.getState())}$('settingsFeedback').textContent=ok?'Settings saved.':'Settings were not confirmed. Check the status message.';
});
function openMedia(m=null){
 mediaId=m?.id||null;$('mediaTitle').value=m?.title||'';$('mediaKind').value=m?.kind||'message';$('mediaContent').value=m?.content||'';$('mediaDuration').value=m?.duration_seconds||6;$('mediaEnabled').checked=m?.enabled??true;$('mediaFeedback').textContent='';$('mediaDialog').showModal();
}
$('addMediaBtn').addEventListener('click',()=>openMedia());$('mediaCancel').addEventListener('click',()=>$('mediaDialog').close());
$('mediaForm').addEventListener('submit',async e=>{
 e.preventDefault();const kind=$('mediaKind').value,content=$('mediaContent').value.trim();
 if(kind!=='message'&&!/^https:\/\//i.test(content)){$('mediaFeedback').textContent='Use a direct HTTPS image or video URL.';return}
 if(await keeper.send('save_media',null,{media_id:mediaId,title:$('mediaTitle').value.trim(),kind,content,duration_seconds:Number($('mediaDuration').value),enabled:$('mediaEnabled').checked}))$('mediaDialog').close();else $('mediaFeedback').textContent='Content was not confirmed. Check the status message.';
});
window.addEventListener('keeperstate',e=>render(e.detail));window.addEventListener('keeperbusy',controls);if(keeper.getState())render(keeper.getState());
})();