import { ShieldCheck, Award } from "lucide-react";
import { Host } from "@/lib/types";

interface HostBadgeProps {
  host: Host;
}

export function HostBadge({ host }: HostBadgeProps) {
  return (
    <div className="py-6 border-b border-[#EBEBEB] flex items-center justify-between">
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

      <div className="hidden sm:flex items-center gap-2 text-xs text-[#717171] bg-gray-50 border border-gray-200 px-3 py-1.5 rounded-full">
        <ShieldCheck className="w-4 h-4 text-emerald-600" />
        <span>Identity verified</span>
      </div>
    </div>
  );
}
