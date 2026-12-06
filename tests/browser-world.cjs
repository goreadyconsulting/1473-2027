/* End-to-end player/keeper QA. The API is mocked; no live session is started. */
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require('playwright');
const content=JSON.parse(fs.readFileSync('portal-content.json','utf8'));
const API='https://mmheljndcdhzzuobjaxz.supabase.co/**';
(async()=>{
 const browser=await chromium.launch({headless:true,channel:'chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl','--disable-dev-shm-usage','--no-sandbox']});
 try{
  const context=await browser.newContext({viewport:{width:1024,height:768},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  const errors=[],commands=[],requests=[];let online=true,run=1,journey=1,status='ready',elapsed=0,anchor=0;
  const relics=content.relics.map(r=>({id:r.id,name:r.name,place_id:r.place_id,image:r.image,power:r.description,catch:r.downside,active:true}));
  const places=content.places.map((p,i)=>({...p,rune:['ᚨ','ᚹ','ᚠ','ᛟ','ᛉ','ᛚ','ᚱ','ᚾ','ᛃ','ᛒ'][i]}));
  const events=[];
  const total=()=>Math.min(25200,elapsed+(status==='running'?(Date.now()-anchor)/1000:0));
  const state=()=>({ok:true,session:{run_id:'test-'+run,journey_version:journey,status,remaining_seconds:25200-total(),elapsed_seconds:total(),duration_seconds:25200,processed_hours:0,next_elimination_seconds:3600-total()},places,relics,events:events.slice().reverse(),admin:{authenticated:true,bonus_hour:4}});
  await context.route(API,async route=>{
   if(!online){await route.abort();return}
   const req=route.request();let code=200,result;
   if(req.method()==='POST'){
    const body=req.postDataJSON();
    if(body.secret!=='integration-only-keeper-key'){code=401;result={ok:false,error:'Incorrect access code'}}
    else{
     const c=body.command,item=relics.find(r=>r.id===body.item_id);commands.push(c);
     if(c==='start'){status='running';anchor=Date.now()}
     if(c==='pause'){elapsed=total();status='paused'}
     if(c==='resume'){status='running';anchor=Date.now()}
     if(c==='stop'){elapsed=total();status='stopped'}
     if(c==='reset'){status='ready';elapsed=0;run++;journey++;relics.forEach(r=>r.active=true)}
     if(c==='reset_scene')journey++;
     if(c==='eliminate')item.active=false;
     if(c==='restore')item.active=true;
     if(c==='restore_all')relics.forEach(r=>r.active=true);
     if(c==='update_item'){
      const other=relics.find(r=>r.place_id===body.patch.place_id);
      if(other&&other!==item)other.place_id=item.place_id;
      Object.assign(item,body.patch);
     }
     result=state();
    }
   }else result=state();
   await route.fulfill({status:code,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(result)});
  });
  const player=await context.newPage();player.setDefaultTimeout(60000);
  player.on('pageerror',e=>errors.push(String(e)));player.on('request',r=>requests.push(r.url()));
  await player.goto('http://127.0.0.1:8080/',{waitUntil:'networkidle'});
  await player.waitForFunction(()=>Boolean(window.portal3d));
  assert.equal(await player.locator('#playerTimer').textContent(),'07:00:00');
  await player.screenshot({path:'browser-artifacts/01-purple-portal-clock.png',timeout:60000});
  await player.touchscreen.tap(500,350);
  await player.waitForSelector('#walkStage.active');
  for(let i=0;i<12;i++){
   await player.touchscreen.tap(500,420);await player.waitForTimeout(120);
   if(i===5)await player.screenshot({path:'browser-artifacts/02-weathered-walkway.png',timeout:60000});
  }
  await player.waitForSelector('#slabStage.active');
  await player.waitForFunction(()=>document.querySelectorAll('#runeWheel .location-card').length===10);
  await player.screenshot({path:'browser-artifacts/03-ten-destinations.png'});
  for(const place of places){
   await player.locator('#runeWheel [data-place-id="'+place.id+'"]').click();
   await player.waitForSelector('#placeStage.active');
   assert.equal(await player.locator('#relicGallery .relic-card').count(),1,place.name);
   const expected=relics.find(r=>r.place_id===place.id);
   assert.equal(await player.locator('#relicGallery .item-icon').getAttribute('data-item-id'),expected.id);
   await player.locator('#relicGallery .relic-card').click();
   await player.waitForSelector('#relicStage.active');
   assert.equal(await player.locator('#itemDescription').textContent(),expected.power);
   assert.equal(await player.locator('#itemDrawback').textContent(),expected.catch);
   if(expected.id==='smartphone'){
    await player.waitForFunction(()=>getComputedStyle(document.querySelector('#relicStage')).opacity==='1');
    await player.screenshot({path:'browser-artifacts/04-item-description.png'});
    if(process.env.CROSSING_PREVIEW==='1')console.log('VISUAL_PREVIEW_ITEM='+(await player.screenshot({type:'jpeg',quality:35})).toString('base64'));
   }
   await player.locator('#closeRelic').click();await player.locator('#backToStone').click();
  }
  await player.locator('#inventoryToggle').click();
  assert.equal(await player.locator('#inventoryGrid .inventory-slot').count(),10);
  await player.screenshot({path:'browser-artifacts/05-game-inventory.png'});
  if(process.env.CROSSING_PREVIEW==='1')console.log('VISUAL_PREVIEW_INVENTORY='+(await player.screenshot({type:'jpeg',quality:35})).toString('base64'));
  await player.locator('#inventoryClose').click();
  for(const size of [{width:768,height:1024},{width:1920,height:1080}]){
   await player.setViewportSize(size);await player.waitForTimeout(500);
   const cards=await player.locator('#runeWheel .location-card').first().boundingBox();assert.ok(cards.width>50);
   assert.equal(await player.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   await player.screenshot({path:'browser-artifacts/locations-'+size.width+'.png'});
  }
  await player.setViewportSize({width:1024,height:768});
  const phone=await context.newPage();phone.setDefaultTimeout(30000);await phone.setViewportSize({width:390,height:844});
  phone.on('pageerror',e=>errors.push(String(e)));phone.on('dialog',d=>d.accept());
  await phone.goto('http://127.0.0.1:8080/admin/',{waitUntil:'networkidle'});
  await phone.locator('#accessCode').fill('invalid-keeper-key');await phone.locator('#loginForm button').click();
  await phone.waitForFunction(()=>document.querySelector('#authFeedback').textContent.includes('not recognised'));
  await phone.locator('#accessCode').fill('integration-only-keeper-key');await phone.locator('#loginForm button').click();
  await phone.waitForSelector('#dashboard',{state:'visible'});
  assert.equal(await phone.locator('#relicList .relic-row').count(),10);
  assert.equal(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await phone.screenshot({path:'browser-artifacts/06-phone-control-panel.png',fullPage:true});
  if(process.env.CROSSING_PREVIEW==='1')console.log('VISUAL_PREVIEW_PHONE='+(await phone.screenshot({type:'jpeg',quality:40})).toString('base64'));
  await phone.locator('#startBtn').click();
  await phone.waitForFunction(()=>document.querySelector('#phaseBadge').textContent==='RUNNING');
  await player.waitForFunction(()=>document.querySelector('#playerStatus').textContent==='Time is running');
  await phone.waitForFunction(()=>document.querySelector('#sessionTimer').textContent!=='07:00:00');
  await phone.locator('#pauseBtn').click();
  await phone.waitForFunction(()=>document.querySelector('#phaseBadge').textContent==='PAUSED');
  await player.waitForFunction(()=>document.querySelector('#playerStatus').textContent==='Paused');
  const frozen=await phone.locator('#sessionTimer').textContent();await phone.waitForTimeout(1300);
  assert.equal(await phone.locator('#sessionTimer').textContent(),frozen);
  assert.equal(await player.locator('#playerTimer').textContent(),frozen,'Player and phone share the frozen clock');
  await phone.locator('#resumeBtn').click();await phone.waitForFunction(()=>document.querySelector('#phaseBadge').textContent==='RUNNING');
  await phone.locator('#stopBtn').click();await phone.waitForFunction(()=>document.querySelector('#phaseBadge').textContent==='STOPPED');
  await player.waitForFunction(()=>document.querySelector('#playerStatus').textContent==='Session stopped');
  assert.equal(await phone.locator('#resumeBtn').isDisabled(),true);
  const row=id=>phone.locator('#relicList .relic-row[data-item-id="'+id+'"]');
  await row('history').getByRole('button',{name:'ELIMINATE',exact:true}).click();
  await player.waitForFunction(()=>document.querySelector('#inventoryCount').textContent==='9 / 10');
  await player.locator('#inventoryToggle').click();
  await player.locator('#inventoryGrid .inventory-slot[data-item-id="history"]').click();
  await player.waitForFunction(()=>document.querySelector('#itemState').textContent==='ELIMINATED');
  await player.locator('#closeRelic').click();
  await phone.locator('#itemFilter').selectOption('lost');
  assert.equal(await phone.locator('#relicList .relic-row').count(),1);
  await row('history').getByRole('button',{name:'RESTORE',exact:true}).click();
  await player.waitForFunction(()=>document.querySelector('#inventoryCount').textContent==='10 / 10');
  await phone.locator('#itemFilter').selectOption('all');
  await row('led').getByRole('button',{name:'ELIMINATE',exact:true}).click();
  await phone.locator('#restoreAllBtn').click();
  await phone.waitForFunction(()=>document.querySelector('#relicCounter').textContent==='10 / 10 SURVIVING');
  await row('smartphone').getByRole('button',{name:'EDIT',exact:true}).click();
  await phone.locator('#editName').fill('Talking Glass Revised');
  await phone.locator('#editDescription').fill('A revised description entered by the keeper and visible to every player.');
  await phone.locator('#editDrawback').fill('The keeper has updated the drawback.');
  await phone.locator('#editLocation').selectOption('garden');
  await phone.waitForTimeout(2800);
  assert.equal(await phone.locator('#editName').inputValue(),'Talking Glass Revised','Polling must not overwrite an unsaved edit');
  await phone.screenshot({path:'browser-artifacts/07-phone-inventory-editor.png',fullPage:true});
  await phone.locator('#editSave').click();
  await phone.waitForSelector('#editItemDialog',{state:'hidden'});
  await player.waitForFunction(()=>document.querySelector('#inventoryGrid').textContent.includes('Talking Glass Revised'));
  await player.locator('#runeWheel [data-place-id="garden"]').click();await player.waitForSelector('#placeStage.active');
  await player.locator('#relicGallery .relic-card').click();
  assert.equal(await player.locator('#itemDescription').textContent(),'A revised description entered by the keeper and visible to every player.');
  assert.equal(new Set(relics.map(r=>r.place_id)).size,10,'Editing locations swaps items without emptying a destination');
  assert.equal(requests.some(url=>/objects-photography|story-venues/.test(url)),false,'No stock-photo cards should load');
  for(const command of ['start','pause','resume','stop','eliminate','restore','restore_all','update_item'])assert.ok(commands.includes(command),command);
  await phone.locator('#resetBtn').click();
  await player.waitForSelector('#portalStage.active');await player.waitForFunction(()=>document.querySelector('#playerTimer').textContent==='07:00:00');
  assert.equal(await phone.locator('#sessionTimer').textContent(),'07:00:00');
  online=false;await player.waitForFunction(()=>document.querySelector('#playerConnection').textContent.includes('OFFLINE'));
  await player.reload({waitUntil:'domcontentloaded'});await player.waitForFunction(()=>document.querySelector('#playerTimer').textContent==='07:00:00');
  assert.equal(errors.length,0,errors.join(' / '));
  console.log('Browser QA passed: portal → walk → 10 locations → 10 icon items; full lore; shared clock start/pause/resume/stop; restore, bulk restore, editor, location swap, draft preservation and offline cache.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

