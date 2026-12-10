import Header from "../organisms/header"
import Footer from "../organisms/footer"
import ModerationSection from "../organisms/moderation-section"
import type { ModerationProject } from "@/lib/projects/project-select"

interface AdminPageProps {
  pendingProjects: ModerationProject[]
}

export default function AdminPage({ pendingProjects }: AdminPageProps) {
  return (
    <>
      <Header />
      <ModerationSection projects={pendingProjects} />
      <Footer />
    </>
  )
}
