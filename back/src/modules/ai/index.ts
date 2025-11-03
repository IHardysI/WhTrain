import { Elysia, t } from 'elysia'
import { AI } from './service'
import { AIModel } from './model'
import { createClient } from '@supabase/supabase-js'

const AuthService = new Elysia({ name: 'Auth.Service' })
  .derive(async ({ cookie, set }) => {
    const session = cookie.session
    if (!session?.value) {
      set.status = 401
      throw new Error('Unauthorized')
    }

    const supabaseUrl = process.env.SUPABASE_URL || ''
    const supabaseKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || ''
    
    const supabase = createClient(supabaseUrl, supabaseKey, {
      global: {
        headers: {
          Authorization: `Bearer ${session.value}`
        }
      }
    })

    const { data, error } = await supabase.auth.getUser()

    if (error || !data.user) {
      set.status = 401
      throw new Error('Unauthorized')
    }

    return {
      userId: data.user.id as string
    }
  })

export const ai = new Elysia({ prefix: '/ai' })
  .use(AIModel)
  .use(AuthService)
  .post(
    '/analyze',
    async (context) => {
      const { body, set } = context as typeof context & { userId: string }
      try {
        const result = await AI.analyzeEmail(
          body.emailId,
          body.subject,
          body.content,
          body.sender
        )
        return result
      } catch (error) {
        set.status = 500
        return {
          error: 'Failed to analyze email',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      }
    },
    {
      body: 'ai.analyzeEmailBody',
      response: {
        200: 'ai.analyzeEmailResponse',
        500: 'ai.errorResponse'
      }
    }
  )
  .post(
    '/generate-reply',
    async (context) => {
      const { body, set } = context as typeof context & { userId: string }
      try {
        const result = await AI.generateReply(
          body.emailId,
          body.subject,
          body.content,
          body.context
        )
        return result
      } catch (error) {
        set.status = 500
        return {
          error: 'Failed to generate reply',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      }
    },
    {
      body: 'ai.generateReplyBody',
      response: {
        200: 'ai.generateReplyResponse',
        500: 'ai.errorResponse'
      }
    }
  )
