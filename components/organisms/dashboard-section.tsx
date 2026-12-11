import { CheckCircle2, Clock, FolderOpen, LayoutDashboard, XCircle } from "lucide-react"
import Link from "next/link"

import SectionHeader from "../molecules/section-header"
import DashboardStatCard from "../molecules/dashboard-stat-card"
import ModerationQueue from "./moderation-queue"
import MyProjects from "./my-projects"
import { Badge } from "../ui/badge"
import { buttonVariants } from "../ui/button"
import type { DashboardProject, ModerationProject } from "@/lib/projects/project-select"

interface DashboardSectionProps {
  projects: DashboardProject[]
  pendingProjects: ModerationProject[]
  tab: "my" | "review"
  canReview: boolean
}

export default function DashboardSection({
  projects,
  pendingProjects,
  tab,
  canReview
}: DashboardSectionProps) {
  const counts = projects.reduce(
    (acc, project) => {
      acc[project.status] += 1
      return acc
    },
    { pending: 0, approved: 0, rejected: 0 }
  )

  return (
    <section className="py-16">
      <div className="wrapper space-y-8">
        <SectionHeader
          icon={LayoutDashboard}
          title="Dashboard"
          description="Track your submissions and their review status."
        />

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <DashboardStatCard label="Total" value={projects.length} icon={FolderOpen} />
          <DashboardStatCard label="In review" value={counts.pending} icon={Clock} />
          <DashboardStatCard label="Live" value={counts.approved} icon={CheckCircle2} />
          <DashboardStatCard label="Rejected" value={counts.rejected} icon={XCircle} />
        </div>

        <nav className="flex flex-wrap items-center gap-2" aria-label="Dashboard sections">
          <Link
            href="/dashboard"
            className={buttonVariants({ variant: tab === "my" ? "default" : "outline", size: "sm" })}
          >
            My projects
          </Link>
          {canReview && (
            <Link
              href="/dashboard?tab=review"
              className={buttonVariants({ variant: tab === "review" ? "default" : "outline", size: "sm" })}
            >
              Review queue
              {pendingProjects.length > 0 && (
                <Badge variant="secondary">{pendingProjects.length}</Badge>
              )}
            </Link>
          )}
        </nav>

        {tab === "review" && canReview
          ? <ModerationQueue projects={pendingProjects} />
          : <MyProjects projects={projects} />}
      </div>
    </section>
  )
}

