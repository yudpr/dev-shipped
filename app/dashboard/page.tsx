import { Suspense } from "react"
import { auth } from "@clerk/nextjs/server"
import { redirect } from "next/navigation"

import DashboardPage from "@/components/pages/dashboard-page"
import SkeletonLoading from "@/components/atoms/skeleton-loading"
import { isAdminUserId } from "@/lib/auth/admin"
import { getAdminOrganizations } from "@/lib/auth/orgs"
import {
  getProjectsByStatus,
  getUserProjects,
  type ModerationProject
} from "@/lib/projects/project-select"

export const metadata = {
  title: "Dashboard - devShipped"
}

type DashboardSearchParams = Promise<{ tab?: string }>

export default function Dashboard({ searchParams }: { searchParams: DashboardSearchParams }) {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <DashboardContent searchParams={searchParams} />
    </Suspense>
  )
}

async function DashboardContent({ searchParams }: { searchParams: DashboardSearchParams }) {
  const { userId, orgId } = await auth()

  if (!userId) {
    redirect("/")
  }

  const platformAdmin = isAdminUserId(userId)
  const adminOrganizations = platformAdmin ? [] : await getAdminOrganizations(userId)
  const canReview = platformAdmin || adminOrganizations.length > 0

  const params = await searchParams
  const tab = canReview && params.tab === "review" ? "review" : "my"

  let pendingPromise: Promise<ModerationProject[]> = Promise.resolve([])

  if (tab === "review") {
    pendingPromise = platformAdmin
      ? getProjectsByStatus("pending")
      : getProjectsByStatus("pending", adminOrganizations.map(org => org.id))
  }

  const [ projects, pendingProjects ] = await Promise.all([
    getUserProjects(userId, orgId ?? null),
    pendingPromise
  ])

  return (
    <DashboardPage
      projects={projects}
      pendingProjects={pendingProjects}
      tab={tab}
      canReview={canReview}
    />
  )
}

function DashboardLoading() {
  return (
    <section className="py-16">
      <div className="wrapper space-y-6">
        <SkeletonLoading className="h-10 w-56" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, index) => (
            <SkeletonLoading key={index} className="h-20 w-full rounded-xl" />
          ))}
        </div>
        <SkeletonLoading className="h-32 w-full rounded-xl" />
        <SkeletonLoading className="h-32 w-full rounded-xl" />
      </div>
    </section>
  )
}
