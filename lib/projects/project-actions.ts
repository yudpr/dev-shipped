"use server";

import { type ProjectSubmitFormData } from "@/components/molecules/project-submit-form";
import { formSchema } from "@/components/molecules/project-submit-form.schema";
import { type SearchParamsType } from "@/components/organisms/project-explorer.schema";
import { db } from "@/db";
import { projects, votes } from "@/db/schema";
import { auth, clerkClient } from "@clerk/nextjs/server";
import { and, eq, sql } from "drizzle-orm";
import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { isAdminUserId } from "@/lib/auth/admin";
import { getUserOrganizations, isOrganizationAdmin } from "@/lib/auth/orgs";
import { type CursorType, getExploreProjects } from "./project-select";

type ActionResult =
  | { success: false, error: string }
  | { 
      success: true, 
      message?: string, 
      data?: {
        isSlugAvailable?: boolean,
        sync?: SyncWorkspaceData,
        voteCount?: number,
        userVote?: "up" | "down" | null
      }
    }

export type SyncWorkspaceData = 
  | { 
      shouldSyncWorkspace: true 
      newOrgId: string
    }
  | { 
      shouldSyncWorkspace: false
    }     

export const addProjectAction = async (
  data: ProjectSubmitFormData,
  selectedOrganizationId?: string | null
): Promise<ActionResult> => {
  let sync: SyncWorkspaceData | null = null

  try {
    const { userId, orgId } = await auth();

    if (!userId) {
      return { success: false, error: "You must be signed-in to submit." }
    }

    const validatedData = formSchema.safeParse(data)

    if (!validatedData.success) {
      return { success: false, error: "Validation Error:" + validatedData.error.issues.map(i => i.message).join("; ") + "." }
    }

    const client = await clerkClient()
    const user = await client.users.getUser(userId)

    const submittedBy =
      user.fullName ||
      [user.firstName, user.lastName].filter(Boolean).join(" ") ||
      user.username ||
      user.primaryEmailAddress?.emailAddress ||
      "anonymous"

    const organizations = await getUserOrganizations(userId)
    const requestedOrgId = selectedOrganizationId?.trim() || null
    let targetOrgId: string | null = null

    if (requestedOrgId) {
      // Never trust the selected ID: the caller must actually belong to it.
      if (!organizations.some(organization => organization.id === requestedOrgId)) {
        return { success: false, error: "You don't have access to that organization." }
      }
      targetOrgId = requestedOrgId
    } else if (orgId) {
      targetOrgId = orgId
    } else if (organizations.length > 0) {
      targetOrgId = organizations[0]!.id
    } else {
      const result = await createDefaultOrg()
      if (!result.success) {
        return result
      }

      if (!result.data?.sync?.shouldSyncWorkspace || !result.data.sync.newOrgId) {
        return {
          success: false,
          error: "Organization context is missing."
        }
      }
      sync = {
        shouldSyncWorkspace: result.data.sync.shouldSyncWorkspace,
        newOrgId: result.data.sync.newOrgId
      }
      targetOrgId = sync.newOrgId
    }

    await db.insert(projects).values({
      ...validatedData.data,
      userId,
      submittedBy,
      organizationId: targetOrgId
    })

    if (sync?.shouldSyncWorkspace) {
      return {
        success: true,
        data: { sync }
      }
    }

    return { success: true }
  } catch(error) {
    console.error(error)
    return { success: false, error: "Failed to submit project." }
  }
}

/**
 * Live checking lives in client component so it needs to live as
 * server action then will be imported to client component. Live
 * check should not be cached, so no 'use cache' is used.
 */
export const checkSlugAvailability = async (slug: string): Promise<ActionResult> => {
  const validatedSlug = formSchema.pick({ slug: true }).safeParse({ slug })
  if (!validatedSlug.success) {
    return { success: false, error: validatedSlug.error.issues.map(i => i.message).join("; ") + "." }
  }
  try {
    const result = await db
      .select({ id: projects.id })
      .from(projects)
      .where(eq(projects.slug, validatedSlug.data.slug))
      .limit(1)

    return { success: true, data: { isSlugAvailable: result.length === 0 } }
  } catch (error) {
    console.error(error)
    return { success: false, error: "Database exception occured."}
  }
}

/**
 * If the user doesn't belong to an org, create an org dedicated 
 * for the users as the app needs them to belong to an org.
 */
const createDefaultOrg = async (): Promise<ActionResult> => {
  try {
    const { userId } = await auth();

    if (!userId) {
      return { success: false, error: "You must be signed-in to submit." }
    }

    const client = await clerkClient()

    const user = await client.users.getUser(userId)

    const orgName = user.fullName
      ?? user.firstName
      ?? user.username
      ?? user.primaryEmailAddress?.emailAddress.split("@")[0]
      ?? "My Workspace"

    /**
     * The user becomes admin of its own organization automatically.
     */
    const newOrg = await client.organizations.createOrganization({
      name: orgName + "'s Organization",
      createdBy: userId
    })
    
    /**
     * Confirm if newOrgId is available before returning it.
     */
    if (!newOrg.id) {
      return {
        success: false,
        error: "Organization context is missing."
      }
    }
    return {
      success: true,
      data: {
        sync: {
          newOrgId: newOrg.id,
          shouldSyncWorkspace: true
        }
      }
    }
  } catch (error) {
    console.error(error)
    return {
      success: false,
      error: "Could not configure your organization workspace. Please try again."
    }
  }
}

type VoteType = "up" | "down"

export const projectVotingAction = async (
  projectId: number, 
  incomingVoteType: VoteType
): Promise<ActionResult> => {
  try {
    const { userId } = await auth()

    if (!userId) {
      return { success: false, error: "You must be signed-in to vote." }
    }

    /**
     * Keep database atomic by using transaction because this action needs to
     * mutate two tables at the same execution, projects' vote count and votes'
     * vote type.
     */
    const vote = await db.transaction(async (tx) => {
      /**
       * Serialize every vote change for this project. Without this row lock,
       * two rapid clicks both read the same vote state: the second delete or
       * update matches zero rows but still adjusts the counter, so vote_count
       * drifts away from the actual votes.
       */
      const [project] = await tx
        .select({ id: projects.id, status: projects.status })
        .from(projects)
        .where(eq(projects.id, projectId))
        .for("update")
        .limit(1)

      if (!project || project.status !== "approved") {
        throw new Error("Project is not open for voting.")
      }

    /**
     * Look for an existing vote from the user. Executing this inside the
     * transaction block narrows the concurrency window, which earlier the app
     * opens 2 connections, select query connection and mutate connection with tx. 
     * 
     * This creates more time gaps which a rapid double-click might cause double
     * writes that go to the same if branch. If it still bypasses this check, 
     * the database schema's Unique Index constraint will reject the duplicate insert 
     * and safely roll back the transaction.
     */
    const existingVote = await tx
      .select({ voteType: votes.voteType })
      .from(votes)
      .where(and(eq(votes.projectId, projectId), eq(votes.userId, userId)))
      .limit(1)
      .then((rows) => rows[0]) // unpack that one data from array

      /**
       * Undo vote if the user click the same button as the existing vote.
       */
      if (existingVote && existingVote.voteType === incomingVoteType) {
        await tx
          .delete(votes)
          .where(and(eq(votes.projectId, projectId), eq(votes.userId, userId)))
        
        const modifier = incomingVoteType === "up"? -1 : 1
        const [updated] = await tx
          .update(projects)
          .set({ voteCount: sql`vote_count + ${modifier}` })
          .where(eq(projects.id, projectId))
          .returning({ voteCount: projects.voteCount })

        if (!updated) throw new Error("Vote update failed.")
        return { voteCount: updated.voteCount, userVote: null }

      /**
       * Direct change if the user clicked the opposite button as the existing vote.
       */
      } else if ( existingVote && existingVote.voteType !== incomingVoteType) {
        await tx
          .update(votes)
          .set({ voteType: incomingVoteType })
          .where(and(eq(votes.projectId, projectId), eq(votes.userId, userId)))
        
        const modifier = incomingVoteType === "up"? 2 : -2
        const [updated] = await tx
          .update(projects)
          .set({ voteCount: sql`vote_count + ${modifier}` })
          .where(eq(projects.id, projectId))
          .returning({ voteCount: projects.voteCount })

        if (!updated) throw new Error("Vote update failed.")
        return { voteCount: updated.voteCount, userVote: incomingVoteType }

      /**
       * Brand new vote if the existing vote is none.
       */
      } else {
        await tx
          .insert(votes)
          .values({
            projectId,
            userId,
            voteType: incomingVoteType
          })

        const modifier = incomingVoteType === "up"? 1 : -1
        const [updated] = await tx
          .update(projects)
          .set({ voteCount: sql`vote_count + ${modifier}` })
          .where(eq(projects.id, projectId))
          .returning({ voteCount: projects.voteCount })

        if (!updated) throw new Error("Vote update failed.")
        return { voteCount: updated.voteCount, userVote: incomingVoteType }
      }
    })

    /**
     * Re-run dynamic get-select functions.
     */
    refresh()
    return { success: true, data: vote }
  } catch (error) {
    console.error(error)
    return { success: false, error: "Could not sync your vote with our database servers." }
  }
}

export const loadMoreExploreProjects = async (
  searchParams: SearchParamsType,
  cursor: CursorType
) => {
  return await getExploreProjects(searchParams, cursor)
}

/**
 * Approve or reject a pending project. Only IDs in ADMIN_USER_IDS may call it.
 */
export const setProjectStatusAction = async (
  projectId: number,
  status: "approved" | "rejected"
): Promise<ActionResult> => {
  const { userId } = await auth()

  if (!userId) {
    return { success: false, error: "You must be signed-in to review projects." }
  }

  const validated = z
    .object({
      projectId: z.number().int().positive(),
      status: z.enum(["approved", "rejected"])
    })
    .safeParse({ projectId, status })

  if (!validated.success) {
    return { success: false, error: "Invalid review action." }
  }

  try {
    const [project] = await db
      .select({ id: projects.id, organizationId: projects.organizationId })
      .from(projects)
      .where(eq(projects.id, validated.data.projectId))
      .limit(1)

    if (!project) {
      return { success: false, error: "Project not found." }
    }

    // Publishing belongs to the organization: an org:admin of the project's
    // organization can publish it. The platform allowlist is only an override.
    const platformAdmin = isAdminUserId(userId)
    const organizationAdmin = project.organizationId
      ? await isOrganizationAdmin(userId, project.organizationId)
      : false

    if (!platformAdmin && !organizationAdmin) {
      return { success: false, error: "You are not authorized to review this project." }
    }

    const updated = await db
      .update(projects)
      .set({
        status: validated.data.status,
        approvedAt: validated.data.status === "approved" ? new Date() : null
      })
      .where(eq(projects.id, validated.data.projectId))
      .returning({ id: projects.id })

    if (!updated.length) {
      return { success: false, error: "Project not found." }
    }

    // The detail route caches its visibility check under this tag. updateTag
    // expires it immediately so the newly approved slug is reachable at once.
    updateTag("project-visibility")
    refresh()

    return { success: true }
  } catch (error) {
    console.error(error)
    return { success: false, error: "Failed to update the project." }
  }
}
