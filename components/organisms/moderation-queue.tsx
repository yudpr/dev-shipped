"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Check, CheckCircle, Loader, X } from "lucide-react"

import { Badge } from "../ui/badge"
import { Button } from "../ui/button"
import EmptyState from "../atoms/empty-state"
import { toast } from "../ui/toast"
import { setProjectStatusAction } from "@/lib/projects/project-actions"
import type { ModerationProject } from "@/lib/projects/project-select"

export default function ModerationQueue({ projects }: { projects: ModerationProject[] }) {
  const [ items, setItems ] = useState(projects)
  const [ pending, setPending ] = useState<{ id: number; status: "approved" | "rejected" } | null>(null)
  const router = useRouter()

  const review = async (project: ModerationProject, status: "approved" | "rejected") => {
    setPending({ id: project.id, status })

    const result = await setProjectStatusAction(project.id, status)

    setPending(null)

    if (!result.success) {
      toast.add({ type: "error", description: result.error })
      return
    }

    setItems(prev => prev.filter(item => item.id !== project.id))
    toast.add({
      type: "success",
      description: status === "approved"
        ? `${project.name} is now live in Explore.`
        : `${project.name} was rejected.`
    })
    router.refresh()
  }

  if (!items.length) {
    return (
      <EmptyState
        emptyStateTitle="Nothing to review"
        emptyStateDescription="New submissions will appear here for approval."
        emptyStateIcon={CheckCircle}
      />
    )
  }

  return (
    <div className="space-y-4">
      {items.map(project => {
        const isBusy = pending !== null
        const isRejecting = pending?.id === project.id && pending.status === "rejected"
        const isApproving = pending?.id === project.id && pending.status === "approved"

        return (
          <article
            key={project.id}
            className="flex flex-col gap-5 rounded-xl border bg-background/60 p-5 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-baseline gap-2">
                <h3 className="text-lg font-semibold">{project.name}</h3>
                <code className="text-xs text-muted-foreground">/{project.slug}</code>
              </div>
              <p className="text-sm text-muted-foreground">{project.tagline}</p>
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span>by {project.submittedBy ?? "anonymous"}</span>
                <span aria-hidden>·</span>
                <span>{new Date(project.createdAt).toLocaleDateString()}</span>
                {project.tags?.map(tag => (
                  <Badge key={tag} variant="secondary">{tag}</Badge>
                ))}
              </div>
            </div>
            <div className="flex shrink-0 gap-2">
              <Button
                variant="outline"
                disabled={isBusy}
                onClick={() => review(project, "rejected")}
              >
                {isRejecting
                  ? <Loader className="size-4 animate-spin" data-icon="inline-start"/>
                  : <X className="size-4" data-icon="inline-start"/>}
                Reject
              </Button>
              <Button
                disabled={isBusy}
                onClick={() => review(project, "approved")}
              >
                {isApproving
                  ? <Loader className="size-4 animate-spin" data-icon="inline-start"/>
                  : <Check className="size-4" data-icon="inline-start"/>}
                Approve
              </Button>
            </div>
          </article>
        )
      })}
    </div>
  )
}
