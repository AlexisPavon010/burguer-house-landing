export interface Product {
  id: number
  name: string
  description: string
  price: number
  image: string
  category: string
  featured?: boolean
}

export interface CartItem extends Product {
  quantity: number
}

export interface OrderItem {
  productId: number
  name: string
  price: number
  quantity: number
}

export interface OrderCustomer {
  name: string
  phone: string
  address: string
  lat?: number
  lng?: number
}

export interface Order {
  id?: number
  orderNumber: string
  customerName?: string | null
  customerPhone?: string | null
  deliveryAddress?: string | null
  lat?: number | null
  lng?: number | null
  items: OrderItem[]
  total: number
  status: "pending" | "confirmed" | "preparing" | "delivered" | "cancelled"
  createdAt: Date
  updatedAt: Date
}
