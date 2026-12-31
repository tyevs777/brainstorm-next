drop policy if exists "Members can read brainstorm membership" on public.brainstorm_members;
drop policy if exists "Owners can manage brainstorm membership" on public.brainstorm_members;

create policy "Users can read their own memberships"
  on public.brainstorm_members for select
  using (auth.uid() = user_id);

create policy "Users can leave their own membership"
  on public.brainstorm_members for delete
  using (auth.uid() = user_id);

create policy "Users can accept their own membership"
  on public.brainstorm_members for insert
  with check (auth.uid() = user_id);
