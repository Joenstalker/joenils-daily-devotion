begin;
select plan(27);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('10000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'owner@example.test', '', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now()),
  ('10000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'other@example.test', '', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now())
on conflict (id) do nothing;
insert into private.owner_allowlist (user_id) values ('10000000-0000-0000-0000-000000000001') on conflict do nothing;
insert into public.devotions (id, owner_id, slug, title_override, document, status, published_at)
values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'rls-published-fixture', 'Quiet trust', '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"John 1:1 In the beginning, grace and light"}]}]}', 'published', now()),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'rls-draft-fixture', null, '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"private draft secret phrase"}]}]}', 'draft', null),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000002', 'rls-other-fixture', null, '{"type":"doc","content":[{"type":"paragraph"}]}', 'draft', null)
on conflict (id) do nothing;
insert into public.devotion_working_copies (devotion_id, owner_id, document, title_override)
values ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"private edit to a published devotional"}]}]}', null),
       ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"private draft"}]}]}', null)
on conflict (devotion_id) do nothing;
insert into public.devotion_comments (id, devotion_id, display_name, body, status)
values ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'Reader', 'Approved reflection', 'approved'),
       ('30000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', 'Waiting reader', 'Pending private comment', 'pending')
on conflict (id) do nothing;
insert into public.devotion_hearts(devotion_id, visitor_hash)
values ('20000000-0000-0000-0000-000000000001', repeat('a', 64)) on conflict do nothing;

set local role anon;
select set_config('request.jwt.claims', '{}', true);
select is((select count(id)::integer from public.devotions), 1, 'anonymous visitors see published entries only');
select is((select count(id)::integer from public.devotions where slug = 'rls-draft-fixture'), 0, 'anonymous visitors cannot read drafts');
select throws_ok($$insert into public.devotions (owner_id, slug) values ('10000000-0000-0000-0000-000000000001', 'rls-anon-insert')$$, '42501', null, 'anonymous visitors cannot create entries');
select throws_ok($$select * from public.devotion_working_copies$$, '42501', null, 'anonymous visitors cannot query the working-copy table');
select throws_ok($$select working_document from public.devotions where slug = 'rls-published-fixture'$$, '42703', null, 'published rows have no private working-document column');
select is((select count(*)::integer from public.search_published_devotions('John 1:1', 1, 12)), 1, 'search matches a Scripture reference in published document text');
select is((select count(*)::integer from public.search_published_devotions('private draft secret phrase', 1, 12)), 0, 'search never returns unpublished draft content');
select is((select count(*)::integer from public.devotion_comments), 1, 'public clients see approved comments only');
select throws_ok($$select status from public.devotion_comments$$, '42501', null, 'public clients cannot read moderation status');
select throws_ok($$insert into public.devotion_comments (devotion_id, display_name, body) values ('20000000-0000-0000-0000-000000000001', 'Bot', 'spam')$$, '42501', null, 'public clients cannot bypass moderated comment endpoint');
select throws_ok($$select * from public.devotion_hearts$$, '42501', null, 'public clients cannot read visitor heart identifiers');
select is(public.get_devotion_heart_count('20000000-0000-0000-0000-000000000001'), 1::bigint, 'public receives aggregate heart count only');
select is(public.get_devotion_heart_count('20000000-0000-0000-0000-000000000002'), 0::bigint, 'draft devotionals have no public heart count');
select throws_ok($$select public.submit_community_comment('20000000-0000-0000-0000-000000000001', 'Reader', 'Comment')$$, '42501', null, 'public clients cannot call server-only comment writer');
select throws_ok($$select public.record_devotion_heart('20000000-0000-0000-0000-000000000001', repeat('b', 64))$$, '42501', null, 'public clients cannot call server-only heart writer');
select throws_ok($$select * from public.get_owner_comments()$$, '42501', null, 'anonymous visitors cannot use owner moderation API');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
select is((select count(id)::integer from public.devotions), 1, 'other authenticated users only see published entries');
select is((select count(devotion_id)::integer from public.devotion_working_copies), 0, 'other authenticated users cannot read working copies');
select throws_ok($$select * from public.get_owner_comments()$$, '42501', null, 'non-owner cannot read moderation queue');

set local role service_role;
select is(public.consume_community_rate_limit('comment', repeat('c', 64), 1, 900), true, 'server rate limiter accepts the first request');
select is(public.consume_community_rate_limit('comment', repeat('c', 64), 1, 900), false, 'server rate limiter rejects a request over the limit');
select is(public.record_devotion_heart('20000000-0000-0000-0000-000000000001', repeat('b', 64)), 2::bigint, 'server heart writer records a new unique visitor reaction');
select is(public.record_devotion_heart('20000000-0000-0000-0000-000000000001', repeat('b', 64)), 2::bigint, 'repeated heart from one visitor does not inflate the count');
select lives_ok($$select public.submit_community_comment('20000000-0000-0000-0000-000000000001', 'New reader', 'A lasting public comment')$$, 'server can submit a comment to the database');

set local role anon;
select set_config('request.jwt.claims', '{}', true);
select is((select count(*)::integer from public.devotion_comments where body = 'A lasting public comment'), 1, 'new comments are immediately visible to public readers after submission');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((select count(*)::integer from public.get_owner_comments()), 3, 'owner can see all moderation statuses');
select lives_ok($$select public.moderate_devotion_comment('30000000-0000-0000-0000-000000000002', 'approved')$$, 'owner can approve a pending comment');

select * from finish();
rollback;
