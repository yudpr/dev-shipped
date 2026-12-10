import { ShieldCheck } from "lucide-react"
import SectionHeader from "../molecules/section-header"
import ModerationQueue from "./moderation-queue"
import type { ModerationProject } from "@/lib/projects/project-select"

interface ModerationSectionProps {
  projects: ModerationProject[]
}

export default function ModerationSection({ projects }: ModerationSectionProps) {
  return (
    <section className="py-16">
      <div className="wrapper space-y-8">
        <SectionHeader
          title="Moderation"
          description="Review pending submissions before they go live in Explore."
          icon={ShieldCheck}
        />
        <ModerationQueue projects={projects} />
      </div>
    </section>
  )
}
