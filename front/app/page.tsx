"use client"

import { useState, useEffect } from "react"
import { InboxList } from "@/widgets/inbox/ui/inbox-list"
import { MessageViewer } from "@/widgets/message-viewer/ui/message-viewer"
import { AiSuggestions } from "@/widgets/ai-suggestions/ui/ai-suggestions"
import { Mail, CheckCircle2, Circle, AlertCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { api, checkBackendConnection } from "@/shared/lib/api"

export default function Home() {
  const [selectedMessageId, setSelectedMessageId] = useState<string>("")
  const [gmailConnected, setGmailConnected] = useState(false)
  const [checking, setChecking] = useState(true)
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null)
  const [userEmail, setUserEmail] = useState<string | null>(null)

  useEffect(() => {
    const checkConnection = async () => {
      const isOnline = await checkBackendConnection()
      setBackendOnline(isOnline)
      
      if (!isOnline) {
        setChecking(false)
        return
      }

      try {
        const response = await api.gmail.status.get()
        if (response.data && 'connected' in response.data) {
          setGmailConnected(response.data.connected)
          setUserEmail(response.data.email || null)
        } else if (response.error) {
          console.warn('Gmail status check failed:', response.error)
        }
      } catch (error: any) {
        console.error('Failed to check Gmail status:', error)
      } finally {
        setChecking(false)
      }
    }

    checkConnection()
  }, [])

  const handleConnectGmail = async () => {
    if (backendOnline === false) {
      alert('Backend server is not running. Please start it with: cd back && bun run dev')
      return
    }

    try {
      const response = await api.gmail['auth-url'].get()
      if (response.data && 'url' in response.data) {
        window.location.href = response.data.url
      } else if (response.error) {
        const errorMsg = response.error.message || response.error
        if (errorMsg.includes('sign in') || errorMsg.includes('Unauthorized')) {
          alert('You need to sign in first. Authentication is required to connect Gmail.\n\nPlease sign up or sign in using the auth endpoints.')
        } else {
          alert(`Error: ${errorMsg}`)
        }
      }
    } catch (error: any) {
      console.error('Failed to get auth URL:', error)
      if (error?.status === 401 || error?.message?.includes('Unauthorized')) {
        alert('You need to sign in first. Authentication is required to connect Gmail.\n\nPlease sign up or sign in using the auth endpoints.')
      } else if (error?.message === 'Failed to fetch' || !backendOnline) {
        alert('Cannot connect to backend server. Please make sure the backend is running on http://localhost:3001')
      } else {
        const errorMessage = error?.data?.message || error?.message || 'Unknown error'
        alert(`Error: ${errorMessage}`)
      }
    }
  }

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search)
    const code = urlParams.get('code')
    const connected = urlParams.get('connected')
    const error = urlParams.get('error')
    
    if (code || connected === 'true') {
      window.history.replaceState({}, '', window.location.pathname)
      setGmailConnected(true)
      if (backendOnline) {
        const checkStatus = async () => {
          try {
            const response = await api.gmail.status.get()
            if (response.data && 'connected' in response.data) {
              setGmailConnected(response.data.connected)
              setUserEmail(response.data.email || null)
            }
          } catch {
            setGmailConnected(false)
            setUserEmail(null)
          }
        }
        checkStatus()
      }
    }
    
    if (error === 'auth_failed') {
      window.history.replaceState({}, '', window.location.pathname)
      alert('Gmail authentication failed. Please try again.')
      setGmailConnected(false)
    }
  }, [backendOnline])

  if (backendOnline === false) {
    return (
      <div className="flex flex-col h-screen bg-background">
        <header className="border-b border-border bg-card">
          <div className="flex items-center gap-3 px-6 py-4">
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
              <Mail className="w-5 h-5 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-foreground">Whisper</h1>
              <p className="text-xs text-muted-foreground">AI Mail Assistant</p>
            </div>
          </div>
        </header>
        <main className="flex items-center justify-center h-full">
          <div className="text-center space-y-4 max-w-md">
            <AlertCircle className="w-16 h-16 text-destructive mx-auto" />
            <h2 className="text-2xl font-semibold text-foreground">Backend Server Not Running</h2>
            <p className="text-muted-foreground">
              Please start the backend server to continue.
            </p>
            <div className="bg-muted p-4 rounded-lg text-left text-sm font-mono">
              <p className="font-semibold mb-2">Run this command:</p>
              <p className="text-foreground">cd back</p>
              <p className="text-foreground">bun run dev</p>
            </div>
            <p className="text-xs text-muted-foreground">
              Then refresh this page.
            </p>
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="flex items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
              <Mail className="w-5 h-5 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-foreground">Whisper</h1>
              <p className="text-xs text-muted-foreground">AI Mail Assistant</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {!checking && (
              <>
                {gmailConnected ? (
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <CheckCircle2 className="w-4 h-4 text-green-500" />
                      <span>{userEmail || 'Gmail Connected'}</span>
                    </div>
                    <Button onClick={handleConnectGmail} variant="outline" size="sm">
                      Switch Account
                    </Button>
                  </div>
                ) : (
                  <Button onClick={handleConnectGmail} size="sm">
                    <Circle className="w-4 h-4 mr-2" />
                    Connect Gmail
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 overflow-hidden">
        {!gmailConnected && !checking ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center space-y-4">
              <Mail className="w-16 h-16 text-muted-foreground mx-auto" />
              <h2 className="text-2xl font-semibold text-foreground">Connect Your Gmail</h2>
              <p className="text-muted-foreground">Connect your Gmail account to start using Whisper</p>
              <Button onClick={handleConnectGmail} size="lg">
                Connect Gmail
              </Button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 h-full min-h-0">
            <div className="lg:col-span-3 border-r border-border bg-card min-h-0 flex flex-col">
              <InboxList onSelectMessage={setSelectedMessageId} selectedMessageId={selectedMessageId} />
            </div>

            <div className="lg:col-span-5 border-r border-border bg-background min-h-0 flex flex-col">
              {selectedMessageId ? (
                <MessageViewer messageId={selectedMessageId} />
              ) : (
                <div className="flex items-center justify-center h-full text-muted-foreground">
                  Select a message to view
                </div>
              )}
            </div>

            <div className="lg:col-span-4 bg-card min-h-0 flex flex-col">
              <AiSuggestions messageId={selectedMessageId} />
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
