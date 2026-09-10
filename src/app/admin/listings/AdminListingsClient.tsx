"use client";

import React, { useState } from "react";
import { AdminListingItem } from "@/lib/data/admin";
import Link from "next/link";
import {
  Home,
  Search,
  AlertTriangle,
  Loader2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
} from "lucide-react";

interface AdminListingsClientProps {
  initialData: {
    listings: AdminListingItem[];
    total: number;
    page: number;
    totalPages: number;
  };
}

export function AdminListingsClient({ initialData }: AdminListingsClientProps) {
  const [listings, setListings] = useState<AdminListingItem[]>(initialData.listings);
  const [total, setTotal] = useState(initialData.total);
  const [page, setPage] = useState(initialData.page);
  const [totalPages, setTotalPages] = useState(initialData.totalPages);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const loadListings = async (targetPage: number) => {
    setIsLoading(true);
    setActionError(null);
    try {
      const params = new URLSearchParams({ page: targetPage.toString(), limit: "20" });
      if (search.trim()) params.set("search", search.trim());
      if (statusFilter) params.set("status", statusFilter);

      const res = await fetch(`/api/admin/listings?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setListings(data.listings);
        setTotal(data.total);
        setPage(data.page);
        setTotalPages(data.totalPages);
      }
    } catch {
      setActionError("Failed to load listings.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadListings(1);
  };

  const handleStatusChange = async (
    listingId: string,
    newStatus: "draft" | "published" | "archived"
  ) => {
    try {
      const res = await fetch(`/api/admin/listings/${listingId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || "Failed to update listing status");

      setListings((prev) =>
        prev.map((l) => (l.id === listingId ? { ...l, status: newStatus } : l))
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Status update failed");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 flex items-center gap-2.5">
            <Home className="w-6 h-6 text-neutral-700" />
            Listing Moderation ({total})
          </h1>
          <p className="text-xs text-neutral-500 mt-1">
            Review property listings, manage publication statuses, and unpublish violating properties.
          </p>
        </div>
      </div>

      {actionError && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Filter Bar */}
      <form onSubmit={handleSearchSubmit} className="flex flex-wrap gap-3 bg-white p-4 rounded-2xl border border-neutral-200 shadow-xs">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
          <input
            type="text"
            placeholder="Search by listing title..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 bg-neutral-50 border border-neutral-300 rounded-xl text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-black transition-all"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 bg-neutral-50 border border-neutral-300 rounded-xl text-xs text-neutral-700 focus:outline-none"
        >
          <option value="">All Statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </select>

        <button
          type="submit"
          disabled={isLoading}
          className="px-4 py-2 bg-neutral-900 hover:bg-neutral-800 text-white rounded-xl text-xs font-semibold transition-colors disabled:opacity-50"
        >
          {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Filter"}
        </button>
      </form>

      {/* Listings Table */}
      <div className="bg-white rounded-2xl border border-neutral-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-neutral-600">
            <thead className="bg-neutral-50 text-neutral-700 border-b border-neutral-200 uppercase font-semibold tracking-wider text-[10px]">
              <tr>
                <th className="px-5 py-3.5">Listing</th>
                <th className="px-5 py-3.5">Host</th>
                <th className="px-5 py-3.5">Nightly Price</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Moderation State</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {listings.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-neutral-400">
                    No listings found.
                  </td>
                </tr>
              ) : (
                listings.map((l) => (
                  <tr key={l.id} className="hover:bg-neutral-50/60 transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <div>
                          <div className="font-semibold text-neutral-900">{l.title}</div>
                          <div className="text-[10px] text-neutral-400">
                            {l.city}, {l.country}
                          </div>
                        </div>
                        {l.status === "published" && (
                          <Link
                            href={`/listing/${l.id}`}
                            target="_blank"
                            className="p-1 text-neutral-400 hover:text-neutral-700 rounded-md"
                            title="View Public Listing"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </Link>
                        )}
                      </div>
                    </td>

                    <td className="px-5 py-3.5 font-medium text-neutral-800">
                      {l.hostName}
                    </td>

                    <td className="px-5 py-3.5 font-mono font-semibold text-neutral-900">
                      ${l.pricePerNight}
                    </td>

                    <td className="px-5 py-3.5">
                      {l.status === "published" && (
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                          Published
                        </span>
                      )}
                      {l.status === "draft" && (
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                          Draft
                        </span>
                      )}
                      {l.status === "archived" && (
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-neutral-100 text-neutral-700">
                          Archived
                        </span>
                      )}
                    </td>

                    <td className="px-5 py-3.5 text-right">
                      <select
                        value={l.status}
                        onChange={(e) =>
                          handleStatusChange(
                            l.id,
                            e.target.value as "draft" | "published" | "archived"
                          )
                        }
                        className="text-xs bg-neutral-100 border border-neutral-300 rounded-lg px-2 py-1 font-semibold text-neutral-800 focus:outline-none focus:ring-1 focus:ring-black"
                      >
                        <option value="published">Published</option>
                        <option value="draft">Draft (Unpublished)</option>
                        <option value="archived">Archived</option>
                      </select>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="flex items-center justify-between px-5 py-3 bg-neutral-50 border-t border-neutral-200 text-xs">
          <span className="text-neutral-500">
            Page {page} of {totalPages} ({total} total listings)
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => loadListings(page - 1)}
              disabled={page <= 1 || isLoading}
              className="p-1.5 rounded-lg border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100 disabled:opacity-40 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => loadListings(page + 1)}
              disabled={page >= totalPages || isLoading}
              className="p-1.5 rounded-lg border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100 disabled:opacity-40 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
