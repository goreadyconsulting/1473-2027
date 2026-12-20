/* Shared-state browser rehearsal. All POSTs are intercepted; the real game is untouched. */
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require('playwright'),content=JSON.parse(fs.readFileSync('portal-content.json','utf8'));
(async()=>{
 fs.mkdirSync('browser-artifacts',{recursive:true});
 const browser=await chromium.launch({headless:true,...(process.env.CROSSING_CHROMIUM?{executablePath:process.env.CROSSING_CHROMIUM}:{channel:'chrome'}),args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--no-sandbox']});
 let player,phone;
 try{
 const ctx=await browser.newContext({viewport:{width:1024,height:768},deviceScaleFactor:1,isMobile:true,hasTouch:true});
 const pictureRequests=[];
 ctx.on('request',req=>{if(/\/assets\/(icons|story-venues|cinematics|textures|locations|world)\//.test(req.url()))pictureRequests.push(req.url())});
 const errors=[],commands=[],events=[];let online=true,run=1,journey=1,status='ready',phase='exploring',finalId=null,elapsed=0,anchor=Date.now(),malfunction=null,glitch=null,transferStart=0;
 const settings={duration_seconds:28800,malfunction_seconds:120,failure_losses:2,final_choice_seconds:27600,random_glitches:true,glitch_min_seconds:180,glitch_max_seconds:480,schedule:content.rules.schedule};
 const relics=content.relics.map(r=>({...r,power:r.description,catch:r.downside,active:true,archived:false}));
 const places=content.places.map(p=>({...p,rune:'◇'})),media=[{id:'11111111-1111-4111-8111-111111111111',title:'Signal fragment',kind:'message',content:'A future beyond comprehension.',duration_seconds:6,enabled:true}];
 const getPairCode=()=>('ABCDEFGHIJKLMNOPQRSTUV'+String(run).padStart(2,'0'));
 const total=()=>Math.min(28800,elapsed+(status==='running'?(Date.now()-anchor)/1000:0)),runId=()=> '00000000-0000-4000-8000-'+String(run).padStart(12,'0');
 const event=(kind,item_id)=>events.unshift({id:events.length+1,kind,item_id,created_at:new Date().toISOString()});
 const active=()=>relics.filter(r=>r.active&&!r.archived);
 const destroy=(r,kind='player')=>{if(active().length<=1)throw Error('The final object is protected');r.active=false;event(kind,r.id);if(malfunction&&kind!=='failure'){malfunction.remaining--;if(!malfunction.remaining)malfunction=null}};
 const tick=()=>{
  if(malfunction&&total()>=malfunction.deadline){for(let i=0;i<settings.failure_losses&&active().length>1;i++)destroy(active()[0],'failure');malfunction=null}
  if(total()>=settings.final_choice_seconds&&phase==='exploring'){phase='final_choice';malfunction=null}
  if(total()>=28800&&status==='running'){elapsed=28800;status='ended'}
  if(phase==='transferring'&&Date.now()-transferStart>=10000)phase='closed';
 };
 const state=(admin=false)=>{tick();return{ok:true,session:{run_id:runId(),journey_version:journey,status,phase,final_item_id:finalId,remaining_seconds:28800-total(),elapsed_seconds:total(),duration_seconds:28800,processed_hours:0,next_malfunction_seconds:3600-total(),transfer_elapsed_seconds:phase==='transferring'?(Date.now()-transferStart)/1000:0,portal_status:malfunction?'Unstable':phase==='exploring'?'Stable':'Closing'},malfunction:malfunction?{...malfunction,remaining_seconds:Math.max(0,malfunction.deadline-total())}:null,glitch,places:places.filter(p=>relics.some(r=>!r.archived&&r.place_id===p.id)),relics:relics.filter(r=>!r.archived),events,...(admin?{admin:{authenticated:true,settings,media,archived_relics:relics.filter(r=>r.archived)}}:{})}};
 await ctx.route('https://mmheljndcdhzzuobjaxz.supabase.co/**',async route=>{
  if(!online)return route.abort();const req=route.request();let result,code=200;
  try{
   tick();
   if(req.method()==='POST'){
    const b=req.postDataJSON();commands.push(b.command);const r=relics.find(r=>r.id===b.item_id),p=b.patch||{};
    if(b.action==='player'){
     if(!b.confirmation||b.run_id!==runId())throw Error('Confirm the current run first');
     if(b.player_code!==getPairCode()){code=403;throw Error('Player access code required')}
     if(!r?.active||r.archived)throw Error('Object unavailable');
     if(b.command==='destroy'){if(status!=='running'||phase!=='exploring')throw Error('Destruction is locked');destroy(r)}
     if(b.command==='choose_final'){if(phase!=='final_choice')throw Error('Selection is locked');finalId=r.id;phase='confirmed'}
     result=state();
    }else{
     if(b.secret!=='integration-only-keeper-key'){code=401;throw Error('Incorrect access code')}
     switch(b.command){
      case'login':break;
      case'pair_player':break;
      case'start':status='running';anchor=Date.now();break;
      case'pause':elapsed=total();status='paused';break;
      case'resume':status='running';anchor=Date.now();break;
      case'stop':elapsed=total();status='stopped';break;
      case'reset':status='ready';elapsed=0;phase='exploring';finalId=null;malfunction=null;glitch=null;run++;journey++;relics.forEach(r=>r.active=true);break;
      case'reset_scene':journey++;break;
      case'eliminate':destroy(r,'manual');break;
      case'restore':r.active=true;break;
      case'restore_all':relics.forEach(r=>r.active=true);break;
      case'trigger_malfunction':malfunction={id:'22222222-2222-4222-8222-222222222222',required:p.required,remaining:p.required,deadline:total()+settings.malfunction_seconds};break;
      case'cancel_malfunction':malfunction=null;break;
      case'trigger_glitch':glitch={id:String(Date.now()),media:media.find(m=>m.id===p.media_id)||media.find(m=>m.enabled),remaining_seconds:6};break;
      case'begin_final':phase='final_choice';finalId=null;malfunction=null;break;
      case'set_final':phase='confirmed';finalId=r.id;break;
      case'close_portal':if(phase!=='confirmed')throw Error('Confirm an object first');phase='transferring';transferStart=Date.now();break;
      case'archive_item':r.archived=true;break;
      case'restore_archived':r.archived=false;r.active=true;break;
      case'add_item':{const id='custom_'+relics.length,pid='place_'+places.length;places.push({id:pid,name:p.location_name});relics.push({id,place_id:pid,...p,image:'',active:true,archived:false});break}
      case'update_item':{const other=relics.find(x=>x.place_id===p.place_id);if(other&&other!==r)other.place_id=r.place_id;Object.assign(r,p);break}
      case'save_settings':Object.assign(settings,p);break;
      case'save_media':{const m=media.find(x=>x.id===p.media_id);if(m)Object.assign(m,p);else media.push({...p,id:'33333333-3333-4333-8333-333333333333'});break}
     }
     result=state(true);if(b.command==='pair_player')result.pairing_code=getPairCode();
    }
   }else result=state();
  }catch(e){if(code===200)code=409;result={ok:false,error:e.message}}
  await route.fulfill({status:code,contentType:'application/json',body:JSON.stringify(result)});
 });
 player=await ctx.newPage();player.setDefaultTimeout(30000);player.on('pageerror',e=>errors.push(String(e)));
 phone=await ctx.newPage();phone.setDefaultTimeout(30000);await phone.setViewportSize({width:390,height:844});phone.on('pageerror',e=>errors.push(String(e)));phone.on('dialog',d=>d.accept());
 await player.goto('http://127.0.0.1:8080/',{waitUntil:'networkidle'});
 await player.waitForFunction(()=>window.CrossingPlayer?.getSnapshot()?.relics.length===11);
 assert.equal(await player.locator('#playerTimer').textContent(),'08:00:00');
 await player.screenshot({path:'browser-artifacts/00-portal.png'});
 await player.touchscreen.tap(500,380);await player.waitForSelector('#walkStage.active');
 await player.waitForFunction(()=>window.portal3d?.active);
 await player.waitForTimeout(750);
 await player.screenshot({path:'browser-artifacts/00-walkway.png'});
 if(process.env.CROSSING_PREVIEW){
  const fs=require('node:fs');for(const name of ['00-portal','00-walkway'])console.log('VISUAL_'+name.toUpperCase()+'='+ (await playerPreview(name)).toString('base64'));
  async function playerPreview(name){const shot=await ctx.newPage();try{await shot.setViewportSize({width:768,height:576});await shot.setContent('<style>body{margin:0;background:#090719}img{width:100vw;height:100vh;object-fit:contain}</style><img src="data:image/png;base64,'+fs.readFileSync('browser-artifacts/'+name+'.png').toString('base64')+'">');await shot.locator('img').evaluate(img=>img.decode());return await shot.screenshot({type:'jpeg',quality:48});}finally{await shot.close();}}
 }
 await player.bringToFront();
 await player.mouse.move(470,380);await player.mouse.down();await player.mouse.move(635,405,{steps:8});await player.mouse.up();
 await player.waitForFunction(()=>window.portal3d.getViewState().yaw>.3);
 assert.equal(await player.evaluate(()=>window.portal3d.getViewState().goal),0,'Looking around must not consume a step');
 await player.mouse.move(635,405);await player.mouse.down();await player.mouse.move(470,380,{steps:8});await player.mouse.up();
 await player.waitForFunction(()=>Math.abs(window.portal3d.getViewState().yaw)<.1);
 for(let i=0;i<12;i++){await player.touchscreen.tap(500,420);await player.waitForTimeout(100)}
 await player.waitForSelector('#slabStage.active');
 assert.equal(await player.locator('.stone-rune').count(),11);
 await player.waitForFunction(()=>window.portal3d?.getRuneCenters().length===11);
 await player.waitForTimeout(900);
 const stats=await player.evaluate(()=>window.portal3d.getRenderStats());assert.equal(stats.shadowAutoUpdate,false);assert.ok(stats.parapetBlocks>150);assert.ok(stats.calls>0&&stats.calls<150,JSON.stringify(stats));console.log('Optimized runestone render statistics: '+JSON.stringify(stats));
 await player.screenshot({path:'browser-artifacts/01-runestone.png'});
 const centers=await player.evaluate(()=>window.portal3d.getRuneCenters());
 assert.ok(centers.every(p=>p.x>0&&p.x<1024&&p.y>0&&p.y<768),JSON.stringify(centers));
 const first=centers.find(p=>p.id==='glasswind');await player.touchscreen.tap(first.x,first.y);
 await player.waitForSelector('#relicStage.active');
 assert.match(await player.locator('#itemName').textContent(),/Great Softness/);
 assert.match(await player.locator('#itemLocation').textContent(),/LIDL Store/);
 assert.equal(await player.locator('#relicHero').textContent(),'🧻');
 await player.screenshot({path:'browser-artifacts/02-direct-object.png'});
 await player.reload({waitUntil:'networkidle'});await player.waitForSelector('#relicStage.active');
 assert.match(await player.locator('#itemName').textContent(),/Great Softness/);
 await player.locator('#closeRelic').click();await player.waitForSelector('#slabStage.active');
 await player.locator('#stoneBrowse').click();await player.waitForSelector('#boardStage.active');assert.equal(await player.locator('.object-tile').count(),11);assert.deepEqual(await player.locator('.object-tile .item-icon').allTextContents(),['📱','🧻','📖','🩺','🗺️','🔫','🔦','🛡️','💧','🌱','📷']);
 await player.screenshot({path:'browser-artifacts/03-board.png'});
 async function sync(){await player.evaluate(()=>window.CrossingPlayer.sync());await player.waitForTimeout(250)}
 async function boardFit(){
  const clipped=await player.locator('.object-tile').evaluateAll(els=>els.filter(el=>{const r=el.getBoundingClientRect();return[el.querySelector('strong'),el.querySelector('.object-summary')].some(c=>c.getBoundingClientRect().bottom>r.bottom-2)}).map(el=>el.dataset.itemId));
  assert.deepEqual(clipped,[],'Every card must show its name and short description');
  const boxes=await player.locator('.object-tile').evaluateAll(els=>els.map(el=>{const r=el.getBoundingClientRect();return{x:r.x,y:r.y,right:r.right,bottom:r.bottom,w:r.width,h:r.height}}));
  const v=player.viewportSize();assert.ok(boxes.every(b=>b.x>=0&&b.y>=0&&b.right<=v.width+1&&b.bottom<=v.height+1&&b.w>30&&b.h>40),JSON.stringify({v,boxes}));
 }
 for(const size of [{width:1024,height:768},{width:768,height:1024},{width:1920,height:1080}]){await player.setViewportSize(size);await player.waitForTimeout(300);await boardFit()}
 await player.setViewportSize({width:1024,height:768});await player.waitForTimeout(200);
 await player.screenshot({path:'browser-artifacts/05-board-verified.png'});
 await player.bringToFront();await player.locator('.object-tile[data-item-id="camera"]').click();await player.waitForSelector('#relicStage.active');assert.match(await player.locator('#itemDescription').textContent(),/photographs and videos/);assert.match(await player.locator('#itemDrawback').textContent(),/battery/);
 assert.equal(await player.locator('#destroyItem').isDisabled(),true);
 await player.waitForFunction(()=>getComputedStyle(document.querySelector('#relicStage')).opacity==='1');
 assert.equal(await player.evaluate(()=>Boolean(document.elementFromPoint(512,384)?.closest('#relicStage'))),true,'The expanded item must be visually above the board');
 await player.screenshot({path:'browser-artifacts/06-object.png'});
 await player.locator('#closeRelic').click();
 console.log('Tablet, portrait and desktop board layouts and all eleven emoji verified.');
 await phone.goto('http://127.0.0.1:8080/admin/',{waitUntil:'networkidle'});
 await phone.locator('#accessCode').fill('invalid-key-value');await phone.locator('#loginForm button').click();await phone.waitForFunction(()=>document.querySelector('#authFeedback').textContent.includes('not recognised'));
 await phone.locator('#accessCode').fill('integration-only-keeper-key');await phone.locator('#loginForm button').click();await phone.waitForSelector('#dashboard:not([hidden])');
 await phone.locator('#revealPlayerCode').click();await phone.waitForSelector('#playerAccessPanel:not([hidden])');
 assert.equal(await phone.locator('#keeperPlayerCode').inputValue(),getPairCode());
 await phone.screenshot({path:'browser-artifacts/04-keeper.png',fullPage:false});
 assert.equal(await phone.locator('#tvViewerLink').count(),0);
 assert.equal(await phone.locator('[data-item-id="camera"] .item-icon').textContent(),'📷');
 await phone.locator('#startBtn').click();await phone.waitForFunction(()=>window.CrossingKeeper.getState().session.status==='running');await sync();
 async function destroyPlayer(id,cancel=false){
  await player.locator('.object-tile[data-item-id="'+id+'"]').click();await player.locator('#destroyItem').click();await player.waitForSelector('#decisionDialog[open]');
  if(cancel){await player.locator('#decisionCancel').click();await player.locator('#closeRelic').click();return}
  if(await player.locator('#decisionPair').isVisible()){
   await player.locator('#playerPairCode').fill('wrong-code');await player.locator('#decisionConfirm').click();await player.waitForFunction(()=>document.querySelector('#decisionError').textContent.includes('Player access code'));
   await player.locator('#playerPairCode').fill(getPairCode());
  }
  await player.locator('#decisionConfirm').click();await player.waitForSelector('#decisionDialog:not([open])',{state:'attached'});await player.waitForSelector('#boardStage.active');await player.waitForTimeout(3400);
 }
 await destroyPlayer('smartphone',true);assert.equal(active().length,11);await destroyPlayer('smartphone');assert.equal(active().length,10);
 await phone.locator('#pauseBtn').click();await phone.waitForFunction(()=>window.CrossingKeeper.getState().session.status==='paused');await sync();const paused=await player.locator('#playerTimer').textContent();await player.waitForTimeout(1200);assert.equal(await player.locator('#playerTimer').textContent(),paused);
 await phone.locator('#resumeBtn').click();await phone.waitForFunction(()=>window.CrossingKeeper.getState().session.status==='running');
 await phone.locator('#malfunctionRequired').selectOption('2');await phone.locator('#triggerMalfunction').click();await phone.waitForFunction(()=>!!window.CrossingKeeper.getState().malfunction);await sync();
 assert.equal(await player.locator('#challengePanel').isVisible(),true);await player.setViewportSize({width:768,height:1024});await player.waitForTimeout(300);await boardFit();await player.setViewportSize({width:1024,height:768});await destroyPlayer('toilet');assert.equal(malfunction.remaining,1);await destroyPlayer('history');assert.equal(malfunction,null);assert.equal(await player.locator('#challengePanel').isVisible(),false);
 await phone.waitForFunction(()=>!window.CrossingKeeper.getState().malfunction);await phone.locator('#triggerMalfunction').click();await phone.waitForFunction(()=>!!window.CrossingKeeper.getState().malfunction);
 const before=active().length;malfunction.deadline=total()-1;await sync();assert.equal(active().length,before-2);await sync();assert.equal(active().length,before-2);
 await player.waitForTimeout(7500);
 await phone.locator('#restoreAllBtn').click();await phone.waitForFunction(()=>window.CrossingKeeper.getState().relics.every(r=>r.active));await sync();assert.equal(active().length,11);
 console.log('Shared start/pause/resume, confirmation cancellation, two-object challenge and one-time failure consequence verified.');
 await phone.locator('#itemSearch').fill('Digital Camera');await phone.locator('[data-item-id="camera"] [data-command="edit"]').click();
 await phone.locator('#editName').fill('The Keeper’s Camera');await phone.locator('#editSave').click();await phone.waitForSelector('#editItemDialog:not([open])',{state:'attached'});assert.equal(relics.find(r=>r.id==='camera').name,'The Keeper’s Camera');
 await phone.locator('#itemSearch').fill('');await phone.locator('#addItemBtn').click();
 for(const [id,val]of [['editName','Test Relic'],['editLocationName','Test Location'],['editSummary','A test artefact for the keeper.'],['editDescription','A strange and useful test object.'],['editDrawback','Its magic is strictly temporary.']])await phone.locator('#'+id).fill(val);
 await phone.locator('#editSave').click();await phone.waitForSelector('#editItemDialog:not([open])',{state:'attached'});assert.equal(active().length,12);
 const custom=relics.at(-1).id;await phone.locator('[data-item-id="'+custom+'"] [data-command="archive_item"]').click();await phone.waitForFunction(()=>window.CrossingKeeper.getState().relics.length===11);
 await phone.locator('#itemFilter').selectOption('archived');await phone.locator('[data-command="restore_archived"]').click();await phone.waitForFunction(()=>window.CrossingKeeper.getState().relics.length===12);await phone.locator('#itemFilter').selectOption('all');
 await phone.locator('[data-item-id="'+custom+'"] [data-command="archive_item"]').click();await phone.waitForFunction(()=>window.CrossingKeeper.getState().relics.length===11);
 await phone.locator('#settingChallenge').fill('90');await phone.waitForTimeout(3000);assert.equal(await phone.locator('#settingChallenge').inputValue(),'90');await phone.locator('#settingsForm button[type="submit"]').click();await phone.waitForFunction(()=>window.CrossingKeeper.getState().admin.settings.malfunction_seconds===90);
 await phone.locator('#addMediaBtn').click();await phone.locator('#mediaTitle').fill('Test signal');await phone.locator('#mediaContent').fill('A glimpse of 2027.');await phone.locator('#saveMedia').click();await phone.waitForSelector('#mediaDialog:not([open])',{state:'attached'});
 await phone.locator('#manualMedia').selectOption('33333333-3333-4333-8333-333333333333');const count=active().length;await phone.locator('#triggerGlitch').click();await sync();assert.equal(active().length,count);assert.equal(await player.locator('#signalGlitch').evaluate(el=>getComputedStyle(el).pointerEvents),'none');
 await phone.locator('#stopBtn').click();await phone.waitForFunction(()=>window.CrossingKeeper.getState().session.status==='stopped');await sync();assert.equal(await player.locator('#playerStatus').textContent(),'Session stopped');
 if(process.env.CROSSING_PREVIEW){await phone.bringToFront();await phone.evaluate(()=>window.scrollTo(0,0));console.log('VISUAL_PREVIEW_PHONE='+(await phone.screenshot({type:'jpeg',quality:42})).toString('base64'))}
 await phone.locator('#resetBtn').click();await phone.waitForFunction(()=>window.CrossingKeeper.getState().session.status==='ready');await phone.locator('#startBtn').click();await phone.waitForFunction(()=>window.CrossingKeeper.getState().session.status==='running');
 relics.forEach(r=>r.active=r.id==='camera');await sync();await player.evaluate(()=>window.CrossingPlayer.showBoard());await player.locator('.object-tile[data-item-id="camera"]').click();assert.equal(await player.locator('#destroyItem').isDisabled(),true);await player.locator('#closeRelic').click();
 await phone.locator('#beginFinalBtn').click();await phone.waitForFunction(()=>window.CrossingKeeper.getState().session.phase==='final_choice');await sync();
 await player.locator('.object-tile[data-item-id="camera"]').click();await player.locator('#chooseFinalItem').click();assert.equal(await player.locator('#decisionPair').isVisible(),true);await player.locator('#playerPairCode').fill(getPairCode());await player.locator('#decisionConfirm').click();await player.waitForSelector('#transferCurtain.confirmed');assert.equal(phase,'confirmed');
 await player.waitForTimeout(1000);assert.equal(phase,'confirmed');
 await phone.waitForFunction(()=>window.CrossingKeeper.getState().session.phase==='confirmed');await phone.locator('#closePortalBtn').click();await phone.waitForFunction(()=>window.CrossingKeeper.getState().session.phase==='transferring');await sync();await player.waitForSelector('#transferCurtain.transferring');
 transferStart-=11000;await sync();await player.waitForSelector('#transferCurtain.closed');assert.equal(await player.locator('#transferCurtain').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(0, 0, 0)');
 await phone.locator('#resetBtn').click();await phone.waitForFunction(()=>window.CrossingKeeper.getState().session.status==='ready');await sync();await player.waitForSelector('#portalStage.active');assert.equal(await player.locator('#transferCurtain').isVisible(),false);
 assert.equal(await player.locator('#playerTimer').textContent(),'08:00:00');
 assert.deepEqual(pictureRequests,[],'No default journey picture downloads');assert.deepEqual(errors,[]);assert.ok(commands.includes('choose_final'));assert.ok(commands.includes('close_portal'));
 assert.ok(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Phone console must not overflow horizontally');
 console.log('Item CRUD, preserved settings drafts, editable media, protected last object, keeper-controlled transfer and restart verified.');
 await player.screenshot({path:'browser-artifacts/portal-ready.png'});await phone.screenshot({path:'browser-artifacts/keeper-phone.png',fullPage:true});
 }catch(e){if(player)await player.screenshot({path:'browser-artifacts/failure-player.png'}).catch(()=>{});if(phone)await phone.screenshot({path:'browser-artifacts/failure-keeper.png'}).catch(()=>{});throw e}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
