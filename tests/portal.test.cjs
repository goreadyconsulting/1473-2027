const{test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),content=JSON.parse(read('portal-content.json'));
test('eleven locations each own one requested future object with lore and limitations',()=>{
 assert.equal(content.places.length,11);assert.equal(content.relics.length,11);assert.equal(content.relics.at(-1).id,'camera');
 for(const p of content.places){assert.equal(content.relics.filter(r=>r.place_id===p.id).length,1);assert.ok(p.name&&p.description)}
 for(const r of content.relics){assert.ok(r.description.length>80,r.id);assert.ok(r.downside.length>20,r.id);assert.ok(r.short_description.length>10,r.id)}
});
test('the fixed eight-hour schedule matches the approved brief',()=>{
 assert.equal(content.rules.durationHours,8);assert.equal(content.rules.manualTransfer,true);
 assert.deepEqual(content.rules.schedule.map(e=>[e.at_seconds,e.required]),[[3600,1],[8100,1],[12600,2],[17100,1],[21600,2]]);
 assert.equal(content.rules.finalChoiceSeconds,27600);
});
test('continuous procedural stone route is packaged',()=>{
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
test('offline shell includes event code and emoji helpers with no picture assets',()=>{
 const sw=read('sw.js');
 for(const p of ['live-event.js','live-event.css','admin/live-event-admin.js','crossing-ui.js','crossing-ui.css'])assert.ok(sw.includes('./'+p),p);
 assert.doesNotMatch(sw,/assets\/(icons|story-venues|cinematics|textures|locations|world)\//);
});
test('all shipped application scripts parse',()=>{
 for(const p of ['player.js','live-event.js','admin/admin.js','admin/live-event-admin.js','crossing-ui.js','sw.js'])assert.doesNotThrow(()=>new Function(read(p)),p);
});
test('direct object discovery has no destination photo reel or TV mode',()=>{
 const html=read('index.html'),js=read('player.js'),world=read('world3d.js');
 for(const id of ['slabStage','boardStage','stoneRunes','decisionPair'])assert.ok(html.includes('id="'+id+'"'));
 assert.match(world,/phase === "slab" \? "auto"/);assert.match(js,/persistJourney/);assert.match(js,/snapshotEpoch/);
 assert.match(js,/available.length===1.*openRelic/s);
 assert.doesNotMatch(html+js,/reelStage|reelPhoto|startReel|displayMode|isDisplay/);
 assert.doesNotMatch(read('admin/index.html'),/display=1|tvViewerLink/);
 for(const p of content.places){assert.equal(p.stills,undefined);assert.equal(p.background,undefined)}
});
test('all eleven objects use native emoji and unknown objects get a generic emoji',()=>{
 const ui=require('../crossing-ui.js'),expected=['📱','🧻','📖','🩺','🗺️','🔫','🔦','🛡️','💧','🌱','📷'];
 assert.deepEqual(content.relics.map(r=>ui.emoji(r.icon_key)),expected);
 assert.equal(ui.emoji('custom_object'),'📦');
 for(const r of content.relics)assert.equal(r.image,undefined);
 for(const file of ['player.js','world3d.js','crossing-ui.js','crossing-ui.css','cinematic.css','player.css','journey.css'])assert.doesNotMatch(read(file),/assets\/(icons|story-venues|cinematics|textures|locations|world)\//,file);
});
test('static 3D shadows, batched walls and idle-only loading reduce render work',()=>{
 const w=read('world3d.js'),p=read('player.js'),sw=read('sw.js');
 assert.match(w,/shadowMap\.autoUpdate = false/);assert.match(w,/new THREE\.InstancedMesh\(parapetGeo/);
 assert.match(w,/resolutionScale/);assert.match(p,/if\(!worldLoad\)worldLoad=import/);
 assert.match(p,/stopVortex/);assert.match(sw,/versionedMedia.*cache\.match/gs);
 assert.doesNotMatch(read('index.html'),/src="\.\/world3d\.js"/);
});

test('cinematic realm stays procedural and look-around is separate from walking',()=>{
 const w=read('world3d.js'),p=read('player.js');
 assert.match(w,/new THREE\.ShaderMaterial/);
 assert.match(w,/islandBodies=new THREE\.InstancedMesh/);
 assert.match(w,/function look\(dx,dy\)/);
 assert.match(w,/phase!=="walk".*return/s);
 assert.match(p,/paintBackdrop/);
 assert.match(p,/if\(!p\.drag\)walk\(\)/);
 assert.match(p,/pointercancel/);
});

test('configured four-digit player PIN remains private and keeper credentials stay separate',()=>{
 const edge=read('supabase/functions/larp-portal/index.ts');
 const migration=read('supabase/migrations/20261231120713_larp_player_pin_vault.sql');
 assert.match(edge,/configuredPlayerPin/);
 assert.match(edge,/validPlayerCode\(body\.player_code,body\.run_id\)/);
 assert.match(edge,/code\.length===24/);
 assert.match(edge,/body\.secret\.length<12/);
 assert.match(migration,/vault\.decrypted_secrets/);
 assert.match(migration,/revoke all on function public\.larp_portal_player_pin\(\) from public, anon, authenticated/);
 assert.match(migration,/grant execute on function public\.larp_portal_player_pin\(\) to service_role/);
});
