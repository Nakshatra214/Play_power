"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, ArrowLeft, Edit, CheckCircle2, Loader2, AlertCircle } from "lucide-react";

interface HostPreviewBannerProps {
  listingId: string;
  status: "draft" | "published" | "archived";
}

export function HostPreviewBanner({ listingId, status }: HostPreviewBannerProps) {
  const router = useRouter();
  const [isPublishing, setIsPublishing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handlePublish = async () => {
    setErrorMsg(null);
    setIsPublishing(true);

    try {
      const res = await fetch(`/api/host/listings/${listingId}/publish`, {
        method: "POST",
      });

      const data = await res.json();
      if (!res.ok) {
        if (data?.error?.code === "LISTING_NOT_READY") {
          const missing = data.error.missingFields?.join(", ") || data.error.message;
          throw new Error(`Cannot publish yet. Missing: ${missing}`);
        }
        throw new Error(data?.error?.message || "Failed to publish listing.");
      }

      router.refresh();
    } catch (err: unknown) {
      console.error("Publish error:", err);
      setErrorMsg(err instanceof Error ? err.message : "Failed to publish listing.");
    } finally {
      setIsPublishing(false);
    }
  };

  return (
    <div className="bg-[#222222] text-white py-3 px-6 select-none sticky top-0 z-40 shadow-md">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2.5">
          <span className="p-1 rounded bg-white/10 text-white flex items-center justify-center">
            <Eye className="w-4 h-4" />
          </span>
          <span className="font-semibold text-sm">Host Preview Mode</span>
          <span
            className={`px-2 py-0.5 rounded-full font-bold uppercase text-[10px] ${
              status === "published"
                ? "bg-green-500/20 text-green-300 border border-green-500/30"
                : status === "draft"
                ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                : "bg-gray-500/20 text-gray-300 border border-gray-500/30"
            }`}
          >
            {status}
          </span>
          <span className="hidden md:inline text-gray-400">
            {status === "draft"
              ? "This draft is private and only visible to you."
              : "This listing is live in public search."}
          </span>
        </div>

        <div className="flex items-center gap-3">
          {errorMsg && (
            <span className="text-red-400 font-medium flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              {errorMsg}
            </span>
          )}

          <Link
            href={`/host/listings/${listingId}/edit`}
            className="inline-flex items-center gap-1 bg-white/10 hover:bg-white/20 text-white font-semibold px-3 py-1.5 rounded-md transition-colors"
          >
            <Edit className="w-3.5 h-3.5" />
            <span>Edit</span>
          </Link>

          {status === "draft" && (
            <button
              onClick={handlePublish}
              disabled={isPublishing}
              className="inline-flex items-center gap-1 bg-[#FF385C] hover:bg-[#E00B41] text-white font-semibold px-3 py-1.5 rounded-md transition-colors disabled:opacity-50 cursor-pointer"
            >
              {isPublishing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
              <span>Publish Now</span>
            </button>
          )}

          <Link
            href="/host"
            className="inline-flex items-center gap-1 text-gray-300 hover:text-white px-2 py-1 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Dashboard</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
