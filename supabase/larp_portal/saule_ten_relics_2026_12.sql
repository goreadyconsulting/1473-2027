-- Saulė's final supplied ten relic descriptions and seven portal locations.
-- Player iPad remains wordless. These details appear in the organiser console.
-- Three unspecified locations are assigned provisionally, as recorded in portal-content.json.
-- Keep the original seven-hour schedule: 7 hourly losses + 1 random double = 2 survivors.
begin;
do $$ begin
  if (select status from larp_portal.sessions where id=1) <> 'ready' then
    raise exception 'Do not replace relic data during a live/paused/completed LARP session';
  end if;
end $$;
update larp_portal.places set name='Cringe 2027 Teenagers',description='Teenagers in 2027, surrounded by smartphones and their digital lives.' where id='iron';
update larp_portal.places set name='LIDL Store',description='A modern Lidl supermarket with endless shelves and everyday future comforts.' where id='glasswind';
update larp_portal.places set name='UK Charity Shop',description='A second-hand charity shop in the United Kingdom, full of books and donated objects.' where id='emberfall';
update larp_portal.places set name='Hospital Room — Dr House',description='A modern hospital room evoking the medical-drama setting; licensed hospital photography, not a television screenshot.' where id='sanctum';
update larp_portal.places set name='Airport',description='A modern airport terminal with flights, signs and travellers moving across the world.' where id='verdant';
update larp_portal.places set name='Black Friday Shopping',description='A crowded modern shopping environment during Black Friday.' where id='bleakwater';
update larp_portal.places set name='Heavy Traffic in the Dark',description='A city road crowded with vehicles, headlights and taillights after sunset.' where id='stormglass';
insert into larp_portal.relics(id,place_id,name,image,power,catch_text,consequence,sort_order,active)
values ('smartphone','iron','The Talking Glass (Smartphone)','./assets/objects-photography/smartphone.webp','A small, smooth glass rectangle that holds moving pictures, voices and an astonishing amount of written knowledge. It can show the faces of distant people, allowing its owner to speak with someone who may be hundreds of miles away. It contains maps, books, music and information about almost anything imaginable. It could make its owner wiser, better informed and connected to the wider world than any person in the village.','Its power is running low. Once its inner energy is spent, the glass may become nothing more than a dark, silent object. It is also filled with so much information that one could spend entire days staring into it rather than attending to the world around them.','',1,true)
on conflict (id) do update set place_id=excluded.place_id,name=excluded.name,image=excluded.image,
 power=excluded.power,catch_text=excluded.catch_text,consequence=excluded.consequence,
 sort_order=excluded.sort_order;

insert into larp_portal.relics(id,place_id,name,image,power,catch_text,consequence,sort_order,active)
values ('toilet','glasswind','The Great Softness (Toilet Paper)','./assets/objects-photography/toilet.webp','An enormous supply of wonderfully soft, clean, white paper, made for a most private and important purpose. No more rough leaves, washing cloths or unpleasant scraps. Each sheet is used once and then discarded, offering a level of comfort and cleanliness that few in this age could imagine. You would live better than a king for the rest of your life.','It cannot be washed and used again. Once a sheet has served its purpose, it is gone forever. The supply may look endless, but it will eventually run out, and there is no way to make more in this village.','',2,true)
on conflict (id) do update set place_id=excluded.place_id,name=excluded.name,image=excluded.image,
 power=excluded.power,catch_text=excluded.catch_text,consequence=excluded.consequence,
 sort_order=excluded.sort_order;

insert into larp_portal.relics(id,place_id,name,image,power,catch_text,consequence,sort_order,active)
values ('history','emberfall','The Book of All Ages (History Book)','./assets/objects-photography/history.webp','A remarkable book containing knowledge of the world from the year 1300 all the way to 2027. It tells of kings and kingdoms, wars and betrayals, great discoveries, inventions, disasters and the rise and fall of nations. Its owner could learn what becomes of their descendants, which rulers will triumph, what happens with religion, and what awaits the world in the centuries to come. Such knowledge could make a person immensely powerful.','Knowledge of the future is a dangerous burden. Knowing what is to come may tempt people to change it. And if history is altered, the book may no longer tell the truth. Its greatest gift could become its greatest weakness.','',3,true)
on conflict (id) do update set place_id=excluded.place_id,name=excluded.name,image=excluded.image,
 power=excluded.power,catch_text=excluded.catch_text,consequence=excluded.consequence,
 sort_order=excluded.sort_order;

insert into larp_portal.relics(id,place_id,name,image,power,catch_text,consequence,sort_order,active)
values ('medical','sanctum','The Healer''s Chest (Modern Medical Kit)','./assets/objects-photography/medical.webp','A collection of strange instruments, clean dressings and healing supplies from a time when sickness and injury are understood in ways beyond the knowledge of this village. It can help stop bleeding, clean wounds, protect against infection and treat certain injuries. In the hands of someone who knows how to use it, it could save lives that would otherwise be lost.','The chest contains limited supplies, and once they are used, they cannot be replaced. Some of its contents may be unfamiliar or dangerous in untrained hands. Possessing the chest does not mean knowing how to heal with it.','',4,true)
on conflict (id) do update set place_id=excluded.place_id,name=excluded.name,image=excluded.image,
 power=excluded.power,catch_text=excluded.catch_text,consequence=excluded.consequence,
 sort_order=excluded.sort_order;

insert into larp_portal.relics(id,place_id,name,image,power,catch_text,consequence,sort_order,active)
values ('worldmap','verdant','The Map of the Whole World (Modern World Map)','./assets/objects-photography/worldmap.webp','A map showing the entire world as it is known in 2027: lands, kingdoms, cities, islands, oceans and territories far beyond the reach of any traveller from this village. It reveals places that people of this age have never heard of, and perhaps lands that have yet to be discovered. With such a map, explorers could find new routes, merchants could seek distant riches, and rulers could learn just how vast the world truly is.','The map shows a world that does not yet exist in its present form. Borders, kingdoms and cities may be different by the time anyone reaches them. It can show where places are, but it cannot tell you what dangers await there.','',5,true)
on conflict (id) do update set place_id=excluded.place_id,name=excluded.name,image=excluded.image,
 power=excluded.power,catch_text=excluded.catch_text,consequence=excluded.consequence,
 sort_order=excluded.sort_order;

insert into larp_portal.relics(id,place_id,name,image,power,catch_text,consequence,sort_order,active)
values ('firearm','bleakwater','The Thunderstick (Modern Firearm)','./assets/objects-photography/firearm.webp','A strange metal weapon capable of striking down an enemy from a great distance with a single thunderous crack. It requires neither a bow nor a crossbow, and even someone with little strength could wield it. Its power could change the outcome of battles, protect a village from invaders or make its owner feared by every lord in the land.','Its power comes with great danger. It is loud, frightening and deadly, and a careless hand could harm friend as easily as foe. It has only a limited supply of ammunition, and once that is gone, the weapon may be impossible to use again. No blacksmith in the village would know how to repair it.','',6,true)
on conflict (id) do update set place_id=excluded.place_id,name=excluded.name,image=excluded.image,
 power=excluded.power,catch_text=excluded.catch_text,consequence=excluded.consequence,
 sort_order=excluded.sort_order;

insert into larp_portal.relics(id,place_id,name,image,power,catch_text,consequence,sort_order,active)
values ('led','stormglass','The Everlasting Light (Portable LED Light)','./assets/objects-photography/led.webp','A small device that produces a powerful, steady light without fire, smoke, oil or candles. It can illuminate the darkest room, guide travellers through tunnels and forests, and allow work to continue long after sunset. It could make darkness itself seem like an inconvenience rather than something to fear. Very pretty. Sparkles. Wooow.','The light is powered by energy stored inside the device. Once that energy is spent, the light will go out. No candle-maker, blacksmith or village priest will know how to restore it.','',7,true)
on conflict (id) do update set place_id=excluded.place_id,name=excluded.name,image=excluded.image,
 power=excluded.power,catch_text=excluded.catch_text,consequence=excluded.consequence,
 sort_order=excluded.sort_order;

insert into larp_portal.relics(id,place_id,name,image,power,catch_text,consequence,sort_order,active)
values ('condoms','iron','The Lover''s Protection (Contraceptives)','./assets/objects-photography/condoms.webp','A collection of strange, flexible coverings designed to be used by lovers during intimate encounters. They greatly reduce the chance of an unwanted pregnancy and can also help protect against certain illnesses passed between people. They offer a way for couples to enjoy intimacy with greater freedom and fewer worries about what may follow.','Some say less pleasure, others say less friction','',8,true)
on conflict (id) do update set place_id=excluded.place_id,name=excluded.name,image=excluded.image,
 power=excluded.power,catch_text=excluded.catch_text,consequence=excluded.consequence,
 sort_order=excluded.sort_order;

insert into larp_portal.relics(id,place_id,name,image,power,catch_text,consequence,sort_order,active)
values ('filter','sanctum','The Purifier''s Vessel (Portable Water Purifier)','./assets/objects-photography/filter.webp','A remarkable vessel that can make water from rivers, wells and other uncertain sources safer to drink. It removes many harmful impurities and tiny unseen things that may cause sickness. Travellers could drink from unfamiliar streams, villagers could make use of questionable wells, and families might avoid illnesses caused by unsafe water.','The vessel relies on special filters hidden within it. These filters wear out with use and eventually need replacing. Once they are spent, the vessel may no longer protect those who drink from it. It cannot promise to make every kind of water safe.','',9,true)
on conflict (id) do update set place_id=excluded.place_id,name=excluded.name,image=excluded.image,
 power=excluded.power,catch_text=excluded.catch_text,consequence=excluded.consequence,
 sort_order=excluded.sort_order;

insert into larp_portal.relics(id,place_id,name,image,power,catch_text,consequence,sort_order,active)
values ('seeds','glasswind','The Seeds of Plenty (Modern Agricultural Seeds)','./assets/objects-photography/seeds.webp','A collection of seeds from crops cultivated in the distant future. They have been carefully selected to produce plentiful harvests, withstand certain diseases and grow in a variety of conditions. They could bring new vegetables and crops to the village, improve food supplies and help protect families against hungry winters. For a farmer, these seeds could be worth more than gold.','Not every seed will grow in every soil or climate. They require care, suitable conditions and time, and some may fail entirely.','',10,true)
on conflict (id) do update set place_id=excluded.place_id,name=excluded.name,image=excluded.image,
 power=excluded.power,catch_text=excluded.catch_text,consequence=excluded.consequence,
 sort_order=excluded.sort_order;
commit;
