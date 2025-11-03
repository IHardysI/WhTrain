import { google } from 'googleapis'
import { AI } from '../ai/service'

const getEnvVar = (name: string): string => {
  const value = process.env[name]
  if (!value) {
    throw new Error(`Environment variable ${name} is not set. Please check your .env file.`)
  }
  return value
}

const GMAIL_CLIENT_ID = getEnvVar('GMAIL_CLIENT_ID')
const GMAIL_CLIENT_SECRET = getEnvVar('GMAIL_CLIENT_SECRET')
const GMAIL_REDIRECT_URI = getEnvVar('GMAIL_REDIRECT_URI')

const oauth2Client = new google.auth.OAuth2(
  GMAIL_CLIENT_ID,
  GMAIL_CLIENT_SECRET,
  GMAIL_REDIRECT_URI
)

const tokenStore = new Map<string, {
  accessToken: string
  refreshToken: string
  email: string
  connected: boolean
  userId: string
}>()

const emailToUserIdMap = new Map<string, string>()

const SCOPES = [
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/gmail.modify'
]

export abstract class Gmail {
  static getAuthUrl(userId: string): string {
    const state = Buffer.from(JSON.stringify({ userId })).toString('base64')
    return oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: SCOPES,
      state,
      prompt: 'consent'
    })
  }

  static async handleCallback(code: string, state: string): Promise<{ userId: string; email: string }> {
    const decodedState = JSON.parse(Buffer.from(state, 'base64').toString())
    const userId = decodedState.userId

    const { tokens } = await oauth2Client.getToken(code)
    
    if (!tokens.access_token || !tokens.refresh_token) {
      throw new Error('Failed to get tokens from Google')
    }

    const auth = new google.auth.OAuth2(
      GMAIL_CLIENT_ID,
      GMAIL_CLIENT_SECRET,
      GMAIL_REDIRECT_URI
    )
    auth.setCredentials(tokens)

    const gmail = google.gmail({ version: 'v1', auth })
    const profile = await gmail.users.getProfile({ userId: 'me' })
    const email = profile.data.emailAddress || ''

    const existingUserId = emailToUserIdMap.get(email)
    if (existingUserId && existingUserId !== userId) {
      tokenStore.delete(existingUserId)
    }

    for (const [key, value] of tokenStore.entries()) {
      if (value.email === email && key !== userId) {
        tokenStore.delete(key)
      }
    }

    emailToUserIdMap.set(email, userId)
    tokenStore.set(userId, {
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      email,
      connected: true,
      userId
    })

    return { userId, email }
  }

  static async getAuthClient(userId: string) {
    const tokens = tokenStore.get(userId)

    if (!tokens || !tokens.accessToken || !tokens.refreshToken) {
      throw new Error('Gmail not connected')
    }

    const auth = new google.auth.OAuth2(
      GMAIL_CLIENT_ID,
      GMAIL_CLIENT_SECRET,
      GMAIL_REDIRECT_URI
    )

    auth.setCredentials({
      access_token: tokens.accessToken,
      refresh_token: tokens.refreshToken
    })

    auth.on('tokens', async (newTokens) => {
      if (newTokens.access_token) {
        const existing = tokenStore.get(userId)
        if (existing) {
          tokenStore.set(userId, {
            ...existing,
            accessToken: newTokens.access_token!
          })
        }
      }
    })

    return auth
  }

  static async getEmails(userId: string, maxResults: number = 50) {
    const auth = await this.getAuthClient(userId)
    const gmail = google.gmail({ version: 'v1', auth })

    const threeMonthsAgo = new Date()
    threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3)
    const year = threeMonthsAgo.getFullYear()
    const month = String(threeMonthsAgo.getMonth() + 1).padStart(2, '0')
    const day = String(threeMonthsAgo.getDate()).padStart(2, '0')
    const dateFilter = `${year}/${month}/${day}`
    
    const query = `in:inbox after:${dateFilter}`
    
    const response = await gmail.users.messages.list({
      userId: 'me',
      maxResults: Math.min(maxResults, 500),
      q: query
    })

    const messages = response.data.messages || []
    const emailList = []
    const emailPromises = []

    for (const msg of messages.slice(0, maxResults)) {
      emailPromises.push(this.processEmail(msg.id!, gmail))
    }

    const results = await Promise.allSettled(emailPromises)
    
    for (const result of results) {
      if (result.status === 'fulfilled' && result.value) {
        emailList.push(result.value)
      }
    }

    return emailList.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
  }

  private static async processEmail(msgId: string, gmail: any): Promise<any> {
    try {
      const message = await gmail.users.messages.get({
        userId: 'me',
        id: msgId,
        format: 'full'
      })

      const headers = message.data.payload?.headers || []
      const getHeader = (name: string) => headers.find((h: any) => h.name?.toLowerCase() === name.toLowerCase())?.value || ''

      const from = getHeader('from')
      const subject = getHeader('subject')
      const date = getHeader('date')

      let preview = ''
      let fullContent = ''
      if (message.data.payload?.body?.data) {
        const bodyData = Buffer.from(message.data.payload.body.data, 'base64').toString('utf-8')
        const mimeType = message.data.payload.mimeType || 'text/plain'
        if (mimeType === 'text/html') {
          fullContent = this.extractTextFromHtml(bodyData)
          preview = fullContent.substring(0, 150)
        } else {
          fullContent = bodyData
          preview = fullContent.substring(0, 150)
        }
      } else if (message.data.payload?.parts) {
        const parts = message.data.payload.parts
        const textPart = parts.find((p: any) => p.mimeType === 'text/plain')
        const htmlPart = parts.find((p: any) => p.mimeType === 'text/html')
        
        if (textPart?.body?.data) {
          fullContent = Buffer.from(textPart.body.data, 'base64').toString('utf-8')
          preview = fullContent.substring(0, 150)
        } else if (htmlPart?.body?.data) {
          const html = Buffer.from(htmlPart.body.data, 'base64').toString('utf-8')
          fullContent = this.extractTextFromHtml(html)
          preview = fullContent.substring(0, 150)
        }
      }

      const senderMatch = from.match(/^(.+?)\s*<.+>$/)
      const senderName: string = senderMatch?.[1] || (from.includes('@') ? from.split('@')[0] : from) || 'Unknown'
      const senderEmail = from.match(/<(.+)>/)?.[1] || from
      const isRead = !message.data.labelIds?.includes('UNREAD')

      let isRealPerson = true
      try {
        const classificationPromise = AI.classifyEmailSender(
          subject || '',
          fullContent || preview,
          senderName,
          senderEmail
        )
        const timeoutPromise = new Promise<boolean>((resolve) => {
          setTimeout(() => resolve(true), 3000)
        })
        isRealPerson = await Promise.race([classificationPromise, timeoutPromise])
      } catch (error) {
        console.error('Error classifying email:', error)
        isRealPerson = true
      }

      return {
        id: msgId,
        sender: senderName,
        senderEmail: senderEmail,
        subject: subject || '(No subject)',
        preview: preview || '(No preview)',
        timestamp: date || new Date().toISOString(),
        isRead,
        category: this.categorizeEmail(subject, preview) as 'order-change' | 'product-availability' | 'double-booking' | 'general',
        isRealPerson
      }
    } catch (error) {
      console.error(`Error processing email ${msgId}:`, error)
      return null
    }
  }

  private static extractParts(payload: any): { html: string | null; text: string | null; attachments: Map<string, { data: string; mimeType: string }> } {
    const attachments = new Map<string, { data: string; mimeType: string }>()
    let html: string | null = null
    let text: string | null = null

    const processPart = (part: any) => {
      if (part.body?.attachmentId) {
        const cid = part.headers?.find((h: any) => h.name?.toLowerCase() === 'content-id')?.value
        const contentDisposition = part.headers?.find((h: any) => h.name?.toLowerCase() === 'content-disposition')?.value || ''
        if (cid || contentDisposition.includes('inline')) {
          const cidValue = cid ? cid.replace(/[<>]/g, '') : null
          if (cidValue) {
            attachments.set(cidValue, {
              data: part.body.attachmentId,
              mimeType: part.mimeType || 'image/png'
            })
          }
        }
      } else if (part.body?.data) {
        const content = Buffer.from(part.body.data, 'base64').toString('utf-8')
        if (part.mimeType === 'text/html' && !html) {
          html = content
        } else if (part.mimeType === 'text/plain' && !text) {
          text = content
        }
      }

      if (part.parts) {
        for (const subPart of part.parts) {
          processPart(subPart)
        }
      }
    }

    if (payload.body?.data) {
      const content = Buffer.from(payload.body.data, 'base64').toString('utf-8')
      if (payload.mimeType === 'text/html') {
        html = content
      } else {
        text = content
      }
    } else if (payload.parts) {
      for (const part of payload.parts) {
        processPart(part)
      }
    }

    return { html, text, attachments }
  }

  private static async replaceInlineImages(html: string, attachments: Map<string, { data: string; mimeType: string }>, auth: any, messageId: string): Promise<string> {
    if (!html || attachments.size === 0) return html

    const gmail = google.gmail({ version: 'v1', auth })
    let processedHtml = html

    for (const [cid, attachment] of attachments.entries()) {
      try {
        const attachmentData = await gmail.users.messages.attachments.get({
          userId: 'me',
          messageId: messageId,
          id: attachment.data
        })

        if (attachmentData.data.data) {
          const base64Data = attachmentData.data.data
          const dataUrl = `data:${attachment.mimeType};base64,${base64Data}`
          const regex = new RegExp(`cid:${cid.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'gi')
          processedHtml = processedHtml.replace(regex, dataUrl)
        }
      } catch (error) {
        console.error(`Failed to load inline image ${cid}:`, error)
      }
    }

    return processedHtml
  }

  static async getEmail(userId: string, messageId: string) {
    const auth = await this.getAuthClient(userId)
    const gmail = google.gmail({ version: 'v1', auth })

    const message = await gmail.users.messages.get({
      userId: 'me',
      id: messageId,
      format: 'full'
    })

    try {
      await gmail.users.messages.modify({
        userId: 'me',
        id: messageId,
        requestBody: {
          removeLabelIds: ['UNREAD']
        }
      })
    } catch (error) {
      console.error('Failed to mark email as read:', error)
    }

    const headers = message.data.payload?.headers || []
    const getHeader = (name: string) => headers.find(h => h.name?.toLowerCase() === name.toLowerCase())?.value || ''

    const from = getHeader('from')
    const subject = getHeader('subject')
    const date = getHeader('date')

    const { html, text, attachments } = this.extractParts(message.data.payload)
    
    let htmlContent = html
    if (htmlContent && attachments.size > 0) {
      htmlContent = await this.replaceInlineImages(htmlContent, attachments, auth, messageId)
    }

    const content = htmlContent || text || '(No content)'
    const contentType = htmlContent ? 'text/html' : 'text/plain'

    const senderMatch = from.match(/^(.+?)\s*<.+>$/)
    const senderName: string = senderMatch?.[1] || (from.includes('@') ? from.split('@')[0] : from) || 'Unknown'
    const senderEmail = from.match(/<(.+)>/)?.[1] || from

    return {
      id: messageId,
      sender: senderName,
      senderEmail: senderEmail,
      subject: subject || '(No subject)',
      content: content,
      contentType: contentType,
      htmlContent: htmlContent || null,
      timestamp: date || new Date().toISOString(),
      category: this.categorizeEmail(subject, text || htmlContent || '') as 'order-change' | 'product-availability' | 'double-booking' | 'general'
    }
  }

  static async sendEmail(userId: string, to: string, subject: string, content: string, inReplyTo?: string) {
    const auth = await this.getAuthClient(userId)
    const gmail = google.gmail({ version: 'v1', auth })

    let message = `To: ${to}\r\n`
    message += `Subject: ${subject}\r\n`
    if (inReplyTo) {
      message += `In-Reply-To: ${inReplyTo}\r\n`
      message += `References: ${inReplyTo}\r\n`
    }
    message += `Content-Type: text/plain; charset=utf-8\r\n`
    message += `\r\n${content}`

    const encodedMessage = Buffer.from(message)
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '')

    const response = await gmail.users.messages.send({
      userId: 'me',
      requestBody: {
        raw: encodedMessage
      }
    })

    return {
      success: true,
      messageId: response.data.id ? response.data.id : undefined
    }
  }

  static async isConnected(userId: string): Promise<boolean> {
    const tokens = tokenStore.get(userId)
    return tokens?.connected === true
  }

  static async getUserEmail(userId: string): Promise<string | null> {
    const tokens = tokenStore.get(userId)
    return tokens?.email || null
  }

  static getUserIdByEmail(email: string): string | null {
    return emailToUserIdMap.get(email) || null
  }

  static async disconnect(userId: string): Promise<void> {
    const tokens = tokenStore.get(userId)
    if (tokens?.email) {
      emailToUserIdMap.delete(tokens.email)
    }
    tokenStore.delete(userId)
  }

  private static extractTextFromHtml(html: string): string {
    let text = html
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
      .replace(/<noscript[^>]*>[\s\S]*?<\/noscript>/gi, '')
      .replace(/<head[^>]*>[\s\S]*?<\/head>/gi, '')
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/<[^>]+>/g, '\n')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&[a-z]+;/gi, '')
      .replace(/\n{3,}/g, '\n\n')
      .replace(/[ \t]+/g, ' ')
      .replace(/^\s+|\s+$/gm, '')
      .trim()

    const lines = text.split('\n')
    const cleanedLines = lines
      .filter(line => {
        const trimmed = line.trim()
        const lower = trimmed.toLowerCase()
        
        if (trimmed.length < 3) return false
        
        if (trimmed.match(/^https?:\/\//)) return false
        
        if (trimmed.match(/^unsubscribe/i)) return false
        if (trimmed.match(/^subscribe/i)) return false
        if (trimmed.match(/^view\s+(web\s+)?version/i)) return false
        if (trimmed.match(/^privacy\s+policy/i)) return false
        if (trimmed.match(/^do\s+not\s+reply/i)) return false
        if (trimmed.match(/^you\s+are\s+receiving/i)) return false
        if (trimmed.match(/^this\s+email\s+was\s+intended/i)) return false
        if (trimmed.match(/^learn\s+why\s+we\s+included/i)) return false
        if (trimmed.match(/^registered\s+office/i)) return false
        if (trimmed.match(/^email\s+client\s+cannot\s+display/i)) return false
        if (trimmed.match(/^copy\s+and\s+paste/i)) return false
        if (trimmed.match(/^to\s+contact/i)) return false
        if (trimmed.match(/^please\s+do\s+not\s+reply/i)) return false
        if (trimmed.match(/^add\s+.*\s+to\s+your\s+address\s+book/i)) return false
        if (trimmed.match(/^all\s+rights\s+reserved/i)) return false
        if (trimmed.match(/^©\s*\d{4}/i)) return false
        
        if (lower.includes('unsubscribe') && trimmed.length < 100) return false
        if (lower.includes('privacy policy') && trimmed.length < 100) return false
        if (lower.includes('do not reply') && trimmed.length < 100) return false
        if (lower.includes('you are receiving') && trimmed.length < 150) return false
        if (lower.includes('this email was intended') && trimmed.length < 200) return false
        if (lower.includes('learn why we included') && trimmed.length < 200) return false
        if (lower.includes('registered office') && trimmed.length < 150) return false
        if (lower.includes('email client cannot display') && trimmed.length < 150) return false
        if (lower.includes('copy and paste') && trimmed.length < 150) return false
        if (lower.includes('to contact') && trimmed.length < 150) return false
        if (lower.includes('help:') && trimmed.length < 150) return false
        if (lower.includes('©') && trimmed.length < 150) return false
        if (lower.includes('all rights reserved') && trimmed.length < 100) return false
        if (lower.includes('linkedin corporation') && trimmed.length < 200) return false
        if (lower.includes('linkedin and the linkedin logo') && trimmed.length < 200) return false
        
        if (trimmed.match(/^[-=_]{20,}$/)) return false
        
        if (trimmed.match(/^[a-z]+\.[a-z]+.*corporation/i)) return false
        
        return true
      })
      .map(line => line.trim())
      .filter((line, index, arr) => {
        if (index === 0) return true
        if (line === arr[index - 1]) return false
        if (line.length < 3) return false
        return true
      })
      .slice(0, 50)

    let result = cleanedLines.join('\n\n').trim()
    
    if (result.length > 5000) {
      result = result.substring(0, 5000) + '...'
    }
    
    return result
  }

  private static categorizeEmail(subject: string, content: string): string {
    const text = `${subject} ${content}`.toLowerCase()
    
    if (text.includes('order') && (text.includes('change') || text.includes('modify') || text.includes('update'))) {
      return 'order-change'
    }
    if (text.includes('available') || text.includes('stock') || text.includes('inventory')) {
      return 'product-availability'
    }
    if (text.includes('double') || text.includes('duplicate') || text.includes('booking')) {
      return 'double-booking'
    }
    return 'general'
  }
}

