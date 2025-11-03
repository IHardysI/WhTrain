import { Elysia } from 'elysia'
import { cors } from '@elysiajs/cors'
import { cookie } from '@elysiajs/cookie'
import { auth } from './modules/auth'
import { user } from './modules/user'
import { gmail } from './modules/gmail'
import { ai } from './modules/ai'
import { context } from './modules/context/routes'

const app = new Elysia()
  .use(cors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
    credentials: true
  }))
  .use(cookie())
  .use(auth)
  .use(user)
  .use(gmail)
  .use(ai)
  .use(context)
  .get('/', () => ({
    message: 'Elysia API is running',
    version: '1.0.0'
  }))
  .listen(process.env.PORT || 3001)

export type App = typeof app

console.log(`🦊 Elysia is running at http://localhost:${app.server?.port}`)

