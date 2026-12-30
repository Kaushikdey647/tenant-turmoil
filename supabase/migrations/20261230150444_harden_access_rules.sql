-- tenant turmoil: tighten access rules.
--
-- Backward compatible with app versions that `select *` or upload images to
-- `<user id>/<note id>/<file>`: no readable column is removed here.

-- ---------------------------------------------------------------------------
-- private schema: privileged helpers, not exposed through the Data API
-- ---------------------------------------------------------------------------

create schema if not exists private;

revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

create or replace function private.property_has_other_notes(p_property_id uuid, p_owner_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.property_notes n
    where n.property_id = p_property_id
      and n.author_id <> p_owner_id
  );
$$;

create or replace function private.property_access(p_property_id uuid)
returns table (is_owner boolean, can_edit boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select
    true as is_owner,
    not private.property_has_other_notes(p.id, p.owner_id) as can_edit
  from public.properties p
  where p.id = p_property_id
    and p.owner_id = (select auth.uid());
$$;

create or replace function private.owns_note_image_path(p_object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  -- `<note id>/<file>`, or the older `<user id>/<note id>/<file>`
  select
    split_part(p_object_name, '/', 1) = (select auth.uid())::text
    or exists (
      select 1
      from public.property_notes n
      where n.author_id = (select auth.uid())
        and n.id::text = split_part(p_object_name, '/', 1)
    );
$$;

revoke execute on all functions in schema private from public;
grant execute on all functions in schema private to anon, authenticated;

-- What the current visitor may do with a listing, without exposing owner_id.
-- No row means "not the owner".
create or replace function public.property_access(p_property_id uuid)
returns table (is_owner boolean, can_edit boolean)
language sql
stable
security invoker
set search_path = ''
as $$
  select a.is_owner, a.can_edit from private.property_access(p_property_id) a;
$$;

revoke execute on function public.property_access(uuid) from public;
grant execute on function public.property_access(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- properties: an owner cannot delete or re-address a listing that carries
-- other people's notes. RLS (not a trigger) so account deletion still cascades.
-- ---------------------------------------------------------------------------

drop policy if exists "properties_update_own" on public.properties;
create policy "properties_update_own"
  on public.properties
  for update
  to authenticated
  using (
    owner_id = (select auth.uid())
    and not private.property_has_other_notes(id, owner_id)
  )
  with check (owner_id = (select auth.uid()));

drop policy if exists "properties_delete_own" on public.properties;
create policy "properties_delete_own"
  on public.properties
  for delete
  to authenticated
  using (
    owner_id = (select auth.uid())
    and not private.property_has_other_notes(id, owner_id)
  );

-- Listings must sit inside greater Bengaluru (same box as lib/places/photon.ts);
-- pins become community suggestions, so this bounds those too.
alter table public.properties
  add constraint properties_coordinates_in_bengaluru check (
    (latitude is null and longitude is null)
    or (
      latitude is not null
      and longitude is not null
      and latitude between 12.73 and 13.17
      and longitude between 77.37 and 77.88
    )
  );

-- ---------------------------------------------------------------------------
-- community_places: written only by the trigger on properties
-- ---------------------------------------------------------------------------

drop policy if exists "community_places_insert_authenticated" on public.community_places;

revoke execute on function public.properties_insert_community_place() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- table privileges: only what the app needs (RLS still applies on top)
-- ---------------------------------------------------------------------------

revoke insert, update, delete, truncate, references, trigger
  on public.properties, public.property_notes, public.note_images,
     public.community_places, public.property_rating_stats
  from anon, authenticated;

grant insert (owner_id, address, city, latitude, longitude, osm_id, osm_type, location_source),
      update (address),
      delete
  on public.properties to authenticated;

grant insert (property_id, author_id, body, rating),
      update (body, rating),
      delete
  on public.property_notes to authenticated;

grant insert (note_id, storage_path, sort_order),
      update (sort_order),
      delete
  on public.note_images to authenticated;

-- ---------------------------------------------------------------------------
-- storage: public URLs keep working (public bucket), but the bucket can no
-- longer be listed; authors manage only their own notes' images
-- ---------------------------------------------------------------------------

drop policy if exists "note_images_storage_select_anon" on storage.objects;
drop policy if exists "note_images_storage_select_authenticated" on storage.objects;
drop policy if exists "note_images_storage_insert_own_folder" on storage.objects;
drop policy if exists "note_images_storage_update_own_folder" on storage.objects;
drop policy if exists "note_images_storage_delete_own_folder" on storage.objects;

create policy "note_images_storage_select_own"
  on storage.objects for select to authenticated
  using (bucket_id = 'note-images' and private.owns_note_image_path(name));

create policy "note_images_storage_insert_own"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'note-images' and private.owns_note_image_path(name));

create policy "note_images_storage_update_own"
  on storage.objects for update to authenticated
  using (bucket_id = 'note-images' and private.owns_note_image_path(name))
  with check (bucket_id = 'note-images' and private.owns_note_image_path(name));

create policy "note_images_storage_delete_own"
  on storage.objects for delete to authenticated
  using (bucket_id = 'note-images' and private.owns_note_image_path(name));

-- ---------------------------------------------------------------------------
-- indexes for foreign keys (author_id also serves the storage policy)
-- ---------------------------------------------------------------------------

create index if not exists properties_owner_id_idx on public.properties (owner_id);
create index if not exists property_notes_author_id_idx on public.property_notes (author_id);
create index if not exists community_places_created_by_idx on public.community_places (created_by);
create index if not exists community_places_source_property_id_idx on public.community_places (source_property_id);

-- ---------------------------------------------------------------------------
-- autocomplete cache now lives in the Next.js server cache (table never used)
-- ---------------------------------------------------------------------------

drop table if exists public.place_autocomplete_cache;
