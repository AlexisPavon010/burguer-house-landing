"use client"

import type React from "react"
import { useEffect, useRef, useState } from "react"
import dynamic from "next/dynamic"
import { MapPin, Phone, User, CheckCircle, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { useCartStore } from "@/lib/store"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { OrderItem } from "@/types"
import { createOrder } from "@/actions/order"
import { generateOrderNumber } from "@/lib/utils"
import { toast } from "sonner"

const LocationMap = dynamic(() => import("@/components/location-map"), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-secondary" />,
})

interface OrderDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

interface DeliveryLocation {
  lat: number
  lng: number
}

const CUSTOMER_STORAGE_KEY = "burger-house-customer"

interface SavedCustomer {
  name: string
  phone: string
  address: string
  location: DeliveryLocation | null
}

function readSavedCustomer(): SavedCustomer | null {
  try {
    const raw = localStorage.getItem(CUSTOMER_STORAGE_KEY)
    if (!raw) return null

    const parsed = JSON.parse(raw) as Partial<SavedCustomer>
    const location = parsed.location
    const hasLocation =
      location != null &&
      typeof location.lat === "number" &&
      typeof location.lng === "number"

    return {
      name: typeof parsed.name === "string" ? parsed.name : "",
      phone: typeof parsed.phone === "string" ? parsed.phone : "",
      address: typeof parsed.address === "string" ? parsed.address : "",
      location: hasLocation ? { lat: location.lat, lng: location.lng } : null,
    }
  } catch {
    return null
  }
}

function saveCustomer(customer: SavedCustomer) {
  localStorage.setItem(CUSTOMER_STORAGE_KEY, JSON.stringify(customer))
}

export function OrderDialog({ open, onOpenChange }: OrderDialogProps) {
  const { items, getTotal, clearCart } = useCartStore()
  const [isConfirmed, setIsConfirmed] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isGeocoding, setIsGeocoding] = useState(false)
  const [orderNumber, setOrderNumber] = useState("")
  const [location, setLocation] = useState<DeliveryLocation | null>(null)
  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    address: "",
  })
  const skipNextGeocode = useRef(false)
  const formDataRef = useRef(formData)
  const locationRef = useRef(location)
  formDataRef.current = formData
  locationRef.current = location

  useEffect(() => {
    if (!open || isConfirmed) return

    const current = formDataRef.current
    if (current.name || current.phone || current.address || locationRef.current) return

    const saved = readSavedCustomer()
    if (!saved || (!saved.name && !saved.phone && !saved.address && !saved.location)) return

    skipNextGeocode.current = true
    setFormData({
      name: saved.name,
      phone: saved.phone,
      address: saved.address,
    })
    setLocation(saved.location)
  }, [open, isConfirmed])

  const total = getTotal()

  const formatPrice = (price: number) => {
    return `$${price.toLocaleString("es-AR")}`
  }

  const reverseGeocode = async (lat: number, lng: number) => {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`,
      { headers: { "Accept-Language": "es" } }
    )

    if (!response.ok) return null

    const data = await response.json()
    return typeof data.display_name === "string" ? data.display_name : null
  }

  const handleMapPositionChange = async (lat: number, lng: number) => {
    setLocation({ lat, lng })
    setIsGeocoding(true)

    try {
      const address = await reverseGeocode(lat, lng)
      if (address) {
        skipNextGeocode.current = true
        setFormData((current) => ({ ...current, address }))
      }
    } catch (error) {
      console.error("[Order] Reverse geocode failed:", error)
    } finally {
      setIsGeocoding(false)
    }
  }

  const handleAddressBlur = async () => {
    const query = formData.address.trim()
    if (!query || skipNextGeocode.current) {
      skipNextGeocode.current = false
      return
    }

    setIsGeocoding(true)
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(query)}`,
        { headers: { "Accept-Language": "es" } }
      )

      if (!response.ok) return

      const results = await response.json()
      const match = Array.isArray(results) ? results[0] : null
      if (match?.lat && match?.lon) {
        setLocation({ lat: Number(match.lat), lng: Number(match.lon) })
      }
    } catch (error) {
      console.error("[Order] Address geocode failed:", error)
    } finally {
      setIsGeocoding(false)
    }
  }

  const resetForm = () => {
    setIsConfirmed(false)
    setOrderNumber("")
    setLocation(null)
    setFormData({
      name: "",
      phone: "",
      address: "",
    })
  }

  const submitOrder = async () => {
    setIsSubmitting(true)

    const orderItems: OrderItem[] = items.map((item) => ({
      productId: item.id,
      name: item.name,
      price: item.price,
      quantity: item.quantity,
    }))

    const orderData = {
      orderNumber: generateOrderNumber(),
      customer: {
        name: formData.name,
        phone: formData.phone,
        address: formData.address,
        ...(location ? { lat: location.lat, lng: location.lng } : {}),
      },
      items: orderItems,
      total: total,
    }

    try {
      const result = await createOrder(orderData)

      if (result.success) {
        saveCustomer({
          name: formData.name,
          phone: formData.phone,
          address: formData.address,
          location,
        })
        setOrderNumber(result.order.orderNumber)
        toast.success("Pedido creado con éxito")
        setIsConfirmed(true)
      } else {
        console.error("[Order] Failed to create order:", result.error)
        toast.error("Error al procesar el pedido. Intenta nuevamente.")
      }
    } catch (error) {
      console.error("[Order] Error submitting order:", error)
      toast.error("Error de conexión. Intenta nuevamente.")
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    submitOrder()
  }

  const handleConfirm = () => {
    resetForm()
    clearCart()
    onOpenChange(false)
  }

  const handleClose = () => {
    if (isConfirmed) {
      handleConfirm()
    } else {
      onOpenChange(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-lg bg-card border-border max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="text-2xl text-foreground">
            {isConfirmed ? "Pedido Confirmado" : "Completar Pedido"}
          </DialogTitle>
        </DialogHeader>

        {isConfirmed ? (
          <div className="text-center py-6">
            <div className="w-20 h-20 bg-primary/20 rounded-full flex items-center justify-center mx-auto mb-6">
              <CheckCircle className="w-10 h-10 text-primary" />
            </div>
            <h3 className="text-2xl font-bold text-foreground mb-2">Gracias por tu pedido</h3>
            <p className="text-muted-foreground mb-6">Tu pedido está en camino. Tiempo estimado: 25-35 minutos.</p>
            <Card className="bg-secondary/50 border-border mb-6">
              <CardContent className="p-4">
                <p className="text-sm text-muted-foreground">Número de orden</p>
                <p className="text-xl font-bold text-primary">#{orderNumber}</p>
              </CardContent>
            </Card>
            <Button
              className="w-full bg-primary text-primary-foreground hover:bg-primary/90 font-bold py-6 rounded-full"
              onClick={handleConfirm}
            >
              Cerrar
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 overflow-y-auto pr-1">
            <div className="space-y-2">
              <Label htmlFor="name" className="text-foreground flex items-center gap-2">
                <User className="w-4 h-4 text-primary" />
                Nombre completo
              </Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Tu nombre"
                required
                className="bg-secondary border-border"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone" className="text-foreground flex items-center gap-2">
                <Phone className="w-4 h-4 text-primary" />
                Teléfono
              </Label>
              <Input
                id="phone"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                placeholder="+54 11 1234 5678"
                required
                className="bg-secondary border-border"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="address" className="text-foreground flex items-center gap-2">
                <MapPin className="w-4 h-4 text-primary" />
                Dirección de entrega
              </Label>
              <Input
                id="address"
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                onBlur={handleAddressBlur}
                placeholder="Calle, número, ciudad"
                required
                className="bg-secondary border-border"
              />
            </div>

            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">O selecciona tu ubicación en el mapa:</p>
              <div className="h-56 overflow-hidden rounded-xl border border-border">
                {open && <LocationMap position={location} onPositionChange={handleMapPositionChange} />}
              </div>
              {isGeocoding && (
                <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  Obteniendo dirección...
                </p>
              )}
            </div>

            <Card className="bg-secondary/50 border-border">
              <CardContent className="p-4">
                <h3 className="font-semibold text-foreground mb-3">Resumen del pedido</h3>
                <div className="space-y-2 text-sm">
                  {items.map((item) => (
                    <div key={item.id} className="flex justify-between text-muted-foreground">
                      <span>
                        {item.quantity}x {item.name}
                      </span>
                      <span>{formatPrice(item.price * item.quantity)}</span>
                    </div>
                  ))}
                  <Separator className="bg-border my-2" />
                  <div className="flex justify-between font-bold text-foreground">
                    <span>Total</span>
                    <span className="text-primary">{formatPrice(total)}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Button
              type="submit"
              className="w-full bg-primary text-primary-foreground hover:bg-primary/90 font-bold py-6 rounded-full"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Procesando...
                </>
              ) : (
                `Realizar Pedido - ${formatPrice(total)}`
              )}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
