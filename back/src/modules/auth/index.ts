import { Elysia } from 'elysia'
import { Auth } from './service'
import { AuthModel } from './model'
import { createClient } from '@supabase/supabase-js'

export const auth = new Elysia({ prefix: '/auth' })
  .use(AuthModel)
  .post(
    '/sign-in',
    async ({ body, cookie, set }) => {
      try {
        const response = await Auth.signIn(body)
        const session = cookie.session
        if (session) {
          session.value = response.token
          session.httpOnly = true
          session.secure = true
          session.sameSite = 'lax'
          session.maxAge = 60 * 60 * 24 * 30
        }
        return response
      } catch (error) {
        set.status = 400
        return {
          error: 'Invalid credentials',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      }
    },
    {
      body: 'auth.signInBody',
      response: {
        200: 'auth.signInResponse',
        400: 'auth.signInInvalid'
      }
    }
  )
  .post(
    '/sign-up',
    async ({ body, cookie, set }) => {
      try {
        const response = await Auth.signUp(body)
        const session = cookie.session
        if (session) {
          session.value = response.token
          session.httpOnly = true
          session.secure = true
          session.sameSite = 'lax'
          session.maxAge = 60 * 60 * 24 * 30
        }
        return response
      } catch (error) {
        set.status = 400
        return {
          error: 'Sign up failed',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      }
    },
    {
      body: 'auth.signUpBody',
      response: {
        200: 'auth.signInResponse',
        400: 'auth.signInInvalid'
      }
    }
  )
  .post(
    '/sign-out',
    async ({ cookie, set }) => {
      try {
        await Auth.signOut()
        const session = cookie.session
        if (session) {
          session.remove()
        }
        return { success: true }
      } catch (error) {
        set.status = 400
        return {
          error: 'Sign out failed',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      }
    }
  )
  .get(
    '/me',
    async ({ cookie, set }) => {
      try {
        const session = cookie.session
        if (!session?.value) {
          set.status = 401
          return {
            error: 'Not authenticated',
            message: 'No session found'
          }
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
          return {
            error: 'Not authenticated',
            message: error?.message || 'Invalid session'
          }
        }

        return {
          user: {
            id: data.user.id,
            email: data.user.email || '',
            username: data.user.user_metadata?.username
          }
        }
      } catch (error) {
        set.status = 401
        return {
          error: 'Not authenticated',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      }
    }
  )

