-- Phase 2 database tests: adding places, limits, links, duplicates, search.
begin;
create extension if not exists pgtap with schema extensions;
select plan(19);

-- A fresh account (< 24 h) and an older trusted account.
insert into auth.users (id, email, created_at) values
  ('22222222-2222-4222-8222-222222222222', 'new@example.test', now()),
  ('33333333-3333-4333-8333-333333333333', 'trusted@example.test', now() - interval '90 days');
update public.profiles set role = 'trusted' where id = '33333333-3333-4333-8333-333333333333';

select ok(public.contains_link('see https://spam.example'), 'detects http links');
select ok(public.contains_link('visit www.spam'), 'detects www.');
select ok(public.contains_link('buy at cheap-stuff.com now'), 'detects bare domains');
select ok(not public.contains_link('Au sous-sol, porte de droite. Plus d''info au comptoir.'), 'normal text is allowed');

-- ---------------------------------------------------------------------------
-- Anonymous visitors cannot add
-- ---------------------------------------------------------------------------
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select throws_ok(
  $$ select public.create_place('{"name":"X","category":"other","lng":7.7,"lat":48.5,"not_private_home":true}') $$,
  '42501', null, 'anon cannot call create_place'
);
select is(
  (select count(*)::int from public.search_places('mosquee')),
  2, 'search is accent-insensitive and skips hidden/closed places'
);
select is(
  (select name from public.nearby_duplicates(48.5737, 7.7605, 'mosque') limit 1),
  'Grande Mosquée de démo – Heyritz', 'nearby_duplicates finds the same category within 50 m'
);
select is(
  (select count(*)::int from public.nearby_duplicates(48.5737, 7.7605, 'hospital')),
  0, 'nearby_duplicates ignores other categories'
);
reset role;

-- A valid-looking token for an account that does not exist any more.
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "99999999-9999-4999-8999-999999999999", "role": "authenticated"}', true);
select throws_ok(
  $$ select public.create_place('{"name":"Fantôme","category":"other","lng":7.7,"lat":48.5,"not_private_home":true}') $$,
  'P0001', 'not_authenticated', 'a token without an account is treated as signed out'
);
reset role;

-- ---------------------------------------------------------------------------
-- New member
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "22222222-2222-4222-8222-222222222222", "role": "authenticated"}', true);

select throws_ok(
  $$ select public.create_place('{"name":"Sans confirmation","category":"other","lng":7.7,"lat":48.5}') $$,
  'P0001', 'private_home_not_confirmed', 'the "not a private home" box is required'
);
select throws_ok(
  $$ select public.create_place('{"name":"Promo www.spam","category":"other","lng":7.7,"lat":48.5,"not_private_home":true}') $$,
  'P0001', 'contains_link', 'links are rejected'
);

create temporary table created_ids (id uuid) on commit drop;
grant all on created_ids to authenticated;
insert into created_ids select public.create_place(
  '{"name":"Salle test 1","category":"workplace","lng":7.75,"lat":48.58,"not_private_home":true,
    "wudu":"sink_only","hours_type":"custom",
    "hours":[{"weekday":0,"opens":"09:00","closes":"18:00"},{"weekday":4,"opens":"20:00","closes":"02:00"}],
    "directions":{"fr":"Deuxième étage","tr":null}}'
);

select is(
  (select status::text from public.places where id = (select id from created_ids)),
  'unverified', 'a new place starts unverified'
);
select is(
  (select count(*)::int from public.place_hours where place_id = (select id from created_ids)),
  2, 'opening hours are saved'
);
select is(
  (select directions from public.places where id = (select id from created_ids)),
  '{"fr": "Deuxième étage"}'::jsonb, 'empty translations are dropped'
);
select is(
  (select confirm_count from public.places where id = (select id from created_ids)),
  0, 'a member''s own place does not count as a confirmation'
);
select is(
  (select count(*)::int from public.places_in_bbox(7.6, 48.5, 7.9, 48.65) where id = (select id from created_ids)),
  1, 'the new place is visible on the map at once'
);

select public.create_place('{"name":"Salle test 2","category":"other","lng":7.75,"lat":48.58,"not_private_home":true}');
select public.create_place('{"name":"Salle test 3","category":"other","lng":7.75,"lat":48.58,"not_private_home":true}');
select throws_ok(
  $$ select public.create_place('{"name":"Salle test 4","category":"other","lng":7.75,"lat":48.58,"not_private_home":true}') $$,
  'P0001', 'rate_limited', 'accounts younger than 24 h can add at most 3 places a day'
);

-- ---------------------------------------------------------------------------
-- Trusted member
-- ---------------------------------------------------------------------------
reset role;
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "33333333-3333-4333-8333-333333333333", "role": "authenticated"}', true);

-- Call create_place once (not inside a WHERE clause, which would run it per row).
delete from created_ids;
insert into created_ids select public.create_place(
  '{"name":"Ajout de confiance","category":"musalla","lng":7.76,"lat":48.57,"not_private_home":true}'
);
select is(
  (select confirm_count from public.places where id = (select id from created_ids)),
  1, 'a trusted member''s addition counts as one confirmation'
);

reset role;
select is(
  (select count(*)::int from public.place_revisions r join public.places p on p.id = r.place_id
   where p.name = 'Ajout de confiance' and r.source = 'create'),
  1, 'each new place gets a "create" revision'
);

select * from finish();
rollback;
