-- 1473 / 2027 live LARP: fixed eight-hour event, player decisions and keeper finale.
alter table larp_portal.relics add column short_description text not null default '';
alter table larp_portal.relics add column icon_key text not null default 'relic';
alter table larp_portal.relics add column archived boolean not null default false;
update larp_portal.relics set icon_key=id,short_description=left(power,140);
alter table larp_portal.events add column payload jsonb not null default '{}'::jsonb;
alter table larp_portal.events drop constraint events_kind_check;
alter table larp_portal.events add constraint events_kind_check check(kind in ('hourly','bonus','restore','manual','start','pause','resume','reset','end','scene','stop','inventory','player','failure','malfunction','stabilised','malfunction_failed','glitch','final_choice','final_selected','transfer','closed','archived','added','settings'));
alter table larp_portal.sessions add column phase text not null default 'exploring' check(phase in ('exploring','final_choice','confirmed','transferring','closed'));
alter table larp_portal.sessions add column final_item_id text references larp_portal.relics(id);
alter table larp_portal.sessions add column transfer_started_at timestamptz;
alter table larp_portal.sessions add column next_glitch_elapsed double precision;
alter table larp_portal.sessions alter column duration_seconds set default 28800;
update larp_portal.sessions set duration_seconds=28800 where status='ready';

create table larp_portal.config(
 id smallint primary key default 1 check(id=1),
 duration_seconds integer not null default 28800 check(duration_seconds between 3600 and 86400),
 malfunction_seconds integer not null default 120 check(malfunction_seconds between 10 and 1800),
 failure_losses integer not null default 2 check(failure_losses between 0 and 10),
 final_choice_seconds integer not null default 27600 check(final_choice_seconds>=0),
 random_glitches boolean not null default true,
 glitch_min_seconds integer not null default 180 check(glitch_min_seconds>=10),
 glitch_max_seconds integer not null default 480 check(glitch_max_seconds>=glitch_min_seconds),
 schedule jsonb not null default '[{"label":"15:00","at_seconds":3600,"required":1},{"label":"16:15","at_seconds":8100,"required":1},{"label":"17:30","at_seconds":12600,"required":2},{"label":"18:45","at_seconds":17100,"required":1},{"label":"20:00","at_seconds":21600,"required":2}]',
 check(final_choice_seconds<=duration_seconds)
);
insert into larp_portal.config(id) values(1);
create table larp_portal.malfunctions(
 id uuid primary key default gen_random_uuid(),run_id uuid not null,
 schedule_index integer,required integer not null,remaining integer not null,
 started_elapsed double precision not null,deadline_elapsed double precision not null,
 status text not null check(status in ('queued','active','resolved','failed','cancelled')),
 created_at timestamptz not null default clock_timestamp()
);
create unique index larp_malfunction_schedule_idx on larp_portal.malfunctions(run_id,schedule_index) where schedule_index is not null;
create unique index larp_one_active_malfunction_idx on larp_portal.malfunctions(run_id) where status='active';
create table larp_portal.glitch_media(
 id uuid primary key default gen_random_uuid(),title text not null,
 kind text not null check(kind in ('message','image','video')),content text not null,
 duration_seconds integer not null default 5 check(duration_seconds between 3 and 120),
 enabled boolean not null default true,created_at timestamptz not null default clock_timestamp()
);
insert into larp_portal.glitch_media(title,kind,content) values
 ('Signal drift','message','FOREIGN SIGNAL DETECTED — REALITY ALIGNMENT LOST'),
 ('Future interference','message','UNRECOGNISED TRANSMISSION FROM 2027'),
 ('Connection echo','message','TEMPORAL ECHO — CONNECTION ATTEMPT FAILED');
alter table larp_portal.config enable row level security;
alter table larp_portal.malfunctions enable row level security;
alter table larp_portal.glitch_media enable row level security;
revoke all on all tables in schema larp_portal from public,anon,authenticated;
revoke all on all sequences in schema larp_portal from public,anon,authenticated;

insert into larp_portal.places(id,name,rune,description,background,stills,sort_order)
values('studio','Photography Studio','ᛞ','A studio where light becomes a lasting record.','./assets/locations/studio.svg','[]',11);
insert into larp_portal.relics(id,place_id,name,image,power,catch_text,sort_order,short_description,icon_key)
values('camera','studio','Digital Camera','./assets/icons/camera.png',
 'A device capable of capturing and storing highly detailed photographs and videos, preserving visual records of people, places and events.',
 'Limited battery and storage. Requires knowledge of its operation and a way to transfer or retrieve stored images.',11,
 'Preserves detailed photographs and videos of people, places and events.','camera');

create or replace function larp_portal.require_keeper(p_secret text) returns void
language plpgsql security definer set search_path=pg_catalog,larp_portal,extensions as $$
begin
 if not exists(select 1 from larp_portal.admin_auth a where a.id=1 and a.secret_hash=encode(extensions.digest(a.salt||':'||coalesce(p_secret,''),'sha256'),'hex')) then
  raise exception 'Access denied' using errcode='28000'; end if;
end;$$;
create or replace function larp_portal.elapsed_now(s larp_portal.sessions) returns double precision
language sql set search_path=pg_catalog as $$
 select least(s.duration_seconds,s.elapsed_seconds+case when s.status='running' and s.last_resumed_at is not null then greatest(0,extract(epoch from clock_timestamp()-s.last_resumed_at)) else 0 end);
$$;
create or replace function larp_portal.destroy_relic(p_item text,p_kind text) returns void
language plpgsql security definer set search_path=pg_catalog,larp_portal as $$
declare s larp_portal.sessions%rowtype;m larp_portal.malfunctions%rowtype;
begin
 select * into s from larp_portal.sessions where id=1 for update;
 if (select count(*) from larp_portal.relics where active and not archived)<=1 then raise exception 'The final surviving object is protected';end if;
 if not exists(select 1 from larp_portal.relics where id=p_item and active and not archived) then raise exception 'This object is no longer available';end if;
 update larp_portal.relics set active=false where id=p_item;
 insert into larp_portal.events(run_id,item_id,kind) values(s.run_id,p_item,p_kind);
 select * into m from larp_portal.malfunctions where run_id=s.run_id and status='active' for update;
 if found and p_kind<>'failure' then
  update larp_portal.malfunctions set remaining=greatest(0,remaining-1),status=case when remaining<=1 then 'resolved' else 'active' end where id=m.id;
  if m.remaining<=1 then insert into larp_portal.events(run_id,kind) values(s.run_id,'stabilised');end if;
 end if;
 update larp_portal.sessions set revision=revision+1,updated_at=clock_timestamp() where id=1;
end;$$;
create or replace function larp_portal.emit_glitch(p_run uuid,p_media uuid default null) returns void
language plpgsql security definer set search_path=pg_catalog,larp_portal as $$
declare m larp_portal.glitch_media%rowtype;
begin
 if p_media is null then select * into m from larp_portal.glitch_media where enabled order by random() limit 1;
 else select * into m from larp_portal.glitch_media where id=p_media and enabled;end if;
 if not found then return;end if;
 insert into larp_portal.events(run_id,kind,payload) values(p_run,'glitch',jsonb_build_object('title',m.title,'kind',m.kind,'content',m.content,'duration_seconds',m.duration_seconds));
end;$$;
create or replace function larp_portal.tick() returns void
language plpgsql security definer set search_path=pg_catalog,larp_portal as $$
declare
 s larp_portal.sessions%rowtype;c larp_portal.config%rowtype;m larp_portal.malfunctions%rowtype;
 e double precision;entry jsonb;i integer;n integer;victim text;alive integer;
begin
 select * into s from larp_portal.sessions where id=1 for update;
 select * into c from larp_portal.config where id=1;e:=larp_portal.elapsed_now(s);
 if s.phase='transferring' and clock_timestamp()>=s.transfer_started_at+interval '10 seconds' then
  update larp_portal.sessions set phase='closed',status='ended',last_resumed_at=null,revision=revision+1 where id=1;
  insert into larp_portal.events(run_id,kind) values(s.run_id,'closed');return;
 end if;
 if s.status<>'running' then return;end if;
 if s.phase='exploring' then
  i:=0;
  for entry in select value from jsonb_array_elements(c.schedule) loop
   i:=i+1;
   if e>=(entry->>'at_seconds')::double precision then
    alive:=(select count(*) from larp_portal.relics where active and not archived);
    n:=least((entry->>'required')::integer,greatest(0,alive-1));
    insert into larp_portal.malfunctions(run_id,schedule_index,required,remaining,started_elapsed,deadline_elapsed,status)
      values(s.run_id,i,n,n,(entry->>'at_seconds')::double precision,(entry->>'at_seconds')::double precision+c.malfunction_seconds,case when n=0 then 'resolved' else 'queued' end)
      on conflict(run_id,schedule_index) where schedule_index is not null do nothing;
   end if;
  end loop;
  for m in select * from larp_portal.malfunctions where run_id=s.run_id and status in ('active','queued') order by started_elapsed,created_at for update loop
   if e>=m.deadline_elapsed then
    update larp_portal.malfunctions set status='failed' where id=m.id;
    for i in 1..c.failure_losses loop
     exit when (select count(*) from larp_portal.relics where active and not archived)<=1;
     select id into victim from larp_portal.relics where active and not archived order by random() limit 1;
     perform larp_portal.destroy_relic(victim,'failure');
    end loop;
    insert into larp_portal.events(run_id,kind,payload) values(s.run_id,'malfunction_failed',jsonb_build_object('challenge_id',m.id,'losses',c.failure_losses));
   elsif m.status='queued' and not exists(select 1 from larp_portal.malfunctions where run_id=s.run_id and status='active') then
    update larp_portal.malfunctions set status='active' where id=m.id;
    insert into larp_portal.events(run_id,kind,payload) values(s.run_id,'malfunction',jsonb_build_object('challenge_id',m.id,'required',m.required));
   end if;
  end loop;
  if e>=c.final_choice_seconds then
   update larp_portal.sessions set phase='final_choice',final_item_id=null,revision=revision+1 where id=1;s.phase:='final_choice';
   update larp_portal.malfunctions set status='cancelled' where run_id=s.run_id and status in ('queued','active');
   insert into larp_portal.events(run_id,kind) values(s.run_id,'final_choice');
  elsif c.random_glitches and not exists(select 1 from larp_portal.malfunctions where run_id=s.run_id and status='active') then
   if s.next_glitch_elapsed is not null and e>=s.next_glitch_elapsed then perform larp_portal.emit_glitch(s.run_id);end if;
   if s.next_glitch_elapsed is null or e>=s.next_glitch_elapsed then
    update larp_portal.sessions set next_glitch_elapsed=e+c.glitch_min_seconds+random()*(c.glitch_max_seconds-c.glitch_min_seconds) where id=1;
   end if;
  end if;
 end if;
 if e>=s.duration_seconds then
  update larp_portal.sessions set status='ended',elapsed_seconds=duration_seconds,last_resumed_at=null,revision=revision+1,phase=case when phase='exploring' then 'final_choice' else phase end where id=1;
  insert into larp_portal.events(run_id,kind) values(s.run_id,'end');
 end if;
end;$$;

create or replace function public.larp_portal_state() returns jsonb
language plpgsql security definer set search_path=pg_catalog,larp_portal as $$
declare s larp_portal.sessions%rowtype;c larp_portal.config%rowtype;e double precision;m jsonb;g jsonb;n double precision;
begin
 perform larp_portal.tick();select * into s from larp_portal.sessions where id=1;select * into c from larp_portal.config where id=1;e:=larp_portal.elapsed_now(s);
 select jsonb_build_object('id',id,'required',required,'remaining',remaining,'remaining_seconds',greatest(0,deadline_elapsed-e)) into m from larp_portal.malfunctions where run_id=s.run_id and status='active' limit 1;
 select jsonb_build_object('id',id,'media',payload,'remaining_seconds',greatest(0,(payload->>'duration_seconds')::double precision-extract(epoch from clock_timestamp()-created_at))) into g
  from larp_portal.events where run_id=s.run_id and kind='glitch' and created_at+make_interval(secs=>(payload->>'duration_seconds')::integer)>clock_timestamp() order by id desc limit 1;
 select min((entry->>'at_seconds')::double precision-e) into n from jsonb_array_elements(c.schedule) entry where (entry->>'at_seconds')::double precision>e;
 return jsonb_build_object('server_now',clock_timestamp(),
  'session',jsonb_build_object('run_id',s.run_id,'status',s.status,'phase',s.phase,'final_item_id',s.final_item_id,
   'duration_seconds',s.duration_seconds,'elapsed_seconds',round(e::numeric,2),'remaining_seconds',greatest(0,round((s.duration_seconds-e)::numeric,2)),
   'next_elimination_seconds',n,'next_malfunction_seconds',n,'processed_hours',0,'journey_version',s.journey_version,'revision',s.revision,
   'transfer_elapsed_seconds',case when s.transfer_started_at is null then 0 else greatest(0,extract(epoch from clock_timestamp()-s.transfer_started_at)) end,
   'portal_status',case when s.phase<>'exploring' then 'Closing' when m is not null then 'Unstable' else 'Stable' end),
  'malfunction',m,'glitch',g,
  'places',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'rune',p.rune,'description',p.description,'background',p.background,'stills',p.stills) order by p.sort_order) from larp_portal.places p where exists(select 1 from larp_portal.relics r where r.place_id=p.id and not r.archived)),'[]'::jsonb),
  'relics',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'place_id',r.place_id,'name',r.name,'image',r.image,'icon_key',r.icon_key,'short_description',r.short_description,'active',r.active,'power',r.power,'catch',r.catch_text,'consequence',r.consequence) order by r.sort_order) from larp_portal.relics r where not archived),'[]'::jsonb),
  'events',coalesce((select jsonb_agg(x) from(select id,item_id,kind,payload,created_at,hour_number from larp_portal.events where run_id=s.run_id order by id desc limit 32)x),'[]'::jsonb));
end;$$;
create or replace function larp_portal.keeper_state() returns jsonb
language sql security definer set search_path=pg_catalog,larp_portal as $$
 select public.larp_portal_state()||jsonb_build_object('admin',jsonb_build_object('authenticated',true,'bonus_hour',0,
  'settings',(select to_jsonb(c) from larp_portal.config c where id=1),
  'media',coalesce((select jsonb_agg(m order by created_at) from larp_portal.glitch_media m),'[]'::jsonb),
  'archived_relics',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'place_id',place_id,'power',power,'catch',catch_text,'icon_key',icon_key,'short_description',short_description,'active',active,'archived',archived) order by sort_order) from larp_portal.relics where archived),'[]'::jsonb)));
$$;

create or replace function public.larp_portal_action(p_secret text,p_command text,p_payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path=pg_catalog,larp_portal,extensions as $$
declare
 s larp_portal.sessions%rowtype;c larp_portal.config%rowtype;r larp_portal.relics%rowtype;
 e double precision;n integer;other_id text;item_id text;v_place_id text;key text;val jsonb;entry jsonb;
begin
 perform larp_portal.require_keeper(p_secret);perform larp_portal.tick();
 select * into s from larp_portal.sessions where id=1 for update;select * into c from larp_portal.config where id=1;
 e:=larp_portal.elapsed_now(s);item_id:=p_payload->>'item_id';
 case p_command
 when 'login' then null;
 when 'start' then
  if s.status<>'ready' then raise exception 'Reset before starting another run';end if;
  update larp_portal.sessions set status='running',duration_seconds=c.duration_seconds,last_resumed_at=clock_timestamp(),elapsed_seconds=0,phase='exploring',final_item_id=null,transfer_started_at=null,next_glitch_elapsed=null,double_hour=0,revision=revision+1 where id=1;
  insert into larp_portal.events(run_id,kind) values(s.run_id,'start');
 when 'pause' then
  if s.status<>'running' then raise exception 'The clock is not running';end if;
  update larp_portal.sessions set status='paused',elapsed_seconds=e,last_resumed_at=null,revision=revision+1 where id=1;
  insert into larp_portal.events(run_id,kind) values(s.run_id,'pause');
 when 'resume' then
  if s.status<>'paused' then raise exception 'The clock is not paused';end if;
  update larp_portal.sessions set status='running',last_resumed_at=clock_timestamp(),revision=revision+1 where id=1;
  insert into larp_portal.events(run_id,kind) values(s.run_id,'resume');
 when 'stop' then
  if s.status not in ('running','paused') then raise exception 'The session is not running or paused';end if;
  update larp_portal.sessions set status='stopped',elapsed_seconds=e,last_resumed_at=null,revision=revision+1 where id=1;
  insert into larp_portal.events(run_id,kind) values(s.run_id,'stop');
 when 'reset' then
  update larp_portal.relics set active=true where not archived;
  update larp_portal.sessions set run_id=gen_random_uuid(),status='ready',duration_seconds=c.duration_seconds,elapsed_seconds=0,last_resumed_at=null,processed_hours=0,double_hour=0,phase='exploring',final_item_id=null,transfer_started_at=null,next_glitch_elapsed=null,journey_version=journey_version+1,revision=revision+1 where id=1;
 when 'reset_scene' then
  update larp_portal.sessions set journey_version=journey_version+1,revision=revision+1 where id=1;
  insert into larp_portal.events(run_id,kind) values(s.run_id,'scene');
 when 'eliminate' then perform larp_portal.destroy_relic(item_id,'manual');
 when 'restore' then
  update larp_portal.relics set active=true where id=item_id and not archived;
  if not found then raise exception 'Unknown object';end if;
  insert into larp_portal.events(run_id,item_id,kind) values(s.run_id,item_id,'restore');
 when 'restore_all' then
  insert into larp_portal.events(run_id,item_id,kind) select s.run_id,id,'restore' from larp_portal.relics where not active and not archived;
  update larp_portal.relics set active=true where not archived;
 when 'trigger_malfunction' then
  if s.phase<>'exploring' or s.status not in ('running','paused') then raise exception 'Start the session before triggering a malfunction';end if;
  update larp_portal.malfunctions set status='cancelled' where run_id=s.run_id and status in ('active','queued');
  n:=least(greatest(1,coalesce((p_payload->>'required')::integer,1)),greatest(0,(select count(*)::int-1 from larp_portal.relics where active and not archived)));
  if n<1 then raise exception 'The final surviving object is protected';end if;
  insert into larp_portal.malfunctions(run_id,required,remaining,started_elapsed,deadline_elapsed,status) values(s.run_id,n,n,e,e+c.malfunction_seconds,'active');
  insert into larp_portal.events(run_id,kind) values(s.run_id,'malfunction');
 when 'cancel_malfunction' then
  update larp_portal.malfunctions set status='cancelled' where run_id=s.run_id and status in ('active','queued');
  insert into larp_portal.events(run_id,kind) values(s.run_id,'stabilised');
 when 'trigger_glitch' then perform larp_portal.emit_glitch(s.run_id,nullif(p_payload->>'media_id','')::uuid);
 when 'begin_final' then
  update larp_portal.malfunctions set status='cancelled' where run_id=s.run_id and status in ('active','queued');
  update larp_portal.sessions set phase='final_choice',final_item_id=null,transfer_started_at=null,revision=revision+1 where id=1;
  insert into larp_portal.events(run_id,kind) values(s.run_id,'final_choice');
 when 'set_final' then
  if not exists(select 1 from larp_portal.relics where id=item_id and active and not archived) then raise exception 'Choose an available object';end if;
  update larp_portal.sessions set phase='confirmed',final_item_id=item_id,revision=revision+1 where id=1;
  update larp_portal.malfunctions set status='cancelled' where run_id=s.run_id and status in ('active','queued');
  insert into larp_portal.events(run_id,item_id,kind) values(s.run_id,item_id,'final_selected');
 when 'close_portal' then
  if s.final_item_id is null or not exists(select 1 from larp_portal.relics where id=s.final_item_id and active and not archived) then raise exception 'Confirm the final object before transfer';end if;
  if s.phase in ('transferring','closed') then raise exception 'Transfer has already begun';end if;
  update larp_portal.sessions set phase='transferring',transfer_started_at=clock_timestamp(),status='stopped',elapsed_seconds=e,last_resumed_at=null,revision=revision+1 where id=1;
  insert into larp_portal.events(run_id,item_id,kind) values(s.run_id,s.final_item_id,'transfer');
 when 'archive_item' then
  if s.final_item_id=item_id and s.phase in ('confirmed','transferring','closed') then raise exception 'Reopen final selection before removing the chosen object';end if;
  update larp_portal.relics set archived=true where id=item_id;
  insert into larp_portal.events(run_id,item_id,kind) values(s.run_id,item_id,'archived');
 when 'restore_archived' then
  update larp_portal.relics set archived=false,active=true where id=item_id;
  insert into larp_portal.events(run_id,item_id,kind) values(s.run_id,item_id,'restore');
 when 'add_item' then
  if length(btrim(coalesce(p_payload->>'name',''))) not between 1 and 120 then raise exception 'An object name is required';end if;
  item_id:='relic_'||replace(gen_random_uuid()::text,'-','');v_place_id:='place_'||replace(gen_random_uuid()::text,'-','');
  insert into larp_portal.places(id,name,rune,description,background,stills,sort_order) values(v_place_id,left(coalesce(nullif(btrim(p_payload->>'location_name'),''),'Unknown destination'),80),'◇','','./assets/locations/relic.svg','[]',(select coalesce(max(sort_order),0)+1 from larp_portal.places));
  insert into larp_portal.relics(id,place_id,name,image,power,catch_text,short_description,icon_key,sort_order)
   values(item_id,v_place_id,btrim(p_payload->>'name'),'./assets/icons/relics.png',left(coalesce(p_payload->>'power',''),6000),left(coalesce(p_payload->>'catch',''),3000),left(coalesce(p_payload->>'short_description',''),200),left(coalesce(p_payload->>'icon_key','relic'),40),(select coalesce(max(sort_order),0)+1 from larp_portal.relics));
  insert into larp_portal.events(run_id,item_id,kind) values(s.run_id,item_id,'added');
 when 'update_item' then
  if p_payload?'name' and length(btrim(p_payload->>'name')) not between 1 and 120 then raise exception 'Invalid object name';end if;
  select * into r from larp_portal.relics where id=item_id for update;if not found then raise exception 'Unknown object';end if;
  v_place_id:=coalesce(p_payload->>'place_id',r.place_id);
  if not exists(select 1 from larp_portal.places p where p.id=v_place_id) then raise exception 'Unknown destination';end if;
  if v_place_id<>r.place_id then
   select id into other_id from larp_portal.relics where relics.place_id=v_place_id for update;
   set constraints larp_portal.relics_one_per_place deferred;
   update larp_portal.relics set place_id=case when id=item_id then v_place_id else r.place_id end where id in(item_id,other_id);
  end if;
  update larp_portal.relics set name=left(coalesce(p_payload->>'name',name),120),power=left(coalesce(p_payload->>'power',power),6000),catch_text=left(coalesce(p_payload->>'catch',catch_text),3000),short_description=left(coalesce(p_payload->>'short_description',short_description),200),icon_key=left(coalesce(p_payload->>'icon_key',icon_key),40) where id=item_id;
  insert into larp_portal.events(run_id,item_id,kind) values(s.run_id,item_id,'inventory');
 when 'save_settings' then
  if p_payload?'schedule' then
   if jsonb_typeof(p_payload->'schedule')<>'array' or jsonb_array_length(p_payload->'schedule')>24 then raise exception 'Invalid event schedule';end if;
   for entry in select value from jsonb_array_elements(p_payload->'schedule') loop
    if (entry->>'at_seconds')::integer<1 or (entry->>'required')::integer not between 1 and 10 then raise exception 'Invalid malfunction event';end if;
   end loop;
  end if;
  update larp_portal.config set duration_seconds=coalesce((p_payload->>'duration_seconds')::int,duration_seconds),malfunction_seconds=coalesce((p_payload->>'malfunction_seconds')::int,malfunction_seconds),failure_losses=coalesce((p_payload->>'failure_losses')::int,failure_losses),final_choice_seconds=coalesce((p_payload->>'final_choice_seconds')::int,final_choice_seconds),random_glitches=coalesce((p_payload->>'random_glitches')::boolean,random_glitches),glitch_min_seconds=coalesce((p_payload->>'glitch_min_seconds')::int,glitch_min_seconds),glitch_max_seconds=coalesce((p_payload->>'glitch_max_seconds')::int,glitch_max_seconds),schedule=coalesce(p_payload->'schedule',schedule) where id=1;
  update larp_portal.sessions set duration_seconds=(select duration_seconds from larp_portal.config where id=1) where id=1 and status='ready';
  insert into larp_portal.events(run_id,kind) values(s.run_id,'settings');
 when 'save_media' then
  if p_payload->>'kind' not in ('image','video','message') then raise exception 'Invalid media type';end if;
  if p_payload->>'kind'<>'message' and coalesce(p_payload->>'content','')!~'^https://' then raise exception 'Use an HTTPS media URL';end if;
  if length(btrim(coalesce(p_payload->>'content','')))=0 then raise exception 'Media content is required';end if;
  insert into larp_portal.glitch_media(id,title,kind,content,duration_seconds,enabled)
   values(coalesce(nullif(p_payload->>'media_id','')::uuid,gen_random_uuid()),left(coalesce(p_payload->>'title','Transmission'),120),p_payload->>'kind',left(p_payload->>'content',4000),coalesce((p_payload->>'duration_seconds')::int,5),coalesce((p_payload->>'enabled')::boolean,true))
   on conflict(id) do update set title=excluded.title,kind=excluded.kind,content=excluded.content,duration_seconds=excluded.duration_seconds,enabled=excluded.enabled;
 when 'remove_media' then update larp_portal.glitch_media set enabled=false where id=(p_payload->>'media_id')::uuid;
 else raise exception 'Unsupported keeper command';
 end case;
 update larp_portal.sessions set updated_at=clock_timestamp() where id=1;
 return larp_portal.keeper_state();
end;$$;

create or replace function public.larp_portal_player(p_command text,p_item_id text,p_confirmation boolean default false,p_challenge_id uuid default null) returns jsonb
language plpgsql security definer set search_path=pg_catalog,larp_portal as $$
declare s larp_portal.sessions%rowtype;challenge uuid;
begin
 perform larp_portal.tick();select * into s from larp_portal.sessions where id=1 for update;
 if not p_confirmation then raise exception 'Confirm this decision first';end if;
 if not exists(select 1 from larp_portal.relics where id=p_item_id and active and not archived) then raise exception 'This object is no longer available';end if;
 if p_command='destroy' then
  if s.status<>'running' or s.phase<>'exploring' then raise exception 'Destruction is currently locked';end if;
  select id into challenge from larp_portal.malfunctions where run_id=s.run_id and status='active';
  if p_challenge_id is not null and challenge is distinct from p_challenge_id then raise exception 'The malfunction has ended; review the remaining objects';end if;
  perform larp_portal.destroy_relic(p_item_id,'player');
 elsif p_command='choose_final' then
  if s.phase<>'final_choice' then raise exception 'The keeper has not opened final selection';end if;
  update larp_portal.sessions set phase='confirmed',final_item_id=p_item_id,revision=revision+1 where id=1;
  insert into larp_portal.events(run_id,item_id,kind) values(s.run_id,p_item_id,'final_selected');
 else raise exception 'Unsupported player command';end if;
 return public.larp_portal_state();
end;$$;
-- Retain the previous service-only RPC signatures for already-open keeper clients.
create or replace function public.larp_portal_control(p_secret text,p_command text,p_item_id text default null) returns jsonb
language sql security definer set search_path=pg_catalog,larp_portal as $$select public.larp_portal_action(p_secret,p_command,jsonb_build_object('item_id',p_item_id));$$;
create or replace function public.larp_portal_inventory(p_secret text,p_item_id text,p_patch jsonb) returns jsonb
language sql security definer set search_path=pg_catalog,larp_portal as $$select public.larp_portal_action(p_secret,'update_item',p_patch||jsonb_build_object('item_id',p_item_id));$$;
revoke all on all functions in schema larp_portal from public,anon,authenticated;
revoke all on function public.larp_portal_action(text,text,jsonb) from public,anon,authenticated;
revoke all on function public.larp_portal_player(text,text,boolean,uuid) from public,anon,authenticated;
revoke all on function public.larp_portal_state() from public,anon,authenticated;
revoke all on function public.larp_portal_control(text,text,text) from public,anon,authenticated;
revoke all on function public.larp_portal_inventory(text,text,jsonb) from public,anon,authenticated;
grant execute on function public.larp_portal_action(text,text,jsonb),public.larp_portal_player(text,text,boolean,uuid),public.larp_portal_state(),public.larp_portal_control(text,text,text),public.larp_portal_inventory(text,text,jsonb) to service_role;

