drop policy if exists "Owners can create comments" on public.brainstorm_comments;

create policy "Owners and editors can create comments"
  on public.brainstorm_comments for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1
      from public.brainstorms b
      where b.id = storm_id
        and (
          b.user_id = auth.uid()
          or exists (
            select 1
            from public.brainstorm_members m
            where m.storm_id = b.id
              and m.user_id = auth.uid()
              and m.role in ('owner', 'editor')
          )
        )
    )
  );

drop policy if exists "Owners can create brainstorm revisions" on public.brainstorm_revisions;

create policy "Owners and editors can create brainstorm revisions"
  on public.brainstorm_revisions for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1
      from public.brainstorms b
      where b.id = storm_id
        and (
          b.user_id = auth.uid()
          or exists (
            select 1
            from public.brainstorm_members m
            where m.storm_id = b.id
              and m.user_id = auth.uid()
              and m.role in ('owner', 'editor')
          )
        )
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
  expected_version integer;
begin
  if p_patch is null or jsonb_typeof(p_patch) is distinct from 'object' then
    raise exception 'Patch must be a JSON object' using errcode = '22023';
  end if;

  select b.* into current_brainstorm
  from public.brainstorms b
  where b.id = p_id
    and (
      b.user_id = (select auth.uid())
      or exists (
        select 1
        from public.brainstorm_members m
        where m.storm_id = b.id
          and m.user_id = (select auth.uid())
          and m.role in ('owner', 'editor')
      )
    );

  if not found then
    raise exception 'Brainstorm not found or editable permission missing' using errcode = '42501';
  end if;

  if p_patch ? 'expected_version' then
    if jsonb_typeof(p_patch->'expected_version') is distinct from 'number' then
      raise exception 'expected_version must be an integer' using errcode = '22023';
    end if;
    expected_version := (p_patch->>'expected_version')::integer;
    if expected_version <> current_brainstorm.version then
      raise exception 'Brainstorm changed since it was loaded' using errcode = 'P0002';
    end if;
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
    jsonb_typeof(p_patch->'nodes') is distinct from 'array'
    or jsonb_typeof(p_patch->'edges') is distinct from 'array'
  ) then
    raise exception 'Nodes and edges must be arrays' using errcode = '22023';
  end if;

  if p_patch ? 'nodes' then
    insert into public.brainstorm_revisions (
      storm_id, user_id, title, answers, nodes, edges
    )
    select
      p_id,
      (select auth.uid()),
      current_brainstorm.title,
      current_brainstorm.answers,
      coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', n.id, 'label', n.label, 'type', n.type,
          'x', n.x, 'y', n.y, 'parent_id', n.parent_id,
          'comments', n.comments, 'data', n.data
        ))
        from public.nodes n
        where n.storm_id = p_id
      ), '[]'::jsonb),
      coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', e.id, 'from', e.from_node, 'to', e.to_node,
          'strength', e.strength, 'dashed', e.dashed
        ))
        from public.edges e
        where e.storm_id = p_id
      ), '[]'::jsonb);
  end if;

  update public.brainstorms as b
  set
    title = case when p_patch ? 'title' then btrim(p_patch->>'title') else b.title end,
    answers = case when p_patch ? 'answers' then p_patch->'answers' else b.answers end,
    is_public = case when p_patch ? 'is_public' then (p_patch->>'is_public')::boolean else b.is_public end,
    updated_at = timezone('utc', now()),
    version = b.version + 1
  where b.id = p_id
    and (
      b.user_id = (select auth.uid())
      or exists (
        select 1
        from public.brainstorm_members m
        where m.storm_id = b.id
          and m.user_id = (select auth.uid())
          and m.role in ('owner', 'editor')
      )
    )
  returning b.* into updated_brainstorm;

  if p_patch ? 'nodes' then
    delete from public.edges where storm_id = p_id;
    delete from public.nodes where storm_id = p_id;

    insert into public.nodes (
      id, storm_id, label, type, x, y, parent_id, comments, data
    )
    select
      n.id, p_id, n.label, n.type, coalesce(n.x, 0), coalesce(n.y, 0),
      n.parent_id, coalesce(n.comments, '[]'::jsonb),
      coalesce(n.data, '{}'::jsonb)
    from jsonb_to_recordset(p_patch->'nodes') as n(
      id uuid, label text, type text, x double precision,
      y double precision, parent_id uuid, comments jsonb, data jsonb
    );

    insert into public.edges (
      id, storm_id, from_node, to_node, strength, dashed
    )
    select
      e.id, p_id, e."from", e."to",
      coalesce(e.strength, 1), coalesce(e.dashed, false)
    from jsonb_to_recordset(p_patch->'edges') as e(
      id uuid, "from" uuid, "to" uuid,
      strength double precision, dashed boolean
    );
  end if;

  return updated_brainstorm;
end;
$$;

revoke all on function public.patch_brainstorm(uuid, jsonb) from public, anon;
grant execute on function public.patch_brainstorm(uuid, jsonb) to authenticated;
