import { Elysia, t } from 'elysia'
import { Gmail } from './service'
import { GmailModel } from './model'
import { cookie } from '@elysiajs/cookie'

const getUserId = (cookie: any): string => {
  let sessionId = cookie.gmail_session?.value
  if (!sessionId) {
    sessionId = `session_${Date.now()}_${Math.random().toString(36).substring(7)}`
    if (cookie.gmail_session) {
      cookie.gmail_session.value = sessionId
      cookie.gmail_session.httpOnly = true
      cookie.gmail_session.maxAge = 60 * 60 * 24 * 30
      cookie.gmail_session.sameSite = 'lax'
    }
  }
  return sessionId
}

export const gmail = new Elysia({ prefix: '/gmail' })
  .use(GmailModel)
  .use(cookie())
  .get(
    '/auth-url',
    async ({ cookie, set }) => {
      try {
        const userId = getUserId(cookie)
        if (cookie.gmail_session) {
          cookie.gmail_session.value = userId
          cookie.gmail_session.httpOnly = true
          cookie.gmail_session.maxAge = 60 * 60 * 24 * 30
          cookie.gmail_session.sameSite = 'lax'
          cookie.gmail_session.path = '/'
        }
        const url = Gmail.getAuthUrl(userId)
        return { url }
      } catch (error) {
        set.status = 500
        return {
          error: 'Failed to generate auth URL',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      }
    },
    {
      response: {
        200: 'gmail.authUrlResponse',
        500: 'gmail.errorResponse'
      }
    }
  )
  .get(
    '/callback',
    async ({ query, cookie, set }) => {
      try {
        const code = query.code as string
        const state = query.state as string

        if (!code || !state) {
          set.status = 400
          return {
            error: 'Invalid request',
            message: 'Missing code or state parameter'
          }
        }

        const result = await Gmail.handleCallback(code, state)
        const userId = result.userId
        
        if (cookie.gmail_session) {
          cookie.gmail_session.value = userId
          cookie.gmail_session.httpOnly = true
          cookie.gmail_session.maxAge = 60 * 60 * 24 * 30
          cookie.gmail_session.sameSite = 'lax'
          cookie.gmail_session.path = '/'
        }
        
        const frontendUrl = process.env.CORS_ORIGIN || 'http://localhost:3000'
        set.status = 302
        set.headers['Location'] = `${frontendUrl}?code=${code}&connected=true`
        return new Response(null, { status: 302, headers: { Location: `${frontendUrl}?code=${code}&connected=true` } })
      } catch (error) {
        const frontendUrl = process.env.CORS_ORIGIN || 'http://localhost:3000'
        set.status = 302
        set.headers['Location'] = `${frontendUrl}?error=auth_failed`
        return new Response(null, { status: 302, headers: { Location: `${frontendUrl}?error=auth_failed` } })
      }
    }
  )
  .get(
    '/status',
    async ({ cookie, set }) => {
      try {
        const userId = getUserId(cookie)
        const connected = await Gmail.isConnected(userId)
        const email = connected ? await Gmail.getUserEmail(userId) : null
        return { connected, email }
      } catch (error) {
        set.status = 500
        return {
          error: 'Failed to check status',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      }
    }
  )
  .post(
    '/disconnect',
    async ({ cookie, set }) => {
      try {
        const userId = getUserId(cookie)
        await Gmail.disconnect(userId)
        if (cookie.gmail_session) {
          cookie.gmail_session.remove()
        }
        return { success: true }
      } catch (error) {
        set.status = 500
        return {
          error: 'Failed to disconnect',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      }
    }
  )
  .get(
    '/emails',
    async ({ cookie, query, set }) => {
      try {
      const userId = getUserId(cookie)
      const maxResults = query.maxResults ? parseInt(query.maxResults as string) : 50
      const messages = await Gmail.getEmails(userId, maxResults)
        return { messages }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error'
        if (errorMessage.includes('Gmail not connected')) {
          set.status = 400
          return {
            error: 'Gmail not connected',
            message: 'Please connect your Gmail account first.'
          }
        }
        set.status = 500
        return {
          error: 'Failed to fetch emails',
          message: errorMessage
        }
      }
    },
    {
      response: {
        200: 'gmail.emailListResponse',
        400: 'gmail.errorResponse',
        500: 'gmail.errorResponse'
      }
    }
  )
  .get(
    '/emails/:id',
    async ({ cookie, params, set }) => {
      try {
        const userId = getUserId(cookie)
        const email = await Gmail.getEmail(userId, params.id)
        return email
      } catch (error) {
        set.status = 500
        return {
          error: 'Failed to fetch email',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      }
    },
    {
      response: {
        200: 'gmail.emailDetailResponse',
        500: 'gmail.errorResponse'
      }
    }
  )
  .post(
    '/send',
    async ({ cookie, body, set }) => {
      try {
        const userId = getUserId(cookie)
        const result = await Gmail.sendEmail(
          userId,
          body.to,
          body.subject,
          body.content,
          body.inReplyTo
        )
        return result
      } catch (error) {
        set.status = 500
        return {
          error: 'Failed to send email',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      }
    },
    {
      body: 'gmail.sendEmailBody',
      response: {
        200: 'gmail.sendEmailResponse',
        500: 'gmail.errorResponse'
      }
    }
  )
