import { Elysia, t } from 'elysia'

const signInBody = t.Object({
  email: t.String({
    format: 'email',
    minLength: 1
  }),
  password: t.String({
    minLength: 6
  })
})

const signUpBody = t.Object({
  email: t.String({
    format: 'email',
    minLength: 1
  }),
  password: t.String({
    minLength: 6
  }),
  username: t.Optional(t.String())
})

const signInResponse = t.Object({
  token: t.String(),
  user: t.Object({
    id: t.String(),
    email: t.String()
  })
})

const signInInvalid = t.Object({
  error: t.String(),
  message: t.String()
})

export const AuthModel = new Elysia()
  .model({
    'auth.signInBody': signInBody,
    'auth.signUpBody': signUpBody,
    'auth.signInResponse': signInResponse,
    'auth.signInInvalid': signInInvalid
  })

export type SignInBody = typeof signInBody.static
export type SignUpBody = typeof signUpBody.static
export type SignInResponse = typeof signInResponse.static

