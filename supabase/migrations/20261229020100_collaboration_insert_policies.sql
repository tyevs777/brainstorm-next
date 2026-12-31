create policy "Owners can create brainstorm revisions"
  on public.brainstorm_revisions for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1
      from public.brainstorms b
      where b.id = storm_id and b.user_id = auth.uid()
    )
  );
