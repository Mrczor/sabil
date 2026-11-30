-- Local development seed: 18 FICTIONAL places around Strasbourg and Kehl.
-- Names are invented and marked "(démo)" so they are never mistaken for real data.
-- Fixed UUIDs keep tests stable: 00000000-0000-4000-8000-0000000000NN.

insert into public.places (
  id, name, category, location, address, city, country_code,
  wudu, women_section, capacity, hours_type, directions, notes,
  status, confirm_count, last_confirmed_at, created_at,
  avg_cleanliness, avg_accessibility, avg_safety, rating_count
) values
  ('00000000-0000-4000-8000-000000000001', 'Grande Mosquée de démo – Heyritz', 'mosque',
   'SRID=4326;POINT(7.7605 48.5737)', '1 rue de la Démo', 'Strasbourg', 'FR',
   'full', 'separate', 'xl', 'custom',
   '{"fr": "Entrée principale côté parc. Salle des femmes au 1er étage.", "tr": "Ana giriş park tarafında. Kadınlar bölümü 1. katta.", "en": "Main entrance on the park side. Women''s hall on the 1st floor."}',
   'Parking vélo devant l''entrée.',
   'verified', 14, now() - interval '12 days', now() - interval '400 days', 4.6, 4.8, 4.9, 23),

  ('00000000-0000-4000-8000-000000000002', 'Mescit de démo – Neudorf', 'musalla',
   'SRID=4326;POINT(7.7618 48.5652)', '12 route de la Démo', 'Strasbourg', 'FR',
   'full', 'separate', 'm', 'custom',
   '{"tr": "Derneğin zemin katı, mavi kapı."}',
   null,
   'verified', 6, now() - interval '30 days', now() - interval '300 days', 4.2, 3.9, 4.5, 8),

  ('00000000-0000-4000-8000-000000000003', 'Salle de prière de démo – Gare centrale', 'transport_hub',
   'SRID=4326;POINT(7.7342 48.5850)', 'Place de la Gare (démo)', 'Strasbourg', 'FR',
   'sink_only', 'shared', 's', 'always',
   '{"fr": "Niveau -1, à côté des consignes.", "en": "Level -1, next to the luggage lockers."}',
   null,
   'verified', 4, now() - interval '5 days', now() - interval '200 days', 3.5, 4.0, 3.8, 5),

  ('00000000-0000-4000-8000-000000000004', 'Restaurant de démo Anatolie – mescit', 'restaurant_cafe',
   'SRID=4326;POINT(7.7480 48.5820)', '8 rue Exemple', 'Strasbourg', 'FR',
   'sink_only', 'shared', 'xs', 'custom',
   '{"fr": "Au sous-sol, porte de droite. Demandez au serveur.", "tr": "Restoranın alt katı, sağdaki kapı. Garsona sorun.", "en": "Downstairs, door on the right. Ask the waiter."}',
   null,
   'verified', 3, now() - interval '45 days', now() - interval '150 days', 4.0, 2.5, 4.2, 4),

  ('00000000-0000-4000-8000-000000000005', 'Galerie marchande de démo – Port du Rhin', 'shop_mall',
   'SRID=4326;POINT(7.7700 48.5725)', null, 'Strasbourg', 'FR',
   'none', 'shared', 's', 'custom',
   null, 'Salle calme près de l''accueil.',
   'unverified', 1, now() - interval '3 days', now() - interval '10 days', null, null, null, 0),

  ('00000000-0000-4000-8000-000000000006', 'Campus de démo – salle multiconfessionnelle', 'multifaith_room',
   'SRID=4326;POINT(7.7650 48.5800)', 'Bâtiment Démo, 2e étage', 'Strasbourg', 'FR',
   'sink_only', 'shared', 's', 'custom',
   '{"en": "Second floor, room 204. Badge needed after 18:00."}',
   null,
   'verified', 5, now() - interval '20 days', now() - interval '250 days', 4.4, 4.6, 4.7, 6),

  ('00000000-0000-4000-8000-000000000007', 'Hôpital de démo – salle de recueillement', 'hospital',
   'SRID=4326;POINT(7.7430 48.5770)', null, 'Strasbourg', 'FR',
   'sink_only', 'shared', 'xs', 'always',
   null, null,
   'verified', 3, now() - interval '60 days', now() - interval '360 days', null, null, null, 0),

  ('00000000-0000-4000-8000-000000000008', 'Association culturelle de démo – Cronenbourg', 'musalla',
   'SRID=4326;POINT(7.7200 48.5960)', '3 rue Fictive', 'Strasbourg', 'FR',
   'full', 'separate', 'm', 'custom',
   null, null,
   'verified', 7, now() - interval '9 days', now() - interval '500 days', 4.1, 3.5, 4.4, 9),

  ('00000000-0000-4000-8000-000000000009', 'Mosquée de quartier de démo – Hautepierre', 'mosque',
   'SRID=4326;POINT(7.6980 48.5920)', null, 'Strasbourg', 'FR',
   'full', 'separate', 'l', 'unknown',
   null, null,
   'verified', 3, now() - interval '210 days', now() - interval '700 days', null, null, null, 0),

  ('00000000-0000-4000-8000-000000000010', 'Aire de repos de démo – A35', 'rest_area',
   'SRID=4326;POINT(7.7150 48.5450)', null, 'Illkirch-Graffenstaden', 'FR',
   'none', 'none', 'xs', 'always',
   null, 'Coin calme derrière la station.',
   'unverified', 0, null, now() - interval '2 days', null, null, null, 0),

  ('00000000-0000-4000-8000-000000000011', 'Espace de travail partagé de démo – Krutenau', 'workplace',
   'SRID=4326;POINT(7.7570 48.5790)', null, 'Strasbourg', 'FR',
   'sink_only', 'none', 'xs', 'custom',
   null, null,
   'unverified', 1, now() - interval '15 days', now() - interval '40 days', null, null, null, 0),

  ('00000000-0000-4000-8000-000000000012', 'Café de démo Médina – Petite France', 'restaurant_cafe',
   'SRID=4326;POINT(7.7410 48.5808)', null, 'Strasbourg', 'FR',
   'sink_only', 'unknown', 'xs', 'custom',
   null, null,
   'maybe_closed', 3, now() - interval '90 days', now() - interval '320 days', null, null, null, 0),

  ('00000000-0000-4000-8000-000000000013', 'Ancienne salle de prière de démo – Koenigshoffen', 'musalla',
   'SRID=4326;POINT(7.7100 48.5800)', null, 'Strasbourg', 'FR',
   'full', 'shared', 's', 'unknown',
   null, null,
   'closed', 3, now() - interval '400 days', now() - interval '900 days', null, null, null, 0),

  ('00000000-0000-4000-8000-000000000014', 'Lieu masqué de démo', 'other',
   'SRID=4326;POINT(7.7500 48.5700)', null, 'Strasbourg', 'FR',
   'unknown', 'unknown', 'unknown', 'unknown',
   null, 'Masqué par un modérateur (test RLS).',
   'hidden', 0, null, now() - interval '20 days', null, null, null, 0),

  ('00000000-0000-4000-8000-000000000015', 'Kehl Moschee (Demo)', 'mosque',
   'SRID=4326;POINT(7.8150 48.5720)', 'Demostraße 1', 'Kehl', 'DE',
   'full', 'separate', 'l', 'custom',
   '{"tr": "Avlunun solundaki kapı.", "en": "Door to the left of the courtyard."}',
   null,
   'verified', 8, now() - interval '25 days', now() - interval '600 days', 4.7, 4.3, 4.8, 11),

  ('00000000-0000-4000-8000-000000000016', 'Kehl Bahnhof – Gebetsraum (Demo)', 'transport_hub',
   'SRID=4326;POINT(7.8200 48.5770)', null, 'Kehl', 'DE',
   'none', 'shared', 'xs', 'unknown',
   null, null,
   'unverified', 0, null, now() - interval '1 day', null, null, null, 0),

  ('00000000-0000-4000-8000-000000000017', 'Lycée de démo – salle calme – Meinau', 'university_school',
   'SRID=4326;POINT(7.7550 48.5560)', null, 'Strasbourg', 'FR',
   'sink_only', 'shared', 's', 'custom',
   null, null,
   'unverified', 2, now() - interval '7 days', now() - interval '60 days', null, null, null, 0),

  ('00000000-0000-4000-8000-000000000018', 'Mescit de démo – Robertsau', 'musalla',
   'SRID=4326;POINT(7.7800 48.5990)', null, 'Strasbourg', 'FR',
   'full', 'separate', 'm', 'custom',
   null, null,
   'verified', 4, now() - interval '18 days', now() - interval '220 days', 3.9, 4.1, 4.6, 7);

-- Opening hours. weekday: 0 = Monday … 6 = Sunday.
insert into public.place_hours (place_id, weekday, opens, closes)
select place_id::uuid, d, opens::time, closes::time
from (values
  ('00000000-0000-4000-8000-000000000001', '05:00', '23:30'),
  ('00000000-0000-4000-8000-000000000002', '06:00', '22:30'),
  ('00000000-0000-4000-8000-000000000005', '09:30', '20:00'),
  ('00000000-0000-4000-8000-000000000008', '05:30', '22:00'),
  ('00000000-0000-4000-8000-000000000012', '10:00', '19:00'),
  ('00000000-0000-4000-8000-000000000015', '05:00', '23:00'),
  ('00000000-0000-4000-8000-000000000018', '06:00', '22:00')
) as daily(place_id, opens, closes)
cross join generate_series(0, 6) as d;

-- Weekdays only (Mon–Fri).
insert into public.place_hours (place_id, weekday, opens, closes)
select place_id::uuid, d, opens::time, closes::time
from (values
  ('00000000-0000-4000-8000-000000000006', '08:00', '20:00'),
  ('00000000-0000-4000-8000-000000000011', '09:00', '18:00'),
  ('00000000-0000-4000-8000-000000000017', '07:30', '18:00')
) as weekdays(place_id, opens, closes)
cross join generate_series(0, 4) as d;

-- Restaurant: Mon–Thu 11:00–23:00, Fri–Sat 11:00–01:00 (past midnight), closed Sunday.
insert into public.place_hours (place_id, weekday, opens, closes) values
  ('00000000-0000-4000-8000-000000000004', 0, '11:00', '23:00'),
  ('00000000-0000-4000-8000-000000000004', 1, '11:00', '23:00'),
  ('00000000-0000-4000-8000-000000000004', 2, '11:00', '23:00'),
  ('00000000-0000-4000-8000-000000000004', 3, '11:00', '23:00'),
  ('00000000-0000-4000-8000-000000000004', 4, '11:00', '01:00'),
  ('00000000-0000-4000-8000-000000000004', 5, '11:00', '01:00');

-- Pilot moderator region (SPEC 1.4): Strasbourg Eurométropole and Kehl, as a simple box.
-- Make someone moderator from the SQL editor / Studio:
--   select public.admin_assign_moderator('email@example.com', 'Strasbourg Eurométropole + Kehl');
insert into public.moderator_regions (id, name, area) values (
  '00000000-0000-4000-8000-0000000000aa',
  'Strasbourg Eurométropole + Kehl',
  'SRID=4326;MULTIPOLYGON(((7.55 48.45, 7.95 48.45, 7.95 48.70, 7.55 48.70, 7.55 48.45)))'
);
