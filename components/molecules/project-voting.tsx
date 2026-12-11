"use client";

import { ComponentProps, useState, useTransition } from "react";
import ProjectVotingButton from "../atoms/project-voting-button";
import { Triangle } from "lucide-react";
import { cn } from "@/lib/utils";
import { projectVotingAction } from "@/lib/projects/project-actions";
import { toast } from "../ui/toast";
import { cva, VariantProps } from "class-variance-authority";

const projectVotingVariants = cva(
  "",
  {
    variants: {
      size: {
        default: "[&_svg]:size-4 [&>span]:text-base",
        lg: "[&_svg]:size-5 [&>span]:text-lg"
      }
    },
    defaultVariants: {
      size: "default"
    },
  }
)
interface ProjectVotingProps extends
  ComponentProps<"div"> {
    votes: number
    userVote: "up" | "down" | null
    projectId: number,
    size?: VariantProps<typeof projectVotingVariants>["size"]
  }

type IncomingVote = "up" | "down"

export default function ProjectVoting({
  votes,
  userVote,
  className,
  size,
  projectId
}: ProjectVotingProps) {
  /**
   * Keep the confirmed vote locally instead of relying only on props: list
   * views (Explore) hold their own copy of the projects and ignore refreshed
   * server props, so an optimistic value would revert as soon as the
   * transition ended. The action returns the authoritative count and vote.
   */
  const [ voteState, setVoteState ] = useState<{ votes: number; userVote: "up" | "down" | null }>({
    votes,
    userVote
  })
  const [ isPending, startTransition ] = useTransition()

  const votingHandler = (incomingVote: IncomingVote) => {
    const previous = voteState
    const undoing = previous.userVote === incomingVote
    const switching = previous.userVote !== null && !undoing
    const amount = undoing
      ? incomingVote === "up" ? -1 : 1
      : switching
        ? incomingVote === "up" ? 2 : -2
        : incomingVote === "up" ? 1 : -1

    setVoteState({
      votes: previous.votes + amount,
      userVote: undoing ? null : incomingVote
    })

    startTransition(async () => {
      try {
        const result = await projectVotingAction(projectId, incomingVote)

        if (!result.success) {
          setVoteState(previous)
          toast.add({
            type: "error",
            description: result.error
          })
          return
        }

        if (result.data?.voteCount !== undefined) {
          setVoteState({
            votes: result.data.voteCount,
            userVote: result.data.userVote ?? null
          })
        }
      } catch (error) {
        console.error(error)
        setVoteState(previous)
        toast.add({
          type: "error",
          description: "Network error. Please check your connection, then try again."
        })
      }
    })
  }

  return (
    <div className={cn(
        "flex flex-col w-fit items-center", 
        projectVotingVariants({ size }),
        className
    )}>
      <ProjectVotingButton
        aria-pressed={voteState.userVote === "up"}
        aria-label="Upvote"
        intent="up-vote"
        size={size}
        disabled={isPending}
        onClick={() => { votingHandler("up") }}
      >
        <Triangle className="size-4 fill-current stroke-0"/>
      </ProjectVotingButton>
      <span className="text-base font-semibold transition-colors text-foreground">{Math.max(0, voteState.votes)}</span>
      <ProjectVotingButton
        aria-pressed={voteState.userVote === "down"}
        aria-label="Downvote"
        intent="down-vote"
        size={size}
        disabled={isPending}
        onClick={() => { votingHandler("down") }}
        >
        <Triangle className="size-4 fill-current stroke-0 rotate-180"/>
      </ProjectVotingButton>
    </div>
  )
}
