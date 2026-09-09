"use client";

import { useEffect, useRef, useCallback } from "react";
import { X, ChevronLeft, ChevronRight, Share } from "lucide-react";
import { Photo } from "@/lib/types";

interface LightboxProps {
  isOpen: boolean;
  activePhotoIndex: number;
  photos: Photo[];
  onClose: () => void;
  onNavigate: (newIndex: number) => void;
  onShareClick: () => void;
}

export function Lightbox({
  isOpen,
  activePhotoIndex,
  photos,
  onClose,
  onNavigate,
  onShareClick,
}: LightboxProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const lastActiveElementRef = useRef<HTMLElement | null>(null);

  const totalPhotos = photos.length;
  const currentPhoto = photos[activePhotoIndex] || photos[0];

  const handlePrev = useCallback(() => {
    onNavigate((activePhotoIndex - 1 + totalPhotos) % totalPhotos);
  }, [activePhotoIndex, totalPhotos, onNavigate]);

  const handleNext = useCallback(() => {
    onNavigate((activePhotoIndex + 1) % totalPhotos);
  }, [activePhotoIndex, totalPhotos, onNavigate]);

  // Keyboard navigation & focus trap
  useEffect(() => {
    if (!isOpen) return;

    lastActiveElementRef.current = document.activeElement as HTMLElement;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        handlePrev();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        handleNext();
      } else if (e.key === "Tab") {
        // Simple focus trap within lightbox
        if (containerRef.current) {
          const focusableElements = containerRef.current.querySelectorAll(
            'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
          );
          const firstElement = focusableElements[0] as HTMLElement;
          const lastElement = focusableElements[focusableElements.length - 1] as HTMLElement;

          if (e.shiftKey) {
            if (document.activeElement === firstElement) {
              lastElement?.focus();
              e.preventDefault();
            }
          } else {
            if (document.activeElement === lastElement) {
              firstElement?.focus();
              e.preventDefault();
            }
          }
        }
      }
    };

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    // Initial focus on close button
    setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 50);

    return () => {
      document.body.style.overflow = "auto";
      window.removeEventListener("keydown", handleKeyDown);
      if (lastActiveElementRef.current) {
        lastActiveElementRef.current.focus();
      }
    };
  }, [isOpen, onClose, handlePrev, handleNext]);

  if (!isOpen || !currentPhoto) return null;

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-50 bg-black/95 flex flex-col justify-between select-none animate-fade-in text-white"
      role="dialog"
      aria-modal="true"
      aria-label={`Photo ${activePhotoIndex + 1} of ${totalPhotos}`}
    >
      {/* Top Controls Bar */}
      <header className="px-6 py-5 flex items-center justify-between z-20">
        {/* Close button with X */}
        <button
          ref={closeBtnRef}
          onClick={onClose}
          className="flex items-center gap-2 text-white/90 hover:text-white px-3 py-2 rounded-full hover:bg-white/10 transition-colors focus:outline-none focus:ring-2 focus:ring-white"
          aria-label="Close photo viewer (Press Esc)"
        >
          <X className="w-5 h-5 stroke-[2]" />
          <span className="text-sm font-semibold">Close</span>
        </button>

        {/* Counter */}
        <div className="text-sm font-medium tracking-wide text-white/80">
          {activePhotoIndex + 1} / {totalPhotos}
        </div>

        {/* Share Button */}
        <div className="flex items-center gap-2">
          <button
            onClick={onShareClick}
            className="p-2 rounded-full hover:bg-white/10 transition-colors text-white/90 hover:text-white focus:outline-none focus:ring-2 focus:ring-white"
            aria-label="Share photo"
          >
            <Share className="w-4 h-4 stroke-[2]" />
          </button>
        </div>
      </header>

      {/* Main Image Stage */}
      <div className="relative flex-1 flex items-center justify-center px-4 md:px-16 overflow-hidden">
        {/* Previous Button */}
        <button
          onClick={handlePrev}
          className="absolute left-6 z-20 w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 border border-white/20 flex items-center justify-center text-white backdrop-blur-xs transition-all focus:outline-none focus:ring-2 focus:ring-white"
          aria-label="Previous photo (Press Left Arrow)"
        >
          <ChevronLeft className="w-6 h-6 stroke-[2]" />
        </button>

        {/* Current Photo with smooth cross-fade */}
        <div className="relative max-w-5xl max-h-[75vh] flex items-center justify-center">
          <img
            key={currentPhoto.id}
            src={currentPhoto.storagePath}
            alt={currentPhoto.caption || `${currentPhoto.roomLabel} view`}
            className="max-h-[75vh] max-w-full object-contain rounded-lg shadow-2xl transition-opacity duration-300 animate-scale-up"
          />
        </div>

        {/* Next Button */}
        <button
          onClick={handleNext}
          className="absolute right-6 z-20 w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 border border-white/20 flex items-center justify-center text-white backdrop-blur-xs transition-all focus:outline-none focus:ring-2 focus:ring-white"
          aria-label="Next photo (Press Right Arrow)"
        >
          <ChevronRight className="w-6 h-6 stroke-[2]" />
        </button>
      </div>

      {/* Bottom Caption Bar */}
      <footer className="px-6 py-6 text-center max-w-3xl mx-auto w-full">
        <div className="text-xs uppercase tracking-widest text-white/60 font-semibold mb-1">
          {currentPhoto.roomLabel}
        </div>
        {currentPhoto.caption && (
          <p className="text-sm text-white/90 font-light leading-relaxed">
            {currentPhoto.caption}
          </p>
        )}
      </footer>
    </div>
  );
}
