import type { LucideIcon } from "lucide-react"

import { Card, CardContent } from "../ui/card"

interface DashboardStatCardProps {
  label: string
  value: number
  icon: LucideIcon
}

export default function DashboardStatCard({ label, value, icon: Icon }: DashboardStatCardProps) {
  return (
    <Card size="sm">
      <CardContent className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {label}
          </p>
          <p className="text-2xl font-bold">{value}</p>
        </div>
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Icon className="size-4" />
        </div>
      </CardContent>
    </Card>
  )
}
