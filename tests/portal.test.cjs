const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const content=JSON.parse(read('portal-content.json'));
test('each of ten locations owns exactly one of the ten requested relics',()=>{
 const ids=['smartphone','toilet','history','medical','worldmap','firearm','led','condoms','filter','seeds'];
 assert.deepEqual(content.relics.map(r=>r.id),ids);assert.equal(content.places.length,10);
 for(const p of content.places)assert.equal(content.relics.filter(r=>r.place_id===p.id).length,1,p.name);
});
test('every item has player-readable lore and a meaningful drawback',()=>{
 for(const r of content.relics){assert.ok(r.description.length>100);assert.ok(r.downside.length>20)}
 for(const id of ['itemName','itemDescription','itemDrawback','inventoryDialog','inventoryGrid','playerTimer'])assert.ok(read('index.html').includes('id="'+id+'"'));
});
test('all ten stylised location icons and the painted item sheet are packaged',()=>{
 const png=fs.readFileSync(path.join(root,'assets/icons/relics.png'));
 assert.equal(png.readUInt32BE(0),0x89504e47);assert.ok(png.length>100000);
 for(const p of content.places){assert.ok(read('assets/locations/'+p.id+'.svg').includes('<svg'));assert.equal(p.stills.length,0)}
 assert.doesNotMatch(read('player.js')+read('admin/admin.js'),/objects-photography|story-venues/);
});
test('the stone route retains a continuous 3D camera and ten selection sockets',()=>{
 const world=read('world3d.js');assert.match(world,/new THREE\.PerspectiveCamera/);assert.match(world,/weatheredBlock/);assert.match(world,/locations\.slice\(0, 10\)/);assert.match(world,/Math\.PI \/ list.length/);
 assert.match(read('index.html'),/portalCanvas/);assert.match(read('cinematic.css'),/portal-gate\.webp/);
});
test('timer and inventory endpoints remain protected by the isolated gateway',()=>{
 const edge=read('supabase/functions/larp-portal/index.ts');
 assert.match(edge,/TRUSTED_ORIGINS/);assert.match(edge,/body.secret.length < 12/);assert.match(edge,/larp_portal_inventory/);
 assert.doesNotMatch(read('player.js')+read('admin/admin.js'),/sb_secret_|service_role|secret_hash/);
});
test('the server upgrade supports stop, bulk restore and authenticated item editing',()=>{
 const sql=read('supabase/larp_portal/inventory_world.sql');
 for(const command of ["when 'stop'","when 'restore_all'","when 'pause'","when 'resume'"])assert.ok(sql.includes(command));
 assert.match(sql,/relics_one_per_place unique\(place_id\) deferrable/);
 assert.match(sql,/revoke all on function public.larp_portal_inventory\(text,text,jsonb\) from public,anon,authenticated/);
});
test('the original seven-hour schedule still causes eight losses and two survivors',()=>{
 assert.equal(content.rules.durationHours,7);assert.equal(content.rules.regularLosses+content.rules.doubleEliminationExtra,8);assert.equal(content.rules.defaultSurvivors,2);
 const sql=read('supabase/larp_portal/migration.sql');assert.match(sql,/double_hour=1\+floor\(random\(\)\*7\)/);assert.match(sql,/for update/);
});
test('offline shell includes the shared clock, inventory art and every destination',()=>{
 const worker=read('sw.js');
 for(const p of ['crossing-ui.js','crossing-ui.css','inventory.css','assets/icons/relics.png','admin/admin.js'])assert.ok(worker.includes('./'+p),p);
 for(const p of content.places)assert.ok(worker.includes('./assets/locations/'+p.id+'.svg'),p.id);
});
test('player, keeper and worker JavaScript parse',()=>{
 for(const p of ['player.js','admin/admin.js','crossing-ui.js','sw.js'])assert.doesNotThrow(()=>new Function(read(p)),p);
});
