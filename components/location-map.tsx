"use client"

import { useEffect } from "react"
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet"
import L from "leaflet"
import "leaflet/dist/leaflet.css"

const markerIcon = L.icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
})

export const DEFAULT_MAP_CENTER: [number, number] = [-26.5661, -54.757]

interface LocationMapProps {
  position: { lat: number; lng: number } | null
  onPositionChange: (lat: number, lng: number) => void
}

function ClickHandler({ onPositionChange }: { onPositionChange: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onPositionChange(e.latlng.lat, e.latlng.lng)
    },
  })
  return null
}

function Recenter({ position }: { position: { lat: number; lng: number } }) {
  const map = useMap()

  useEffect(() => {
    map.flyTo([position.lat, position.lng], Math.max(map.getZoom(), 15), { duration: 0.6 })
  }, [position.lat, position.lng, map])

  return null
}

function InvalidateSize() {
  const map = useMap()

  useEffect(() => {
    const timer = window.setTimeout(() => map.invalidateSize(), 250)
    return () => window.clearTimeout(timer)
  }, [map])

  return null
}

export default function LocationMap({ position, onPositionChange }: LocationMapProps) {
  const center: [number, number] = position ? [position.lat, position.lng] : DEFAULT_MAP_CENTER

  return (
    <MapContainer
      center={center}
      zoom={14}
      scrollWheelZoom
      className="h-full w-full"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <ClickHandler onPositionChange={onPositionChange} />
      <InvalidateSize />
      {position && (
        <>
          <Marker position={[position.lat, position.lng]} icon={markerIcon} />
          <Recenter position={position} />
        </>
      )}
    </MapContainer>
  )
}
