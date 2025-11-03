import { Card } from "@/components/ui/card"
import type { ProductContext } from "@/shared/types/message"
import { Package, MapPin, Clock } from "lucide-react"

interface ProductContextCardProps {
  product: ProductContext
}

export function ProductContextCard({ product }: ProductContextCardProps) {
  return (
    <Card className="p-6">
      <div className="flex items-center gap-2 mb-4">
        <Package className="w-5 h-5 text-primary" />
        <h3 className="font-semibold text-foreground">Product Context</h3>
      </div>

      <div className="space-y-4">
        <div>
          <p className="text-sm text-muted-foreground mb-1">Product Name</p>
          <p className="font-semibold text-foreground">{product.productName}</p>
        </div>

        <div className="pt-4 border-t border-border">
          <p className="text-sm font-medium text-foreground mb-3">Stock Levels</p>
          {product.stock.length === 0 ? (
            <p className="text-sm text-muted-foreground">No stock information available</p>
          ) : (
            <div className="space-y-3">
              {product.stock.map((stock, index) => (
                <div key={index} className="flex items-start justify-between p-3 bg-accent/5 rounded-md">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-muted-foreground" />
                    <div>
                      <p className="font-medium text-foreground">{stock.location}</p>
                      {stock.transferTime && (
                        <div className="flex items-center gap-1 mt-1">
                          <Clock className="w-3 h-3 text-muted-foreground" />
                          <p className="text-xs text-muted-foreground">Transfer: {stock.transferTime}</p>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-muted-foreground">Available</p>
                    <p className="font-semibold text-foreground">{stock.available} units</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Card>
  )
}


