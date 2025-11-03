import { format, isToday, isYesterday, parseISO, isValid } from 'date-fns'

/**
 * Parses a date string in various formats (ISO, RFC 2822, etc.)
 */
function parseDate(dateString: string): Date | null {
  try {
    // Try ISO format first
    const isoDate = parseISO(dateString)
    if (isValid(isoDate)) {
      return isoDate
    }
    
    // Try native Date parsing (handles RFC 2822)
    const nativeDate = new Date(dateString)
    if (isValid(nativeDate)) {
      return nativeDate
    }
    
    return null
  } catch {
    return null
  }
}

/**
 * Formats a date string to a compact, readable format
 * Examples:
 * - Just now / 5m ago / 2h ago (if today)
 * - Yesterday (if yesterday)
 * - Mon, Tue, etc. (if this week)
 * - Jan 15 (if this year)
 * - Dec 3, 2024 (if older)
 */
export function formatCompactDate(dateString: string | Date): string {
  try {
    let date: Date | null = null
    
    if (dateString instanceof Date) {
      date = dateString
    } else {
      date = parseDate(dateString)
    }
    
    if (!date) {
      return String(dateString)
    }
    
    const now = new Date()

    // If today, show relative time
    if (isToday(date)) {
      const diffInMinutes = Math.floor((now.getTime() - date.getTime()) / (1000 * 60))
      
      if (diffInMinutes < 1) {
        return 'just now'
      } else if (diffInMinutes < 60) {
        return `${diffInMinutes}m ago`
      } else {
        const diffInHours = Math.floor(diffInMinutes / 60)
        return `${diffInHours}h ago`
      }
    }

    // If yesterday, show "Yesterday"
    if (isYesterday(date)) {
      return 'Yesterday'
    }

    // If this year, show day and month
    const daysDiff = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24))
    
    if (daysDiff < 7) {
      // This week - show day name
      return format(date, 'EEE')
    } else if (date.getFullYear() === now.getFullYear()) {
      // This year - show month and day
      return format(date, 'MMM d')
    } else {
      // Older - show month, day, and year
      return format(date, 'MMM d, yyyy')
    }
  } catch (error) {
    // Fallback if date parsing fails
    return dateString
  }
}

/**
 * Formats a date string to a compact format with time
 * Examples: "Jan 15, 2:30 PM" or "Today, 2:30 PM"
 */
export function formatCompactDateTime(dateString: string | Date): string {
  try {
    let date: Date | null = null
    
    if (dateString instanceof Date) {
      date = dateString
    } else {
      date = parseDate(dateString)
    }
    
    if (!date) {
      return String(dateString)
    }
    
    const timeStr = format(date, 'h:mm a')

    if (isToday(date)) {
      return `Today, ${timeStr}`
    } else if (isYesterday(date)) {
      return `Yesterday, ${timeStr}`
    } else if (date.getFullYear() === new Date().getFullYear()) {
      return `${format(date, 'MMM d')}, ${timeStr}`
    } else {
      return `${format(date, 'MMM d, yyyy')}, ${timeStr}`
    }
  } catch (error) {
    return dateString
  }
}

