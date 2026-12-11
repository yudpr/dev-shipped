import Header from "../organisms/header"
import Footer from "../organisms/footer"
import DashboardSection from "../organisms/dashboard-section"
import type { DashboardProject } from "@/lib/projects/project-select"

interface DashboardPageProps {
  projects: DashboardProject[]
}

export default function DashboardPage({ projects }: DashboardPageProps) {
  return (
    <>
      <Header />
      <DashboardSection projects={projects} />
      <Footer />
    </>
  )
}
