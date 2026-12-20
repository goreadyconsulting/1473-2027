const{test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),content=JSON.parse(read('portal-content.json'));
test('eleven locations each own one requested future object with lore and limitations',()=>{
 assert.equal(content.places.length,11);assert.equal(content.relics.length,11);assert.equal(content.relics.at(-1).id,'camera');
 for(const p of content.places){assert.equal(content.relics.filter(r=>r.place_id===p.id).length,1);assert.ok(read('assets/locations/'+p.id+'.svg').includes('<svg'))}
 for(const r of content.relics){assert.ok(r.description.length>80,r.id);assert.ok(r.downside.length>20,r.id);assert.ok(r.short_description.length>10,r.id)}
});
test('the fixed eight-hour schedule matches the approved brief',()=>{
 assert.equal(content.rules.durationHours,8);assert.equal(content.rules.manualTransfer,true);
 assert.deepEqual(content.rules.schedule.map(e=>[e.at_seconds,e.required]),[[3600,1],[8100,1],[12600,2],[17100,1],[21600,2]]);
 assert.equal(content.rules.finalChoiceSeconds,27600);
});
test('painted icons and a continuous stone route are packaged',()=>{
 for(const p of ['assets/icons/relics.png','assets/icons/camera.png']){const b=fs.readFileSync(path.join(root,p));assert.equal(b.readUInt32BE(0),0x89504e47);assert.ok(b.length>100000)}
 const w=read('world3d.js');assert.match(w,/new THREE\.PerspectiveCamera/);assert.match(w,/weatheredBlock/);
});
test('decisions are explicit, run-bound and server-authorised',()=>{
 const js=read('live-event.js'),edge=read('supabase/functions/larp-portal/index.ts'),sql=read('supabase/migrations/20261206190210_guard_larp_player_run_confirmation.sql');
 assert.match(js,/confirmation:true/);assert.match(js,/decisionDialog/);assert.match(js,/challenge_id/);assert.match(edge,/TRUSTED_ORIGINS/);assert.match(edge,/crypto.subtle.sign/);assert.match(edge,/player_code/);assert.match(edge,/pair_player/);assert.match(edge,/body.secret.length<12/);
 assert.match(sql,/p_run_id/);assert.match(sql,/p_confirmation/);
 assert.doesNotMatch(read('player.js')+js+read('admin/admin.js'),/sb_secret_|service_role|secret_hash/);
});
test('media and keeper finale are separate from player destruction',()=>{
 const html=read('admin/index.html'),js=read('admin/live-event-admin.js');
 for(const id of ['triggerMalfunction','cancelMalfunction','mediaForm','settingsForm','beginFinalBtn','closePortalBtn','addItemBtn'])assert.ok(html.includes('id="'+id+'"'));
 assert.match(js,/save_media/);assert.match(js,/close_portal/);assert.match(read('live-event.css'),/pointer-events:none/);
});
test('offline shell includes event code, icon art and all locations',()=>{
 const sw=read('sw.js');
 for(const p of ['live-event.js','live-event.css','admin/live-event-admin.js','assets/icons/camera.webp','assets/icons/relics.webp',...content.places.map(p=>'assets/locations/'+p.id+'.svg')])assert.ok(sw.includes('./'+p),p);
});
test('all shipped application scripts parse',()=>{
 for(const p of ['player.js','live-event.js','admin/admin.js','admin/live-event-admin.js','crossing-ui.js','sw.js'])assert.doesNotThrow(()=>new Function(read(p)),p);
});
test('every default destination packages photographic reel frames',()=>{
 for(const p of content.places){
  assert.equal(p.stills.length,3,p.id);
  for(const shot of p.stills){assert.match(shot,/^\.\/assets\/story-venues\//);assert.ok(fs.statSync(path.join(root,shot)).size>10000);assert.ok(read('sw.js').includes(shot))}
 }
});
test('cinematic runestone, board, recovery and read-only display are separate',()=>{
 const html=read('index.html'),js=read('player.js'),world=read('world3d.js');
 for(const id of ['slabStage','boardStage','stoneRunes','reelPhoto','decisionPair'])assert.ok(html.includes('id="'+id+'"'));
 assert.match(world,/phase === "slab" \? "auto"/);assert.match(js,/persistJourney/);assert.match(js,/snapshotEpoch/);assert.match(js,/displayMode/);
});

test('fast icon copies preserve both originals and are substantially smaller',()=>{
 for(const id of ['camera','relics']){
  const png=fs.statSync(path.join(root,'assets/icons/'+id+'.png')).size;
  const webp=fs.readFileSync(path.join(root,'assets/icons/'+id+'.webp'));
  assert.equal(webp.toString('ascii',0,4),'RIFF');assert.equal(webp.toString('ascii',8,12),'WEBP');
  assert.ok(webp.length<png*.3);
 }
 assert.match(read('crossing-ui.js'),/camera\.webp/);assert.match(read('crossing-ui.css'),/relics\.webp/);
});
test('static 3D shadows, batched walls and idle-only loading reduce render work',()=>{
 const w=read('world3d.js'),p=read('player.js'),sw=read('sw.js');
 assert.match(w,/shadowMap\.autoUpdate = false/);assert.match(w,/new THREE\.InstancedMesh\(parapetGeo/);
 assert.match(w,/resolutionScale/);assert.match(p,/if\(displayMode\)return;\s*if\(!worldLoad\)worldLoad=import/);
 assert.match(p,/stopVortex/);assert.match(sw,/versionedMedia.*cache\.match/gs);
 assert.doesNotMatch(read('index.html'),/src="\.\/world3d\.js"/);
});
