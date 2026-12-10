import { Suspense } from "react"
import { auth } from "@clerk/nextjs/server"
import { redirect } from "next/navigation"

import AdminPage from "@/components/pages/admin-page"
import SkeletonLoading from "@/components/atoms/skeleton-loading"
import { isAdminUserId } from "@/lib/auth/admin"
import { getProjectsByStatus } from "@/lib/projects/project-select"

export const metadata = {
  title: "Moderation - devShipped"
}

export default function Admin() {
  return (
    <Suspense fallback={<AdminLoading />}>
      <AdminContent />
    </Suspense>
  )
}

async function AdminContent() {
  const { userId } = await auth()

  // The allowlist is checked before any project data is read.
  if (!isAdminUserId(userId)) {
    redirect("/")
  }

  const pendingProjects = await getProjectsByStatus("pending")

  return <AdminPage pendingProjects={pendingProjects} />
}

function AdminLoading() {
  return (
    <section className="py-16">
      <div className="wrapper space-y-6">
        <SkeletonLoading className="h-10 w-56" />
        <SkeletonLoading className="h-28 w-full rounded-xl" />
        <SkeletonLoading className="h-28 w-full rounded-xl" />
        <SkeletonLoading className="h-28 w-full rounded-xl" />
      </div>
    </section>
  )
}
