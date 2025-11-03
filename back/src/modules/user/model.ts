import { Elysia, t } from 'elysia'

const userProfile = t.Object({
  id: t.String(),
  email: t.String(),
  username: t.Optional(t.String()),
  created_at: t.Optional(t.String())
})

const updateUserBody = t.Object({
  username: t.Optional(t.String())
})

export const UserModel = new Elysia()
  .model({
    'user.profile': userProfile,
    'user.updateBody': updateUserBody
  })

export type UserProfile = typeof userProfile.static
export type UpdateUserBody = typeof updateUserBody.static

