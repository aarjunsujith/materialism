# Materialism database setup

1. Create a Supabase project and run `migrations/0001_personal_canvas.sql` in the SQL editor.
2. In Supabase Authentication, add Clerk as a third-party provider and paste the Clerk domain.
3. Copy `.env.example` to `.env.local` and add the Clerk and Supabase keys.
4. Add the same environment values to the Vercel project. Set `NEXT_PUBLIC_APP_URL` to the production origin for shared canvas rendering.

The browser uses Clerk session tokens with Supabase RLS. `SUPABASE_SECRET_KEY` is server-only and is used solely to return sanitized read-only shared canvases.
