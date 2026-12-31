# BrainStorm

BrainStorm is a Next.js visual brainstorming app backed by Supabase.

## Local setup

1. Install dependencies:
   `npm install`
2. Copy `.env.local.example` to `.env.local`.
3. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
4. Apply every SQL file in `supabase/migrations` in timestamp order.
5. Start the app:
   `npm run dev`

For a Supabase CLI project, link the project and run:

`supabase db push`

Graph replacements and brainstorm metadata updates use the `patch_brainstorm` database
function so each update commits or rolls back as one transaction.

To run the local database integration tests:

1. Start Docker Desktop.
2. Run `npx supabase start`.
3. Run `npx supabase test db`.

## Canvas controls

- Drag a node to reposition it; drag empty space to pan.
- On touchscreens, tap a node for actions, drag it to move, or use two fingers to zoom and pan.
- Use the mouse wheel or trackpad to zoom.
- Use Undo/Redo buttons or `Ctrl+Z` / `Ctrl+Shift+Z` (`⌘Z` / `⌘⇧Z` on macOS).
- Open Export to download the live canvas as PNG or the graph data as JSON.
- Open Analysis to review feature priorities, assumptions, risks, opportunities, and next steps.
- Save a brainstorm before opening Collaboration.

## Collaboration status

Collaboration (comments, revisions, presence, and invitations) is experimental and
is not ready for production use. A local security review found unresolved
authorization and invitation-flow issues. Keep collaboration disabled for
production users until those issues have been fixed and the database access
policies have been re-verified.

## Validation

- Run `npm test` for deterministic analysis unit tests.
- Run `npm run build` for the production build.
- Run `npm exec -- tsc --noEmit` for TypeScript validation.

## Project docs and follow-up

The [project Wiki](https://github.com/tyevs777/brainstorm-next/wiki) contains
the development, architecture, and operations handbook. Collaboration readiness
work is tracked in [#2](https://github.com/tyevs777/brainstorm-next/issues/2),
[#3](https://github.com/tyevs777/brainstorm-next/issues/3),
[#4](https://github.com/tyevs777/brainstorm-next/issues/4),
[#5](https://github.com/tyevs777/brainstorm-next/issues/5), and
[#6](https://github.com/tyevs777/brainstorm-next/issues/6), with the working
roadmap in the [BrainStorm Roadmap Project](https://github.com/users/tyevs777/projects/1)
(private to its owner).
