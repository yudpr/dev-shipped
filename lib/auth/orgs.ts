import { clerkClient } from "@clerk/nextjs/server"

export type OrganizationSummary = {
  id: string
  name: string
  role: string
}

/**
 * Load the organizations a user belongs to. Used both to populate the
 * submission selector and to authorize org-scoped actions server-side.
 */
export async function getUserOrganizations(userId: string): Promise<OrganizationSummary[]> {
  try {
    const client = await clerkClient()
    const memberships = await client.users.getOrganizationMembershipList({ userId, limit: 100 })

    return memberships.data.map((membership) => ({
      id: membership.organization.id,
      name: membership.organization.name,
      role: membership.role
    }))
  } catch (error) {
    console.error("Failed to load user organizations:", error)
    return []
  }
}

export async function isOrganizationMember(userId: string, organizationId: string) {
  const organizations = await getUserOrganizations(userId)
  return organizations.some((organization) => organization.id === organizationId)
}

export async function isOrganizationAdmin(userId: string, organizationId: string) {
  const organizations = await getUserOrganizations(userId)
  return organizations.some(
    (organization) => organization.id === organizationId && organization.role === "org:admin"
  )
}

export async function getAdminOrganizations(userId: string) {
  const organizations = await getUserOrganizations(userId)
  return organizations.filter((organization) => organization.role === "org:admin")
}
