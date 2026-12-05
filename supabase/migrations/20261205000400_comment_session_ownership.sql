-- Session-scoped anonymous comment ownership so commenters can delete only
-- their own comments within the same browser session.
begin;

alter table public.devotion_comments
  add column if not exists visitor_hash text
  check (visitor_hash is null or visitor_hash ~ '^[a-f0-9]{64}$');

create index if not exists devotion_comments_visitor_idx
  on public.devotion_comments (devotion_id, visitor_hash)
  where visitor_hash is not null and status = 'approved';

drop function if exists public.submit_community_comment(uuid, text, text);

create or replace function public.submit_community_comment(
  p_devotion_id uuid,
  p_display_name text,
  p_body text,
  p_visitor_hash text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if char_length(trim(coalesce(p_display_name, ''))) not between 1 and 60
    or char_length(trim(coalesce(p_body, ''))) not between 1 and 2000 then
    raise exception using errcode = '22023', message = 'Comment input is invalid';
  end if;

  if p_visitor_hash is not null and p_visitor_hash !~ '^[a-f0-9]{64}$' then
    raise exception using errcode = '22023', message = 'Visitor token is invalid';
  end if;

  if not exists (
    select 1 from public.devotions d
    where d.id = p_devotion_id and d.status = 'published'
  ) then
    raise exception using errcode = '22023', message = 'Published devotional not found';
  end if;

  insert into public.devotion_comments(devotion_id, display_name, body, status, visitor_hash)
  values (p_devotion_id, trim(p_display_name), trim(p_body), 'approved', p_visitor_hash)
  returning id into v_id;

  return v_id;
end;
$$;

create or replace function public.get_own_comment_ids(
  p_devotion_id uuid,
  p_visitor_hash text
)
returns table (id uuid)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_visitor_hash is null or p_visitor_hash !~ '^[a-f0-9]{64}$' then
    return;
  end if;

  return query
  select c.id
  from public.devotion_comments c
  where c.devotion_id = p_devotion_id
    and c.status = 'approved'
    and c.visitor_hash = p_visitor_hash;
end;
$$;

create or replace function public.delete_own_community_comment(
  p_comment_id uuid,
  p_visitor_hash text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_visitor_hash is null or p_visitor_hash !~ '^[a-f0-9]{64}$' then
    return false;
  end if;

  delete from public.devotion_comments
  where id = p_comment_id
    and visitor_hash = p_visitor_hash;

  return found;
end;
$$;

revoke all on function public.submit_community_comment(uuid, text, text, text) from public, anon, authenticated;
revoke all on function public.get_own_comment_ids(uuid, text) from public, anon, authenticated;
revoke all on function public.delete_own_community_comment(uuid, text) from public, anon, authenticated;

grant execute on function public.submit_community_comment(uuid, text, text, text) to service_role;
grant execute on function public.get_own_comment_ids(uuid, text) to service_role;
grant execute on function public.delete_own_community_comment(uuid, text) to service_role;

commit;
