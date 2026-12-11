import CustomButton from "../atoms/custom-button";
import { LayoutDashboard, Rocket } from "lucide-react";
import {
  Show,
  SignInButton,
  SignUpButton,
} from "@clerk/nextjs";
import { Suspense } from "react";
import SkeletonLoading from "../atoms/skeleton-loading";
import ClerkUserButton from "../atoms/clerk-user-button";

function LoadingAuthActions() {
  return (
    <>
      <SkeletonLoading className="h-8 w-33.25"/>
      <SkeletonLoading className="size-7 rounded-full"/>
    </>
  )
}

export default function AuthActions() {
  return (
    <div className="flex items-center gap-2 sm:gap-3">
      <Suspense fallback={<LoadingAuthActions />}>
        <Show when="signed-in">
          <CustomButton
            href="/dashboard"
            asLink
            variant="ghost"
            size="sm"
            aria-label="Dashboard"
            className="gap-1.5"
          >
            <LayoutDashboard data-icon="inline-start"/>
            <span className="hidden sm:inline">Dashboard</span>
          </CustomButton>
          <CustomButton href="/submit" asLink>
            <Rocket data-icon="inline-start"/>
            Submit Project
          </CustomButton>
          <ClerkUserButton />
        </Show>
        <Show when="signed-out">
          <SignInButton>
            <CustomButton 
              variant="link" 
              intent="link"
            >
                Sign In
            </CustomButton>
          </SignInButton>
          <SignUpButton>
            <CustomButton>Sign Up</CustomButton>
          </SignUpButton>
        </Show>
      </Suspense>
    </div>
  )
}