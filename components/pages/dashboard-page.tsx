import Header from "../organisms/header"
import Footer from "../organisms/footer"
import DashboardSection from "../organisms/dashboard-section"
import type { DashboardProject, ModerationProject } from "@/lib/projects/project-select"

interface DashboardPageProps {
  projects: DashboardProject[]
  pendingProjects: ModerationProject[]
  tab: "my" | "review"
  canReview: boolean
}

export default function DashboardPage({ projects, pendingProjects, tab, canReview }: DashboardPageProps) {
  return (
    <>
      <Header />
      <DashboardSection
        projects={projects}
        pendingProjects={pendingProjects}
        tab={tab}
        canReview={canReview}
      />
      <Footer />
    </>
  )
}
