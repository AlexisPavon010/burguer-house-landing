"use server"

import { prisma } from "@/lib/prisma"

type CreateOrderItemInput = {
  productId: number | string
  name: string
  price: number
  quantity: number
}

type CreateOrderInput = {
  orderNumber: string
  customer: {
    name: string
    phone: string
    address: string
    lat?: number
    lng?: number
  }
  items: CreateOrderItemInput[]
  total: number
}

export const createOrder = async (orderData: CreateOrderInput) => {
  try {
    const newOrder = await prisma.order.create({
      data: {
        orderNumber: orderData.orderNumber,
        customerName: orderData.customer.name,
        customerPhone: orderData.customer.phone,
        deliveryAddress: orderData.customer.address,
        lat: orderData.customer.lat,
        lng: orderData.customer.lng,
        status: "pending",
        total: orderData.total,
        items: {
          create: orderData.items.map((item) => ({
            productId: String(item.productId),
            productCode: String(item.productId),
            productName: item.name,
            unit: "un",
            unitPrice: item.price,
            quantity: item.quantity,
            lineTotal: item.price * item.quantity,
          })),
        },
        statusHistory: {
          create: {
            fromStatus: "created",
            toStatus: "pending",
            note: "Pedido creado desde la landing",
          },
        },
      },
      include: {
        items: true,
        statusHistory: true,
      },
    })

    return {
      success: true,
      message: "Order created successfully",
      order: JSON.parse(JSON.stringify(newOrder)),
    }
  } catch (error) {
    console.error("Error creating order:", error)
    return { success: false, message: "Failed to create order", error }
  }
}
