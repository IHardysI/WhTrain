"use client"

import type { Message } from "@/shared/types/message"
import { Card } from "@/components/ui/card"
import { BadgeCategory } from "@/shared/ui/badge-category"
import { cn } from "@/lib/utils"
import { formatCompactDate } from "@/shared/lib/date-utils"

interface MessageListItemProps {
  message: Message
  isActive?: boolean
  onClick?: () => void
}

export function MessageListItem({ message, isActive, onClick }: MessageListItemProps) {
  return (
    <Card
      className={cn(
        "p-4 cursor-pointer transition-all hover:bg-accent/5 border relative",
        isActive && "bg-accent/10 border-accent",
      )}
      onClick={onClick}
    >
      {message.isRead && (
        <div className="absolute left-0 top-0 bottom-0 w-1 bg-primary rounded-l-md" />
      )}
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-sm truncate text-foreground">{message.sender}</h3>
          <p className="text-xs text-muted-foreground mt-0.5 truncate">{message.senderEmail}</p>
          <p className="text-xs text-muted-foreground mt-0.5">{formatCompactDate(message.timestamp)}</p>
        </div>
        <BadgeCategory category={message.category} />
      </div>
      <p className="text-sm font-medium text-foreground mb-1 line-clamp-1">{message.subject}</p>
      <p className="text-sm text-muted-foreground line-clamp-2">{message.preview}</p>
    </Card>
  )
}
