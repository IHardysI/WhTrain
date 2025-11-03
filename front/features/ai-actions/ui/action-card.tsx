"use client"

import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import type { SuggestedAction } from "@/shared/types/message"
import { CheckCircle2, Send, FileText, ArrowRight } from "lucide-react"
import { cn } from "@/lib/utils"

interface ActionCardProps {
  action: SuggestedAction
  onExecute?: () => void
}

export function ActionCard({ action, onExecute }: ActionCardProps) {
  const icons = {
    update: CheckCircle2,
    send: Send,
    note: FileText,
  }

  const Icon = icons[action.type]

  const priorityColors = {
    high: "text-destructive",
    medium: "text-accent",
    low: "text-muted-foreground",
  }

  return (
    <Card className="p-4 hover:bg-accent/5 transition-colors">
      <div className="flex items-start gap-3">
        <div className={cn("w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 bg-primary/10")}>
          <Icon className="w-5 h-5 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2 mb-1">
            <h4 className="font-semibold text-foreground">{action.title}</h4>
            <span className={cn("text-xs font-medium uppercase tracking-wide", priorityColors[action.priority])}>
              {action.priority}
            </span>
          </div>
          <p className="text-sm text-muted-foreground leading-relaxed mb-3">{action.description}</p>
          <Button size="sm" className="w-full group" onClick={onExecute}>
            Execute Action
            <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform" />
          </Button>
        </div>
      </div>
    </Card>
  )
}
