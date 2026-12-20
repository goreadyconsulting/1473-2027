/* Confirmed player choices; all mutations and deadlines are checked by the server. */
(() => {
'use strict';
const $=id=>document.getElementById(id),player=window.CrossingPlayer,ui=window.CrossingUI;
const API='https://mmheljndcdhzzuobjaxz.supabase.co/functions/v1/larp-portal?view=inventory',clock=ui.createClock();
let state=null,pending=null,busy=false,lastChallenge=null,lastGlitch=null,lastPhase=null,transferKey='',blackTimer=null,glitchTimer=null;
function actions(){
 const item=player.getFocusedItem(),s=state?.session,alive=state?.relics.filter(r=>r.active).length||0;
 $('destroyItem').hidden=s?.phase!=='exploring';
 $('destroyItem').disabled=busy||!player.isOnline()||!item?.active||s?.status!=='running'||alive<=1;
 $('chooseFinalItem').hidden=s?.phase!=='final_choice';
 $('chooseFinalItem').disabled=busy||!player.isOnline()||!item?.active;
 $('objectActionNote').textContent=alive===1&&s?.phase==='exploring'?'The final object is protected. Await the keeper’s closing signal.':s?.phase==='final_choice'?'Your choice will be confirmed before the keeper starts the transfer.':s?.status!=='running'?'The keeper must start or resume the connection before an object can be destroyed.':'Destruction removes this object from the crossing. You will be asked to confirm.';
}
function dismiss(){pending=null;if($('decisionDialog').open)$('decisionDialog').close()}
function decide(command){
 const item=player.getFocusedItem();if(!item?.active||busy||!state||player.isDisplay()||!player.isOnline())return;
 pending={command,item_id:item.id,run_id:state.session.run_id,challenge_id:state.malfunction?.id||null};
 $('decisionTitle').textContent=command==='destroy'?'Destroy '+item.name+'?':'Bring back '+item.name+'?';
 $('decisionText').textContent=command==='destroy'?'This object will disappear from the available choices. Only the keeper can restore it.':'This confirms the object for transfer to 1473. The keeper controls when the portal closes.';
 $('decisionConfirm').textContent=command==='destroy'?'DESTROY OBJECT':'CONFIRM FINAL CHOICE';
 $('decisionError').textContent='';$('decisionPair').hidden=!!player.getPairCode();$('playerPairCode').value='';$('decisionDialog').showModal();
}
async function confirmDecision(){
 if(!pending||busy)return;
 const code=player.getPairCode()||$('playerPairCode').value.trim();
 if(!code){$('decisionPair').hidden=false;$('decisionError').textContent='Enter the player access code from the keeper.';return}
 busy=true;$('decisionConfirm').disabled=true;$('decisionCancel').disabled=true;actions();
 try{
  const res=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'player',...pending,confirmation:true,player_code:code}),signal:AbortSignal.timeout(11000)});
  const data=await res.json();if(!res.ok||!data.ok){
   if(res.status===403){player.savePairCode('');$('decisionPair').hidden=false;$('playerPairCode').value=''}
   throw Error(data.error||'The choice could not be confirmed.');
  }
  player.savePairCode(code);dismiss();player.applySnapshot(data);
 }catch(e){$('decisionError').textContent=e.name==='TimeoutError'?'The response was delayed. Refreshing the shared state before another attempt.':e.message;player.sync()}
 finally{busy=false;$('decisionConfirm').disabled=false;$('decisionCancel').disabled=false;actions()}
}
function glitch(data){
 const panel=$('signalGlitch');
 if(!data||state?.malfunction||state?.session.phase!=='exploring'){panel.hidden=true;document.body.classList.remove('signal-active');return}
 if(data.id===lastGlitch)return;lastGlitch=data.id;clearTimeout(glitchTimer);
 const m=data.media||{};$('signalMedia').replaceChildren();$('signalMessage').textContent=m.title?m.title.toUpperCase():'SIGNAL CORRUPTION';
 if(m.kind==='message'){const p=document.createElement('p');p.textContent=m.content;$('signalMedia').append(p)}
 else if(/^https:\/\//i.test(m.content||'')){
  const el=document.createElement(m.kind==='video'?'video':'img');el.src=m.content;el.alt=m.title||'Signal fragment';
  if(m.kind==='video'){el.muted=true;el.autoplay=true;el.playsInline=true;el.loop=true}
  $('signalMedia').append(el);
 }
 panel.hidden=false;document.body.classList.add('signal-active');glitchTimer=setTimeout(()=>{panel.hidden=true;document.body.classList.remove('signal-active');$('signalMedia').replaceChildren()},Math.max(0,Number(data.remaining_seconds)||3)*1000);
}
function finale(){
 const s=state.session,phase=s.phase,curtain=$('transferCurtain'),key=s.run_id+':'+phase;
 $('finalWarning').hidden=phase!=='final_choice';
 document.body.classList.toggle('final-choice',phase==='final_choice');
 if(phase==='final_choice'&&lastPhase!==phase){$('inventoryDialog').close();player.showBoard();player.playTone([110,165,220],.04,2)}
 if(!['confirmed','transferring','closed'].includes(phase)){curtain.hidden=true;curtain.className='transfer-curtain';transferKey='';clearTimeout(blackTimer);return}
 const item=state.relics.find(r=>r.id===s.final_item_id);
 curtain.hidden=false;
 if(transferKey===key)return;transferKey=key;clearTimeout(blackTimer);
 curtain.className='transfer-curtain '+phase;
 ui.icon($('transferIcon'),item?.icon_key||item?.id||'relic',item?.name||'Final object');
 $('transferTitle').textContent=phase==='confirmed'?'Choice confirmed':phase==='closed'?'Connection ended':'Transferring to 1473';
 $('transferMessage').textContent=phase==='confirmed'?(item?.name||'Object')+' · Awaiting the keeper’s closing signal':phase==='closed'?'':item?.name||'';
 if(phase==='transferring'){
  const elapsed=Math.max(0,Number(s.transfer_elapsed_seconds)||0);curtain.style.setProperty('--transfer-delay',(-elapsed)+'s');
  player.playTone([82,123,164,246],.055,5);
  blackTimer=setTimeout(()=>{curtain.className='transfer-curtain closed'},Math.max(0,10-elapsed)*1000);
 }
}
function update(data){
 state=data;const s=data.session,m=data.malfunction;
 const status=s.portal_status||'Stable';$('portalStatus').textContent=status.toUpperCase();$('portalStatus').className='portal-status '+status.toLowerCase();
 document.body.classList.toggle('unstable-portal',!!m);$('challengePanel').hidden=!m;$('inventoryToggle').disabled=!!m;$('backToRunestone').disabled=!!m||s.phase!=='exploring';
 if(m){
  clock.update({status:s.status,remaining_seconds:m.remaining_seconds},performance.now());
  $('challengeInstruction').textContent='Select and destroy '+m.remaining+' object'+(m.remaining===1?'':'s')+' before the countdown ends.';
  if(m.id!==lastChallenge){$('inventoryDialog').close();if(player.getScene()!=='relic')player.showBoard();player.playTone([92,138,184],.045,2)}
 }
 if(pending&&(pending.run_id!==s.run_id||!data.relics.some(r=>r.id===pending.item_id&&r.active)||pending.challenge_id!==(m?.id||null)||(pending.command==='destroy'&&s.phase!=='exploring')||(pending.command==='choose_final'&&s.phase!=='final_choice')))dismiss();
 lastChallenge=m?.id||null;actions();glitch(data.glitch);finale();lastPhase=s.phase;
}
$('destroyItem').addEventListener('click',()=>decide('destroy'));
$('chooseFinalItem').addEventListener('click',()=>decide('choose_final'));
$('decisionCancel').addEventListener('click',dismiss);$('decisionConfirm').addEventListener('click',confirmDecision);
$('decisionDialog').addEventListener('cancel',e=>{if(busy)e.preventDefault();else pending=null});
document.addEventListener('click',()=>{if(state)actions()});
window.addEventListener('crossingstate',e=>update(e.detail));window.addEventListener('crossingconnection',()=>{if(state)actions()});
setInterval(()=>{if(!state?.malfunction)return;const sec=Math.ceil(clock.seconds(performance.now()));$('challengeTimer').textContent=String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0')},200);
if(player.getSnapshot())update(player.getSnapshot());
})();