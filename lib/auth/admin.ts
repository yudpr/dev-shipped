import { auth } from "@clerk/nextjs/server"

/**
 * Admins are configured with a comma-separated Clerk user ID allowlist.
 * Keeping it in an env var avoids requiring Clerk metadata for a small app.
 */
export function isAdminUserId(userId: string | null | undefined): boolean {
  if (!userId) return false

  return (process.env.ADMIN_USER_IDS ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean)
    .includes(userId)
}

export async function requireAdmin(): Promise<string | null> {
  const { userId } = await auth()
  return isAdminUserId(userId) ? userId! : null
}
