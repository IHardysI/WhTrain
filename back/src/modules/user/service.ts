import { supabase } from '../../utils/supabase'
import type { UserProfile, UpdateUserBody } from './model'

export abstract class User {
  static async getProfile(userId: string): Promise<UserProfile> {
    if (!supabase) {
      throw new Error('Supabase is not configured')
    }

    const { data, error } = await supabase.auth.admin.getUserById(userId)

    if (error || !data.user) {
      throw new Error(error?.message || 'User not found')
    }

    const user = data.user
    return {
      id: user.id,
      email: user.email || '',
      username: user.user_metadata?.username || undefined,
      created_at: user.created_at || undefined
    }
  }

  static async updateProfile(userId: string, body: UpdateUserBody): Promise<UserProfile> {
    if (!supabase) {
      throw new Error('Supabase is not configured')
    }

    const { data, error } = await supabase.auth.admin.updateUserById(userId, {
      user_metadata: {
        username: body.username
      }
    })

    if (error || !data.user) {
      throw new Error(error?.message || 'Update failed')
    }

    const user = data.user
    return {
      id: user.id,
      email: user.email || '',
      username: user.user_metadata?.username || undefined,
      created_at: user.created_at || undefined
    }
  }
}

