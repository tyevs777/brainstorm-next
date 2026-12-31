create or replace function public.patch_brainstorm(p_id uuid, p_patch jsonb)
returns public.brainstorms
language plpgsql
set search_path = ''
as $$
declare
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

  update public.brainstorms as b
  set
    title = case when p_patch ? 'title' then btrim(p_patch->>'title') else b.title end,
    answers = case when p_patch ? 'answers' then p_patch->'answers' else b.answers end,
    is_public = case when p_patch ? 'is_public' then (p_patch->>'is_public')::boolean else b.is_public end,
    updated_at = timezone('utc', now())
  where b.id = p_id
    and b.user_id = (select auth.uid())
  returning b.* into updated_brainstorm;

  if not found then
    raise exception 'Brainstorm not found or not owned by the current user' using errcode = '42501';
  end if;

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
