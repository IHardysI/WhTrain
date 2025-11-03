"use client"

import { useState, useEffect } from "react"
import { MessageDetail } from "@/entities/message/ui/message-detail"
import { OrderContextCard } from "@/entities/order/ui/order-context-card"
import { ProductContextCard } from "@/entities/product/ui/product-context-card"
import { BookingContextCard } from "@/entities/booking/ui/booking-context-card"
import { api } from "@/shared/lib/api"
import { Database } from "lucide-react"
import { toast } from "sonner"
import type { OrderContext, ProductContext, BookingContext } from "@/shared/types/message"

interface MessageViewerProps {
  messageId: string
}

export function MessageViewer({ messageId }: MessageViewerProps) {
  const [email, setEmail] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [orderContext, setOrderContext] = useState<OrderContext | null>(null)
  const [productContext, setProductContext] = useState<ProductContext | null>(null)
  const [bookingContext, setBookingContext] = useState<BookingContext | null>(null)
  const [analysisData, setAnalysisData] = useState<any>(null)

  useEffect(() => {
    const fetchEmailAndContext = async () => {
      if (!messageId) return
      
      try {
        setLoading(true)
        const response = await api.gmail.emails({ id: messageId }).get()
        if (response.data) {
          setEmail(response.data)
          
          // Analyze email to get database findings
          try {
            const analysisResponse = await api.ai.analyze.post({
              emailId: messageId,
              subject: response.data.subject,
              content: response.data.content,
              sender: response.data.sender
            })

            if (analysisResponse.data) {
              setAnalysisData(analysisResponse.data)
              
              // Fetch context based on database findings
              const findings = analysisResponse.data.databaseFindings || {}
              
              if (findings.order) {
                setOrderContext(findings.order)
              }
              
              if (findings.product) {
                setProductContext(findings.product)
              }
              
              if (findings.bookings) {
                setBookingContext(findings.bookings)
              }
            }
          } catch (error) {
            console.error('Failed to analyze email:', error)
            toast.error('Failed to analyze email', {
              description: 'Could not fetch database context'
            })
          }
        }
      } catch (error) {
        console.error('Failed to fetch email:', error)
        toast.error('Failed to load email', {
          description: 'Please try again'
        })
      } finally {
        setLoading(false)
      }
    }

    fetchEmailAndContext()
  }, [messageId])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full text-muted-foreground">
        Loading email...
      </div>
    )
  }

  if (!email) {
    return (
      <div className="flex items-center justify-center h-full text-muted-foreground">
        Select a message to view
      </div>
    )
  }

  const hasContext = orderContext || productContext || bookingContext

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="p-4 border-b border-border flex-shrink-0">
        <h2 className="text-lg font-semibold text-foreground">Conversation</h2>
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-4 min-h-0">
        <MessageDetail
          sender={email.sender}
          senderEmail={email.senderEmail}
          subject={email.subject}
          content={email.content}
          contentType={email.contentType}
          htmlContent={email.htmlContent}
          timestamp={email.timestamp}
          category={email.category}
        />

        {hasContext && (
          <div className="pt-2">
            <div className="flex items-center gap-2 mb-4">
              <Database className="w-5 h-5 text-primary" />
              <h3 className="font-semibold text-foreground">Context Data from Systems</h3>
            </div>
            <div className="space-y-4">
              {orderContext && <OrderContextCard order={orderContext} />}
              {productContext && <ProductContextCard product={productContext} />}
              {bookingContext && <BookingContextCard bookings={bookingContext} />}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
