-- Ten-location RPG inventory and keeper session controls.
-- Existing time, event history, item availability and keeper authentication are retained.
alter table larp_portal.sessions drop constraint sessions_status_check;
alter table larp_portal.sessions add constraint sessions_status_check check(status in ('ready','running','paused','stopped','ended'));
alter table larp_portal.events drop constraint events_kind_check;
alter table larp_portal.events add constraint events_kind_check check(kind in ('hourly','bonus','restore','manual','start','pause','resume','reset','end','scene','stop','inventory'));
insert into larp_portal.places(id,name,rune,description,background,stills,sort_order) values
('iron','Cringe 2027 Teenagers','ᚨ','Teenagers in 2027, surrounded by smartphones and their digital lives.','./assets/locations/iron.svg','[]'::jsonb,7),
('glasswind','LIDL Store','ᚹ','A modern Lidl supermarket with endless shelves and everyday future comforts.','./assets/locations/glasswind.svg','[]'::jsonb,2),
('emberfall','UK Charity Shop','ᚠ','A second-hand charity shop in the United Kingdom, full of books and donated objects.','./assets/locations/emberfall.svg','[]'::jsonb,1),
('sanctum','Hospital Room — Dr House','ᛟ','A modern hospital room filled with unfamiliar instruments and life-saving technology.','./assets/locations/sanctum.svg','[]'::jsonb,6),
('verdant','Airport','ᛉ','A modern airport terminal with flights, signs and travellers moving across the world.','./assets/locations/verdant.svg','[]'::jsonb,3),
('bleakwater','Black Friday Shopping','ᛚ','A crowded modern shopping environment during Black Friday.','./assets/locations/bleakwater.svg','[]'::jsonb,5),
('stormglass','Heavy Traffic in the Dark','ᚱ','A city road crowded with vehicles, headlights and taillights after sunset.','./assets/locations/stormglass.svg','[]'::jsonb,4),
('pharmacy','Pharmacy','ᚾ','A bright pharmacy stocked with small packets promising protection from unseen dangers.','./assets/locations/pharmacy.svg','[]'::jsonb,8),
('outdoors','Outdoor Supply Store','ᛃ','Equipment for travellers who venture beyond the comforts of the modern world.','./assets/locations/outdoors.svg','[]'::jsonb,9),
('garden','Garden Centre','ᛒ','Rows of seedlings and seeds bred for plentiful harvests in a future age.','./assets/locations/garden.svg','[]'::jsonb,10)
on conflict(id) do update set name=excluded.name,rune=excluded.rune,description=excluded.description,background=excluded.background,stills=excluded.stills;
update larp_portal.relics set place_id='iron',image='./assets/icons/relics.png' where id='smartphone';
update larp_portal.relics set place_id='glasswind',image='./assets/icons/relics.png' where id='toilet';
update larp_portal.relics set place_id='emberfall',image='./assets/icons/relics.png' where id='history';
update larp_portal.relics set place_id='sanctum',image='./assets/icons/relics.png' where id='medical';
update larp_portal.relics set place_id='verdant',image='./assets/icons/relics.png' where id='worldmap';
update larp_portal.relics set place_id='bleakwater',image='./assets/icons/relics.png' where id='firearm';
update larp_portal.relics set place_id='stormglass',image='./assets/icons/relics.png' where id='led';
update larp_portal.relics set place_id='pharmacy',image='./assets/icons/relics.png' where id='condoms';
update larp_portal.relics set place_id='outdoors',image='./assets/icons/relics.png' where id='filter';
update larp_portal.relics set place_id='garden',image='./assets/icons/relics.png' where id='seeds';
alter table larp_portal.relics add constraint relics_one_per_place unique(place_id) deferrable initially deferred;
create or replace function public.larp_portal_control(
  p_secret text,
  p_command text,
  p_item_id text default null
)
returns jsonb
language plpgsql security definer
set search_path = pg_catalog,larp_portal,extensions
as $$
declare
  v_auth larp_portal.admin_auth%rowtype;
  s larp_portal.sessions%rowtype;
  v_now timestamptz := clock_timestamp();
  v_elapsed double precision;
  v_alive integer;
  v_result jsonb;
begin
  select * into v_auth from larp_portal.admin_auth where id=1;
  if v_auth.secret_hash is null or encode(extensions.digest(v_auth.salt||':'||coalesce(p_secret,''),'sha256'),'hex')<>v_auth.secret_hash then
    raise exception 'Access denied' using errcode='28000';
  end if;
  -- Reconcile elapsed hours before applying a manual command, preventing time-travel double events.
  perform public.larp_portal_state();
  select * into s from larp_portal.sessions where id=1 for update;
  v_elapsed := s.elapsed_seconds;
  if s.status='running' and s.last_resumed_at is not null then
     v_elapsed := least(s.duration_seconds,
          s.elapsed_seconds+greatest(0,extract(epoch from v_now-s.last_resumed_at)));
  end if;
  case p_command
    when 'login' then null;
    when 'start' then
      if s.status <> 'ready' then raise exception 'Reset the session before starting'; end if;
      update larp_portal.sessions set
        status='running',elapsed_seconds=0,last_resumed_at=v_now,
        processed_hours=0,double_hour=1+floor(random()*7)::integer,
        revision=revision+1,updated_at=v_now where id=1;
      insert into larp_portal.events(run_id,kind) values(s.run_id,'start');
    when 'pause' then
      if s.status<>'running' then raise exception 'Session is not running'; end if;
      update larp_portal.sessions set status='paused',elapsed_seconds=v_elapsed,
        last_resumed_at=null,revision=revision+1,updated_at=v_now where id=1;
      insert into larp_portal.events(run_id,kind) values(s.run_id,'pause');
    when 'resume' then
      if s.status<>'paused' then raise exception 'Session is not paused'; end if;
      update larp_portal.sessions set status='running',last_resumed_at=v_now,
        revision=revision+1,updated_at=v_now where id=1;
      insert into larp_portal.events(run_id,kind) values(s.run_id,'resume');
    when 'stop' then
      if s.status not in ('running','paused') then raise exception 'Session is not running or paused'; end if;
      update larp_portal.sessions set status='stopped',elapsed_seconds=v_elapsed,
        last_resumed_at=null,revision=revision+1,updated_at=v_now where id=1;
      insert into larp_portal.events(run_id,kind) values(s.run_id,'stop');
    when 'restore_all' then
      insert into larp_portal.events(run_id,item_id,kind)
        select s.run_id,id,'restore' from larp_portal.relics where not active;
      update larp_portal.relics set active=true where not active;
      update larp_portal.sessions set revision=revision+1,updated_at=v_now where id=1;
    when 'restore' then
      if not exists(select 1 from larp_portal.relics where id=p_item_id and not active) then
        raise exception 'Item is not eliminated'; end if;
      update larp_portal.relics set active=true where id=p_item_id;
      update larp_portal.sessions set revision=revision+1,updated_at=v_now where id=1;
      insert into larp_portal.events(run_id,item_id,kind) values(s.run_id,p_item_id,'restore');
    when 'eliminate' then
      select count(*) into v_alive from larp_portal.relics where active;
      if v_alive<=1 or not exists(select 1 from larp_portal.relics where id=p_item_id and active) then
        raise exception 'Cannot eliminate item'; end if;
      update larp_portal.relics set active=false where id=p_item_id;
      update larp_portal.sessions set revision=revision+1,updated_at=v_now where id=1;
      insert into larp_portal.events(run_id,item_id,kind) values(s.run_id,p_item_id,'manual');
    when 'reset_scene' then
      update larp_portal.sessions set journey_version=journey_version+1,
       revision=revision+1,updated_at=v_now where id=1;
      insert into larp_portal.events(run_id,kind) values(s.run_id,'scene');
    when 'reset' then
      update larp_portal.relics set active=true;
      update larp_portal.sessions set run_id=gen_random_uuid(),status='ready',
       elapsed_seconds=0,last_resumed_at=null,processed_hours=0,
       double_hour=0,journey_version=journey_version+1,
       revision=revision+1,updated_at=v_now where id=1;
      -- no events for previous runs are erased; they're retained as audit history
    else
      raise exception 'Unsupported command';
  end case;
  v_result:=public.larp_portal_state();
  return v_result||jsonb_build_object('admin',jsonb_build_object(
    'bonus_hour',(select double_hour from larp_portal.sessions where id=1),
    'authenticated',true
  ));
end;
$$;

-- A separate, service-only RPC keeps the existing timer endpoint backward compatible.
create or replace function public.larp_portal_inventory(p_secret text,p_item_id text,p_patch jsonb)
returns jsonb language plpgsql security definer
set search_path=pg_catalog,larp_portal,extensions
as $$
declare
  v_item larp_portal.relics%rowtype;
  v_other text;
  v_location text;
  v_state jsonb;
begin
  -- Validates the same keeper key and takes the session lock before inventory edits.
  perform public.larp_portal_control(p_secret,'login',null);
  if p_patch is null or jsonb_typeof(p_patch)<>'object' or p_patch='{}'::jsonb then
    raise exception 'An item patch is required'; end if;
  if exists(select 1 from jsonb_each(p_patch) e where e.key not in ('name','power','catch','place_id') or jsonb_typeof(e.value)<>'string') then
    raise exception 'Invalid inventory field'; end if;
  select * into v_item from larp_portal.relics where id=p_item_id for update;
  if not found then raise exception 'Unknown item'; end if;
  if p_patch?'name' and (length(btrim(p_patch->>'name')) not between 1 and 120) then raise exception 'Invalid item name'; end if;
  if p_patch?'power' and (length(btrim(p_patch->>'power')) not between 1 and 6000) then raise exception 'Invalid description'; end if;
  if p_patch?'catch' and (length(btrim(p_patch->>'catch')) not between 1 and 3000) then raise exception 'Invalid drawback'; end if;
  if p_patch?'place_id' then
    v_location:=p_patch->>'place_id';
    if not exists(select 1 from larp_portal.places where id=v_location) then raise exception 'Unknown location'; end if;
    if v_location<>v_item.place_id then
      select id into v_other from larp_portal.relics where place_id=v_location for update;
      set constraints larp_portal.relics_one_per_place deferred;
      update larp_portal.relics set place_id=case when id=p_item_id then v_location else v_item.place_id end
        where id in (p_item_id,v_other);
    end if;
  end if;
  update larp_portal.relics set
    name=case when p_patch?'name' then btrim(p_patch->>'name') else name end,
    power=case when p_patch?'power' then btrim(p_patch->>'power') else power end,
    catch_text=case when p_patch?'catch' then btrim(p_patch->>'catch') else catch_text end
    where id=p_item_id;
  update larp_portal.sessions set revision=revision+1,updated_at=clock_timestamp() where id=1;
  insert into larp_portal.events(run_id,item_id,kind)
    select run_id,p_item_id,'inventory' from larp_portal.sessions where id=1;
  v_state:=public.larp_portal_state();
  return v_state||jsonb_build_object('admin',jsonb_build_object('authenticated',true,'bonus_hour',(select double_hour from larp_portal.sessions where id=1)));
end;
$$;
revoke all on function public.larp_portal_inventory(text,text,jsonb) from public,anon,authenticated;
grant execute on function public.larp_portal_inventory(text,text,jsonb) to service_role;
revoke all on function public.larp_portal_control(text,text,text) from public,anon,authenticated;
grant execute on function public.larp_portal_control(text,text,text) to service_role;
