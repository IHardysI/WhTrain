import { supabase } from '../../utils/supabase'

export interface OrderItem {
  name: string
  size?: string | number
  quantity: number
  color?: string
}

export interface OrderContext {
  orderId: string
  customerEmail: string
  createdDate: string
  status: string
  items: OrderItem[]
  notes?: string | null
}

export interface ProductStock {
  location: string
  available: number
  transferTime?: string | null
}

export interface ProductContext {
  productName: string
  variants: Array<Record<string, any>>
  stock: ProductStock[]
}

export interface Booking {
  bookingId: string
  customerEmail: string
  date: string
  time: string
  staff: string
  service: string
  status: string
  preferred: boolean
}

export interface BookingContext {
  reservations: Booking[]
  overlapping: boolean
}

export abstract class ContextService {
  /**
   * Query order context from Supabase
   */
  static async queryOrderContext(orderId: string): Promise<OrderContext | null> {
    try {
      if (!supabase) {
        console.warn('Supabase not configured, returning null')
        return null
      }

      // Normalize order ID (remove #, spaces, etc.)
      const normalizedOrderId = orderId.replace(/[#\s]/g, '')

      const { data, error } = await supabase
        .from('orders')
        .select('*')
        .eq('order_id', normalizedOrderId)
        .single()

      if (error || !data) {
        console.log(`Order ${normalizedOrderId} not found:`, error?.message)
        return null
      }

      return {
        orderId: (data as any).order_id,
        customerEmail: String((data as any).customer_email || ''),
        createdDate: String((data as any).created_date || ''),
        status: String((data as any).status || ''),
        items: (data as any).items || [],
        notes: (data as any).notes || null
      }
    } catch (error) {
      console.error('Error querying order context:', error)
      return null
    }
  }

  /**
   * Query all products from Supabase (for general availability queries)
   */
  static async queryAllProducts(): Promise<ProductContext[]> {
    try {
      if (!supabase) {
        console.warn('Supabase not configured, returning empty array')
        return []
      }

      const { data, error } = await supabase
        .from('products')
        .select('*')
        .order('product_name', { ascending: true })

      if (error || !data || data.length === 0) {
        console.log('No products found:', error?.message)
        return []
      }

      return data.map((p: any) => ({
        productName: p.product_name,
        variants: p.variants || [],
        stock: p.stock || []
      }))
    } catch (error) {
      console.error('Error querying all products:', error)
      return []
    }
  }

  /**
   * Query product context from Supabase
   */
  static async queryProductContext(productName: string, location?: string): Promise<ProductContext | null> {
    try {
      if (!supabase) {
        console.warn('Supabase not configured, returning null')
        return null
      }

      // Try to find product by name (case-insensitive partial match)
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .ilike('product_name', `%${productName}%`)
        .limit(1)
        .single()

      if (error || !data) {
        console.log(`Product ${productName} not found:`, error?.message)
        return null
      }

      // Filter stock by location if specified
      let stock = (data as any).stock || []
      if (location) {
        stock = stock.filter((s: ProductStock) => 
          s.location?.toLowerCase().includes(location.toLowerCase())
        )
      }

      return {
        productName: (data as any).product_name,
        variants: (data as any).variants || [],
        stock: stock
      }
    } catch (error) {
      console.error('Error querying product context:', error)
      return null
    }
  }

  /**
   * Query booking context from Supabase
   */
  static async queryBookingContext(customerEmail: string, date?: string): Promise<BookingContext | null> {
    try {
      if (!supabase) {
        console.warn('Supabase not configured, returning null')
        return null
      }

      let query = supabase
        .from('bookings')
        .select('*')
        .eq('customer_email', customerEmail)

      if (date) {
        query = query.eq('date', date)
      }

      const { data, error } = await query.order('date', { ascending: true }).order('time', { ascending: true })

      if (error || !data || data.length === 0) {
        console.log(`No bookings found for ${customerEmail}:`, error?.message)
        return null
      }

      const bookings: Booking[] = data.map((b: any) => ({
        bookingId: b.booking_id,
        customerEmail: b.customer_email,
        date: String(b.date || ''),
        time: String(b.time || ''),
        staff: String(b.staff || ''),
        service: String(b.service || ''),
        status: String(b.status || ''),
        preferred: Boolean(b.preferred)
      }))

      // Check for overlapping bookings (same date, times within 1 hour of each other)
      const overlapping = this.detectOverlappingBookings(bookings)

      return {
        reservations: bookings,
        overlapping
      }
    } catch (error) {
      console.error('Error querying booking context:', error)
      return null
    }
  }

  /**
   * Detect if bookings overlap (same date, times within 1 hour of each other)
   */
  private static detectOverlappingBookings(bookings: Booking[]): boolean {
    if (bookings.length < 2) return false

    for (let i = 0; i < bookings.length; i++) {
      for (let j = i + 1; j < bookings.length; j++) {
        const b1 = bookings[i]
        const b2 = bookings[j]

        if (b1 && b2 && b1.date === b2.date) {
          const time1 = this.parseTime(b1.time)
          const time2 = this.parseTime(b2.time)
          const diffMinutes = Math.abs(time1 - time2)

          if (diffMinutes < 60) { // Within 1 hour
            return true
          }
        }
      }
    }

    return false
  }

  /**
   * Parse time string to minutes since midnight
   */
  private static parseTime(timeStr: string): number {
    const parts = timeStr.split(':')
    const hours = parts[0] ? Number(parts[0]) : 0
    const minutes = parts[1] ? Number(parts[1]) : 0
    return hours * 60 + minutes
  }

  /**
   * Update order item
   */
  static async updateOrderItem(orderId: string, itemIndex: number, changes: Partial<OrderItem>): Promise<boolean> {
    try {
      if (!supabase) {
        return false
      }

      const normalizedOrderId = orderId.replace(/[#\s]/g, '')

      // Get current order
      const { data: order, error: fetchError } = await supabase
        .from('orders')
        .select('items')
        .eq('order_id', normalizedOrderId)
        .single()

      if (fetchError || !order) {
        return false
      }

      // Update item
      const items = ((order as any).items || []) as OrderItem[]
      if (itemIndex >= 0 && itemIndex < items.length) {
        items[itemIndex] = { ...items[itemIndex], ...changes } as OrderItem
      } else {
        return false
      }

      // Update order
      const { error: updateError } = await (supabase
        .from('orders') as any)
        .update({ items })
        .eq('order_id', normalizedOrderId)

      return !updateError
    } catch (error) {
      console.error('Error updating order item:', error)
      return false
    }
  }

  /**
   * Update order status
   */
  static async updateOrderStatus(orderId: string, newStatus: string): Promise<boolean> {
    try {
      if (!supabase) {
        return false
      }

      const normalizedOrderId = orderId.replace(/[#\s]/g, '')

      const { error } = await (supabase
        .from('orders') as any)
        .update({ status: newStatus })
        .eq('order_id', normalizedOrderId)

      return !error
    } catch (error) {
      console.error('Error updating order status:', error)
      return false
    }
  }

  /**
   * Add note to order
   */
  static async addOrderNote(orderId: string, note: string): Promise<boolean> {
    try {
      if (!supabase) {
        return false
      }

      const normalizedOrderId = orderId.replace(/[#\s]/g, '')

      // Get current notes
      const { data: order, error: fetchError } = await supabase
        .from('orders')
        .select('notes')
        .eq('order_id', normalizedOrderId)
        .single()

      if (fetchError) {
        return false
      }

      const currentNotes = (order as any)?.notes || ''
      const updatedNotes = currentNotes ? `${currentNotes}\n${note}` : note

      const { error: updateError } = await (supabase
        .from('orders') as any)
        .update({ notes: updatedNotes })
        .eq('order_id', normalizedOrderId)

      return !updateError
    } catch (error) {
      console.error('Error adding order note:', error)
      return false
    }
  }

  /**
   * Update product stock
   */
  static async updateProductStock(productName: string, location: string, quantity: number): Promise<boolean> {
    try {
      if (!supabase) {
        return false
      }

      // Get current product
      const { data: product, error: fetchError } = await supabase
        .from('products')
        .select('stock')
        .ilike('product_name', `%${productName}%`)
        .limit(1)
        .single()

      if (fetchError || !product) {
        return false
      }

      // Update stock for location
      const stock = ((product as any).stock || []) as ProductStock[]
      const locationIndex = stock.findIndex((s: ProductStock) => 
        s.location?.toLowerCase().includes(location.toLowerCase())
      )

      if (locationIndex >= 0) {
        stock[locationIndex] = { ...stock[locationIndex], available: quantity } as ProductStock
      } else {
        stock.push({ location, available: quantity } as ProductStock)
      }

      const { error: updateError } = await (supabase
        .from('products') as any)
        .update({ stock })
        .eq('id', (product as any).id)

      return !updateError
    } catch (error) {
      console.error('Error updating product stock:', error)
      return false
    }
  }

  /**
   * Cancel booking
   */
  static async cancelBooking(bookingId: string): Promise<boolean> {
    try {
      if (!supabase) {
        return false
      }

      const { error } = await (supabase
        .from('bookings') as any)
        .update({ status: 'cancelled' })
        .eq('booking_id', bookingId)

      return !error
    } catch (error) {
      console.error('Error cancelling booking:', error)
      return false
    }
  }

  /**
   * Update booking time
   */
  static async updateBookingTime(bookingId: string, newTime: string, newStaff?: string): Promise<boolean> {
    try {
      if (!supabase) {
        return false
      }

      const updateData: any = { time: newTime }
      if (newStaff) {
        updateData.staff = newStaff
      }

      const { error } = await (supabase
        .from('bookings') as any)
        .update(updateData)
        .eq('booking_id', bookingId)

      return !error
    } catch (error) {
      console.error('Error updating booking time:', error)
      return false
    }
  }
}

