-- Integration checks are fully rolled back: no live game state, lore or key is changed.
begin;
update larp_portal.admin_auth set salt='temporary-integration-salt',secret_hash=encode(extensions.digest('temporary-integration-salt:integration-only-keeper-key','sha256'),'hex') where id=1;
do $$
declare
  s jsonb;
  before_time numeric;
begin
  perform public.larp_portal_control('integration-only-keeper-key','reset');
  perform public.larp_portal_control('integration-only-keeper-key','eliminate','smartphone');
  s:=public.larp_portal_control('integration-only-keeper-key','start');
  assert s#>>'{session,status}'='running','Start must run the countdown';
  assert (s#>>'{session,duration_seconds}')::int=25200,'Seven-hour duration';
  assert not (select active from larp_portal.relics where id='smartphone'),'Start must preserve pre-event keeper inventory choices';
  update larp_portal.sessions set elapsed_seconds=75,last_resumed_at=clock_timestamp()-interval '5 seconds' where id=1;
  s:=public.larp_portal_control('integration-only-keeper-key','pause');
  assert s#>>'{session,status}'='paused','Pause state';
  before_time:=(s#>>'{session,remaining_seconds}')::numeric;
  s:=public.larp_portal_state();
  assert (s#>>'{session,remaining_seconds}')::numeric=before_time,'Paused time is frozen';
  s:=public.larp_portal_control('integration-only-keeper-key','resume');
  assert s#>>'{session,status}'='running','Resume state';
  s:=public.larp_portal_control('integration-only-keeper-key','stop');
  assert s#>>'{session,status}'='stopped','Stop has a separate terminal state';
  before_time:=(s#>>'{session,remaining_seconds}')::numeric;
  s:=public.larp_portal_state();
  assert (s#>>'{session,remaining_seconds}')::numeric=before_time,'Stopped time is frozen';
  assert not (select active from larp_portal.relics where id='smartphone'),'Stop does not restore inventory';
  s:=public.larp_portal_control('integration-only-keeper-key','restore','smartphone');
  assert (select active from larp_portal.relics where id='smartphone'),'Individual restore';
  perform public.larp_portal_control('integration-only-keeper-key','eliminate','history');
  perform public.larp_portal_control('integration-only-keeper-key','restore_all');
  assert (select count(*) from larp_portal.relics where active)=10,'Bulk restore';
  s:=public.larp_portal_inventory('integration-only-keeper-key','smartphone','{"name":"Test Talking Glass","power":"Test inventory description","catch":"Test drawback","place_id":"garden"}');
  assert (select name from larp_portal.relics where id='smartphone')='Test Talking Glass','Item name can be edited';
  assert (select place_id from larp_portal.relics where id='smartphone')='garden','Item moved';
  assert (select place_id from larp_portal.relics where id='seeds')='iron','Destination item swapped';
  assert (select count(distinct place_id) from larp_portal.relics)=10,'One relic per location';
  begin
    perform public.larp_portal_inventory('wrong-key','smartphone','{"name":"Unauthorised edit"}');
    raise exception 'Invalid key was accepted';
  exception when invalid_authorization_specification then null;
  end;
  perform public.larp_portal_control('integration-only-keeper-key','reset');
  -- Simulate crossing every boundary at once; eight unique losses must be reconciled.
  update larp_portal.sessions set status='running',elapsed_seconds=25200,last_resumed_at=clock_timestamp(),double_hour=4 where id=1;
  s:=public.larp_portal_state();
  assert s#>>'{session,status}'='ended','Natural expiry ends the session';
  assert (select count(*) from larp_portal.relics where active)=2,'Seven normal losses and one extra leave two items';
  assert (select count(*) from larp_portal.events where run_id=(select run_id from larp_portal.sessions where id=1) and kind='bonus')=1,'Exactly one double-elimination hour';
end;
$$;
rollback;
select status,elapsed_seconds,duration_seconds,(select count(*) from larp_portal.places) as locations,(select count(*) from larp_portal.relics where active) as available_items from larp_portal.sessions where id=1;
