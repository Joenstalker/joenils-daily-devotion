-- Keep unpublished working content out of the publicly-readable devotions table.
-- Row-level policies protect the separate table; row presence distinguishes an
-- intentionally null title override from the absence of an owner working copy.

alter table public.devotions
  add constraint devotions_id_owner_unique unique (id, owner_id);

create table if not exists public.devotion_working_copies (
  devotion_id uuid primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  document jsonb not null,
  title_override text check (title_override is null or char_length(title_override) <= 120),
  updated_at timestamptz not null default now(),
  constraint devotion_working_copies_parent_owner_fk
    foreign key (devotion_id, owner_id)
    references public.devotions(id, owner_id) on delete cascade,
  check (pg_column_size(document) <= 1000000)
);

insert into public.devotion_working_copies (devotion_id, owner_id, document, title_override, updated_at)
select id, owner_id, working_document, working_title_override, updated_at
from public.devotions
where working_document is not null
on conflict (devotion_id) do update
set owner_id = excluded.owner_id,
    document = excluded.document,
    title_override = excluded.title_override,
    updated_at = excluded.updated_at;

alter table public.devotions
  drop column working_document,
  drop column working_title_override;

alter table public.devotion_working_copies enable row level security;
revoke all on public.devotion_working_copies from public, anon, authenticated;
grant select, insert, update, delete on public.devotion_working_copies to authenticated;

drop policy if exists "owner can read working copies" on public.devotion_working_copies;
create policy "owner can read working copies"
  on public.devotion_working_copies for select to authenticated
  using (owner_id = (select auth.uid()) and (select public.is_site_owner()));

drop policy if exists "owner can create working copies" on public.devotion_working_copies;
create policy "owner can create working copies"
  on public.devotion_working_copies for insert to authenticated
  with check (owner_id = (select auth.uid()) and (select public.is_site_owner()));

drop policy if exists "owner can update working copies" on public.devotion_working_copies;
create policy "owner can update working copies"
  on public.devotion_working_copies for update to authenticated
  using (owner_id = (select auth.uid()) and (select public.is_site_owner()))
  with check (owner_id = (select auth.uid()) and (select public.is_site_owner()));

drop policy if exists "owner can delete working copies" on public.devotion_working_copies;
create policy "owner can delete working copies"
  on public.devotion_working_copies for delete to authenticated
  using (owner_id = (select auth.uid()) and (select public.is_site_owner()));

-- Public clients need only published content. Authenticated owner screens also
-- need revision/update timestamps, but neither role needs owner IDs.
revoke select on public.devotions from anon, authenticated;
grant select (id, slug, title_override, document, status, published_at, created_at)
  on public.devotions to anon;
grant select (id, slug, title_override, document, status, published_at, created_at, revision, updated_at)
  on public.devotions to authenticated;

-- Keep owner_id out of read grants while still allowing RLS to recognize the
-- owner's private rows. This definer function returns only an ownership check.
create or replace function public.is_my_devotion(p_devotion_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.devotions d
    where d.id = p_devotion_id
      and d.owner_id = (select auth.uid())
      and (select public.is_site_owner())
  );
$$;
revoke all on function public.is_my_devotion(uuid) from public;
grant execute on function public.is_my_devotion(uuid) to anon, authenticated;

drop policy if exists "published entries and owner can read" on public.devotions;
create policy "published entries and owner can read"
  on public.devotions for select to anon, authenticated
  using (status = 'published' or (select public.is_my_devotion(id)));

-- All owner changes now pass through revision-checked database functions.
revoke update on public.devotions from authenticated;

create or replace function public.save_devotion_working_copy(
  p_devotion_id uuid,
  p_expected_revision integer,
  p_document jsonb,
  p_title_override text
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_revision integer;
  v_owner_id uuid := auth.uid();
begin
  if v_owner_id is null or not public.is_site_owner() then
    raise exception using errcode = '42501', message = 'Owner access required';
  end if;
  if p_title_override is not null and char_length(p_title_override) > 120 then
    raise exception using errcode = '22023', message = 'Title is too long';
  end if;
  if p_document is null or pg_column_size(p_document) > 1000000 then
    raise exception using errcode = '22023', message = 'Document is invalid or too large';
  end if;

  update public.devotions
  set revision = revision + 1
  where id = p_devotion_id and owner_id = v_owner_id and revision = p_expected_revision
  returning revision into v_revision;

  if not found then
    raise exception using errcode = '40001', message = 'Devotional revision changed';
  end if;

  insert into public.devotion_working_copies (devotion_id, owner_id, document, title_override)
  values (p_devotion_id, v_owner_id, p_document, p_title_override)
  on conflict (devotion_id) do update
  set document = excluded.document,
      title_override = excluded.title_override,
      updated_at = now();

  return v_revision;
end;
$$;

create or replace function public.publish_devotion(
  p_devotion_id uuid,
  p_expected_revision integer,
  p_slug text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid := auth.uid();
  v_document jsonb;
  v_title_override text;
  v_working_document jsonb;
  v_working_title_override text;
  v_slug text;
begin
  if v_owner_id is null or not public.is_site_owner() then
    raise exception using errcode = '42501', message = 'Owner access required';
  end if;
  if p_slug is null or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then
    raise exception using errcode = '22023', message = 'Invalid devotional URL';
  end if;

  select d.document, d.title_override
  into v_document, v_title_override
  from public.devotions d
  where d.id = p_devotion_id and d.owner_id = v_owner_id and d.revision = p_expected_revision
  for update;

  if not found then
    raise exception using errcode = '40001', message = 'Devotional revision changed';
  end if;

  select w.document, w.title_override
  into v_working_document, v_working_title_override
  from public.devotion_working_copies w
  where w.devotion_id = p_devotion_id and w.owner_id = v_owner_id;
  if found then
    v_document := v_working_document;
    v_title_override := v_working_title_override;
  end if;

  update public.devotions
  set slug = p_slug,
      document = v_document,
      title_override = v_title_override,
      status = 'published',
      published_at = now(),
      revision = revision + 1
  where id = p_devotion_id and owner_id = v_owner_id and revision = p_expected_revision
  returning slug into v_slug;

  delete from public.devotion_working_copies where devotion_id = p_devotion_id and owner_id = v_owner_id;
  return v_slug;
end;
$$;

create or replace function public.unpublish_devotion(
  p_devotion_id uuid,
  p_expected_revision integer
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid := auth.uid();
  v_document jsonb;
  v_title_override text;
  v_working_document jsonb;
  v_working_title_override text;
  v_slug text;
begin
  if v_owner_id is null or not public.is_site_owner() then
    raise exception using errcode = '42501', message = 'Owner access required';
  end if;

  select d.document, d.title_override, d.slug
  into v_document, v_title_override, v_slug
  from public.devotions d
  where d.id = p_devotion_id and d.owner_id = v_owner_id and d.status = 'published' and d.revision = p_expected_revision
  for update;

  if not found then
    raise exception using errcode = '40001', message = 'Devotional revision changed';
  end if;

  select w.document, w.title_override
  into v_working_document, v_working_title_override
  from public.devotion_working_copies w
  where w.devotion_id = p_devotion_id and w.owner_id = v_owner_id;
  if found then
    v_document := v_working_document;
    v_title_override := v_working_title_override;
  end if;

  update public.devotions
  set status = 'draft', revision = revision + 1
  where id = p_devotion_id and owner_id = v_owner_id;

  insert into public.devotion_working_copies (devotion_id, owner_id, document, title_override)
  values (p_devotion_id, v_owner_id, v_document, v_title_override)
  on conflict (devotion_id) do update
  set document = excluded.document,
      title_override = excluded.title_override,
      updated_at = now();

  return v_slug;
end;
$$;

revoke all on function public.save_devotion_working_copy(uuid, integer, jsonb, text) from public, anon;
revoke all on function public.publish_devotion(uuid, integer, text) from public, anon;
revoke all on function public.unpublish_devotion(uuid, integer) from public, anon;
grant execute on function public.save_devotion_working_copy(uuid, integer, jsonb, text) to authenticated;
grant execute on function public.publish_devotion(uuid, integer, text) to authenticated;
grant execute on function public.unpublish_devotion(uuid, integer) to authenticated;
