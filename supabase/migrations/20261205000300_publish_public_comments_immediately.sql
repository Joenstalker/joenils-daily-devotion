-- Publish new public comments immediately. Existing pending comments remain unchanged.
begin;

create or replace function public.submit_community_comment(p_devotion_id uuid, p_display_name text, p_body text)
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

  if not exists (
    select 1 from public.devotions d
    where d.id = p_devotion_id and d.status = 'published'
  ) then
    raise exception using errcode = '22023', message = 'Published devotional not found';
  end if;

  insert into public.devotion_comments(devotion_id, display_name, body, status)
  values (p_devotion_id, trim(p_display_name), trim(p_body), 'approved')
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.submit_community_comment(uuid, text, text) from public, anon, authenticated;
grant execute on function public.submit_community_comment(uuid, text, text) to service_role;

commit;
