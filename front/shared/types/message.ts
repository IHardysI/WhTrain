export interface Message {
  id: string
  sender: string
  senderEmail: string
  subject: string
  preview: string
  timestamp: string
  isRead: boolean
  category: "order-change" | "product-availability" | "double-booking" | "general"
  isRealPerson: boolean
}

export interface OrderContext {
  orderId: string
  customerEmail: string
  createdDate: string
  status: string
  items: OrderItem[]
  notes?: string | null
}

export interface OrderItem {
  name: string
  size?: string | number
  quantity: number
  color?: string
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

export interface DynamicAction {
  actionType: string
  parameters: Record<string, any>
  description: string
  databaseChange: string
}

export interface SuggestedAction {
  id: string
  type: "update" | "send" | "note"
  title: string
  description: string
  priority: "high" | "medium" | "low"
}
