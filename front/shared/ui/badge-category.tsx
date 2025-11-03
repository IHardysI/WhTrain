import { Badge } from "@/components/ui/badge"

interface BadgeCategoryProps {
  category: "order-change" | "product-availability" | "double-booking" | "general"
}

export function BadgeCategory({ category }: BadgeCategoryProps) {
  const variants = {
    "order-change": { label: "Order Change", className: "bg-accent/20 text-accent-foreground border-accent/30" },
    "product-availability": {
      label: "Product Availability",
      className: "bg-chart-2/20 text-chart-2 border-chart-2/30",
    },
    "double-booking": {
      label: "Double Booking",
      className: "bg-destructive/20 text-destructive-foreground border-destructive/30",
    },
    general: { label: "General", className: "bg-muted text-muted-foreground border-border" },
  }

  const variant = variants[category]

  return (
    <Badge variant="outline" className={variant.className}>
      {variant.label}
    </Badge>
  )
}
