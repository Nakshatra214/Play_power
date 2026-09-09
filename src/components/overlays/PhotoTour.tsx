"use client";

import { useEffect, useRef } from "react";
import { X, Share } from "lucide-react";
import { Photo } from "@/lib/types";

interface PhotoTourProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectPhoto: (photoIndex: number) => void;
  photos: Photo[];
  onShareClick: () => void;
}

export function PhotoTour({
  isOpen,
  onClose,
  onSelectPhoto,
  photos,
  onShareClick,
}: PhotoTourProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const scrollPosRef = useRef<number>(0);

  // Group photos by roomLabel
  const groupedRooms = photos.reduce((acc, photo, idx) => {
    const room = photo.roomLabel || "Property Photos";
    if (!acc[room]) acc[room] = [];
    acc[room].push({ photo, originalIndex: idx });
    return acc;
  }, {} as Record<string, { photo: Photo; originalIndex: number }[]>);

  // Body scroll lock & restore
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    if (isOpen) {
      scrollPosRef.current = window.scrollY;
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleKeyDown);
    } else {
      document.body.style.overflow = "auto";
      if (scrollPosRef.current) {
        window.scrollTo(0, scrollPosRef.current);
      }
    }

    return () => {
      document.body.style.overflow = "auto";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-white flex flex-col animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Photo tour of the property"
    >
      {/* Sticky Header */}
      <header className="sticky top-0 left-0 right-0 h-18 bg-white/95 backdrop-blur-md border-b border-[#EBEBEB] px-6 flex items-center justify-between z-20">
        <button
          onClick={onClose}
          className="flex items-center gap-2 p-2 -ml-2 rounded-full hover:bg-gray-100 transition-colors focus:outline-none focus:ring-2 focus:ring-black"
          aria-label="Close photo tour"
        >
          <X className="w-5 h-5 stroke-[2.2] text-[#222222]" />
        </button>

        <h2 className="text-sm font-semibold text-[#222222]">
          Photo tour
        </h2>

        <div className="flex items-center gap-2">
          <button
            onClick={onShareClick}
            className="flex items-center gap-2 p-2 rounded-full hover:bg-gray-100 transition-colors focus:outline-none focus:ring-2 focus:ring-black text-[#222222]"
            aria-label="Share photos"
          >
            <Share className="w-4 h-4 stroke-[2]" />
          </button>
        </div>
      </header>

      {/* Main Scrollable Gallery Container */}
      <main
        ref={containerRef}
        className="flex-1 overflow-y-auto custom-scrollbar px-6 py-10 max-w-5xl mx-auto w-full"
      >
        <div className="space-y-16">
          {Object.entries(groupedRooms).map(([roomName, items]) => (
            <section key={roomName} aria-labelledby={`heading-${roomName}`}>
              <h3
                id={`heading-${roomName}`}
                className="text-2xl font-bold text-[#222222] mb-6 pb-2 border-b border-gray-100"
              >
                {roomName}
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {items.map(({ photo, originalIndex }) => (
                  <article
                    key={photo.id}
                    onClick={() => onSelectPhoto(originalIndex)}
                    className="group cursor-pointer space-y-2 select-none"
                    role="button"
                    tabIndex={0}
                    aria-label={`View ${photo.roomLabel}: ${photo.caption || "Click to enlarge"}`}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelectPhoto(originalIndex);
                      }
                    }}
                  >
                    <div className="relative aspect-4/3 rounded-xl overflow-hidden bg-gray-100 border border-gray-200">
                      <img
                        src={photo.storagePath}
                        alt={photo.caption || photo.roomLabel}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors duration-200" />
                    </div>

                    {photo.caption && (
                      <p className="text-sm text-[#717171] leading-relaxed group-hover:text-[#222222] transition-colors">
                        {photo.caption}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}
