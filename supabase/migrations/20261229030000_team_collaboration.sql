create extension if not exists pgcrypto with schema extensions;

alter table public.brainstorms
  add column if not exists version integer not null default 1;

create table if not exists public.brainstorm_members (
  storm_id uuid not null references public.brainstorms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'editor', 'viewer')),
  created_at timestamptz not null default timezone('utc', now()),
  primary key (storm_id, user_id)
);

create table if not exists public.brainstorm_invitations (
  id uuid primary key default gen_random_uuid(),
  storm_id uuid not null references public.brainstorms(id) on delete cascade,
  invited_email text not null check (length(btrim(invited_email)) between 3 and 320),
  role text not null check (role in ('editor', 'viewer')),
  token text not null unique default encode(extensions.gen_random_bytes(32), 'hex'),
  created_by uuid not null references auth.users(id) on delete cascade,
  accepted_at timestamptz,
  expires_at timestamptz not null default timezone('utc', now()) + interval '7 days',
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists brainstorm_members_user_idx
  on public.brainstorm_members(user_id);
create index if not exists brainstorm_invitations_email_idx
  on public.brainstorm_invitations(invited_email);

alter table public.brainstorm_members enable row level security;
alter table public.brainstorm_invitations enable row level security;

create policy "Members can read brainstorm membership"
  on public.brainstorm_members for select
  using (
    auth.uid() = user_id
    or exists (
      select 1
      from public.brainstorms b
      where b.id = storm_id
        and (b.user_id = auth.uid() or b.is_public)
    )
  );

create policy "Owners can manage brainstorm membership"
  on public.brainstorm_members for all
  using (
    exists (
      select 1
      from public.brainstorms b
      where b.id = storm_id and b.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1
      from public.brainstorms b
      where b.id = storm_id and b.user_id = auth.uid()
    )
  );

create policy "Owners can manage brainstorm invitations"
  on public.brainstorm_invitations for all
  using (
    exists (
      select 1
      from public.brainstorms b
      where b.id = storm_id and b.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1
      from public.brainstorms b
      where b.id = storm_id and b.user_id = auth.uid()
    )
  );

create policy "Invitees can read their invitation"
  on public.brainstorm_invitations for select
  using (
    lower(invited_email) =
    lower(coalesce(auth.jwt()->>'email', ''))
  );

drop policy if exists "Owners can manage their brainstorms" on public.brainstorms;
drop policy if exists "Public brainstorms are readable" on public.brainstorms;

create policy "Brainstorm owners and editors can manage drafts"
  on public.brainstorms for all
  using (
    user_id = auth.uid()
    or exists (
      select 1
      from public.brainstorm_members m
      where m.storm_id = brainstorms.id
        and m.user_id = auth.uid()
        and m.role in ('owner', 'editor')
    )
  )
  with check (
    user_id = auth.uid()
    or exists (
      select 1
      from public.brainstorm_members m
      where m.storm_id = brainstorms.id
        and m.user_id = auth.uid()
        and m.role in ('owner', 'editor')
    )
  );

create policy "Public brainstorms are readable"
  on public.brainstorms for select
  using (is_public);

drop policy if exists "Owners can manage their nodes" on public.nodes;
drop policy if exists "Public nodes are readable" on public.nodes;

create policy "Members can manage nodes"
  on public.nodes for all
  using (
    exists (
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
  )
  with check (
    exists (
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

create policy "Public nodes are readable"
  on public.nodes for select
  using (
    exists (
      select 1
      from public.brainstorms b
      where b.id = storm_id and b.is_public
    )
  );

drop policy if exists "Owners can manage their edges" on public.edges;
drop policy if exists "Public edges are readable" on public.edges;

create policy "Members can manage edges"
  on public.edges for all
  using (
    exists (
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
  )
  with check (
    exists (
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

create policy "Public edges are readable"
  on public.edges for select
  using (
    exists (
      select 1
      from public.brainstorms b
      where b.id = storm_id and b.is_public
    )
  );
