"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ExternalLink, FolderOpen, Loader, RotateCcw, Trash2 } from "lucide-react"

import EmptyState from "../atoms/empty-state"
import { Badge } from "../ui/badge"
import { Button } from "../ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle
} from "../ui/card"
import { toast } from "../ui/toast"
import { resubmitProjectAction, withdrawProjectAction } from "@/lib/projects/dashboard-actions"
import type { DashboardProject } from "@/lib/projects/project-select"

const statusVariant = {
  pending: "secondary",
  approved: "default",
  rejected: "destructive"
} as const

export default function MyProjects({ projects }: { projects: DashboardProject[] }) {
  const [ items, setItems ] = useState(projects)
  const [ pending, setPending ] = useState<{ id: number; action: "withdraw" | "resubmit" } | null>(null)
  const [ confirmingId, setConfirmingId ] = useState<number | null>(null)
  const router = useRouter()

  const withdraw = async (project: DashboardProject) => {
    if (confirmingId !== project.id) {
      setConfirmingId(project.id)
      return
    }

    setConfirmingId(null)
    setPending({ id: project.id, action: "withdraw" })
    const result = await withdrawProjectAction(project.id)
    setPending(null)

    if (!result.success) {
      toast.add({ type: "error", description: result.error })
      return
    }

    setItems(prev => prev.filter(item => item.id !== project.id))
    toast.add({ type: "success", description: `${project.name} was withdrawn.` })
    router.refresh()
  }

  const resubmit = async (project: DashboardProject) => {
    setConfirmingId(null)
    setPending({ id: project.id, action: "resubmit" })
    const result = await resubmitProjectAction(project.id)
    setPending(null)

    if (!result.success) {
      toast.add({ type: "error", description: result.error })
      return
    }

    setItems(prev => prev.map(item =>
      item.id === project.id ? { ...item, status: "pending" } : item
    ))
    toast.add({ type: "success", description: `${project.name} is back in review.` })
    router.refresh()
  }

  if (!items.length) {
    return (
      <EmptyState
        emptyStateTitle="No projects yet"
        emptyStateDescription="Submit your first project and track its review status here."
        emptyStateIcon={FolderOpen}
      >
        <Link href="/submit">
          <Button>Submit a project</Button>
        </Link>
      </EmptyState>
    )
  }

  return (
    <div className="space-y-3">
      {items.map(project => {
        const isBusy = pending !== null
        const isConfirming = confirmingId === project.id
        const isWithdrawing = pending?.id === project.id && pending.action === "withdraw"
        const isResubmitting = pending?.id === project.id && pending.action === "resubmit"

        return (
          <Card key={project.id} size="sm">
            <CardHeader>
              <CardTitle className="flex flex-wrap items-baseline gap-2">
                {project.name}
                <code className="text-xs font-normal text-muted-foreground">/{project.slug}</code>
              </CardTitle>
              <CardDescription>{project.tagline}</CardDescription>
              <CardAction>
                <Badge variant={statusVariant[project.status]}>{project.status}</Badge>
              </CardAction>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span>{project.voteCount} {project.voteCount === 1 ? "vote" : "votes"}</span>
              <span aria-hidden>·</span>
              <span>{new Date(project.createdAt).toLocaleDateString()}</span>
              {project.tags?.map(tag => (
                <Badge key={tag} variant="outline">{tag}</Badge>
              ))}
            </CardContent>
            <CardFooter className="justify-end gap-2">
              {project.status === "approved" && (
                <Link href={`/projects/${project.slug}`}>
                  <Button variant="outline" size="sm">
                    <ExternalLink className="size-4" data-icon="inline-start" />
                    View
                  </Button>
                </Link>
              )}
              {project.status === "rejected" && (
                <Button
                  disabled={isBusy}
                  size="sm"
                  onClick={() => resubmit(project)}
                >
                  {isResubmitting
                    ? <Loader className="size-4 animate-spin" data-icon="inline-start" />
                    : <RotateCcw className="size-4" data-icon="inline-start" />}
                  Resubmit
                </Button>
              )}
              {(project.status === "pending" || project.status === "rejected") && (
                isConfirming ? (
                  <>
                    <Button
                      variant="destructive"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => withdraw(project)}
                    >
                      {isWithdrawing
                        ? <Loader className="size-4 animate-spin" data-icon="inline-start" />
                        : <Trash2 className="size-4" data-icon="inline-start" />}
                      Confirm withdraw
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setConfirmingId(null)}
                    >
                      Cancel
                    </Button>
                  </>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={isBusy}
                    onClick={() => withdraw(project)}
                  >
                    <Trash2 className="size-4" data-icon="inline-start" />
                    Withdraw
                  </Button>
                )
              )}
            </CardFooter>
          </Card>
        )
      })}
    </div>
  )
}
