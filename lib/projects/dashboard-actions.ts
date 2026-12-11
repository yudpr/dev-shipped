"use server"

import { auth } from "@clerk/nextjs/server"
import { eq } from "drizzle-orm"
import { refresh } from "next/cache"
import { z } from "zod"

import { db } from "@/db"
import { projects } from "@/db/schema"

type ActionResult =
  | { success: true }
  | { success: false; error: string }

/**
 * A project belongs to the author who submitted it, or to the active
 * organization it was submitted under.
 */
async function getOwnedProject(projectId: number) {
  const { userId, orgId, orgRole } = await auth()

  if (!userId) return null

  const [project] = await db
    .select({
      id: projects.id,
      userId: projects.userId,
      organizationId: projects.organizationId,
      status: projects.status
    })
    .from(projects)
    .where(eq(projects.id, projectId))
    .limit(1)

  if (!project) return null

  // The author can manage their own project. Organization admins can manage
  // projects submitted under their active organization. Plain members cannot.
  const isAuthor = project.userId === userId
  const isOrgAdmin =
    !!orgId &&
    project.organizationId === orgId &&
    orgRole === "org:admin"

  return isAuthor || isOrgAdmin ? project : null
}

export const withdrawProjectAction = async (
  projectId: number
): Promise<ActionResult> => {
  const validatedId = z.number().int().positive().safeParse(projectId)

  if (!validatedId.success) {
    return { success: false, error: "Invalid project." }
  }

  const project = await getOwnedProject(validatedId.data)

  if (!project) {
    return { success: false, error: "Project not found." }
  }

  if (project.status === "approved") {
    return { success: false, error: "Approved projects can't be withdrawn." }
  }

  try {
    await db.delete(projects).where(eq(projects.id, project.id))
    refresh()
    return { success: true }
  } catch (error) {
    console.error(error)
    return { success: false, error: "Failed to withdraw the project." }
  }
}

export const resubmitProjectAction = async (
  projectId: number
): Promise<ActionResult> => {
  const validatedId = z.number().int().positive().safeParse(projectId)

  if (!validatedId.success) {
    return { success: false, error: "Invalid project." }
  }

  const project = await getOwnedProject(validatedId.data)

  if (!project) {
    return { success: false, error: "Project not found." }
  }

  if (project.status !== "rejected") {
    return { success: false, error: "Only rejected projects can be resubmitted." }
  }

  try {
    await db
      .update(projects)
      .set({ status: "pending", approvedAt: null })
      .where(eq(projects.id, project.id))

    refresh()
    return { success: true }
  } catch (error) {
    console.error(error)
    return { success: false, error: "Failed to resubmit the project." }
  }
}
