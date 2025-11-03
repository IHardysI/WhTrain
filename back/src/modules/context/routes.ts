import { Elysia, t } from 'elysia'
import { ContextService } from './queries'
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

const executeActionBody = t.Object({
  actionType: t.String(),
  parameters: t.Record(t.String(), t.Any()),
  description: t.String(),
  databaseChange: t.String()
})

const executeActionResponse = t.Object({
  success: t.Boolean(),
  message: t.String()
})

const errorResponse = t.Object({
  error: t.String(),
  message: t.String()
})

export const context = new Elysia({ prefix: '/context' })
  .use(AuthService)
  .get(
    '/order/:orderId',
    async (context) => {
      const { params, set } = context as typeof context & { userId: string }
      try {
        const orderContext = await ContextService.queryOrderContext(params.orderId)
        if (!orderContext) {
          set.status = 404
          return {
            error: 'Order not found',
            message: `Order ${params.orderId} was not found in the database`
          }
        }
        return orderContext
      } catch (error) {
        set.status = 500
        return {
          error: 'Failed to fetch order',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      }
    },
    {
      response: {
        200: t.Any(),
        404: errorResponse,
        500: errorResponse
      }
    }
  )
  .get(
    '/product/:productName',
    async (context) => {
      const { params, query, set } = context as typeof context & { userId: string }
      try {
        const location = query.location as string | undefined
        const productContext = await ContextService.queryProductContext(params.productName, location)
        if (!productContext) {
          set.status = 404
          return {
            error: 'Product not found',
            message: `Product ${params.productName} was not found in the database`
          }
        }
        return productContext
      } catch (error) {
        set.status = 500
        return {
          error: 'Failed to fetch product',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      }
    },
    {
      response: {
        200: t.Any(),
        404: errorResponse,
        500: errorResponse
      }
    }
  )
  .get(
    '/bookings/:email',
    async (context) => {
      const { params, query, set } = context as typeof context & { userId: string }
      try {
        const date = query.date as string | undefined
        const bookingContext = await ContextService.queryBookingContext(params.email, date)
        if (!bookingContext) {
          set.status = 404
          return {
            error: 'No bookings found',
            message: `No bookings found for ${params.email}`
          }
        }
        return bookingContext
      } catch (error) {
        set.status = 500
        return {
          error: 'Failed to fetch bookings',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      }
    },
    {
      response: {
        200: t.Any(),
        404: errorResponse,
        500: errorResponse
      }
    }
  )
  .post(
    '/execute-action',
    async (context) => {
      const { body, set } = context as typeof context & { userId: string }
      try {
        const { actionType, parameters } = body
        let success = false

        switch (actionType) {
          case 'update_order_item': {
            success = await ContextService.updateOrderItem(
              parameters.orderId,
              parameters.itemIndex,
              parameters.changes
            )
            break
          }
          case 'update_order_status': {
            success = await ContextService.updateOrderStatus(
              parameters.orderId,
              parameters.newStatus
            )
            break
          }
          case 'add_order_note': {
            success = await ContextService.addOrderNote(
              parameters.orderId,
              parameters.note
            )
            break
          }
          case 'update_product_stock': {
            success = await ContextService.updateProductStock(
              parameters.productName,
              parameters.location,
              parameters.quantity
            )
            break
          }
          case 'cancel_booking': {
            success = await ContextService.cancelBooking(parameters.bookingId)
            break
          }
          case 'update_booking_time': {
            success = await ContextService.updateBookingTime(
              parameters.bookingId,
              parameters.newTime,
              parameters.newStaff
            )
            break
          }
          default: {
            set.status = 400
            return {
              error: 'Invalid action type',
              message: `Unknown action type: ${actionType}`
            }
          }
        }

        if (success) {
          return {
            success: true,
            message: body.description || 'Action executed successfully'
          }
        } else {
          set.status = 500
          return {
            error: 'Action failed',
            message: 'Failed to execute action in database'
          }
        }
      } catch (error) {
        set.status = 500
        return {
          error: 'Failed to execute action',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      }
    },
    {
      body: executeActionBody,
      response: {
        200: executeActionResponse,
        400: errorResponse,
        500: errorResponse
      }
    }
  )


