-- Optional short player PIN stored in Vault. Only the service-role gateway can read it.
create or replace function public.larp_portal_player_pin() returns text
language sql stable security invoker set search_path=pg_catalog,vault
as $$
  select decrypted_secret from vault.decrypted_secrets
  where name='larp_portal_player_pin' limit 1;
$$;
revoke all on function public.larp_portal_player_pin() from public, anon, authenticated;
grant execute on function public.larp_portal_player_pin() to service_role;
