# Moderation

## Making someone a moderator

Moderators work only inside their **region** (a map area). The pilot region
"Strasbourg Eurométropole + Kehl" exists in the seed data.

1. The person signs in to Sabil once, so their account exists.
2. Open the SQL editor (local: Supabase Studio http://127.0.0.1:54323 → SQL Editor;
   production: Supabase dashboard → SQL Editor) and run:

   ```sql
   select public.admin_assign_moderator('their-email@example.com', 'Strasbourg Eurométropole + Kehl');
   ```

3. They now see **Moderation panel** on their profile page (`/{locale}/moderation`).

### A new region

```sql
insert into public.moderator_regions (name, area) values (
  'Mulhouse',
  'SRID=4326;MULTIPOLYGON(((7.25 47.70, 7.40 47.70, 7.40 47.80, 7.25 47.80, 7.25 47.70)))'
);
```

The polygon is `longitude latitude` pairs, first point repeated at the end.
A drawing tool such as https://geojson.io helps to get the coordinates.

## The panel

| Tab                       | What you do                                                                                                        |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Photos                    | Approve or reject. Rejected files are deleted; approved files move to the public bucket. Max 10 photos per place.  |
| Reports                   | Change the place status if needed (verify, permanently closed, hide), then mark the report resolved or dismiss it. |
| Suggestions               | Approve/reject members' edit suggestions. Recent direct edits by trusted members are listed too, with **Undo**.    |
| Unverified / Maybe closed | Verify after checking, mark closed, or hide (spam, private home).                                                  |

"Mute for 7 days" stops a member from adding, editing, rating, reporting or uploading.
Every action is written to `moderation_log` (who, what, when).

## How photo approval works

- The phone resizes the photo and removes all metadata (GPS included) **before** upload.
- Files go to the private bucket `photos-pending`. Only the uploader and the region's
  moderators can open them.
- Approve/reject calls the Edge Function `supabase/functions/photo-review`. It checks
  (with the moderator's own login) that they may review this photo, then moves or deletes
  the files with the service key. The service key never reaches the browser.
