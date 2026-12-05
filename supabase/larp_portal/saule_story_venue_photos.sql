-- Deploy only after /assets/story-venues/ has been published to GitHub Pages.
-- Photographic reels of the actual seven LARP settings, not the earlier unrelated realms.
begin;
do $$ begin
  if (select status from larp_portal.sessions where id=1) <> 'ready' then
    raise exception 'Cannot swap story imagery during an active or completed LARP';
  end if;
end $$;
update larp_portal.places set
 background='./assets/story-venues/emberfall-3.webp',
 stills='["./assets/story-venues/emberfall-1.webp","./assets/story-venues/emberfall-2.webp","./assets/story-venues/emberfall-3.webp"]'::jsonb
 where id='emberfall';
update larp_portal.places set
 background='./assets/story-venues/glasswind-3.webp',
 stills='["./assets/story-venues/glasswind-1.webp","./assets/story-venues/glasswind-2.webp","./assets/story-venues/glasswind-3.webp"]'::jsonb
 where id='glasswind';
update larp_portal.places set
 background='./assets/story-venues/verdant-3.webp',
 stills='["./assets/story-venues/verdant-1.webp","./assets/story-venues/verdant-2.webp","./assets/story-venues/verdant-3.webp"]'::jsonb
 where id='verdant';
update larp_portal.places set
 background='./assets/story-venues/stormglass-3.webp',
 stills='["./assets/story-venues/stormglass-1.webp","./assets/story-venues/stormglass-2.webp","./assets/story-venues/stormglass-3.webp"]'::jsonb
 where id='stormglass';
update larp_portal.places set
 background='./assets/story-venues/bleakwater-3.webp',
 stills='["./assets/story-venues/bleakwater-1.webp","./assets/story-venues/bleakwater-2.webp","./assets/story-venues/bleakwater-3.webp"]'::jsonb
 where id='bleakwater';
update larp_portal.places set
 background='./assets/story-venues/sanctum-3.webp',
 stills='["./assets/story-venues/sanctum-1.webp","./assets/story-venues/sanctum-2.webp","./assets/story-venues/sanctum-3.webp"]'::jsonb
 where id='sanctum';
update larp_portal.places set
 background='./assets/story-venues/iron-3.webp',
 stills='["./assets/story-venues/iron-1.webp","./assets/story-venues/iron-2.webp","./assets/story-venues/iron-3.webp"]'::jsonb
 where id='iron';
commit;
