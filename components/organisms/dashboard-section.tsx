import { CheckCircle2, Clock, FolderOpen, LayoutDashboard, XCircle } from "lucide-react"

import SectionHeader from "../molecules/section-header"
import DashboardStatCard from "../molecules/dashboard-stat-card"
import MyProjects from "./my-projects"
import type { DashboardProject } from "@/lib/projects/project-select"

export default function DashboardSection({ projects }: { projects: DashboardProject[] }) {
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

        <MyProjects projects={projects} />
      </div>
    </section>
  )
}
