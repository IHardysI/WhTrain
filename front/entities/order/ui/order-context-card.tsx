import { Card } from "@/components/ui/card"
import type { OrderContext } from "@/shared/types/message"
import { Package, Calendar, AlertCircle } from "lucide-react"

interface OrderContextCardProps {
  order: OrderContext
}

export function OrderContextCard({ order }: OrderContextCardProps) {
  return (
    <Card className="p-6">
      <div className="flex items-center gap-2 mb-4">
        <Package className="w-5 h-5 text-primary" />
        <h3 className="font-semibold text-foreground">Order Context</h3>
      </div>

      <div className="space-y-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm text-muted-foreground">Order ID</p>
            <p className="font-mono font-semibold text-foreground">{order.orderId}</p>
          </div>
          <div className="text-right">
            <p className="text-sm text-muted-foreground">Status</p>
            <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-accent/20 text-accent-foreground">
              <AlertCircle className="w-3 h-3" />
              <span className="text-xs font-medium">{order.status}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 text-sm">
          <Calendar className="w-4 h-4 text-muted-foreground" />
          <span className="text-muted-foreground">Created on</span>
          <span className="font-medium text-foreground">{order.createdDate}</span>
        </div>

        <div className="pt-4 border-t border-border">
          <p className="text-sm font-medium text-foreground mb-3">Items</p>
          {order.items.map((item, index) => (
            <div key={index} className="flex items-start justify-between py-2">
              <div>
                <p className="font-medium text-foreground">{item.name}</p>
                <div className="flex gap-2 mt-1">
                  {item.size && <p className="text-sm text-muted-foreground">Size: {item.size}</p>}
                  {item.color && <p className="text-sm text-muted-foreground">Color: {item.color}</p>}
                  <p className="text-sm text-muted-foreground">Qty: {item.quantity}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </Card>
  )
}
