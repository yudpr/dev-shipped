"use client";

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth, useOrganizationList } from '@clerk/nextjs';
import EmptyState from '../atoms/empty-state';
import { FaceSlightlyFrowning } from 'lucide-react';
import { Button } from '../ui/button';

export default function SyncWorkspacePage() {
    /**
   * Handles if orgId exists.
   */
  const { orgId } = useAuth();
  const { isLoaded, setActive, userMemberships } = useOrganizationList({
    userMemberships: { infinite: true },
  });
  const router = useRouter();
  const searchParams = useSearchParams()
  const newOrgId = searchParams.get("orgId")
  const [errorState, setErrorState] = useState(false);

  useEffect(() => {
    /**
     *  Wait until Clerk's security state is fully ready
     * */
    if (!isLoaded) return;

    /**
     * Continue if orgId exists, otherwise activate the target org.
     */
    if (orgId) {
      router.replace('/')
      return
    }

    /**
     * The org id arrives in the URL from the submission action. Clerk's
     * client-side membership list can lag behind a server-created org, so the
     * URL id must be tried even when `userMemberships.data` is still empty.
     */
    const orgToActivate = newOrgId || userMemberships.data?.[0]?.organization.id

    if (!orgToActivate) {
      // Clerk is loaded but no memberships exist yet; give it a moment.
      const timeout = setTimeout(() => setErrorState(true), 5000)
      return () => clearTimeout(timeout)
    }

    let cancelled = false

    const activateWorkspace = async () => {
      setErrorState(false)

      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          await setActive({ organization: orgToActivate })
          if (!cancelled) router.replace('/')
          return
        } catch (error) {
          console.error(`Failed to activate workspace (attempt ${attempt}):`, error)

          if (attempt === 3) {
            if (!cancelled) setErrorState(true)
            return
          }

          await new Promise(resolve => setTimeout(resolve, 1000))
        }
      }
    }

    activateWorkspace()

    return () => {
      cancelled = true
    }
  }, [isLoaded, orgId, userMemberships.data, setActive, router, newOrgId]);

  if (errorState) {
    return (
      <EmptyState
        emptyStateDescription='We are taking longer than usual to sync your workspace records.'
        emptyStateTitle='Workspace Setup Delayed'
        emptyStateIcon={FaceSlightlyFrowning}
      >
        <Button
          variant="outline"
          onClick={() => window.location.reload()}
        >
          Reload page
        </Button>
      </EmptyState>
    )
  }

  return (
    <EmptyState
      mediaSpinner
      emptyStateDescription='Preparing your project home, please hang tight.'
      emptyStateTitle='Configuring your workspace...'
    />
  );
}
