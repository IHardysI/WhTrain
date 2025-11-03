import type { Message, OrderContext, SuggestedAction } from "@/shared/types/message"

export const mockMessages: Message[] = [
  {
    id: "1",
    sender: "Tomáš Novák",
    subject: "Size change request for order #45781",
    preview: "Hi, I need to change the size of my ordered sneakers from 42 to 43...",
    timestamp: "today",
    isRead: false,
    category: "order-change",
  },
  {
    id: "2",
    sender: "Sarah Johnson",
    subject: "Product availability inquiry",
    preview: "Hello, I wanted to ask if the Nike Air Max is available in size 41...",
    timestamp: "2 hours ago",
    isRead: false,
    category: "product-availability",
  },
  {
    id: "3",
    sender: "Michael Chen",
    subject: "Double booking issue",
    preview: "I accidentally placed two orders and would like to cancel one of them...",
    timestamp: "yesterday",
    isRead: true,
    category: "double-booking",
  },
]

export const mockOrderContext: OrderContext = {
  orderId: "#45781",
  createdDate: "Sept 25",
  status: "awaiting shipment",
  items: [
    {
      name: "Nike Air",
      size: "42",
      quantity: 1,
      stockAvailable: 12,
    },
  ],
}

export const mockSuggestedActions: SuggestedAction[] = [
  {
    id: "1",
    type: "update",
    title: "Update Order",
    description: "Change size from 42 to 43 in the order system.",
    priority: "high",
  },
  {
    id: "2",
    type: "send",
    title: "Send Confirmation",
    description: "Confirm to the customer that the change has been made.",
    priority: "high",
  },
  {
    id: "3",
    type: "note",
    title: "Add Note",
    description: "Internal note for the warehouse worker about the size change.",
    priority: "medium",
  },
]
