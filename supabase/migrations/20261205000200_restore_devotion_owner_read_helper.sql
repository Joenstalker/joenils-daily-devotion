-- Restore the owner-aware SELECT policy expected after migration 002.
-- Public visitors can still select only published devotional snapshots.
-- Owner-only rows are checked inside a SECURITY DEFINER helper so callers
-- do not need direct access to owner_id or the private owner allowlist.

begin;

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

revoke all on function public.is_my_devotion(uuid)
  from public, anon, authenticated;
grant execute on function public.is_my_devotion(uuid)
  to anon, authenticated;

drop policy if exists "published entries and owner can read"
  on public.devotions;

create policy "published entries and owner can read"
  on public.devotions
  for select
  to anon, authenticated
  using (
    status = 'published'
    or (select public.is_my_devotion(id))
  );

commit;
