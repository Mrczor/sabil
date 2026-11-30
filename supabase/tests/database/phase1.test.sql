-- Phase 1 database tests: RLS and read RPCs. Run with `pnpm supabase test db`.
-- Relies on supabase/seed.sql (18 places: 1 hidden, 1 closed, 10 verified).
begin;
create extension if not exists pgtap with schema extensions;
select plan(27);

-- ---------------------------------------------------------------------------
-- Structure
-- ---------------------------------------------------------------------------
select is(
  (select count(*)::int from pg_tables where schemaname = 'public' and not rowsecurity),
  0,
  'RLS is enabled on every public table'
);

select has_index('public', 'places', 'places_location_idx', 'places.location has a GIST index');

select is(public.slugify('Grande Mosquée – Neudorf Çağ'), 'grande-mosquee-neudorf-cag', 'slugify strips accents and punctuation');

-- Test fixtures created as superuser
insert into auth.users (id, email) values
  ('11111111-1111-4111-8111-111111111111', 'member@example.test');

insert into public.photos (place_id, storage_path, status) values
  ('00000000-0000-4000-8000-000000000001', 'public/demo/approved.webp', 'approved'),
  ('00000000-0000-4000-8000-000000000001', 'pending/demo/pending.webp', 'pending');

select is(
  (select role::text from public.profiles where id = '11111111-1111-4111-8111-111111111111'),
  'member',
  'a profile with role member is created for each new auth user'
);

-- ---------------------------------------------------------------------------
-- Opening hours logic (Europe/Paris). Place 04: Mon–Thu 11–23, Fri–Sat 11–01, Sun closed.
-- 2026-12-05 is a Saturday.
-- ---------------------------------------------------------------------------
select is(public.place_is_open(p, '2026-12-05 00:30 Europe/Paris'), true, 'open at 00:30 Sat thanks to Friday overnight range')
  from public.places p where id = '00000000-0000-4000-8000-000000000004';
select is(public.place_is_open(p, '2026-12-06 00:30 Europe/Paris'), true, 'open at 00:30 Sun thanks to Saturday overnight range')
  from public.places p where id = '00000000-0000-4000-8000-000000000004';
select is(public.place_is_open(p, '2026-12-06 12:00 Europe/Paris'), false, 'closed on Sunday noon')
  from public.places p where id = '00000000-0000-4000-8000-000000000004';
select is(public.place_is_open(p, '2026-12-07 23:30 Europe/Paris'), false, 'closed Monday after 23:00')
  from public.places p where id = '00000000-0000-4000-8000-000000000004';
select is(public.place_is_open(p, '2026-12-07 11:00 Europe/Paris'), true, 'open exactly at opening time')
  from public.places p where id = '00000000-0000-4000-8000-000000000004';
select is(public.place_is_open(p), true, '7/24 place is always open')
  from public.places p where id = '00000000-0000-4000-8000-000000000003';
select is(public.place_is_open(p), null, 'unknown hours give null')
  from public.places p where id = '00000000-0000-4000-8000-000000000009';
select is(public.place_is_stale(p), true, 'place confirmed 210 days ago is stale')
  from public.places p where id = '00000000-0000-4000-8000-000000000009';

-- ---------------------------------------------------------------------------
-- Anonymous visitor
-- ---------------------------------------------------------------------------
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);

select is((select count(*)::int from public.places), 17, 'anon sees every place except the hidden one');

select is(
  (select count(*)::int from public.places_in_bbox(7.6, 48.5, 7.9, 48.65)),
  16, 'bbox hides closed and hidden places by default'
);
select is(
  (select count(*)::int from public.places_in_bbox(7.6, 48.5, 7.9, 48.65, null, '{"include_closed": true}')),
  17, 'include_closed shows the closed place'
);
select is(
  (select count(*)::int from public.places_in_bbox(7.6, 48.5, 7.9, 48.65, null, '{"verified_only": true}')),
  10, 'verified_only filter'
);
select is(
  (select count(*)::int from public.places_in_bbox(7.6, 48.5, 7.9, 48.65, null, '{"wudu": "full"}')),
  6, 'wudu=full filter'
);
select is(
  (select count(*)::int from public.places_in_bbox(7.6, 48.5, 7.9, 48.65, null, '{"women": true}')),
  13, 'women filter keeps separate and shared'
);
select is(
  (select count(*)::int from public.places_in_bbox(7.6, 48.5, 7.9, 48.65, array['mosque']::public.place_category[])),
  3, 'category filter'
);
select is(
  (select count(*)::int from public.places_in_bbox(7.80, 48.56, 7.83, 48.58)),
  2, 'a small bbox around Kehl returns only Kehl places'
);

select is(
  (select id from public.nearby_places(48.5737, 7.7605, 500) limit 1),
  '00000000-0000-4000-8000-000000000001'::uuid,
  'nearby_places is sorted by distance'
);

select is(public.place_detail('00000000-0000-4000-8000-000000000014'), null, 'place_detail returns nothing for a hidden place');
select is(
  jsonb_array_length(public.place_detail('00000000-0000-4000-8000-000000000001') -> 'photos'),
  1, 'place_detail returns approved photos only'
);

select throws_ok(
  $$ insert into public.places (name, category, location) values ('Spam', 'other', 'SRID=4326;POINT(7.7 48.5)') $$,
  '42501', null, 'anon cannot add a place'
);

-- ---------------------------------------------------------------------------
-- Signed-in member
-- ---------------------------------------------------------------------------
reset role;
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated"}', true);

select throws_ok(
  $$ update public.profiles set role = 'admin' where id = '11111111-1111-4111-8111-111111111111' $$,
  '42501', null, 'a member cannot change their own role'
);

update public.places set name = 'Changed by member' where id = '00000000-0000-4000-8000-000000000001';
select is(
  (select name from public.places where id = '00000000-0000-4000-8000-000000000001'),
  'Grande Mosquée de démo – Heyritz',
  'a member cannot edit a place directly'
);

select throws_ok(
  $$ insert into public.places (name, category, location, created_by, status)
     values ('Fake verified', 'other', 'SRID=4326;POINT(7.7 48.5)', '11111111-1111-4111-8111-111111111111', 'verified') $$,
  '42501', null, 'a member cannot insert an already verified place'
);

select * from finish();
rollback;
