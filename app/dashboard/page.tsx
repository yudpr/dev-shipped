import { Suspense } from "react"
import { auth } from "@clerk/nextjs/server"
import { redirect } from "next/navigation"

import DashboardPage from "@/components/pages/dashboard-page"
import SkeletonLoading from "@/components/atoms/skeleton-loading"
import { getUserProjects } from "@/lib/projects/project-select"

export const metadata = {
  title: "Dashboard - devShipped"
}

export default function Dashboard() {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <DashboardContent />
    </Suspense>
  )
}

async function DashboardContent() {
  const { userId, orgId } = await auth()

  if (!userId) {
    redirect("/")
  }

  const projects = await getUserProjects(userId, orgId ?? null)

  return <DashboardPage projects={projects} />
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
