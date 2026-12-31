create table if not exists public.brainstorms (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  answers jsonb not null default '{}'::jsonb,
  is_public boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.nodes (
  id uuid primary key,
  storm_id uuid not null references public.brainstorms(id) on delete cascade,
  label text not null,
  type text not null,
  x double precision not null default 0,
  y double precision not null default 0,
  parent_id uuid references public.nodes(id) on delete set null,
  comments jsonb not null default '[]'::jsonb,
  data jsonb not null default '{}'::jsonb
);

create table if not exists public.edges (
  id uuid primary key,
  storm_id uuid not null references public.brainstorms(id) on delete cascade,
  from_node uuid not null references public.nodes(id) on delete cascade,
  to_node uuid not null references public.nodes(id) on delete cascade,
  strength double precision not null default 1,
  dashed boolean not null default false
);

create index if not exists brainstorms_user_created_idx
  on public.brainstorms(user_id, created_at desc);
create index if not exists nodes_storm_idx on public.nodes(storm_id);
create index if not exists edges_storm_idx on public.edges(storm_id);

alter table public.brainstorms enable row level security;
alter table public.nodes enable row level security;
alter table public.edges enable row level security;

create policy "Owners can manage their brainstorms"
  on public.brainstorms for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Public brainstorms are readable"
  on public.brainstorms for select
  using (is_public);

create policy "Owners can manage their nodes"
  on public.nodes for all
  using (
    exists (
      select 1 from public.brainstorms b
      where b.id = storm_id and b.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.brainstorms b
      where b.id = storm_id and b.user_id = auth.uid()
    )
  );

create policy "Public nodes are readable"
  on public.nodes for select
  using (
    exists (
      select 1 from public.brainstorms b
      where b.id = storm_id and b.is_public
    )
  );

create policy "Owners can manage their edges"
  on public.edges for all
  using (
    exists (
      select 1 from public.brainstorms b
      where b.id = storm_id and b.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.brainstorms b
      where b.id = storm_id and b.user_id = auth.uid()
    )
  );

create policy "Public edges are readable"
  on public.edges for select
  using (
    exists (
      select 1 from public.brainstorms b
      where b.id = storm_id and b.is_public
    )
  );
