# Materialism

A living spatial index of designed objects. Visitors can explore the original showcase, then create a private infinite canvas where every object represents the time required to afford it.

## Prerequisites

- Node.js `>=22.13.0`

## Quick Start

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) after the server starts.

Without environment keys, `/canvas` runs as a clearly labelled local preview and saves to this browser. This makes the complete experience testable before cloud services are connected.

## Connect accounts and cloud storage

1. Create a Clerk application.
2. Create a Supabase project and follow `supabase/README.md`.
3. Copy `.env.example` to `.env.local` and add the service values.
4. Add the same values to Vercel before deploying.

Once configured, Clerk protects the personal canvas and Supabase Row Level Security keeps every profile, price, and canvas private to its owner.

## Project

- Main interface: `app/`
- Object images: `public/objects/`
- UI images: `public/ui/`
- Database migration: `supabase/migrations/0001_personal_canvas.sql`

## Useful Commands

- `pnpm dev`: start the local site
- `pnpm build`: create and verify a production build
- `pnpm start`: run the production build locally

## Main routes

- `/`: public Materialism showcase
- `/canvas`: protected personal canvas
- `/c/[token]`: revocable, read-only shared canvas
