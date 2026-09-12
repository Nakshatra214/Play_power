"use client";

import { MapPin, Navigation } from "lucide-react";

interface LocationMapProps {
  title?: string;
  city: string;
  state: string;
  country: string;
  latitude: number;
  longitude: number;
}

export function LocationMap({ title, city, state, country, latitude, longitude }: LocationMapProps) {
  const safeLat = typeof latitude === "number" && !isNaN(latitude) ? latitude : 20.5937;
  const safeLon = typeof longitude === "number" && !isNaN(longitude) ? longitude : 78.9629;

  return (
    <div className="py-8 border-b border-[#EBEBEB]">
      <h3 className="text-[22px] font-semibold text-[#222222] mb-2">
        Where you&apos;ll be
      </h3>
      <p className="text-base text-[#222222] mb-6">
        {city}{state ? `, ${state}` : ""}{country ? `, ${country}` : ""}
      </p>

      {/* Styled Interactive Map Container */}
      <div className="relative w-full h-[440px] rounded-2xl overflow-hidden border border-gray-200 shadow-inner bg-[#E5E3DF]">
        {/* Vector stylized topographical map background */}
        <div 
          className="absolute inset-0 bg-cover bg-center opacity-85"
          style={{
            backgroundImage: `url('https://images.unsplash.com/photo-1524661135-423995f22d0b?auto=format&fit=crop&w=1600&q=80')`,
            filter: "saturate(0.6) contrast(1.1)",
          }}
        />

        {/* Ambient Darkened Map Overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-black/20" />

        {/* Custom Pulsing Airbnb Pin */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
          {/* Pulse ring */}
          <div className="relative flex items-center justify-center">
            <span className="animate-ping absolute inline-flex h-16 w-16 rounded-full bg-[#FF385C] opacity-40" />
            <div className="relative w-12 h-12 bg-[#FF385C] rounded-full shadow-2xl flex items-center justify-center border-2 border-white text-white">
              <MapPin className="w-6 h-6 fill-white stroke-[#FF385C]" />
            </div>
          </div>
          <div className="mt-2 bg-white/95 backdrop-blur-xs px-3 py-1 rounded-full shadow-lg text-xs font-bold text-[#222222] border border-gray-100 flex items-center gap-1.5 max-w-[260px] truncate">
            <span className="truncate">{title || `${city}, ${country}`}</span>
          </div>
        </div>

        {/* Bottom Map Info Bar */}
        <div className="absolute bottom-4 left-4 right-4 bg-white/95 backdrop-blur-xs p-4 rounded-xl shadow-lg border border-gray-200 flex items-center justify-between">
          <div>
            <div className="text-sm font-semibold text-[#222222]">
              {city}{state ? `, ${state}` : ""}{country ? `, ${country}` : ""}
            </div>
            <div className="text-xs text-[#717171] mt-0.5">
              Exact location provided after booking · Lat: {safeLat.toFixed(4)}, Lon: {safeLon.toFixed(4)}
            </div>
          </div>
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${safeLat},${safeLon}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 bg-[#222222] text-white rounded-lg hover:bg-black transition-colors"
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>Open in Maps</span>
          </a>
        </div>
      </div>

      <div className="mt-6 text-[15px] leading-6 text-[#222222]">
        <p className="font-semibold mb-1">Getting around</p>
        <p className="text-[#717171]">
          Conveniently located in {city}, offering seamless access to local transit, cultural landmarks, authentic dining, and markets. Exact address details and check-in instructions are provided upon booking confirmation.
        </p>
      </div>
    </div>
  );
}
