import { supabase } from '../../utils/supabase'
import type { SignInBody, SignUpBody } from './model'

export abstract class Auth {
  static async signIn(body: SignInBody) {
    if (!supabase) {
      throw new Error('Supabase is not configured')
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: body.email,
      password: body.password
    })

    if (error) {
      throw new Error(error.message)
    }

    if (!data.session || !data.user) {
      throw new Error('Invalid credentials')
    }

    return {
      token: data.session.access_token,
      user: {
        id: data.user.id,
        email: data.user.email || ''
      }
    }
  }

  static async signUp(body: SignUpBody) {
    if (!supabase) {
      throw new Error('Supabase is not configured')
    }

    const { data, error } = await supabase.auth.signUp({
      email: body.email,
      password: body.password,
      options: {
        data: {
          username: body.username
        }
      }
    })

    if (error) {
      throw new Error(error.message)
    }

    if (!data.session || !data.user) {
      throw new Error('Sign up failed')
    }

    return {
      token: data.session.access_token,
      user: {
        id: data.user.id,
        email: data.user.email || ''
      }
    }
  }

  static async signOut() {
    if (!supabase) {
      throw new Error('Supabase is not configured')
    }

    const { error } = await supabase.auth.signOut()
    if (error) {
      throw new Error(error.message)
    }
    return { success: true }
  }
}

