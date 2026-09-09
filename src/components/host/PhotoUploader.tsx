"use client";

import { useState, useRef } from "react";
import Image from "next/image";
import { Upload, Trash2, Star, ArrowUp, ArrowDown, Loader2, AlertCircle } from "lucide-react";
import { HostListingPhoto } from "@/lib/data/host-listings";

interface PhotoUploaderProps {
  listingId: string;
  photos: HostListingPhoto[];
  onPhotosChange: (photos: HostListingPhoto[]) => void;
}

export function PhotoUploader({ listingId, photos, onPhotosChange }: PhotoUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [activePhotoActionId, setActivePhotoActionId] = useState<string | null>(null);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploadError(null);
    setIsUploading(true);

    try {
      const uploadedList = [...photos];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];

        // Client-side quick checks
        const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
        if (!allowedTypes.includes(file.type.toLowerCase())) {
          throw new Error(`File "${file.name}" has an unsupported format. Only JPEG, PNG, and WEBP are allowed.`);
        }
        if (file.size > 5 * 1024 * 1024) {
          throw new Error(`File "${file.name}" exceeds the 5MB size limit.`);
        }

        const formData = new FormData();
        formData.append("file", file);
        if (uploadedList.length === 0 && i === 0) {
          formData.append("isHero", "true");
        }

        const res = await fetch(`/api/host/listings/${listingId}/photos`, {
          method: "POST",
          body: formData,
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error?.message || "Failed to upload photo");
        }

        const newPhoto: HostListingPhoto = data.data.photo;
        uploadedList.push(newPhoto);
      }

      onPhotosChange(uploadedList);
    } catch (err: unknown) {
      console.error("Photo upload error:", err);
      setUploadError(err instanceof Error ? err.message : "Failed to upload photo");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleDelete = async (photoId: string) => {
    if (!confirm("Are you sure you want to delete this photo?")) return;

    setUploadError(null);
    setActivePhotoActionId(photoId);

    try {
      const res = await fetch(`/api/host/listings/${listingId}/photos/${photoId}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data?.error?.message || "Failed to delete photo");
      }

      const updated = photos.filter((p) => p.id !== photoId);
      // If deleted photo was hero and others exist, make first one hero
      if (photos.find((p) => p.id === photoId)?.isHero && updated.length > 0) {
        updated[0].isHero = true;
      }
      onPhotosChange(updated);
    } catch (err: unknown) {
      console.error("Delete photo error:", err);
      setUploadError(err instanceof Error ? err.message : "Failed to delete photo");
    } finally {
      setActivePhotoActionId(null);
    }
  };

  const handleSetHero = async (photoId: string) => {
    setUploadError(null);
    setActivePhotoActionId(photoId);

    try {
      const updatedPhotos = photos.map((p, idx) => ({
        id: p.id,
        displayOrder: idx,
        isHero: p.id === photoId,
      }));

      const res = await fetch(`/api/host/listings/${listingId}/photos/reorder`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ photos: updatedPhotos }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message || "Failed to set cover photo");
      }

      onPhotosChange(data.data.photos);
    } catch (err: unknown) {
      console.error("Set cover error:", err);
      setUploadError(err instanceof Error ? err.message : "Failed to set cover photo");
    } finally {
      setActivePhotoActionId(null);
    }
  };

  const handleMove = async (index: number, direction: "up" | "down") => {
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= photos.length) return;

    const newPhotos = [...photos];
    const temp = newPhotos[index];
    newPhotos[index] = newPhotos[targetIndex];
    newPhotos[targetIndex] = temp;

    const payload = newPhotos.map((p, idx) => ({
      id: p.id,
      displayOrder: idx,
      isHero: p.isHero,
    }));

    try {
      const res = await fetch(`/api/host/listings/${listingId}/photos/reorder`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ photos: payload }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message || "Failed to reorder photos");
      }

      onPhotosChange(data.data.photos);
    } catch (err: unknown) {
      console.error("Reorder error:", err);
      setUploadError(err instanceof Error ? err.message : "Failed to reorder photos");
    }
  };

  return (
    <div className="space-y-6">
      {/* Upload area */}
      <div
        onClick={() => !isUploading && fileInputRef.current?.click()}
        className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-colors ${
          isUploading
            ? "bg-gray-50 border-gray-300 cursor-not-allowed"
            : "border-gray-300 hover:border-black hover:bg-gray-50/50"
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          onChange={handleFileSelect}
          disabled={isUploading}
          className="hidden"
          aria-label="Upload listing photos"
        />

        <div className="flex flex-col items-center justify-center gap-3">
          {isUploading ? (
            <>
              <Loader2 className="w-10 h-10 text-[#FF385C] animate-spin" />
              <p className="font-semibold text-gray-700">Uploading photo to Supabase Storage...</p>
              <p className="text-xs text-gray-500">Please wait while the image is verified and saved.</p>
            </>
          ) : (
            <>
              <div className="w-12 h-12 rounded-full bg-red-50 text-[#FF385C] flex items-center justify-center">
                <Upload className="w-6 h-6" />
              </div>
              <div>
                <p className="font-semibold text-[#222222]">
                  Click to browse photos or drag and drop
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  Supported formats: JPEG, PNG, WEBP (Max 5MB each)
                </p>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Error alert */}
      {uploadError && (
        <div className="flex items-center gap-2 p-3.5 bg-red-50 text-red-700 rounded-xl border border-red-200 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{uploadError}</span>
        </div>
      )}

      {/* Photo Grid */}
      {photos.length > 0 ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold text-gray-900">
              Listing Photos ({photos.length})
            </h4>
            <p className="text-xs text-gray-500">
              The cover photo will be displayed prominently on search cards.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {photos.map((photo, index) => (
              <div
                key={photo.id}
                className="group relative bg-gray-100 rounded-xl overflow-hidden border border-gray-200 aspect-[4/3] flex flex-col justify-between"
              >
                {/* Photo Thumbnail */}
                <Image
                  src={photo.storagePath}
                  alt={photo.caption || `Listing photo ${index + 1}`}
                  fill
                  className="object-cover"
                  sizes="(max-width: 768px) 100vw, 33vw"
                />

                {/* Hero Badge */}
                {photo.isHero && (
                  <div className="absolute top-2 left-2 z-10 bg-[#FF385C] text-white text-xs font-bold px-2.5 py-1 rounded-full shadow flex items-center gap-1">
                    <Star className="w-3 h-3 fill-current" />
                    <span>Cover Photo</span>
                  </div>
                )}

                {/* Controls overlay */}
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity p-2 flex flex-col justify-between z-20">
                  <div className="flex justify-end gap-1.5">
                    {/* Move Up */}
                    {index > 0 && (
                      <button
                        type="button"
                        onClick={() => handleMove(index, "up")}
                        className="p-1.5 bg-white text-gray-800 rounded-md hover:bg-gray-100 shadow"
                        title="Move photo earlier"
                        aria-label="Move photo earlier"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {/* Move Down */}
                    {index < photos.length - 1 && (
                      <button
                        type="button"
                        onClick={() => handleMove(index, "down")}
                        className="p-1.5 bg-white text-gray-800 rounded-md hover:bg-gray-100 shadow"
                        title="Move photo later"
                        aria-label="Move photo later"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {/* Delete */}
                    <button
                      type="button"
                      onClick={() => handleDelete(photo.id)}
                      disabled={activePhotoActionId === photo.id}
                      className="p-1.5 bg-red-600 text-white rounded-md hover:bg-red-700 shadow disabled:opacity-50"
                      title="Delete photo"
                      aria-label="Delete photo"
                    >
                      {activePhotoActionId === photo.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  {/* Make Hero Button */}
                  {!photo.isHero && (
                    <button
                      type="button"
                      onClick={() => handleSetHero(photo.id)}
                      disabled={activePhotoActionId === photo.id}
                      className="w-full bg-white/90 hover:bg-white text-gray-900 text-xs font-semibold py-1.5 px-2 rounded-md shadow backdrop-blur-sm transition-colors flex items-center justify-center gap-1.5"
                    >
                      <Star className="w-3 h-3 text-[#FF385C]" />
                      <span>Set as Cover Photo</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <p className="text-xs text-amber-600 font-medium">
          * At least 1 photo is required before this listing can be published.
        </p>
      )}
    </div>
  );
}
