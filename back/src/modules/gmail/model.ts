import { Elysia, t } from 'elysia'

const gmailAuthUrlResponse = t.Object({
  url: t.String()
})

const gmailTokenResponse = t.Object({
  success: t.Boolean(),
  email: t.Optional(t.String())
})

const emailListResponse = t.Object({
  messages: t.Array(t.Object({
    id: t.String(),
    sender: t.String(),
    senderEmail: t.String(),
    subject: t.String(),
    preview: t.String(),
    timestamp: t.String(),
    isRead: t.Boolean(),
    category: t.Union([
      t.Literal('order-change'),
      t.Literal('product-availability'),
      t.Literal('double-booking'),
      t.Literal('general')
    ]),
    isRealPerson: t.Boolean()
  }))
})

const emailDetailResponse = t.Object({
  id: t.String(),
  sender: t.String(),
  senderEmail: t.String(),
  subject: t.String(),
  content: t.String(),
  contentType: t.String(),
  htmlContent: t.Nullable(t.String()),
  timestamp: t.String(),
  category: t.Union([
    t.Literal('order-change'),
    t.Literal('product-availability'),
    t.Literal('double-booking'),
    t.Literal('general')
  ])
})

const sendEmailBody = t.Object({
  to: t.String(),
  subject: t.String(),
  content: t.String(),
  inReplyTo: t.Optional(t.String())
})

const sendEmailResponse = t.Object({
  success: t.Boolean(),
  messageId: t.Optional(t.String())
})

const errorResponse = t.Object({
  error: t.String(),
  message: t.String()
})

export const GmailModel = new Elysia()
  .model({
    'gmail.authUrlResponse': gmailAuthUrlResponse,
    'gmail.tokenResponse': gmailTokenResponse,
    'gmail.emailListResponse': emailListResponse,
    'gmail.emailDetailResponse': emailDetailResponse,
    'gmail.sendEmailBody': sendEmailBody,
    'gmail.sendEmailResponse': sendEmailResponse,
    'gmail.errorResponse': errorResponse
  })

export type GmailAuthUrlResponse = typeof gmailAuthUrlResponse.static
export type GmailTokenResponse = typeof gmailTokenResponse.static
export type EmailListResponse = typeof emailListResponse.static
export type EmailDetailResponse = typeof emailDetailResponse.static
export type SendEmailBody = typeof sendEmailBody.static
export type SendEmailResponse = typeof sendEmailResponse.static
