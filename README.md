# devShipped

**Don't let your code gather dust. DevShipped it.**

**Live:** https://dev-shipped.vercel.app

devShipped is a community platform for developers and indie hackers to launch their apps, share side projects, and get real feedback through upvotes. Stop building in secret.

<p align="center">
  <img src="docs/screenshots/home.png" alt="devShipped landing page" width="100%">
</p>

| Explore | Project |
| --- | --- |
| ![Explore page](docs/screenshots/explore.png) | ![Project detail page](docs/screenshots/project.png) |

## Features

### Discovery

- Landing page with **featured** (highest-voted) and **recent** (last 7 days) sections
- **Explore** feed with debounced search across project names and tags
- Sort by **trending** or **newest**
- **Keyset (cursor) pagination** with infinite scroll, plus retry handling for failed pages
- Empty, no-results, and error states

### Projects & voting

- Detail pages with tagline, description, tags, launch date, submitter, and website link
- **Up/down voting with optimistic UI** — clicking the same arrow removes your vote, clicking the opposite one switches it
- Votes and the project's vote counter are written **inside a single transaction**, with a row lock so rapid clicks cannot desynchronize the counter
- Vote buttons are disabled while a request is in flight
- Pending and rejected projects are excluded from public routes and cannot be voted on

### Submission

- Validated end-to-end with **Zod** on the client and again in the server action
- Authors choose which of their organizations the project is published under; membership is validated server-side
- An organization is auto-created only when the author has neither a selection, an active org, nor any membership
- Website URLs are validated as `http(s)` and open in a new tab
- The submitter's Clerk display name is stored with the project
- Slug auto-generated from the project name, with a lock to edit it manually
- **Debounced live slug availability check** with stale-request guarding
- Searchable tag combobox that also lets users create new tags
- New submissions start as `pending` and are published by an admin of the selected organization

### Publishing & moderation

- Publishing is **organization-scoped**: an `org:admin` of the project's organization can approve or reject it
- The dashboard's **Review queue** is scoped to the organizations the reviewer administers
- **`/admin`** remains a platform-wide override for allowlisted Clerk user IDs (`ADMIN_USER_IDS`), mainly for seeded projects with no organization
- Approving publishes immediately and expires the cached visibility check; rejecting keeps the project private and lets the author resubmit
- Non-moderators are redirected home before any review data is read

### Dashboard

- **`/dashboard`** for signed-in authors: submission counts and status badges
- Projects scoped to the author and their active organization
- Withdraw pending or rejected submissions and resubmit rejected ones; both actions verify ownership server-side
- Organization admins get a **Review queue** tab scoped to the organizations they administer; platform allowlisted admins see every pending project

### Auth & workspaces

- **Clerk** authentication for sign-in, sign-up, and user state
- Authors who belong to organizations choose one when submitting; users with no organization get one **auto-provisioned** on their first submission
- A dedicated sync screen activates the new workspace before returning to the app

### Component library

- Atomic design layering: atoms → molecules → organisms → pages
- **Storybook 10** with docs and an accessibility addon; most components have stories

## Tech stack

| Area | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, Cache Components, `proxy.ts` middleware) |
| UI | React 19, Tailwind CSS 4, shadcn/ui, Base UI, Lucide icons |
| Language | TypeScript (strict, `noUncheckedIndexedAccess`) |
| Auth | Clerk 7 (authentication + organizations) |
| Database | Neon Postgres, Drizzle ORM (`neon-serverless` driver with connection pooling) |
| Validation | Zod 4, React Hook Form, `@hookform/resolvers` |
| Components | Storybook 10, Vitest browser tests, addon-a11y |
| Tooling | ESLint 9, Drizzle Kit, tsx, use-debounce |

## Architecture

The app uses the App Router with a thin route layer and a server-component read path:

```
app/                 Route entry points (thin wrappers around components/pages)
  admin/             Moderation queue route
  dashboard/         Author dashboard and admin review tab
components/
  atoms/             Primitives: buttons, inputs, badges, logo, voting button
  molecules/         Composed units: project card, voting widget, submit form
  organisms/         Sections: header, footer, hero, explore, project detail, moderation
  pages/             Page-level composition
  ui/                shadcn/ui + Base UI building blocks
db/
  schema.ts          Drizzle schema (projects, votes)
  index.ts           Pooled Neon client
  seed.ts            Seed script
lib/
  auth/              Admin allowlist and organization roles
  projects/          Read queries and server actions
```

### Data flow

- **Reads** happen in server components through `lib/projects/project-select.ts`. Cursor pagination is keyset-based on `(vote_count, id)` for trending and `(created_at, id)` for recent, so pages stay stable without `OFFSET`.
- **Writes** are server actions in `lib/projects/project-actions.ts`. They validate input server-side, call `auth()` themselves, and return a discriminated `{ success, error | data }` result instead of throwing to the client.
- **Caching**: the project enables `cacheComponents`, so read functions are dynamic. Mutations call `refresh()` from `next/cache` to re-run the route's dynamic data without purging unrelated caches.

### Voting transaction

A vote click resolves to one of three transitions — *new vote*, *undo*, or *switch*. Each runs in a Postgres transaction that first locks the project row with `FOR UPDATE`, then reads the user's existing vote, mutates the `votes` row, and adjusts the denormalized `projects.vote_count` in one unit. The lock serializes concurrent clicks for the same project, so the counter can never drift from the vote rows; a `unique(user_id, project_id)` index still guarantees one vote row per user per project.

## Getting started

### Prerequisites

- Node.js 20.9+ (developed on Node 26)
- A [Neon](https://neon.tech) Postgres database
- A [Clerk](https://clerk.com) application with **Organizations enabled**

### Setup

```bash
git clone https://github.com/yudpr/dev-shipped.git
cd dev-shipped
npm install
```

Create `.env.local` from the example and fill in your keys:

```bash
cp .env.example .env.local
```

Create the schema, seed demo data, and start the dev server:

```bash
npx drizzle-kit push
npx tsx db/seed.ts
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

> **Note:** `db/seed.ts` deletes every row in `projects` before inserting the demo set (votes cascade). Never run it against a database whose data you want to keep.

### Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Yes | Clerk publishable key |
| `CLERK_SECRET_KEY` | Yes | Clerk secret key |
| `DATABASE_URL` | Yes | Neon Postgres connection string |
| `ADMIN_USER_IDS` | No | Optional platform-wide moderation override (comma-separated Clerk user IDs) |

Organization admins publish their own organization's projects from `/dashboard?tab=review`. `ADMIN_USER_IDS` is only needed for platform-wide moderation — for example, seeded projects that have no organization.

### Database

- `projects` — core project record with `status` (`pending` / `approved` / `rejected`), denormalized `vote_count`, tags stored as JSON, and Clerk `user_id` / `organization_id` references.
- `votes` — one row per user per project, with `up` / `down` vote type and a unique index on `(user_id, project_id)`.

For local development, `npx drizzle-kit push` applies the schema directly. For production, prefer generated migrations:

```bash
npx drizzle-kit generate
npx drizzle-kit migrate
```

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Next.js dev server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | Run ESLint |
| `npm run storybook` | Start Storybook on port 6006 |
| `npm run build-storybook` | Build the static Storybook |

Component tests run through the Storybook Vitest addon:

```bash
npx vitest
```

## Deployment

The app deploys to Vercel without extra configuration.

1. Import the repository at [vercel.com/new](https://vercel.com/new).
2. Add `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, and `DATABASE_URL` to the project environment variables for the Production environment.
3. Deploy.

Notes:

- `generateStaticParams` queries the database during the build, so `DATABASE_URL` must be available at build time.
- Use a separate Neon database or branch for production. Local seeding and `drizzle-kit push` will otherwise modify live data.
- The current client keys belong to a Clerk development instance; a production instance with a custom domain removes Clerk's development badge.

## Building with Claude Code

- [How I built the moderation dashboard with Claude Code](docs/claude-code-moderation-walkthrough.md) — the prompts, what the agent wrote, and the permission bugs found in review.

## Roadmap

- Organization switching and member management UI (Clerk invitations)
- Comments and feedback threads on project pages
- Rate limiting for server actions and the public slug-check endpoint
- Automated tests and a CI pipeline (lint, typecheck, build, Storybook tests)
- Per-project metadata, Open Graph images, sitemap, and robots

## Acknowledgements

Built with [Next.js](https://nextjs.org), [Clerk](https://clerk.com), [Neon](https://neon.tech), [Drizzle ORM](https://orm.drizzle.team), [shadcn/ui](https://ui.shadcn.com), and [Base UI](https://base-ui.com).
