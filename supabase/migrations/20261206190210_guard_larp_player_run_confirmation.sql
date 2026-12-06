drop function public.larp_portal_player(text,text,boolean,uuid);
create or replace function public.larp_portal_player(p_command text,p_item_id text,p_run_id uuid,p_confirmation boolean default false,p_challenge_id uuid default null) returns jsonb
language plpgsql security definer set search_path=pg_catalog,larp_portal as $$
declare s larp_portal.sessions%rowtype;challenge uuid;
begin
 perform larp_portal.tick();select * into s from larp_portal.sessions where id=1 for update;
 if p_run_id is distinct from s.run_id then raise exception 'The keeper restarted this session; review your choice';end if;
 if p_confirmation is not true then raise exception 'Confirm this decision first';end if;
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

revoke all on function public.larp_portal_player(text,text,uuid,boolean,uuid) from public,anon,authenticated;
grant execute on function public.larp_portal_player(text,text,uuid,boolean,uuid) to service_role;