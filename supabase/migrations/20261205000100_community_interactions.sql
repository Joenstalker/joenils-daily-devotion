-- Phase 2 public search and community interactions.
create extension if not exists pg_trgm with schema extensions;
create index if not exists devotions_published_search_idx
  on public.devotions using gin ((coalesce(title_override, '') || ' ' || document::text) extensions.gin_trgm_ops)
  where status = 'published';

create or replace function public.search_published_devotions(p_query text, p_page integer default 1, p_page_size integer default 12)
returns table (id uuid, slug text, title_override text, document jsonb, status text, published_at timestamptz, total_count bigint)
language sql stable security invoker set search_path = '' as $$
  with matches as (
    select d.id, d.slug, d.title_override, d.document, d.status, d.published_at
    from public.devotions d
    where d.status = 'published'
      and char_length(trim(coalesce(p_query, ''))) between 2 and 100
      and (coalesce(d.title_override, '') || ' ' || d.document::text) ilike '%' || trim(coalesce(p_query, '')) || '%'
  )
  select m.*, count(*) over ()
  from matches m order by m.published_at desc nulls last, m.id
  limit greatest(1, least(coalesce(p_page_size, 12), 24))
  offset (greatest(1, least(coalesce(p_page, 1), 100000)) - 1) * greatest(1, least(coalesce(p_page_size, 12), 24));
$$;
revoke all on function public.search_published_devotions(text, integer, integer) from public;
grant execute on function public.search_published_devotions(text, integer, integer) to anon, authenticated;

create table if not exists public.devotion_comments (
  id uuid primary key default gen_random_uuid(),
  devotion_id uuid not null references public.devotions(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 60),
  body text not null check (char_length(body) between 1 and 2000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  moderated_at timestamptz,
  moderated_by uuid references auth.users(id) on delete set null
);
create index if not exists devotion_comments_public_idx on public.devotion_comments (devotion_id, created_at) where status = 'approved';
create index if not exists devotion_comments_moderation_idx on public.devotion_comments (status, created_at desc);
alter table public.devotion_comments enable row level security;
revoke all on public.devotion_comments from public, anon, authenticated;
grant select (id, devotion_id, display_name, body, created_at) on public.devotion_comments to anon, authenticated;
create policy "public can read approved comments on published devotionals" on public.devotion_comments
  for select to anon, authenticated using (status = 'approved' and exists (
    select 1 from public.devotions d where d.id = devotion_id and d.status = 'published'
  ));

create table if not exists public.devotion_hearts (
  devotion_id uuid not null references public.devotions(id) on delete cascade,
  visitor_hash text not null check (visitor_hash ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default now(),
  primary key (devotion_id, visitor_hash)
);
create index if not exists devotion_hearts_count_idx on public.devotion_hearts (devotion_id);
alter table public.devotion_hearts enable row level security;
revoke all on public.devotion_hearts from public, anon, authenticated;

create table if not exists private.community_rate_limits (
  action text not null, fingerprint text not null check (fingerprint ~ '^[a-f0-9]{64}$'),
  window_started_at timestamptz not null, request_count integer not null check (request_count >= 0),
  primary key (action, fingerprint)
);
revoke all on private.community_rate_limits from public, anon, authenticated;

create or replace function public.consume_community_rate_limit(p_action text, p_fingerprint text, p_limit integer, p_window_seconds integer)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_count integer; v_window integer := greatest(1, least(coalesce(p_window_seconds, 60), 86400));
begin
  if coalesce(p_action, '') not in ('comment', 'heart') or p_fingerprint !~ '^[a-f0-9]{64}$' or p_limit < 1 or p_limit > 1000 then return false; end if;
  delete from private.community_rate_limits where window_started_at < now() - interval '1 day';
  insert into private.community_rate_limits(action, fingerprint, window_started_at, request_count)
  values (p_action, p_fingerprint, now(), 1)
  on conflict (action, fingerprint) do update set
    window_started_at = case when private.community_rate_limits.window_started_at <= now() - make_interval(secs => v_window) then now() else private.community_rate_limits.window_started_at end,
    request_count = case when private.community_rate_limits.window_started_at <= now() - make_interval(secs => v_window) then 1 else private.community_rate_limits.request_count + 1 end
  returning request_count into v_count;
  return v_count <= p_limit;
end;
$$;

create or replace function public.submit_community_comment(p_devotion_id uuid, p_display_name text, p_body text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if char_length(trim(coalesce(p_display_name, ''))) not between 1 and 60 or char_length(trim(coalesce(p_body, ''))) not between 1 and 2000 then
    raise exception using errcode = '22023', message = 'Comment input is invalid';
  end if;
  if not exists (select 1 from public.devotions d where d.id = p_devotion_id and d.status = 'published') then
    raise exception using errcode = '22023', message = 'Published devotional not found';
  end if;
  insert into public.devotion_comments(devotion_id, display_name, body) values (p_devotion_id, trim(p_display_name), trim(p_body)) returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.record_devotion_heart(p_devotion_id uuid, p_visitor_hash text)
returns bigint language plpgsql security definer set search_path = '' as $$
declare v_count bigint;
begin
  if p_visitor_hash !~ '^[a-f0-9]{64}$' then raise exception using errcode = '22023', message = 'Visitor token is invalid'; end if;
  if not exists (select 1 from public.devotions d where d.id = p_devotion_id and d.status = 'published') then
    raise exception using errcode = '22023', message = 'Published devotional not found';
  end if;
  insert into public.devotion_hearts(devotion_id, visitor_hash) values (p_devotion_id, p_visitor_hash) on conflict do nothing;
  select count(*) into v_count from public.devotion_hearts where devotion_id = p_devotion_id;
  return v_count;
end;
$$;

create or replace function public.get_devotion_heart_count(p_devotion_id uuid)
returns bigint language sql stable security definer set search_path = '' as $$
  select case when exists (select 1 from public.devotions d where d.id = p_devotion_id and d.status = 'published')
    then (select count(*) from public.devotion_hearts h where h.devotion_id = p_devotion_id) else 0 end;
$$;

create or replace function public.get_owner_comments()
returns table (id uuid, devotion_id uuid, devotion_slug text, devotion_title text, display_name text, body text, status text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_site_owner() then raise exception using errcode = '42501', message = 'Owner access required'; end if;
  return query select c.id, c.devotion_id, d.slug, coalesce(d.title_override, ''), c.display_name, c.body, c.status, c.created_at
    from public.devotion_comments c join public.devotions d on d.id = c.devotion_id order by (c.status = 'pending') desc, c.created_at desc;
end;
$$;

create or replace function public.moderate_devotion_comment(p_comment_id uuid, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_site_owner() then raise exception using errcode = '42501', message = 'Owner access required'; end if;
  if p_status not in ('approved', 'rejected') then raise exception using errcode = '22023', message = 'Moderation status is invalid'; end if;
  update public.devotion_comments set status = p_status, moderated_at = now(), moderated_by = auth.uid() where id = p_comment_id;
  if not found then raise exception using errcode = 'P0002', message = 'Comment not found'; end if;
end;
$$;

revoke all on function public.consume_community_rate_limit(text, text, integer, integer) from public, anon, authenticated;
revoke all on function public.submit_community_comment(uuid, text, text) from public, anon, authenticated;
revoke all on function public.record_devotion_heart(uuid, text) from public, anon, authenticated;
revoke all on function public.get_devotion_heart_count(uuid) from public;
revoke all on function public.get_owner_comments() from public, anon;
revoke all on function public.moderate_devotion_comment(uuid, text) from public, anon;
grant execute on function public.consume_community_rate_limit(text, text, integer, integer) to service_role;
grant execute on function public.submit_community_comment(uuid, text, text) to service_role;
grant execute on function public.record_devotion_heart(uuid, text) to service_role;
grant execute on function public.get_devotion_heart_count(uuid) to anon, authenticated;
grant execute on function public.get_owner_comments() to authenticated;
grant execute on function public.moderate_devotion_comment(uuid, text) to authenticated;
