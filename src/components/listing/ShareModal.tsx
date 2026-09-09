"use client";

import { useEffect, useState } from "react";
import { X, Copy, Check, Mail, MessageCircle, Send } from "lucide-react";
import { Listing } from "@/lib/types";

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  listing: Listing;
}

export function ShareModal({ isOpen, onClose, listing }: ShareModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleKeyDown);
    } else {
      document.body.style.overflow = "auto";
    }
    return () => {
      document.body.style.overflow = "auto";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCopy = () => {
    if (typeof window !== "undefined") {
      navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    }
  };

  const shareOptions = [
    {
      label: copied ? "Link Copied!" : "Copy Link",
      icon: copied ? Check : Copy,
      onClick: handleCopy,
      color: copied ? "text-emerald-600 bg-emerald-50 border-emerald-200" : "",
    },
    {
      label: "Email",
      icon: Mail,
      onClick: () => window.open(`mailto:?subject=${encodeURIComponent(listing.title)}&body=${encodeURIComponent(window.location.href)}`),
    },
    {
      label: "WhatsApp",
      icon: MessageCircle,
      onClick: () => window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(listing.title + " " + window.location.href)}`),
    },
    {
      label: "Messenger",
      icon: Send,
      onClick: () => window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(window.location.href)}`),
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
    >
      <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl p-6 animate-scale-up">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-[#EBEBEB]">
          <h3 id="share-modal-title" className="text-lg font-semibold text-[#222222]">
            Share this place
          </h3>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-gray-100 transition-colors focus:outline-none focus:ring-2 focus:ring-black"
            aria-label="Close share dialog"
          >
            <X className="w-5 h-5 stroke-[2]" />
          </button>
        </div>

        {/* Listing preview */}
        <div className="flex items-center gap-4 my-6 p-3 bg-[#F7F7F7] rounded-xl border border-gray-200">
          <img
            src={listing.photos[0]?.storagePath}
            alt={listing.title}
            className="w-16 h-16 rounded-lg object-cover"
          />
          <div className="overflow-hidden">
            <h4 className="text-sm font-semibold text-[#222222] truncate">{listing.title}</h4>
            <p className="text-xs text-[#717171] truncate">{listing.subtitle}</p>
            <p className="text-xs font-semibold text-[#222222] mt-1">★ {listing.rating.toFixed(2)} · {listing.reviewsCount} reviews</p>
          </div>
        </div>

        {/* Share Action Grid */}
        <div className="grid grid-cols-2 gap-3">
          {shareOptions.map((opt, i) => {
            const Icon = opt.icon;
            return (
              <button
                key={i}
                onClick={opt.onClick}
                className={`flex items-center gap-3 p-3.5 border border-gray-300 rounded-xl hover:bg-gray-50 active:scale-95 transition-all text-sm font-medium text-[#222222] ${opt.color || ""}`}
              >
                <Icon className="w-5 h-5 text-gray-700" />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
