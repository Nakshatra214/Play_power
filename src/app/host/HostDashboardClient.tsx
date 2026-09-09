"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { HostListingSummary } from "@/lib/data/host-listings";
import { HostNavbar } from "@/components/host/HostNavbar";
import {
  Plus,
  Home,
  Eye,
  Edit,
  Archive,
  CheckCircle2,
  Clock,
  ExternalLink,
  Search,
  Loader2,
} from "lucide-react";

interface HostDashboardClientProps {
  initialListings: HostListingSummary[];
  hostName: string;
}

export function HostDashboardClient({
  initialListings,
  hostName,
}: HostDashboardClientProps) {
  const [listings, setListings] = useState<HostListingSummary[]>(initialListings);
  const [filterTab, setFilterTab] = useState<"all" | "published" | "draft" | "archived">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [actionInProgressId, setActionInProgressId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<{ id: string; message: string; missingFields?: string[] } | null>(null);

  const publishedCount = listings.filter((l) => l.status === "published").length;
  const draftCount = listings.filter((l) => l.status === "draft").length;
  const archivedCount = listings.filter((l) => l.status === "archived").length;

  const filteredListings = listings.filter((listing) => {
    if (filterTab !== "all" && listing.status !== filterTab) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        listing.title.toLowerCase().includes(q) ||
        listing.city.toLowerCase().includes(q) ||
        listing.propertyType.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleQuickPublish = async (id: string) => {
    setActionError(null);
    setActionInProgressId(id);

    try {
      const res = await fetch(`/api/host/listings/${id}/publish`, {
        method: "POST",
      });

      const data = await res.json();
      if (!res.ok) {
        if (data?.error?.code === "LISTING_NOT_READY") {
          setActionError({
            id,
            message: data.error.message || "Listing is not ready for publishing.",
            missingFields: data.error.missingFields || [],
          });
          return;
        }
        throw new Error(data?.error?.message || "Failed to publish listing.");
      }

      setListings((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, status: "published" } : item
        )
      );
    } catch (err: unknown) {
      console.error("Publish error:", err);
      const msg = err instanceof Error ? err.message : "Failed to publish listing.";
      setActionError({ id, message: msg });
    } finally {
      setActionInProgressId(null);
    }
  };

  const handleQuickArchive = async (id: string) => {
    if (!confirm("Are you sure you want to archive this listing? It will no longer appear in search.")) {
      return;
    }

    setActionError(null);
    setActionInProgressId(id);

    try {
      const res = await fetch(`/api/host/listings/${id}/archive`, {
        method: "POST",
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message || "Failed to archive listing.");
      }

      setListings((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, status: "archived" } : item
        )
      );
    } catch (err: unknown) {
      console.error("Archive error:", err);
      const msg = err instanceof Error ? err.message : "Failed to archive listing.";
      setActionError({ id, message: msg });
    } finally {
      setActionInProgressId(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F7F7] flex flex-col">
      <HostNavbar currentPath="/host" userName={hostName} />

      <main className="max-w-7xl mx-auto px-6 py-8 flex-1 w-full space-y-8">
        {/* Header Title & Metrics */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold text-[#222222]">
              Host Dashboard
            </h1>
            <p className="text-sm text-gray-600 mt-1">
              Manage your properties, draft listings, photos, and published reservations.
            </p>
          </div>

          <Link
            href="/host/listings/new"
            className="inline-flex items-center justify-center gap-2 bg-[#FF385C] hover:bg-[#E00B41] text-white font-semibold px-5 py-2.5 rounded-full shadow-sm transition-colors text-sm self-start md:self-auto"
            id="create-listing-cta"
          >
            <Plus className="w-4 h-4" />
            <span>Create a new listing</span>
          </Link>
        </div>

        {/* Metrics Overview Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div
            onClick={() => setFilterTab("all")}
            className={`p-5 rounded-2xl bg-white border cursor-pointer transition-all ${
              filterTab === "all" ? "border-black ring-1 ring-black shadow-sm" : "border-gray-200 hover:border-gray-300"
            }`}
          >
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Total Listings</p>
            <p className="text-3xl font-extrabold text-gray-900 mt-1">{listings.length}</p>
          </div>

          <div
            onClick={() => setFilterTab("published")}
            className={`p-5 rounded-2xl bg-white border cursor-pointer transition-all ${
              filterTab === "published" ? "border-black ring-1 ring-black shadow-sm" : "border-gray-200 hover:border-gray-300"
            }`}
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-green-700 uppercase tracking-wider">Published</p>
              <div className="w-2.5 h-2.5 rounded-full bg-green-500"></div>
            </div>
            <p className="text-3xl font-extrabold text-gray-900 mt-1">{publishedCount}</p>
          </div>

          <div
            onClick={() => setFilterTab("draft")}
            className={`p-5 rounded-2xl bg-white border cursor-pointer transition-all ${
              filterTab === "draft" ? "border-black ring-1 ring-black shadow-sm" : "border-gray-200 hover:border-gray-300"
            }`}
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-amber-700 uppercase tracking-wider">Drafts</p>
              <div className="w-2.5 h-2.5 rounded-full bg-amber-500"></div>
            </div>
            <p className="text-3xl font-extrabold text-gray-900 mt-1">{draftCount}</p>
          </div>

          <div
            onClick={() => setFilterTab("archived")}
            className={`p-5 rounded-2xl bg-white border cursor-pointer transition-all ${
              filterTab === "archived" ? "border-black ring-1 ring-black shadow-sm" : "border-gray-200 hover:border-gray-300"
            }`}
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Archived</p>
              <div className="w-2.5 h-2.5 rounded-full bg-gray-400"></div>
            </div>
            <p className="text-3xl font-extrabold text-gray-900 mt-1">{archivedCount}</p>
          </div>
        </div>

        {/* Listings Section */}
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
          {/* Controls Bar: Tabs & Search */}
          <div className="p-4 sm:p-6 border-b border-gray-100 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
              {(["all", "published", "draft", "archived"] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setFilterTab(tab)}
                  className={`px-4 py-2 rounded-full text-xs font-semibold capitalize transition-colors whitespace-nowrap cursor-pointer ${
                    filterTab === tab
                      ? "bg-gray-900 text-white"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  {tab === "all" ? `All (${listings.length})` : `${tab} (${listings.filter((l) => l.status === tab).length})`}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search your listings..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-xs border border-gray-200 rounded-full focus:outline-none focus:ring-1 focus:ring-black"
              />
            </div>
          </div>

          {/* Listings List / Table */}
          {filteredListings.length > 0 ? (
            <div className="divide-y divide-gray-100">
              {filteredListings.map((listing) => {
                const isBusy = actionInProgressId === listing.id;
                const itemError = actionError?.id === listing.id ? actionError : null;

                return (
                  <div
                    key={listing.id}
                    className="p-4 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 hover:bg-gray-50/60 transition-colors"
                  >
                    {/* Thumbnail & Title Info */}
                    <div className="flex items-center gap-4 min-w-0 flex-1">
                      <div className="relative w-24 h-20 rounded-xl overflow-hidden bg-gray-100 shrink-0 border border-gray-200">
                        {listing.heroPhotoUrl ? (
                          <Image
                            src={listing.heroPhotoUrl}
                            alt={listing.title}
                            fill
                            className="object-cover"
                            sizes="96px"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-gray-400">
                            <Home className="w-8 h-8 stroke-1" />
                          </div>
                        )}
                        <span className="absolute bottom-1 right-1 bg-black/60 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">
                          {listing.photosCount} {listing.photosCount === 1 ? "photo" : "photos"}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-base font-bold text-[#222222] truncate">
                            {listing.title}
                          </h3>
                          {/* Status Badge */}
                          {listing.status === "published" && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-green-700 bg-green-50 px-2 py-0.5 rounded-full border border-green-200">
                              <CheckCircle2 className="w-3 h-3" />
                              Published
                            </span>
                          )}
                          {listing.status === "draft" && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                              <Clock className="w-3 h-3" />
                              Draft
                            </span>
                          )}
                          {listing.status === "archived" && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-gray-600 bg-gray-100 px-2 py-0.5 rounded-full border border-gray-200">
                              <Archive className="w-3 h-3" />
                              Archived
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-gray-500 mt-1">
                          {listing.propertyType} • {listing.city}, {listing.country} • ${listing.pricePerNight}/night
                        </p>

                        <p className="text-[11px] text-gray-400 mt-0.5">
                          Updated {new Date(listing.updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                        </p>

                        {/* Error preview if any */}
                        {itemError && (
                          <div className="mt-2 text-xs text-red-600 bg-red-50 p-2 rounded-lg border border-red-200">
                            <p className="font-semibold">{itemError.message}</p>
                            {itemError.missingFields && itemError.missingFields.length > 0 && (
                              <p className="mt-0.5 text-[11px] text-red-500">
                                Missing: {itemError.missingFields.join(", ")}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 self-end sm:self-auto shrink-0 flex-wrap">
                      {/* Preview Button */}
                      <Link
                        href={`/host/listings/${listing.id}/preview`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-gray-700 bg-white hover:bg-gray-100 rounded-lg border border-gray-200 transition-colors"
                        title="Preview listing as guests will see it"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Preview</span>
                      </Link>

                      {/* Edit Button */}
                      <Link
                        href={`/host/listings/${listing.id}/edit`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-gray-700 bg-white hover:bg-gray-100 rounded-lg border border-gray-200 transition-colors"
                      >
                        <Edit className="w-3.5 h-3.5" />
                        <span>{listing.status === "draft" ? "Continue editing" : "Edit"}</span>
                      </Link>

                      {/* Live site link if published */}
                      {listing.status === "published" && (
                        <Link
                          href={`/listing/${listing.id}`}
                          target="_blank"
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg border border-blue-200 transition-colors"
                          title="Open public page"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>View live</span>
                        </Link>
                      )}

                      {/* Publish Button if draft */}
                      {listing.status === "draft" && (
                        <button
                          type="button"
                          onClick={() => handleQuickPublish(listing.id)}
                          disabled={isBusy}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-green-600 hover:bg-green-700 rounded-lg shadow-sm transition-colors disabled:opacity-50 cursor-pointer"
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          )}
                          <span>Publish</span>
                        </button>
                      )}

                      {/* Archive Button if not archived */}
                      {listing.status !== "archived" && (
                        <button
                          type="button"
                          onClick={() => handleQuickArchive(listing.id)}
                          disabled={isBusy}
                          className="p-1.5 text-gray-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors disabled:opacity-50"
                          title="Archive listing"
                          aria-label="Archive listing"
                        >
                          <Archive className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* Empty State */
            <div className="p-12 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-gray-100 text-gray-400 flex items-center justify-center mx-auto">
                <Home className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-[#222222]">
                  {searchQuery ? "No matching listings found" : "You don't have any listings yet"}
                </h3>
                <p className="text-sm text-gray-500 max-w-sm mx-auto">
                  {searchQuery
                    ? "Try adjusting your search terms or clearing the filter."
                    : "Create your first listing to start hosting guests and earning income."}
                </p>
              </div>

              {!searchQuery && (
                <div className="pt-2">
                  <Link
                    href="/host/listings/new"
                    className="inline-flex items-center gap-2 bg-[#FF385C] hover:bg-[#E00B41] text-white text-sm font-semibold px-6 py-3 rounded-full shadow transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Create your first listing</span>
                  </Link>
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
