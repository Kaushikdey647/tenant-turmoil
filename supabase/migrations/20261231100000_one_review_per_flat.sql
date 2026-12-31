-- tenant turmoil: one current review per person per flat, with separate text
-- for the good and the bad.
--
-- Nobody's words are changed: older text stays in `body`. Apply before
-- deploying the app version that reads `good`, `bad` and `is_current`.

-- ---------------------------------------------------------------------------
-- columns
-- ---------------------------------------------------------------------------

alter table public.property_notes
  add column good text not null default '',
  add column bad text not null default '',
  add column is_current boolean not null default true;

comment on column public.property_notes.body is
  'Free text from before reviews were split into good and bad. Not used by new reviews.';
comment on column public.property_notes.is_current is
  'The author''s one review of this flat that counts towards ratings. Set by the database only.';

-- The newest note by each person on each flat is their current review.
update public.property_notes n
set is_current = false
where exists (
  select 1
  from public.property_notes newer
  where newer.property_id = n.property_id
    and newer.author_id = n.author_id
    and (newer.created_at, newer.id) > (n.created_at, n.id)
);

create unique index property_notes_one_current_per_author_idx
  on public.property_notes (property_id, author_id)
  where is_current;

-- Not validated, so any old note that was saved without text cannot block this.
alter table public.property_notes
  add constraint property_notes_has_text
  check (good ~ '\S' or bad ~ '\S' or body ~ '\S')
  not valid;

-- `is_current` is deliberately left out, so nobody can set it themselves.
grant insert (good, bad), update (good, bad)
  on public.property_notes to authenticated;

-- ---------------------------------------------------------------------------
-- deleting a current review makes the author's next newest note current, the
-- same rule as above. Finds nothing when the flat or the account is deleted.
-- ---------------------------------------------------------------------------

create function private.promote_earlier_note()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.property_notes
  set is_current = true
  where id = (
    select n.id
    from public.property_notes n
    where n.property_id = old.property_id
      and n.author_id = old.author_id
      and (n.good ~ '\S' or n.bad ~ '\S' or n.body ~ '\S')
    order by n.created_at desc, n.id desc
    limit 1
  );
  return null;
end;
$$;

revoke execute on function private.promote_earlier_note() from public;

create trigger property_notes_promote_earlier_note_trg
  after delete on public.property_notes
  for each row
  when (old.is_current)
  execute function private.promote_earlier_note();

-- ---------------------------------------------------------------------------
-- lookups that depend on the author, without exposing author_id
-- ---------------------------------------------------------------------------

create function private.my_review_id(p_property_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select n.id
  from public.property_notes n
  where n.property_id = p_property_id
    and n.author_id = (select auth.uid())
    and n.is_current;
$$;

create function private.earlier_notes(p_property_id uuid)
returns table (note_id uuid, review_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select earlier.id, review.id
  from public.property_notes earlier
  join public.property_notes review
    on review.property_id = earlier.property_id
    and review.author_id = earlier.author_id
    and review.is_current
  where earlier.property_id = p_property_id
    and not earlier.is_current;
$$;

revoke execute on function private.my_review_id(uuid), private.earlier_notes(uuid) from public;
grant execute on function private.my_review_id(uuid), private.earlier_notes(uuid) to anon, authenticated;

-- The visitor's own current review of a flat, or null.
create function public.my_review_id(p_property_id uuid)
returns uuid
language sql
stable
security invoker
set search_path = ''
as $$
  select private.my_review_id(p_property_id);
$$;

-- Which current review each earlier note on a flat belongs under.
create function public.earlier_notes(p_property_id uuid)
returns table (note_id uuid, review_id uuid)
language sql
stable
security invoker
set search_path = ''
as $$
  select e.note_id, e.review_id from private.earlier_notes(p_property_id) e;
$$;

revoke execute on function public.my_review_id(uuid), public.earlier_notes(uuid) from public;
grant execute on function public.my_review_id(uuid), public.earlier_notes(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- ratings count current reviews only (search_properties reads this view)
-- ---------------------------------------------------------------------------

create or replace view public.property_rating_stats
with (security_invoker = true) as
select
  p.id as property_id,
  count(n.id)::bigint as note_count,
  round(avg(n.rating::numeric), 2) as avg_rating,
  count(n.id) filter (where n.rating = 1)::bigint as count_1,
  count(n.id) filter (where n.rating = 2)::bigint as count_2,
  count(n.id) filter (where n.rating = 3)::bigint as count_3,
  count(n.id) filter (where n.rating = 4)::bigint as count_4,
  count(n.id) filter (where n.rating = 5)::bigint as count_5
from public.properties p
left join public.property_notes n on n.property_id = p.id and n.is_current
group by p.id;
