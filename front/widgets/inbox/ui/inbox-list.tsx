"use client"

import { useState, useEffect, useRef } from "react"
import { MessageListItem } from "@/entities/message/ui/message-list-item"
import { api } from "@/shared/lib/api"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Search, RefreshCw } from "lucide-react"
import { toast } from "sonner"
import type { Message } from "@/shared/types/message"

interface InboxListProps {
  onSelectMessage: (messageId: string) => void
  selectedMessageId?: string
}

export function InboxList({ onSelectMessage, selectedMessageId }: InboxListProps) {
  const [searchQuery, setSearchQuery] = useState("")
  const [messages, setMessages] = useState<Message[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const isInitialLoad = useRef(true)

  const fetchEmails = async (showLoading = false) => {
    try {
      if (showLoading || isInitialLoad.current) {
        setLoading(true)
      } else {
        setRefreshing(true)
      }

      const response = await api.gmail.emails.get()
      if (response.data && 'messages' in response.data) {
        setMessages(response.data.messages)
        setError(null)
        const wasInitialLoad = isInitialLoad.current
        isInitialLoad.current = false
        if (!showLoading && !wasInitialLoad) {
          toast.success('Emails refreshed', {
            description: `Loaded ${response.data.messages.length} messages`
          })
        }
      } else if ('error' in response && response.error) {
        const errorValue = response.error as any
        const errorMsg = typeof errorValue === 'string' 
          ? errorValue 
          : errorValue?.message || errorValue?.value?.message || JSON.stringify(errorValue)
        console.error('Failed to fetch emails:', errorMsg)
        
        if (errorMsg.includes('sign in') || errorMsg.includes('Unauthorized')) {
          setError('Please sign in to view emails')
          toast.error('Authentication required', {
            description: 'Please sign in to view emails'
          })
        } else if (errorMsg.includes('Gmail not connected')) {
          setError('Gmail not connected. Please connect your Gmail account first.')
          toast.error('Gmail not connected', {
            description: 'Please connect your Gmail account first'
          })
        } else {
          setError('Failed to load emails. Please try again.')
          toast.error('Failed to load emails', {
            description: 'Please try again'
          })
        }
        setMessages([])
      }
    } catch (error: any) {
      const errorMsg = error?.message || error?.toString() || JSON.stringify(error)
      console.error('Failed to fetch emails:', errorMsg)
      
      if (error?.status === 401 || errorMsg.includes('Unauthorized')) {
        setError('Please sign in to view emails')
        setMessages([])
        toast.error('Authentication required', {
          description: 'Please sign in to view emails'
        })
      } else if (error instanceof Error && error.message === 'Failed to fetch') {
        setError('Backend server is not running. Please start the backend server.')
        setMessages([])
        toast.error('Backend server unavailable', {
          description: 'Please start the backend server'
        })
      } else if (errorMsg.includes('Gmail not connected')) {
        setError('Gmail not connected. Please connect your Gmail account first.')
        setMessages([])
        toast.error('Gmail not connected', {
          description: 'Please connect your Gmail account first'
        })
      } else {
        setError('Failed to load emails. Please try again.')
        setMessages([])
        toast.error('Failed to load emails', {
          description: 'Please try again'
        })
      }
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    fetchEmails(true)
    
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchEmails(false)
      }
    }, 10000)
    
    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        fetchEmails(false)
      }
    }
    
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
  }, [])

  useEffect(() => {
    if (selectedMessageId) {
      setMessages(prevMessages => 
        prevMessages.map(msg => 
          msg.id === selectedMessageId ? { ...msg, isRead: true } : msg
        )
      )
      setTimeout(() => {
        fetchEmails(false)
      }, 1000)
    }
  }, [selectedMessageId])

  const filteredMessages = messages.filter((msg) => {
    if (!msg.isRealPerson) return false
    
    if (!searchQuery.trim()) return true
    
    const query = searchQuery.toLowerCase()
    return (
      msg.sender.toLowerCase().includes(query) ||
      msg.subject.toLowerCase().includes(query) ||
      msg.preview.toLowerCase().includes(query)
    )
  })

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="p-4 border-b border-border shrink-0">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-foreground">Incoming Messages</h2>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => fetchEmails(false)}
            disabled={refreshing || loading}
            className="h-8 w-8"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
          </Button>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Search messages..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value)
            }}
            className="pl-9"
          />
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-0">
        {loading ? (
          <div className="text-center text-muted-foreground py-8">Loading emails...</div>
        ) : error ? (
          <div className="text-center text-muted-foreground py-8">
            <p className="text-sm">{error}</p>
          </div>
        ) : filteredMessages.length === 0 && searchQuery.trim() ? (
          <div className="text-center text-muted-foreground py-8">
            <p className="text-sm">No messages found matching "{searchQuery}"</p>
          </div>
        ) : filteredMessages.length === 0 ? (
          <div className="text-center text-muted-foreground py-8">No messages found</div>
        ) : (
          filteredMessages.map((message) => (
            <MessageListItem
              key={message.id}
              message={message}
              isActive={selectedMessageId === message.id}
              onClick={() => onSelectMessage(message.id)}
            />
          ))
        )}
      </div>
    </div>
  )
}
