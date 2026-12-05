# Joenil’s Daily Devotion

“A quiet space for God’s Word, reflections, and daily growth.”

A personal devotional journal built with Next.js App Router, TypeScript, Tiptap, and Supabase. Public pages show only published documents. The private writing room supports one flexible rich-text document per devotional, autosave, local draft recovery, a synchronized reading preview, and explicit publishing.

## Requirements

- Node.js 20.9 or later (Node 24 LTS or newer is recommended for this dependency set).
- npm.
- A Supabase project for owner authentication and PostgreSQL.
- Docker only if you want to run the local Supabase stack and RLS integration test. The project-pinned Supabase CLI is available through `npx supabase`.

## Local development

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local`, set `NEXT_PUBLIC_SITE_URL` to the canonical public origin, and set the project URL and publishable key from the Supabase project’s API settings.
3. Apply every SQL migration in `supabase/migrations` to the Supabase project, in version order. With the CLI, link the project using `npx supabase link`, then run `npx supabase db push`. If using the SQL editor, run each migration file in order; the second migration moves working copies into an owner-protected table and removes them from the public devotional rows.
4. Create the owner account in Supabase Auth. Do not add a public registration page. Disable public sign-ups in the Supabase Auth settings.
5. Add that Auth user’s UUID to the private owner allowlist by running the following in the SQL editor, replacing the UUID:

   ```sql
   insert into private.owner_allowlist (user_id)
   values ('00000000-0000-0000-0000-000000000000');
   ```

6. Start Next.js with `npm run dev` and open `http://localhost:3000`. The public site works without Supabase credentials and displays its honest empty state; owner sign-in and persistence require the configured project and migration.

## Owner password recovery

- The login page links to `/admin/forgot-password`. Recovery requests use the configured `NEXT_PUBLIC_SITE_URL` and redirect through `/auth/recovery-callback`; the owner then sets a new password at `/admin/reset-password`.
- Add both callback URIs for each deployment to Supabase Dashboard → Authentication → URL Configuration → Redirect URLs (for local development: `http://localhost:3000/auth/callback` and `http://localhost:3000/auth/recovery-callback`; for production, use the same two paths on `https://<your-site-host>`). Keep the Site URL set to the matching canonical site origin.
- Keep the Supabase recovery email template's confirmation link flow enabled. Recovery links are one-time and short-lived; request a new link if one expires. The app only permits the allowlisted site owner to complete a password update, then signs out so the new password can be used at login.
- The recovery request response does not disclose whether an email is registered. Supabase email delivery and redirect allowlisting are hosted project settings and must be configured separately; no hosted settings are changed by this application code.

## Google owner sign-in

- The login page includes a Google OAuth option. The callback exchanges the OAuth code for a cookie-backed session and checks `is_site_owner()` before redirecting to `/admin`; other accounts are signed out and denied.
- Configure Google under Supabase Dashboard → Authentication → Sign In / Providers → Google. Create a Google OAuth web client, add your app origin (`http://localhost:3000` locally and your production origin) as an Authorized JavaScript origin, and add the Supabase project's `/auth/v1/callback` URL as an Authorized redirect URI in Google Cloud. Save the Google client ID and secret in Supabase's Google provider settings, not in this app's environment variables.
- Supabase's Auth callback URL and the app callback URLs serve different steps: Google redirects to Supabase `/auth/v1/callback`, then Supabase redirects to this app's `/auth/callback`. Allow the app callback URLs above in Supabase URL Configuration.
- Use the Google account with the same verified email as the existing owner account so Supabase can link the identity. The app still relies on the private owner allowlist; a Google account that is not linked to the allowlisted owner is denied.

## Commands

- `npm run dev` — local development server.
- `npm run build` — production build.
- `npm run start` — serve a production build.
- `npm run lint` — ESLint checks.
- `npm run typecheck` — TypeScript checks.
- `npm run test` — focused unit tests for document validation, safe rendering helpers, autosave ordering, and recovery.
- `npx supabase start` — start the local database and Auth stack (requires Docker).
- `npx supabase test db` — run the database RLS test in `supabase/tests` after starting the local stack.

## Content and privacy

- The editor stores an ordered Tiptap JSON document. Scripture references and suggested sections are ordinary optional document content; the database does not require separate Scripture, reflection, lesson, application, or prayer fields.
- Autosave writes a private working document in `public.devotion_working_copies`, protected by owner-only RLS and transactional database functions. It is not a column on the publicly-readable devotional table. Publishing atomically copies that version into the public document snapshot and removes the working copy. Edits to an already published entry remain private until “Save & publish” is selected.
- A stable slug is assigned on first publication and retained on later edits or unpublishing.
- Recovery copies of edits that have not reached Supabase are held in this browser’s local storage. They are removed after the matching content is saved. On a shared device, sign out and clear browser data when finished.
- Inserted images can use a trusted HTTPS URL. Uploads are not enabled in Phase 1 so draft images cannot accidentally become public through a public storage bucket.
- There is no service-role key in the app. Owner operations use the signed-in session and RLS. The publishable key is intended for browser-visible applications and is constrained by the database policies.
- Public Auth sign-ups are disabled in the local Supabase configuration. Disable public sign-ups in hosted Auth settings too. The database also checks a private owner allowlist, so another authenticated user cannot manage entries.

## Phase 1 scope

Includes the public homepage, archive, published devotional pages, theme selection, owner login, dashboard, devotional list, single-document rich-text editor, autosave, recovery, synchronized preview, publishing, unpublishing, and RLS migration/tests.

Comments, owner moderation, heart reactions, and devotional search are implemented as Phase 2 features.

## Dependencies and license references

- [Next.js](https://github.com/vercel/next.js) — MIT; App Router and server-rendered routes.
- [Tiptap](https://github.com/ueberdosis/tiptap) — MIT; customizable rich-text editor and structured documents.
- [Supabase JS](https://github.com/supabase/supabase-js) — MIT; typed JavaScript access to Supabase services.
- Supabase SSR integration uses the official [`@supabase/ssr` guide](https://supabase.com/docs/guides/auth/server-side) for cookie-backed sessions. Supabase’s main repository itself is Apache 2.0; the client library reference above is MIT.

The package license set should be rechecked when dependencies are upgraded.

## Phase 2 community features

Apply SQL migrations in this exact order, without resetting the database:

1. `supabase/migrations/20261204000100_initial_schema.sql`
2. `supabase/migrations/20261204000200_private_working_copies.sql`
3. `supabase/migrations/20261205000100_community_interactions.sql`
4. `supabase/migrations/20261205000200_restore_devotion_owner_read_helper.sql`
5. `supabase/migrations/20261205000300_publish_public_comments_immediately.sql`

The third migration adds published-only partial text search, moderated comments, aggregate heart counts, and server-only interaction write functions. Run `npx supabase test db` against a working local Supabase stack after applying the migrations. Do not assume Phase 1 or Phase 2 migrations are applied to a hosted project merely because the application code exists.

Comment and heart POST handlers require `SUPABASE_SERVICE_ROLE_KEY` and `COMMUNITY_RATE_LIMIT_SECRET` in the server environment. Never prefix these variables with `NEXT_PUBLIC_`, commit their values, or send them to a browser. The service-role key is used only in the Next.js server module to invoke narrowly scoped database functions; public RLS grants no interaction write permissions. `COMMUNITY_RATE_LIMIT_SECRET` must be at least 32 random characters. The handler derives a keyed hash from the request IP and the database applies an atomic per-IP window (5 comments per 15 minutes; 40 heart submissions per minute). Configure the production proxy to set a trustworthy client-IP header; otherwise IP-based limits are not dependable. A visitor heart identity is stored as a keyed hash of a random, HttpOnly, SameSite cookie; clearing cookies can create a new anonymous identity.

New comments are stored in PostgreSQL and become visible to public readers immediately after submission. Existing pending comments remain pending until the owner reviews them. Only approved comments are returned to public clients; moderation fields are returned only by owner-authorized RPCs. The owner dashboard retains controls to reject or manage comments after submission. Comment text is stored as plain text and rendered through React text nodes, so submitted markup is not interpreted as HTML.

Search runs in PostgreSQL over the published title override and serialized rich-text document, which includes document headings, Scripture references, passage text, and body text when the author provided them. It returns the existing archive page size and preserves the query while navigating pages. It does not create or infer Scripture content.

## Phase 2 reference review

No new package is required. These existing MIT-licensed repositories were checked as implementation references; no source code was copied:

- [vercel/next.js](https://github.com/vercel/next.js) — MIT. Relevant for the installed App Router Route Handler and metadata conventions; reuse the framework already in this project.
- [supabase/supabase-js](https://github.com/supabase/supabase-js) — MIT. Relevant for typed RPC calls and server-side Supabase access; reuse the installed client, with the service-role credential confined to the server.

Both references are worthwhile for their official APIs and existing project use. A separate comments, reactions, search, or rate-limit dependency would duplicate the small set of workflows here and enlarge the security surface, so none was added.
