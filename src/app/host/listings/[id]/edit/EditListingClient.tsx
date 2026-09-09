"use client";

import { useState } from "react";
import Link from "next/link";
import { HostNavbar } from "@/components/host/HostNavbar";
import { PhotoUploader } from "@/components/host/PhotoUploader";
import { HostListingDetail, AmenityOption, HostListingPhoto } from "@/lib/data/host-listings";
import {
  Save,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Eye,
  Archive,
  ArrowLeft,
  DollarSign,
} from "lucide-react";

interface EditListingClientProps {
  initialListing: HostListingDetail;
  availableAmenities: AmenityOption[];
}

const PROPERTY_TYPES = [
  "Entire villa",
  "Entire house",
  "Entire apartment",
  "Entire cabin",
  "Entire chalet",
  "Entire cottage",
  "Private room",
  "Luxury suite",
];

export function EditListingClient({
  initialListing,
  availableAmenities,
}: EditListingClientProps) {
  const [listing, setListing] = useState<HostListingDetail>(initialListing);
  const [photos, setPhotos] = useState<HostListingPhoto[]>(initialListing.photos);

  // Form fields
  const [title, setTitle] = useState(initialListing.title);
  const [subtitle, setSubtitle] = useState(initialListing.subtitle || "");
  const [description, setDescription] = useState(initialListing.description || "");
  const [propertyType, setPropertyType] = useState(initialListing.propertyType);

  const [addressLine, setAddressLine] = useState(initialListing.addressLine);
  const [city, setCity] = useState(initialListing.city);
  const [stateVal, setStateVal] = useState(initialListing.state || "");
  const [country, setCountry] = useState(initialListing.country);
  const [postalCode, setPostalCode] = useState(initialListing.postalCode || "");

  const [guests, setGuests] = useState(initialListing.guests);
  const [bedrooms, setBedrooms] = useState(initialListing.bedrooms);
  const [beds, setBeds] = useState(initialListing.beds);
  const [bathrooms, setBathrooms] = useState(initialListing.bathrooms);

  const [selectedAmenityIds, setSelectedAmenityIds] = useState<string[]>(
    initialListing.amenities.map((a) => a.id)
  );
  const [pricePerNight, setPricePerNight] = useState<number>(initialListing.pricePerNight);

  // Status & feedback
  const [isSaving, setIsSaving] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string; missingFields?: string[] } | null>(null);

  const toggleAmenity = (amenityId: string) => {
    setSelectedAmenityIds((prev) =>
      prev.includes(amenityId)
        ? prev.filter((id) => id !== amenityId)
        : [...prev, amenityId]
    );
  };

  const handleSaveChanges = async () => {
    setFeedback(null);
    setIsSaving(true);

    try {
      if (!title.trim()) {
        throw new Error("Listing title cannot be empty.");
      }

      const res = await fetch(`/api/host/listings/${listing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          subtitle: subtitle.trim() || undefined,
          description: description.trim() || undefined,
          propertyType,
          addressLine: addressLine.trim() || undefined,
          city: city.trim() || undefined,
          state: stateVal.trim() || undefined,
          country: country.trim() || undefined,
          postalCode: postalCode.trim() || undefined,
          guests,
          bedrooms,
          beds,
          bathrooms,
          pricePerNight,
          amenityIds: selectedAmenityIds,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message || "Failed to update listing.");
      }

      setListing(data.data.listing);
      setFeedback({ type: "success", message: "All changes successfully saved to database." });
    } catch (err: unknown) {
      console.error("Save changes error:", err);
      const msg = err instanceof Error ? err.message : "Failed to save changes.";
      setFeedback({ type: "error", message: msg });
    } finally {
      setIsSaving(false);
    }
  };

  const handlePublish = async () => {
    setFeedback(null);
    setIsPublishing(true);

    try {
      // Save changes first
      await handleSaveChanges();

      const res = await fetch(`/api/host/listings/${listing.id}/publish`, {
        method: "POST",
      });

      const data = await res.json();
      if (!res.ok) {
        if (data?.error?.code === "LISTING_NOT_READY") {
          setFeedback({
            type: "error",
            message: data.error.message || "Listing is not ready for publishing.",
            missingFields: data.error.missingFields || [],
          });
          return;
        }
        throw new Error(data?.error?.message || "Failed to publish listing.");
      }

      setListing(data.data.listing);
      setFeedback({ type: "success", message: "Listing published successfully! It is now live in search." });
    } catch (err: unknown) {
      console.error("Publish error:", err);
      const msg = err instanceof Error ? err.message : "Failed to publish listing.";
      setFeedback({ type: "error", message: msg });
    } finally {
      setIsPublishing(false);
    }
  };

  const handleArchive = async () => {
    if (!confirm("Are you sure you want to archive this listing? It will no longer appear in search results.")) {
      return;
    }

    setFeedback(null);
    setIsArchiving(true);

    try {
      const res = await fetch(`/api/host/listings/${listing.id}/archive`, {
        method: "POST",
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message || "Failed to archive listing.");
      }

      setListing(data.data.listing);
      setFeedback({ type: "success", message: "Listing archived successfully." });
    } catch (err: unknown) {
      console.error("Archive error:", err);
      const msg = err instanceof Error ? err.message : "Failed to archive listing.";
      setFeedback({ type: "error", message: msg });
    } finally {
      setIsArchiving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F7F7] flex flex-col justify-between">
      <HostNavbar currentPath="/host" />

      <main className="max-w-5xl mx-auto px-6 py-8 w-full flex-1 space-y-6">
        {/* Top bar navigation & Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/host"
              className="p-2 rounded-full border border-gray-300 hover:bg-gray-100 transition-colors text-gray-700"
              aria-label="Back to dashboard"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold text-gray-900">
                  {listing.title || "Edit Listing"}
                </h1>
                <span
                  className={`text-xs font-semibold px-2.5 py-0.5 rounded-full capitalize ${
                    listing.status === "published"
                      ? "bg-green-100 text-green-800"
                      : listing.status === "draft"
                      ? "bg-amber-100 text-amber-800"
                      : "bg-gray-200 text-gray-700"
                  }`}
                >
                  {listing.status}
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-0.5">
                Listing ID: <span className="font-mono">{listing.id}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <Link
              href={`/host/listings/${listing.id}/preview`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-gray-700 bg-white hover:bg-gray-100 rounded-lg border border-gray-300 transition-colors"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Preview</span>
            </Link>

            {listing.status === "draft" && (
              <button
                type="button"
                onClick={handlePublish}
                disabled={isPublishing || isSaving}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-green-600 hover:bg-green-700 rounded-lg shadow-sm transition-colors disabled:opacity-50 cursor-pointer"
              >
                {isPublishing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                <span>Publish</span>
              </button>
            )}

            {listing.status !== "archived" && (
              <button
                type="button"
                onClick={handleArchive}
                disabled={isArchiving || isSaving}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 rounded-lg border border-red-200 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Archive className="w-3.5 h-3.5" />
                <span>Archive</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleSaveChanges}
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-[#222222] hover:bg-black rounded-lg shadow transition-colors disabled:opacity-50 cursor-pointer"
              id="save-changes-btn"
            >
              {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>Save Changes</span>
            </button>
          </div>
        </div>

        {/* Feedback Alert */}
        {feedback && (
          <div
            className={`p-4 rounded-xl text-xs sm:text-sm border ${
              feedback.type === "success"
                ? "bg-green-50 text-green-700 border-green-200"
                : "bg-red-50 text-red-700 border-red-200"
            }`}
          >
            <div className="flex items-center gap-2 font-semibold">
              {feedback.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{feedback.message}</span>
            </div>
            {feedback.missingFields && feedback.missingFields.length > 0 && (
              <ul className="list-disc list-inside mt-1 pl-6 space-y-0.5 text-xs">
                {feedback.missingFields.map((f, i) => (
                  <li key={i}>{f}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Section 1: Basic Information */}
        <section className="bg-white rounded-2xl border border-gray-200 p-6 sm:p-8 space-y-6 shadow-sm">
          <h2 className="text-lg font-bold text-[#222222] border-b border-gray-100 pb-3">
            Basic Information
          </h2>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                Listing Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={100}
                className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-black"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                  Property Type
                </label>
                <select
                  value={propertyType}
                  onChange={(e) => setPropertyType(e.target.value)}
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-black bg-white"
                >
                  {PROPERTY_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                  Subtitle
                </label>
                <input
                  type="text"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  maxLength={150}
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-black"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                Description
              </label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={2000}
                className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-black"
              ></textarea>
            </div>
          </div>
        </section>

        {/* Section 2: Location */}
        <section className="bg-white rounded-2xl border border-gray-200 p-6 sm:p-8 space-y-6 shadow-sm">
          <h2 className="text-lg font-bold text-[#222222] border-b border-gray-100 pb-3">
            Location
          </h2>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                Street Address
              </label>
              <input
                type="text"
                value={addressLine}
                onChange={(e) => setAddressLine(e.target.value)}
                className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-black"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                  City
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-black"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                  State / Province
                </label>
                <input
                  type="text"
                  value={stateVal}
                  onChange={(e) => setStateVal(e.target.value)}
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-black"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                  Country
                </label>
                <input
                  type="text"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-black"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                  Postal Code
                </label>
                <input
                  type="text"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-black"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: Details & Pricing */}
        <section className="bg-white rounded-2xl border border-gray-200 p-6 sm:p-8 space-y-6 shadow-sm">
          <h2 className="text-lg font-bold text-[#222222] border-b border-gray-100 pb-3">
            Capacity & Pricing
          </h2>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                Guests
              </label>
              <input
                type="number"
                min={1}
                max={30}
                value={guests}
                onChange={(e) => setGuests(Number(e.target.value))}
                className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                Bedrooms
              </label>
              <input
                type="number"
                min={0}
                max={20}
                value={bedrooms}
                onChange={(e) => setBedrooms(Number(e.target.value))}
                className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                Beds
              </label>
              <input
                type="number"
                min={1}
                max={30}
                value={beds}
                onChange={(e) => setBeds(Number(e.target.value))}
                className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                Bathrooms
              </label>
              <input
                type="number"
                min={0.5}
                max={15}
                step={0.5}
                value={bathrooms}
                onChange={(e) => setBathrooms(Number(e.target.value))}
                className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm font-semibold"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-gray-100 max-w-xs space-y-2">
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider">
              Base Price per Night (USD)
            </label>
            <div className="relative">
              <DollarSign className="w-5 h-5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="number"
                min={10}
                max={50000}
                step={5}
                value={pricePerNight}
                onChange={(e) => setPricePerNight(Number(e.target.value))}
                className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-xl text-base font-bold focus:outline-none focus:ring-2 focus:ring-black"
              />
            </div>
          </div>
        </section>

        {/* Section 4: Photos */}
        <section className="bg-white rounded-2xl border border-gray-200 p-6 sm:p-8 space-y-6 shadow-sm">
          <h2 className="text-lg font-bold text-[#222222] border-b border-gray-100 pb-3">
            Listing Photos
          </h2>
          <PhotoUploader
            listingId={listing.id}
            photos={photos}
            onPhotosChange={(updated) => setPhotos(updated)}
          />
        </section>

        {/* Section 5: Amenities */}
        <section className="bg-white rounded-2xl border border-gray-200 p-6 sm:p-8 space-y-6 shadow-sm">
          <h2 className="text-lg font-bold text-[#222222] border-b border-gray-100 pb-3">
            Amenities
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {availableAmenities.map((amenity) => {
              const isSelected = selectedAmenityIds.includes(amenity.id);
              return (
                <div
                  key={amenity.id}
                  onClick={() => toggleAmenity(amenity.id)}
                  className={`p-3 rounded-xl border cursor-pointer transition-all flex items-center gap-3 ${
                    isSelected
                      ? "border-black ring-1 ring-black bg-gray-50"
                      : "border-gray-200 hover:border-gray-300 bg-white"
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded border flex items-center justify-center ${
                      isSelected ? "bg-black border-black text-white" : "border-gray-300"
                    }`}
                  >
                    {isSelected && <CheckCircle2 className="w-3.5 h-3.5" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-gray-900 truncate">
                      {amenity.label}
                    </p>
                    {amenity.category && (
                      <p className="text-[10px] text-gray-400 capitalize">
                        {amenity.category}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
