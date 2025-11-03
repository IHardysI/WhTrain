import { Elysia, t } from 'elysia'

const analyzeEmailBody = t.Object({
  emailId: t.String(),
  subject: t.String(),
  content: t.String(),
  sender: t.String()
})

const dynamicAction = t.Object({
  actionType: t.String(),
  parameters: t.Record(t.String(), t.Any()),
  description: t.String(),
  databaseChange: t.String()
})

const analyzeEmailResponse = t.Object({
  emailId: t.String(),
  category: t.Union([
    t.Literal('order-change'),
    t.Literal('product-availability'),
    t.Literal('double-booking'),
    t.Literal('general')
  ]),
  summary: t.String(),
  suggestedAction: t.Nullable(dynamicAction),
  emailReply: t.Nullable(t.String()),
  databaseFindings: t.Optional(t.Record(t.String(), t.Any()))
})

const generateReplyBody = t.Object({
  emailId: t.String(),
  subject: t.String(),
  content: t.String(),
  context: t.Optional(t.String())
})

const generateReplyResponse = t.Object({
  reply: t.String(),
  subject: t.String()
})

const errorResponse = t.Object({
  error: t.String(),
  message: t.String()
})

export const AIModel = new Elysia()
  .model({
    'ai.analyzeEmailBody': analyzeEmailBody,
    'ai.analyzeEmailResponse': analyzeEmailResponse,
    'ai.generateReplyBody': generateReplyBody,
    'ai.generateReplyResponse': generateReplyResponse,
    'ai.errorResponse': errorResponse
  })

export type AnalyzeEmailBody = typeof analyzeEmailBody.static
export type AnalyzeEmailResponse = typeof analyzeEmailResponse.static
export type GenerateReplyBody = typeof generateReplyBody.static
export type GenerateReplyResponse = typeof generateReplyResponse.static
