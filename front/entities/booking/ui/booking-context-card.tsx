import { Card } from "@/components/ui/card"
import type { BookingContext } from "@/shared/types/message"
import { Calendar, Clock, User, AlertTriangle } from "lucide-react"
import { formatCompactDate } from "@/shared/lib/date-utils"

interface BookingContextCardProps {
  bookings: BookingContext
}

export function BookingContextCard({ bookings }: BookingContextCardProps) {
  return (
    <Card className="p-6">
      <div className="flex items-center gap-2 mb-4">
        <Calendar className="w-5 h-5 text-primary" />
        <h3 className="font-semibold text-foreground">Booking Context</h3>
        {bookings.overlapping && (
          <AlertTriangle className="w-4 h-4 text-yellow-500" />
        )}
      </div>

      <div className="space-y-4">
        {bookings.overlapping && (
          <div className="p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-md">
            <p className="text-sm font-medium text-yellow-700 dark:text-yellow-400">
              ⚠️ Overlapping reservations detected
            </p>
          </div>
        )}

        <div className="space-y-3">
          {bookings.reservations.map((booking, index) => (
            <div
              key={index}
              className={`p-4 rounded-md border ${
                booking.preferred
                  ? 'bg-primary/5 border-primary/20'
                  : 'bg-accent/5 border-border'
              }`}
            >
              <div className="flex items-start justify-between mb-2">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-muted-foreground" />
                  <span className="font-medium text-foreground">
                    {formatCompactDate(String(booking.date))}
                  </span>
                </div>
                {booking.preferred && (
                  <span className="text-xs px-2 py-1 bg-primary/20 text-primary rounded">
                    Preferred
                  </span>
                )}
              </div>
              <div className="flex items-center gap-4 mt-2 text-sm">
                <div className="flex items-center gap-1">
                  <Clock className="w-3 h-3 text-muted-foreground" />
                  <span className="text-foreground">{booking.time}</span>
                </div>
                <div className="flex items-center gap-1">
                  <User className="w-3 h-3 text-muted-foreground" />
                  <span className="text-foreground">{booking.staff}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Service: </span>
                  <span className="text-foreground">{booking.service}</span>
                </div>
              </div>
              <div className="mt-2">
                <span className="text-xs text-muted-foreground">Booking ID: </span>
                <span className="text-xs font-mono text-foreground">{booking.bookingId}</span>
              </div>
              <div className="mt-2">
                <span className={`text-xs px-2 py-1 rounded ${
                  booking.status === 'confirmed'
                    ? 'bg-green-500/20 text-green-700 dark:text-green-400'
                    : booking.status === 'cancelled'
                    ? 'bg-red-500/20 text-red-700 dark:text-red-400'
                    : 'bg-gray-500/20 text-gray-700 dark:text-gray-400'
                }`}>
                  {booking.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </Card>
  )
}

