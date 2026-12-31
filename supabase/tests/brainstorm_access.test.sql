begin;

create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(17);

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at
) values
  (
    '00000000-0000-4000-8000-000000000001',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated', 'brainstorm-owner@example.test', '',
    now(), now(), now()
  ),
  (
    '00000000-0000-4000-8000-000000000002',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated', 'brainstorm-other@example.test', '',
    now(), now(), now()
  )
on conflict (id) do nothing;

insert into public.brainstorms (id, user_id, title, answers, is_public)
values
  (
    '00000000-0000-4000-8000-000000000011',
    '00000000-0000-4000-8000-000000000001',
    'Private brainstorm', '{}'::jsonb, false
  ),
  (
    '00000000-0000-4000-8000-000000000012',
    '00000000-0000-4000-8000-000000000001',
    'Public brainstorm', '{}'::jsonb, true
  );

insert into public.nodes (id, storm_id, label, type, x, y)
values
  (
    '00000000-0000-4000-8000-000000000021',
    '00000000-0000-4000-8000-000000000011',
    'Private node', 'core', 0, 0
  ),
  (
    '00000000-0000-4000-8000-000000000022',
    '00000000-0000-4000-8000-000000000012',
    'Public node', 'core', 0, 0
  );

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', true);

select is(
  (select count(*) from public.brainstorms where id = '00000000-0000-4000-8000-000000000011'),
  1::bigint,
  'owners can read their private brainstorm'
);
select is(
  (select count(*) from public.nodes where storm_id = '00000000-0000-4000-8000-000000000011'),
  1::bigint,
  'owners can read their private nodes'
);

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000002', true);
select is(
  (select count(*) from public.brainstorms where id = '00000000-0000-4000-8000-000000000011'),
  0::bigint,
  'other users cannot read private brainstorms'
);
with changed as (
  update public.brainstorms
  set title = 'Unauthorized edit'
  where id = '00000000-0000-4000-8000-000000000011'
  returning id
)
select is((select count(*) from changed), 0::bigint, 'other users cannot update private brainstorms');
select throws_ok(
  $$select public.patch_brainstorm(
    '00000000-0000-4000-8000-000000000011',
    '{"title":"Unauthorized edit"}'::jsonb
  )$$,
  '42501',
  'Brainstorm not found or editable permission missing',
  'other users cannot use the patch function to update a brainstorm'
);

set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select is(
  (select count(*) from public.brainstorms where id = '00000000-0000-4000-8000-000000000012'),
  1::bigint,
  'anonymous visitors can read public brainstorms'
);
select is(
  (select count(*) from public.nodes where storm_id = '00000000-0000-4000-8000-000000000012'),
  1::bigint,
  'anonymous visitors can read public nodes'
);
with changed as (
  update public.brainstorms
  set title = 'Unauthorized public edit'
  where id = '00000000-0000-4000-8000-000000000012'
  returning id
)
select is((select count(*) from changed), 0::bigint, 'anonymous visitors cannot edit public brainstorms');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', true);
select lives_ok(
  $$select public.patch_brainstorm(
    '00000000-0000-4000-8000-000000000011',
    '{
      "nodes":[
        {
          "id":"00000000-0000-4000-8000-000000000041",
          "label":"Updated node",
          "type":"core",
          "x":0,
          "y":0,
          "comments":[],
          "data":{}
        }
      ],
      "edges":[]
    }'::jsonb
  )$$,
  'owners can save a valid graph'
);
select is(
  (select count(*) from public.nodes where id = '00000000-0000-4000-8000-000000000041'),
  1::bigint,
  'a valid graph save replaces the nodes'
);

select throws_ok(
  $$select public.patch_brainstorm(
    '00000000-0000-4000-8000-000000000011',
    '{
      "title":"Should roll back",
      "nodes":[
        {
          "id":"00000000-0000-4000-8000-000000000051",
          "label":"Replacement",
          "type":"core",
          "x":0,
          "y":0,
          "comments":[],
          "data":{}
        }
      ],
      "edges":[
        {
          "id":"00000000-0000-4000-8000-000000000052",
          "from":"00000000-0000-4000-8000-000000000051",
          "to":"00000000-0000-4000-8000-000000000099"
        }
      ]
    }'::jsonb
  )$$,
  '23503',
  'insert or update on table "edges" violates foreign key constraint "edges_to_node_fkey"',
  'a failed edge insert reports a foreign-key violation'
);
select is(
  (select count(*) from public.nodes where id = '00000000-0000-4000-8000-000000000041'),
  1::bigint,
  'a failed graph save preserves the previous nodes'
);
select is(
  (select title from public.brainstorms where id = '00000000-0000-4000-8000-000000000011'),
  'Private brainstorm',
  'a failed graph save rolls back metadata changes'
);

insert into public.brainstorm_comments (storm_id, user_id, body)
values (
  '00000000-0000-4000-8000-000000000012',
  '00000000-0000-4000-8000-000000000001',
  'Public discussion comment'
);

set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select is(
  (
    select count(*)
    from public.brainstorm_comments
    where storm_id = '00000000-0000-4000-8000-000000000012'
  ),
  1::bigint,
  'anonymous visitors can read comments on public brainstorms'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000002', true);
select throws_ok(
  $$insert into public.brainstorm_comments (storm_id, user_id, body)
  values (
    '00000000-0000-4000-8000-000000000012',
    '00000000-0000-4000-8000-000000000002',
    'Unauthorized comment'
  )$$,
  '42501',
  'new row violates row-level security policy for table "brainstorm_comments"',
  'comment insertion is restricted to owners'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', true);
select is(
  (
    select count(*)
    from public.brainstorm_revisions
    where storm_id = '00000000-0000-4000-8000-000000000011'
  ),
  1::bigint,
  'owners get a revision snapshot for graph saves'
);
select is(
  (
    select count(*)
    from public.brainstorm_comments
  ),
  1::bigint,
  'the collaboration comment table stores the public comment'
);

select * from finish();
rollback;
