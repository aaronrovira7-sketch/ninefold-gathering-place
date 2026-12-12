<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## HELVETICA architecture
- Keep all social pages under the client-only `_authenticated` gate; database RLS remains the authorization boundary.
- Resolve the fixed username credential in a public validated server function and verify profile membership after password authentication; never provision accounts on page load.
- Read the shared network through TanStack Query and invalidate it after mutations and scoped realtime events; never store social records in browser storage.
- Store anonymous post ownership in owner-only `post_owners`; public post rows must not reveal anonymous authors.
- Use a private media bucket with wall/avatar or conversation-scoped paths so private chat images follow participant access.
- Moderator privileges come only from protected `user_roles` and `has_role`; anonymous ownership reads are owner-or-moderator, never public.
- Posts and messages use soft deletion so UPDATE realtime events synchronize removals without leaking DELETE payloads.
- Anonymous confessions are text-only because user-scoped image paths would reveal their author.
- Live security integration tests are opt-in through an environment-provided test password; never commit member credentials, and keep routine tests offline.
- Create polls through the validated transactional database function so question and options cannot save partially.
- Theme preferences persist on the member profile; high contrast remains within the underground identity.

- DUMP dates and ranking are database-controlled in Europe/Madrid; immutable daily rows preserve past monthly results without polling jobs.
- Mobile navigation uses four quick links plus the full drawer; thermal light/dark selection persists in profile preferences.
