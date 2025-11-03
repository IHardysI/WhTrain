import { Elysia, t } from 'elysia'
import { User } from './service'
import { UserModel } from './model'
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

export const user = new Elysia({ prefix: '/user' })
  .use(UserModel)
  .use(AuthService)
  .get(
    '/profile',
    async (context) => {
      const { userId, set } = context as typeof context & { userId: string }
      try {
        const profile = await User.getProfile(userId)
        return profile
      } catch (error) {
        set.status = 404
        return {
          error: 'Not found',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      }
    },
    {
      response: {
        200: 'user.profile',
        404: t.Object({
          error: t.String(),
          message: t.String()
        })
      }
    }
  )
  .put(
    '/profile',
    async (context) => {
      const { body, userId, set } = context as typeof context & { userId: string }
      try {
        const profile = await User.updateProfile(userId, body)
        return profile
      } catch (error) {
        set.status = 400
        return {
          error: 'Update failed',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      }
    },
    {
      body: 'user.updateBody',
      response: {
        200: 'user.profile',
        400: t.Object({
          error: t.String(),
          message: t.String()
        })
      }
    }
  )

