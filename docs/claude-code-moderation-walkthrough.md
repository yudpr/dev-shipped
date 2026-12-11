# How I Built a Moderation Dashboard with Claude Code

*A short walkthrough of adding an admin review queue to a Next.js app — and the permission bugs I caught during review.*

## The problem

devShipped lets developers submit projects. Every new project starts as `pending`. But the app had no way to approve one, so new projects never appeared in Explore. I needed a small internal tool: a review queue for admins.

## The goal

- A review tab on the dashboard.
- Show pending projects for the organizations the reviewer manages.
- Approve or reject with one click.
- Only organization admins or a platform admin can use it.
- Approved projects appear on the public site immediately.

## Step 1: Describe the data and permissions first

Before asking for UI, I wrote down the rules:

- `projects` has `status`, `organizationId`, and `userId`.
- A project belongs to the organization it was submitted under.
- An `org:admin` can publish projects in their organization.
- A platform allowlist (`ADMIN_USER_IDS`) is an override.

This was the most important step. Most of the bugs I found later were permission bugs, not UI bugs.

## Step 2: Ask for a plan, then small steps

I used a prompt like this:

> Add a review tab to `/dashboard`. The tab is visible only to users who can review. Query pending projects for the organizations the user administers. Add a server action that sets status to approved or rejected, sets `approvedAt`, and updates the cache. Use the existing shadcn components. Do not add a new UI library.

I asked for a plan first. Then I split the work into small commits: query, action, UI, permissions.

## What the agent wrote

Claude Code wrote the first version:

- the dashboard page and the review queue component
- the server action that updates project status
- an organization-role helper using Clerk memberships
- the first authorization check

## What I changed after review

1. **Authorization was too broad.** The first action checked only that the user was a *member* of the organization. A normal member could review projects. The rule should be: the author, or an `org:admin` of that organization.
2. **The queue was global.** It loaded every pending project, not just the reviewer's organizations. The query needed to be scoped to the organizations the reviewer administers.
3. **Non-admins could open the page.** The fix was a redirect before any data is read.
4. **Pending projects were public.** The detail page did not check `status`. The fix was an approved-only filter and a real 404.
5. **The cache did not update.** The fix was to invalidate the visibility cache after a status change, so an approved project appears immediately.

The lesson: an AI pair programmer is fast at the happy path. You have to review the sad paths: unauthorized, empty, pending, and cache.

## The part I checked most carefully

```ts
const platformAdmin = isAdminUserId(userId)

const organizationAdmin = project.organizationId
  ? await isOrganizationAdmin(userId, project.organizationId)
  : false

if (!platformAdmin && !organizationAdmin) {
  return { success: false, error: "Not authorized." }
}
```

The rule is simple:

- the author can manage their own project
- an `org:admin` can manage projects in that organization
- a normal member cannot

The check runs on the server. The UI hides the button, but the server is the real gate.

## What I tested

- Signed out: `/admin` and the review tab redirect home.
- Empty queue: the empty state renders.
- Build and TypeScript checks pass.
- I walked through the admin and non-admin code paths and checked the organization scoping in the query.

If I did this again, I would test with two accounts: one organization admin and one normal member.

## Checklist for an AI-assisted dashboard

- Write the data model and permission rules first.
- Ask for a plan before code.
- Read every diff.
- Check authorization on the server, not just in the UI.
- Scope every query to the current user or organization.
- Test signed-out, empty, and unauthorized states.
- Update the cache after a mutation.
- Keep commits small and give each one a clear message.
- Add a short README so the next person understands the rules.

## Links

- Live app: https://dev-shipped.vercel.app
- Code: https://github.com/yudpr/dev-shipped
