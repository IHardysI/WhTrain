"use client"

import { useState, useEffect } from "react"
import { api } from "@/shared/lib/api"
import { Sparkles, CheckCircle2, Mail, Edit2, Send, X } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "sonner"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import type { DynamicAction } from "@/shared/types/message"

interface AiSuggestionsProps {
  messageId?: string
}

export function AiSuggestions({ messageId }: AiSuggestionsProps) {
  const [suggestedAction, setSuggestedAction] = useState<DynamicAction | null>(null)
  const [emailReply, setEmailReply] = useState<string | null>(null)
  const [editedReply, setEditedReply] = useState<string>("")
  const [isEditing, setIsEditing] = useState(false)
  const [loading, setLoading] = useState(false)
  const [email, setEmail] = useState<any>(null)
  const [showConfirmDialog, setShowConfirmDialog] = useState(false)
  const [executing, setExecuting] = useState(false)
  const [sending, setSending] = useState(false)

  useEffect(() => {
    const fetchEmailAndAnalyze = async () => {
      if (!messageId) {
        setSuggestedAction(null)
        setEmailReply(null)
        setEditedReply("")
        setIsEditing(false)
        return
      }

      try {
        setLoading(true)
        const emailResponse = await api.gmail.emails({ id: messageId }).get()
        if (emailResponse.data) {
          setEmail(emailResponse.data)
          
          const analysisResponse = await api.ai.analyze.post({
            emailId: messageId,
            subject: emailResponse.data.subject,
            content: emailResponse.data.content,
            sender: emailResponse.data.sender
          })

          if (analysisResponse.data) {
            setSuggestedAction(analysisResponse.data.suggestedAction || null)
            const reply = analysisResponse.data.emailReply || null
            setEmailReply(reply)
            setEditedReply(reply || "")
            setIsEditing(false)
          }
        }
      } catch (error) {
        console.error('Failed to analyze email:', error)
        toast.error('Failed to analyze email', {
          description: 'Please try again later'
        })
      } finally {
        setLoading(false)
      }
    }

    fetchEmailAndAnalyze()
  }, [messageId])

  const handleApproveAction = async () => {
    if (!suggestedAction || !email) return

    try {
      setExecuting(true)

      const executeResponse = await api.context['execute-action'].post({
        actionType: suggestedAction.actionType,
        parameters: suggestedAction.parameters,
        description: suggestedAction.description,
        databaseChange: suggestedAction.databaseChange
      })

      if (executeResponse.data?.success) {
        toast.success('Action executed successfully', {
          description: suggestedAction.description
        })
        setShowConfirmDialog(false)
        
        const analysisResponse = await api.ai.analyze.post({
          emailId: messageId || '',
          subject: email.subject,
          content: email.content,
          sender: email.sender
        })
        if (analysisResponse.data) {
          setSuggestedAction(analysisResponse.data.suggestedAction || null)
          const reply = analysisResponse.data.emailReply || null
          setEmailReply(reply)
          setEditedReply(reply || "")
        }
      } else {
        toast.error('Failed to execute action', {
          description: 'Please try again'
        })
      }
    } catch (error) {
      console.error('Failed to execute action:', error)
      toast.error('Failed to execute action', {
        description: 'An error occurred while executing the action'
      })
    } finally {
      setExecuting(false)
    }
  }

  const handleSendEmail = async () => {
    if (!email || !editedReply.trim()) return

    try {
      setSending(true)
      await api.gmail.send.post({
        to: email.senderEmail,
        subject: `Re: ${email.subject}`,
        content: editedReply.trim(),
        inReplyTo: messageId
      })
      toast.success('Email sent successfully', {
        description: `Reply sent to ${email.senderEmail}`
      })
      setIsEditing(false)
    } catch (error) {
      console.error('Failed to send email:', error)
      toast.error('Failed to send email', {
        description: 'Please check your connection and try again'
      })
    } finally {
      setSending(false)
    }
  }

  const handleEdit = () => {
    setIsEditing(true)
  }

  const handleCancelEdit = () => {
    setEditedReply(emailReply || "")
    setIsEditing(false)
  }

  const hasAction = suggestedAction !== null
  const hasReply = emailReply !== null && emailReply.trim() !== ""

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="p-4 border-b border-border flex-shrink-0">
        <div className="flex items-center gap-2 mb-2">
          <Sparkles className="w-5 h-5 text-primary" />
          <h2 className="text-lg font-semibold text-foreground">AI-Suggested Actions</h2>
        </div>
        <Badge variant="outline" className="bg-primary/10 text-primary border-primary/30">
          Recommended steps
        </Badge>
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-4 min-h-0">
        {loading ? (
          <div className="text-center text-muted-foreground py-8">Analyzing email...</div>
        ) : !hasAction && !hasReply ? (
          <div className="text-center text-muted-foreground py-8">
            {messageId ? 'No action or reply needed' : 'Select a message to see AI suggestions'}
          </div>
        ) : (
          <>
            {hasAction && (
              <Card className="p-6 space-y-4">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-primary mt-0.5" />
                  <div className="flex-1">
                    <h3 className="font-semibold text-foreground mb-2">Suggested Action</h3>
                    <p className="text-sm text-foreground mb-3">{suggestedAction.description}</p>
                    <div className="bg-accent/20 p-3 rounded-md mb-4">
                      <p className="text-xs font-medium text-muted-foreground mb-1">Database Change:</p>
                      <p className="text-sm text-foreground">{suggestedAction.databaseChange}</p>
                    </div>
                    <Button
                      onClick={() => setShowConfirmDialog(true)}
                      className="w-full"
                      disabled={executing}
                    >
                      {executing ? 'Executing...' : 'Approve Action'}
                    </Button>
                  </div>
                </div>
              </Card>
            )}

            {hasReply && (
              <Card className="p-6">
                <div className="flex items-start gap-3">
                  <Mail className="w-5 h-5 text-primary mt-0.5" />
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-semibold text-foreground">Generated Email Reply</h3>
                      {!isEditing && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={handleEdit}
                          className="h-8"
                        >
                          <Edit2 className="w-4 h-4 mr-1" />
                          Edit
                        </Button>
                      )}
                    </div>
                    {isEditing ? (
                      <div className="space-y-3">
                        <Textarea
                          value={editedReply}
                          onChange={(e) => setEditedReply(e.target.value)}
                          className="min-h-[200px] text-sm"
                          placeholder="Edit email reply..."
                        />
                        <div className="flex gap-2">
                          <Button
                            onClick={handleSendEmail}
                            disabled={sending || !editedReply.trim()}
                            className="flex-1"
                          >
                            <Send className="w-4 h-4 mr-2" />
                            {sending ? 'Sending...' : 'Send Email'}
                          </Button>
                          <Button
                            variant="outline"
                            onClick={handleCancelEdit}
                            disabled={sending}
                          >
                            <X className="w-4 h-4 mr-2" />
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="bg-accent/5 p-4 rounded-md border border-border mb-3">
                          <p className="text-sm text-foreground whitespace-pre-wrap">{editedReply}</p>
                        </div>
                        <Button
                          onClick={handleSendEmail}
                          disabled={sending}
                          className="w-full"
                        >
                          <Send className="w-4 h-4 mr-2" />
                          {sending ? 'Sending...' : 'Send Email'}
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </Card>
            )}
          </>
        )}
      </div>

      {hasAction && (
        <AlertDialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Confirm Action</AlertDialogTitle>
              <AlertDialogDescription className="space-y-2">
                <p>Are you sure you want to execute this action?</p>
                <div className="bg-accent/20 p-3 rounded-md mt-3">
                  <p className="text-sm font-medium mb-1">{suggestedAction?.description}</p>
                  <p className="text-xs text-muted-foreground">{suggestedAction?.databaseChange}</p>
                </div>
                <p className="text-xs text-muted-foreground mt-3">
                  Note: This will only update the database. You can send the email reply separately.
                </p>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleApproveAction} disabled={executing}>
                {executing ? 'Executing...' : 'Approve & Execute'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  )
}
