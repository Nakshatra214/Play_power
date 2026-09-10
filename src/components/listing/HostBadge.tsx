"use client";

import { useState } from "react";
import { ShieldCheck, Award, MessageSquare } from "lucide-react";
import { Host } from "@/lib/types";
import { ContactHostModal } from "./ContactHostModal";

interface HostBadgeProps {
  host: Host;
  listingId?: string;
  listingTitle?: string;
}

export function HostBadge({ host, listingId, listingTitle }: HostBadgeProps) {
  const [isContactModalOpen, setIsContactModalOpen] = useState(false);

  return (
    <div className="py-6 border-b border-[#EBEBEB] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-center gap-4">
        {/* Host Avatar with Superhost badge indicator */}
        <div className="relative">
          <img
            src={host.avatarUrl}
            alt={host.name}
            className="w-14 h-14 rounded-full object-cover border border-gray-200"
          />
          {host.isSuperhost && (
            <div
              className="absolute -bottom-1 -right-1 bg-[#FF385C] text-white p-1 rounded-full shadow-sm"
              title="Superhost"
            >
              <Award className="w-3.5 h-3.5 stroke-[2.5]" />
            </div>
          )}
        </div>

        <div>
          <h3 className="text-base font-semibold text-[#222222]">
            Hosted by {host.name}
          </h3>
          <p className="text-sm text-[#717171] mt-0.5">
            {host.isSuperhost && "Superhost · "}
            {host.yearsHosting ? `${host.yearsHosting} years hosting` : "Experienced host"}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        {listingId && (
          <button
            type="button"
            onClick={() => setIsContactModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-xl hover:border-black font-semibold text-xs text-gray-900 transition-colors cursor-pointer"
          >
            <MessageSquare className="w-4 h-4 text-gray-700" />
            <span>Contact Host</span>
          </button>
        )}

        <div className="hidden sm:flex items-center gap-2 text-xs text-[#717171] bg-gray-50 border border-gray-200 px-3 py-1.5 rounded-full">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>Identity verified</span>
        </div>
      </div>

      {listingId && (
        <ContactHostModal
          listingId={listingId}
          listingTitle={listingTitle || "Listing"}
          hostName={host.name}
          isOpen={isContactModalOpen}
          onClose={() => setIsContactModalOpen(false)}
        />
      )}
    </div>
  );
}
