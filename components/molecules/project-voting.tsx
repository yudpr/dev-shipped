"use client";

import { ComponentProps, startTransition, useRef, useState } from "react";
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
   * Keep the confirmed vote locally. Explore keeps its own copy of the
   * project list and ignores refreshed server props, so relying on props
   * alone made the optimistic value snap back to the stale count as soon as
   * the request finished.
   */
  const [ voteState, setVoteState ] = useState<{ votes: number; userVote: "up" | "down" | null }>({
    votes,
    userVote
  })
  const requestId = useRef(0)

  const votingHandler = (incomingVote: IncomingVote) => {
    const id = ++requestId.current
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

        // A newer click has superseded this response.
        if (id !== requestId.current) return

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
        if (id !== requestId.current) return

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
        intent="up-vote"
        size={size}
        onClick={() => { votingHandler("up") }}
      >
        <Triangle className="size-4 fill-current stroke-0"/>
      </ProjectVotingButton>
      <span className="text-base font-semibold transition-colors text-foreground">{voteState.votes}</span>
      <ProjectVotingButton 
        aria-pressed={voteState.userVote === "down"}
        intent="down-vote"
        size={size}
        onClick={() => { votingHandler("down") }}
        >
        <Triangle className="size-4 fill-current stroke-0 rotate-180"/>
      </ProjectVotingButton>
    </div>
  )
}
