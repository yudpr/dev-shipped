# How I Built a Moderation Dashboard with Claude Code

*A short walkthrough of adding an admin review queue to a Next.js app — including a vague first prompt, a wrong permission model, and the fixes we made after review.*

## The problem

devShipped lets developers submit projects. Every new project starts as `pending`. But the app had no way to approve one, so new projects never appeared in Explore. I needed a small internal tool: a review queue for admins.

## The rule I wanted

- Every project belongs to an organization.
- The person who creates an organization becomes its `org:admin`.
- An organization admin should review and publish projects in their organization.
- A platform allowlist (`ADMIN_USER_IDS`) should be only an override.

## My first prompt was too vague

My first prompt was:

> Make a dashboard where the author can review the project status.

That sounded clear to me, but it did not define **who** is allowed to review. The agent built a queue guarded only by the platform admin allowlist. It worked, but only a super admin could review. The organization owners could not.

This was my mistake, not the agent's. I had a rule in my head and did not write it down.

## How I fixed the requirement

I clarified the rule:

> Every project belongs to an organization. The organization creator is an admin. Let org admins review and publish projects in their organization. Keep the platform allowlist as an override.

The agent then added:

- the organization-admin path, checked against Clerk memberships
- an organization selector on the submission form
- a review queue scoped to the organizations the reviewer administers

## What the agent wrote

Claude Code wrote the first versions of:

- the dashboard page and the review queue component
- the server action that updates project status
- the organization-role helper
- the first permission checks

I did not type most of the code. I defined the product rule, reviewed the diffs, tested the result, and asked for changes.

## What the review found

1. **The action checked membership, not admin role.** A normal member could review projects. The rule should be: the author, or an `org:admin` of that organization.
2. **The queue was global.** It loaded every pending project, not just the reviewer's organizations. The query needed to be scoped to the organizations the reviewer administers.
3. **Non-admins could open the page.** The fix was a redirect before any data is read.
4. **Pending projects were public.** The detail page did not check `status`. The fix was an approved-only filter and a real 404.
5. **The cache did not update.** The fix was to invalidate the visibility cache after a status change, so an approved project appears immediately.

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

## What I learned

- A vague prompt about permissions produces a plausible but wrong rule.
- Define the data model and the roles before asking for UI.
- AI writes the happy path quickly; review the sad paths: unauthorized, empty, pending, and cache.
- Read every diff. Ask for a plan. Keep commits small.
- A dashboard is an internal tool. Check authorization on the server, not just in the UI.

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
