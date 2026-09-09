"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { HostNavbar } from "@/components/host/HostNavbar";
import { PhotoUploader } from "@/components/host/PhotoUploader";
import { HostListingPhoto, AmenityOption } from "@/lib/data/host-listings";
import {
  ChevronLeft,
  ChevronRight,
  Save,
  CheckCircle2,
  AlertCircle,
  Loader2,
  DollarSign,
  Eye,
} from "lucide-react";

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

export default function NewListingWizardPage() {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState(1);
  const totalSteps = 7;

  // Server persisted state
  const [listingId, setListingId] = useState<string | null>(null);
  const [photos, setPhotos] = useState<HostListingPhoto[]>([]);
  const [availableAmenities, setAvailableAmenities] = useState<AmenityOption[]>([]);

  // Form fields
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [description, setDescription] = useState("");
  const [propertyType, setPropertyType] = useState("Entire villa");

  const [addressLine, setAddressLine] = useState("");
  const [city, setCity] = useState("");
  const [stateVal, setStateVal] = useState("");
  const [country, setCountry] = useState("United States");
  const [postalCode, setPostalCode] = useState("");

  const [guests, setGuests] = useState(2);
  const [bedrooms, setBedrooms] = useState(1);
  const [beds, setBeds] = useState(1);
  const [bathrooms, setBathrooms] = useState(1.0);

  const [selectedAmenityIds, setSelectedAmenityIds] = useState<string[]>([]);
  const [pricePerNight, setPricePerNight] = useState<number>(150);

  // Status & loading
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  // 1. Fetch available amenities and check host auth
  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data?.authenticated) {
          router.push("/login?redirect=/host/listings/new");
        } else if (data.profile?.role === "guest") {
          router.push("/become-host");
        }
      })
      .catch(() => router.push("/login"));

    fetch("/api/host/amenities")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.data?.amenities) {
          setAvailableAmenities(data.data.amenities);
        }
      })
      .catch((err) => console.error("Failed to load amenities:", err));
  }, [router]);

  // Save or update draft in database
  const saveDraft = async (suppressNotification = false): Promise<string | null> => {
    setIsSavingDraft(true);
    if (!suppressNotification) setSaveMessage(null);

    try {
      if (!title.trim()) {
        throw new Error("Please enter a title for your draft.");
      }

      if (!listingId) {
        // Create new draft
        const res = await fetch("/api/host/listings", {
          method: "POST",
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
          throw new Error(data?.error?.message || "Failed to create draft");
        }

        const newId = data.data.listing.id;
        setListingId(newId);
        if (!suppressNotification) {
          setSaveMessage({ type: "success", text: "Draft created and saved to database." });
        }
        return newId;
      } else {
        // Update existing draft
        const res = await fetch(`/api/host/listings/${listingId}`, {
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
          throw new Error(data?.error?.message || "Failed to update draft");
        }

        if (!suppressNotification) {
          setSaveMessage({ type: "success", text: "Draft changes saved to database." });
        }
        return listingId;
      }
    } catch (err: unknown) {
      console.error("Save draft error:", err);
      if (!suppressNotification) {
        const msg = err instanceof Error ? err.message : "Failed to save draft.";
        setSaveMessage({ type: "error", text: msg });
      }
      return null;
    } finally {
      setIsSavingDraft(false);
    }
  };

  const handleNext = async () => {
    // If moving from Step 1 without listingId, automatically persist draft so listing exists
    if (currentStep === 1 && !listingId) {
      if (!title.trim()) {
        setSaveMessage({ type: "error", text: "Listing title is required before proceeding." });
        return;
      }
      const createdId = await saveDraft(true);
      if (!createdId) return;
    } else if (listingId) {
      // Background save progress
      saveDraft(true);
    }

    if (currentStep < totalSteps) {
      setCurrentStep((prev) => prev + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep((prev) => prev - 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const toggleAmenity = (amenityId: string) => {
    setSelectedAmenityIds((prev) =>
      prev.includes(amenityId)
        ? prev.filter((id) => id !== amenityId)
        : [...prev, amenityId]
    );
  };

  const handlePublish = async () => {
    setValidationErrors([]);
    setSaveMessage(null);
    setIsPublishing(true);

    try {
      // Ensure latest changes are saved first
      let currentId = listingId;
      if (!currentId) {
        currentId = await saveDraft(true);
      } else {
        await saveDraft(true);
      }

      if (!currentId) {
        throw new Error("Unable to save listing draft before publishing.");
      }

      const res = await fetch(`/api/host/listings/${currentId}/publish`, {
        method: "POST",
      });

      const data = await res.json();
      if (!res.ok) {
        if (data?.error?.code === "LISTING_NOT_READY") {
          const errors = data.error.missingFields || [data.error.message];
          setValidationErrors(errors);
          setSaveMessage({
            type: "error",
            text: "Cannot publish listing yet. Please complete the missing requirements listed below.",
          });
          return;
        }
        throw new Error(data?.error?.message || "Failed to publish listing.");
      }

      // Success! Redirect to Host Dashboard
      router.push("/host");
      router.refresh();
    } catch (err: unknown) {
      console.error("Publish error:", err);
      const msg = err instanceof Error ? err.message : "Failed to publish listing.";
      setSaveMessage({ type: "error", text: msg });
    } finally {
      setIsPublishing(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F7F7] flex flex-col justify-between">
      <HostNavbar currentPath="/host/listings/new" />

      <main className="max-w-4xl mx-auto px-6 py-8 w-full flex-1 space-y-6">
        {/* Progress Bar & Header */}
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-gray-500 font-semibold uppercase tracking-wider">
            <span>Step {currentStep} of {totalSteps}</span>
            <span>
              {currentStep === 1 && "Basic Information"}
              {currentStep === 2 && "Location"}
              {currentStep === 3 && "Property Details"}
              {currentStep === 4 && "Amenities"}
              {currentStep === 5 && "Photos"}
              {currentStep === 6 && "Pricing"}
              {currentStep === 7 && "Review & Publish"}
            </span>
          </div>

          <div className="w-full bg-gray-200 h-2 rounded-full overflow-hidden">
            <div
              className="bg-[#FF385C] h-full transition-all duration-300 rounded-full"
              style={{ width: `${(currentStep / totalSteps) * 100}%` }}
            ></div>
          </div>
        </div>

        {/* Notifications & Save Draft Feedback */}
        {saveMessage && (
          <div
            className={`p-4 rounded-xl text-sm flex items-center gap-2 border ${
              saveMessage.type === "success"
                ? "bg-green-50 text-green-700 border-green-200"
                : "bg-red-50 text-red-700 border-red-200"
            }`}
          >
            {saveMessage.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{saveMessage.text}</span>
          </div>
        )}

        {/* Form Container */}
        <div className="bg-white rounded-2xl border border-gray-200 p-6 sm:p-10 shadow-sm space-y-8">
          {/* STEP 1: Basic Information */}
          {currentStep === 1 && (
            <div className="space-y-6">
              <div className="space-y-1">
                <h2 className="text-2xl font-bold text-[#222222]">
                  Tell us about your place
                </h2>
                <p className="text-sm text-gray-500">
                  Choose a descriptive title, property type, and summary that highlights what makes your stay unique.
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                    Listing Title <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Modern Aspen Chalet with Mountain Views"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    maxLength={100}
                    className="w-full px-4 py-3 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-black"
                    id="listing-title-input"
                  />
                  <span className="text-[11px] text-gray-400 mt-1 block">
                    {title.length}/100 characters (Min 5 characters required for publishing)
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                    Property Type <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={propertyType}
                    onChange={(e) => setPropertyType(e.target.value)}
                    className="w-full px-4 py-3 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-black bg-white"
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
                    Subtitle (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Entire chalet hosted by Nilima"
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    maxLength={150}
                    className="w-full px-4 py-3 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-black"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                    Description
                  </label>
                  <textarea
                    rows={5}
                    placeholder="Share what makes your place special, the surrounding neighbourhood, and what guests can enjoy..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    maxLength={2000}
                    className="w-full px-4 py-3 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-black"
                  ></textarea>
                  <span className="text-[11px] text-gray-400 mt-1 block">
                    {description.length}/2000 characters (Min 20 characters required for publishing)
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Location */}
          {currentStep === 2 && (
            <div className="space-y-6">
              <div className="space-y-1">
                <h2 className="text-2xl font-bold text-[#222222]">
                  Where is your place located?
                </h2>
                <p className="text-sm text-gray-500">
                  Your address is only shared with guests after their booking is confirmed.
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                    Street Address
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 742 Evergreen Terrace"
                    value={addressLine}
                    onChange={(e) => setAddressLine(e.target.value)}
                    className="w-full px-4 py-3 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-black"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                      City <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Aspen"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full px-4 py-3 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-black"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                      State / Province
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Colorado"
                      value={stateVal}
                      onChange={(e) => setStateVal(e.target.value)}
                      className="w-full px-4 py-3 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-black"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                      Country <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. United States"
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      className="w-full px-4 py-3 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-black"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                      Postal Code
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 81611"
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      className="w-full px-4 py-3 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-black"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Property Details */}
          {currentStep === 3 && (
            <div className="space-y-6">
              <div className="space-y-1">
                <h2 className="text-2xl font-bold text-[#222222]">
                  Share some basics about your place
                </h2>
                <p className="text-sm text-gray-500">
                  Set how many guests can comfortably stay in your property.
                </p>
              </div>

              <div className="divide-y divide-gray-100">
                {/* Guests */}
                <div className="py-4 flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-gray-900 text-sm">Guests</p>
                    <p className="text-xs text-gray-500">Maximum guest capacity</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setGuests((g) => Math.max(1, g - 1))}
                      className="w-8 h-8 rounded-full border border-gray-300 flex items-center justify-center text-gray-600 hover:border-black"
                    >
                      -
                    </button>
                    <span className="font-bold text-sm w-6 text-center">{guests}</span>
                    <button
                      type="button"
                      onClick={() => setGuests((g) => Math.min(30, g + 1))}
                      className="w-8 h-8 rounded-full border border-gray-300 flex items-center justify-center text-gray-600 hover:border-black"
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* Bedrooms */}
                <div className="py-4 flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-gray-900 text-sm">Bedrooms</p>
                    <p className="text-xs text-gray-500">Number of dedicated bedrooms</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setBedrooms((b) => Math.max(0, b - 1))}
                      className="w-8 h-8 rounded-full border border-gray-300 flex items-center justify-center text-gray-600 hover:border-black"
                    >
                      -
                    </button>
                    <span className="font-bold text-sm w-6 text-center">{bedrooms}</span>
                    <button
                      type="button"
                      onClick={() => setBedrooms((b) => Math.min(20, b + 1))}
                      className="w-8 h-8 rounded-full border border-gray-300 flex items-center justify-center text-gray-600 hover:border-black"
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* Beds */}
                <div className="py-4 flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-gray-900 text-sm">Beds</p>
                    <p className="text-xs text-gray-500">Total sleeping surfaces</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setBeds((b) => Math.max(1, b - 1))}
                      className="w-8 h-8 rounded-full border border-gray-300 flex items-center justify-center text-gray-600 hover:border-black"
                    >
                      -
                    </button>
                    <span className="font-bold text-sm w-6 text-center">{beds}</span>
                    <button
                      type="button"
                      onClick={() => setBeds((b) => Math.min(30, b + 1))}
                      className="w-8 h-8 rounded-full border border-gray-300 flex items-center justify-center text-gray-600 hover:border-black"
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* Bathrooms */}
                <div className="py-4 flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-gray-900 text-sm">Bathrooms</p>
                    <p className="text-xs text-gray-500">Full and half baths</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setBathrooms((b) => Math.max(0.5, b - 0.5))}
                      className="w-8 h-8 rounded-full border border-gray-300 flex items-center justify-center text-gray-600 hover:border-black"
                    >
                      -
                    </button>
                    <span className="font-bold text-sm w-6 text-center">{bathrooms}</span>
                    <button
                      type="button"
                      onClick={() => setBathrooms((b) => Math.min(15, b + 0.5))}
                      className="w-8 h-8 rounded-full border border-gray-300 flex items-center justify-center text-gray-600 hover:border-black"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: Amenities */}
          {currentStep === 4 && (
            <div className="space-y-6">
              <div className="space-y-1">
                <h2 className="text-2xl font-bold text-[#222222]">
                  Tell guests what your place offers
                </h2>
                <p className="text-sm text-gray-500">
                  Select amenities available to guests from our verified amenities catalog.
                </p>
              </div>

              {availableAmenities.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {availableAmenities.map((amenity) => {
                    const isSelected = selectedAmenityIds.includes(amenity.id);
                    return (
                      <div
                        key={amenity.id}
                        onClick={() => toggleAmenity(amenity.id)}
                        className={`p-3.5 rounded-xl border cursor-pointer transition-all flex items-center gap-3 ${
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
              ) : (
                <div className="text-center py-8 text-gray-500 text-xs">
                  Loading amenities catalog...
                </div>
              )}
            </div>
          )}

          {/* STEP 5: Photos */}
          {currentStep === 5 && (
            <div className="space-y-6">
              <div className="space-y-1">
                <h2 className="text-2xl font-bold text-[#222222]">
                  Add some photos of your place
                </h2>
                <p className="text-sm text-gray-500">
                  Upload high quality photos directly to Supabase Storage. You can choose a hero cover photo and reorder them.
                </p>
              </div>

              {listingId ? (
                <PhotoUploader
                  listingId={listingId}
                  photos={photos}
                  onPhotosChange={(updated) => setPhotos(updated)}
                />
              ) : (
                <div className="p-8 border border-dashed rounded-xl text-center space-y-3">
                  <p className="text-sm text-gray-600">
                    A draft listing must be initialized in the database before uploading photos.
                  </p>
                  <button
                    type="button"
                    onClick={() => saveDraft()}
                    disabled={isSavingDraft}
                    className="inline-flex items-center gap-2 bg-black text-white text-xs font-semibold px-4 py-2 rounded-full hover:bg-gray-800 transition-colors"
                  >
                    {isSavingDraft ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                    <span>Initialize Draft in DB</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* STEP 6: Pricing */}
          {currentStep === 6 && (
            <div className="space-y-6">
              <div className="space-y-1">
                <h2 className="text-2xl font-bold text-[#222222]">
                  Now, set your base nightly price
                </h2>
                <p className="text-sm text-gray-500">
                  You can change this at any time in your host dashboard.
                </p>
              </div>

              <div className="max-w-xs space-y-3">
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider">
                  Base Price per Night (USD) <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <DollarSign className="w-5 h-5 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type="number"
                    min={10}
                    max={50000}
                    step={5}
                    value={pricePerNight}
                    onChange={(e) => setPricePerNight(Number(e.target.value))}
                    className="w-full pl-11 pr-4 py-3 border border-gray-300 rounded-xl text-lg font-bold focus:outline-none focus:ring-2 focus:ring-black"
                  />
                </div>
                <p className="text-xs text-gray-400">
                  Minimum $10 required. Guests will see this price plus applicable fees.
                </p>
              </div>
            </div>
          )}

          {/* STEP 7: Review & Publish */}
          {currentStep === 7 && (
            <div className="space-y-6">
              <div className="space-y-1">
                <h2 className="text-2xl font-bold text-[#222222]">
                  Review your listing
                </h2>
                <p className="text-sm text-gray-500">
                  Verify your details before publishing. You can preview how guests will see your listing.
                </p>
              </div>

              {/* Validation alert if publish attempted and failed */}
              {validationErrors.length > 0 && (
                <div className="p-4 bg-red-50 text-red-700 rounded-xl border border-red-200 text-xs space-y-1">
                  <p className="font-bold">Missing requirements to publish:</p>
                  <ul className="list-disc list-inside space-y-0.5">
                    {validationErrors.map((err, idx) => (
                      <li key={idx}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Review card */}
              <div className="p-6 rounded-2xl border border-gray-200 bg-gray-50/50 space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-gray-500">
                      {propertyType}
                    </span>
                    <h3 className="text-xl font-bold text-gray-900 mt-0.5">{title || "Untitled Listing"}</h3>
                    <p className="text-xs text-gray-600 mt-1">
                      {city ? `${city}, ${country}` : "Location not specified"}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-extrabold text-[#222222]">${pricePerNight}</p>
                    <p className="text-[11px] text-gray-400 font-medium">per night</p>
                  </div>
                </div>

                <div className="pt-2 border-t border-gray-200 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-gray-600">
                  <div><strong>Guests:</strong> {guests}</div>
                  <div><strong>Bedrooms:</strong> {bedrooms}</div>
                  <div><strong>Beds:</strong> {beds}</div>
                  <div><strong>Bathrooms:</strong> {bathrooms}</div>
                </div>

                <div className="pt-2 border-t border-gray-200 flex items-center justify-between text-xs text-gray-600">
                  <span><strong>Photos:</strong> {photos.length} uploaded</span>
                  <span><strong>Amenities:</strong> {selectedAmenityIds.length} selected</span>
                </div>

                {listingId && (
                  <div className="pt-2">
                    <Link
                      href={`/host/listings/${listingId}/preview`}
                      target="_blank"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-900 hover:text-black underline"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Open Preview in New Tab</span>
                    </Link>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Wizard Footer Controls */}
        <div className="flex items-center justify-between gap-4 py-4">
          <div className="flex items-center gap-3">
            {currentStep > 1 && (
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
            )}

            {/* Save Draft Button (always available) */}
            <button
              type="button"
              onClick={() => saveDraft()}
              disabled={isSavingDraft}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-100 transition-colors disabled:opacity-50 cursor-pointer"
              id="save-draft-btn"
            >
              {isSavingDraft ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>Save Draft</span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            {currentStep < totalSteps ? (
              <button
                type="button"
                onClick={handleNext}
                disabled={isSavingDraft}
                className="inline-flex items-center gap-1.5 bg-[#222222] hover:bg-black text-white text-xs font-semibold px-6 py-2.5 rounded-full transition-colors cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handlePublish}
                disabled={isPublishing || isSavingDraft}
                className="inline-flex items-center gap-1.5 bg-[#FF385C] hover:bg-[#E00B41] text-white text-sm font-semibold px-8 py-3 rounded-full shadow transition-colors disabled:opacity-50 cursor-pointer"
                id="publish-listing-btn"
              >
                {isPublishing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Publishing...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Publish Listing</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
