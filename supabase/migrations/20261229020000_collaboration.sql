create table if not exists public.brainstorm_comments (
  id uuid primary key default gen_random_uuid(),
  storm_id uuid not null references public.brainstorms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.brainstorm_revisions (
  id uuid primary key default gen_random_uuid(),
  storm_id uuid not null references public.brainstorms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  answers jsonb not null default '{}'::jsonb,
  nodes jsonb not null default '[]'::jsonb,
  edges jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists brainstorm_comments_storm_created_idx
  on public.brainstorm_comments(storm_id, created_at desc);
create index if not exists brainstorm_revisions_storm_created_idx
  on public.brainstorm_revisions(storm_id, created_at desc);

alter table public.brainstorm_comments enable row level security;
alter table public.brainstorm_revisions enable row level security;

create policy "Owners and public viewers can read comments"
  on public.brainstorm_comments for select
  using (
    exists (
      select 1
      from public.brainstorms b
      where b.id = storm_id
        and (b.is_public or b.user_id = auth.uid())
    )
  );

create policy "Owners can create comments"
  on public.brainstorm_comments for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1
      from public.brainstorms b
      where b.id = storm_id and b.user_id = auth.uid()
    )
  );

create policy "Comment authors can update comments"
  on public.brainstorm_comments for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Comment authors can delete comments"
  on public.brainstorm_comments for delete
  using (auth.uid() = user_id);

create policy "Owners can read brainstorm revisions"
  on public.brainstorm_revisions for select
  using (
    exists (
      select 1
      from public.brainstorms b
      where b.id = storm_id and b.user_id = auth.uid()
    )
  );

create or replace function public.patch_brainstorm(p_id uuid, p_patch jsonb)
returns public.brainstorms
language plpgsql
set search_path = ''
as $$
declare
  current_brainstorm public.brainstorms;
  updated_brainstorm public.brainstorms;
begin
  if p_patch is null or jsonb_typeof(p_patch) is distinct from 'object' then
    raise exception 'Patch must be a JSON object' using errcode = '22023';
  end if;

  if p_patch ? 'title' and (
    jsonb_typeof(p_patch->'title') is distinct from 'string' or
    length(btrim(p_patch->>'title')) = 0
  ) then
    raise exception 'A non-empty title is required' using errcode = '22023';
  end if;

  if p_patch ? 'answers' and jsonb_typeof(p_patch->'answers') is distinct from 'object' then
    raise exception 'Answers must be a JSON object' using errcode = '22023';
  end if;

  if p_patch ? 'is_public' and jsonb_typeof(p_patch->'is_public') is distinct from 'boolean' then
    raise exception 'is_public must be a boolean' using errcode = '22023';
  end if;

  if (p_patch ? 'nodes') <> (p_patch ? 'edges') then
    raise exception 'Nodes and edges must be updated together' using errcode = '22023';
  end if;

  if p_patch ? 'nodes' and (
    jsonb_typeof(p_patch->'nodes') is distinct from 'array' or
    jsonb_typeof(p_patch->'edges') is distinct from 'array'
  ) then
    raise exception 'Nodes and edges must be arrays' using errcode = '22023';
  end if;

  select b.* into current_brainstorm
  from public.brainstorms b
  where b.id = p_id
    and b.user_id = (select auth.uid());

  if not found then
    raise exception 'Brainstorm not found or not owned by the current user' using errcode = '42501';
  end if;

  if p_patch ? 'nodes' then
    insert into public.brainstorm_revisions (
      storm_id, user_id, title, answers,
      nodes,
      edges
    )
    select
      p_id,
      (select auth.uid()),
      current_brainstorm.title,
      current_brainstorm.answers,
      coalesce(
        (
          select jsonb_agg(
            jsonb_build_object(
              'id', n.id,
              'label', n.label,
              'type', n.type,
              'x', n.x,
              'y', n.y,
              'parent_id', n.parent_id,
              'comments', n.comments,
              'data', n.data
            )
          )
          from public.nodes n
          where n.storm_id = p_id
        ),
        '[]'::jsonb
      ),
      coalesce(
        (
          select jsonb_agg(
            jsonb_build_object(
              'id', e.id,
              'from', e.from_node,
              'to', e.to_node,
              'strength', e.strength,
              'dashed', e.dashed
            )
          )
          from public.edges e
          where e.storm_id = p_id
        ),
        '[]'::jsonb
      );
  end if;

  update public.brainstorms as b
  set
    title = case when p_patch ? 'title' then btrim(p_patch->>'title') else b.title end,
    answers = case when p_patch ? 'answers' then p_patch->'answers' else b.answers end,
    is_public = case when p_patch ? 'is_public' then (p_patch->>'is_public')::boolean else b.is_public end,
    updated_at = timezone('utc', now())
  where b.id = p_id
    and b.user_id = (select auth.uid())
  returning b.* into updated_brainstorm;

  if p_patch ? 'nodes' then
    delete from public.edges where storm_id = p_id;
    delete from public.nodes where storm_id = p_id;

    insert into public.nodes (
      id, storm_id, label, type, x, y, parent_id, comments, data
    )
    select
      n.id,
      p_id,
      n.label,
      n.type,
      coalesce(n.x, 0),
      coalesce(n.y, 0),
      n.parent_id,
      coalesce(n.comments, '[]'::jsonb),
      coalesce(n.data, '{}'::jsonb)
    from jsonb_to_recordset(p_patch->'nodes') as n(
      id uuid,
      label text,
      type text,
      x double precision,
      y double precision,
      parent_id uuid,
      comments jsonb,
      data jsonb
    );

    insert into public.edges (
      id, storm_id, from_node, to_node, strength, dashed
    )
    select
      e.id,
      p_id,
      e."from",
      e."to",
      coalesce(e.strength, 1),
      coalesce(e.dashed, false)
    from jsonb_to_recordset(p_patch->'edges') as e(
      id uuid,
      "from" uuid,
      "to" uuid,
      strength double precision,
      dashed boolean
    );
  end if;

  return updated_brainstorm;
end;
$$;

revoke all on function public.patch_brainstorm(uuid, jsonb) from public, anon;
grant execute on function public.patch_brainstorm(uuid, jsonb) to authenticated;
