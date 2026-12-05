create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.owner_allowlist (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table private.owner_allowlist enable row level security;
revoke all on private.owner_allowlist from public, anon, authenticated;

create or replace function public.is_site_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from private.owner_allowlist
    where user_id = (select auth.uid())
  );
$$;
revoke all on function public.is_site_owner() from public, anon;
grant execute on function public.is_site_owner() to authenticated;

create table if not exists public.devotions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title_override text check (title_override is null or char_length(title_override) <= 120),
  document jsonb not null default '{"type":"doc","content":[{"type":"paragraph"}]}'::jsonb,
  working_document jsonb,
  working_title_override text check (working_title_override is null or char_length(working_title_override) <= 120),
  status text not null default 'draft' check (status in ('draft', 'published')),
  revision integer not null default 0 check (revision >= 0),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (pg_column_size(document) <= 1000000),
  check (working_document is null or pg_column_size(working_document) <= 1000000),
  check (status <> 'published' or published_at is not null)
);

create index if not exists devotions_publication_idx
  on public.devotions (published_at desc)
  where status = 'published';
create index if not exists devotions_owner_updated_idx
  on public.devotions (owner_id, updated_at desc);

create or replace function public.set_devotion_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
drop trigger if exists devotions_set_updated_at on public.devotions;
create trigger devotions_set_updated_at
  before update on public.devotions
  for each row execute function public.set_devotion_updated_at();

alter table public.devotions enable row level security;
revoke all on public.devotions from anon, authenticated;
grant select on public.devotions to anon, authenticated;
grant insert, update on public.devotions to authenticated;

drop policy if exists "published entries and owner can read" on public.devotions;
create policy "published entries and owner can read"
  on public.devotions for select to anon, authenticated
  using (
    status = 'published'
    or (
      owner_id = (select auth.uid())
      and (select public.is_site_owner())
    )
  );

drop policy if exists "site owner can create entries" on public.devotions;
create policy "site owner can create entries"
  on public.devotions for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and (select public.is_site_owner())
  );

drop policy if exists "site owner can update entries" on public.devotions;
create policy "site owner can update entries"
  on public.devotions for update to authenticated
  using (
    owner_id = (select auth.uid())
    and (select public.is_site_owner())
  )
  with check (
    owner_id = (select auth.uid())
    and (select public.is_site_owner())
  );
