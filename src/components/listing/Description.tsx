"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface DescriptionProps {
  description: string;
}

export function Description({ description }: DescriptionProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  // Split into paragraphs
  const paragraphs = description.split("\n\n").filter(Boolean);

  return (
    <div className="py-8 border-b border-[#EBEBEB]">
      <h3 className="text-[22px] font-semibold text-[#222222] mb-4">
        About this space
      </h3>

      <div
        className={cn(
          "relative overflow-hidden transition-all duration-300 ease-in-out text-[15px] leading-6 text-[#222222] space-y-4",
          !isExpanded && "line-clamp-6 max-h-[160px]"
        )}
      >
        {paragraphs.map((p, i) => (
          <p key={i}>{p}</p>
        ))}

        {!isExpanded && (
          <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-white to-transparent pointer-events-none" />
        )}
      </div>

      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="mt-4 inline-flex items-center gap-1 font-semibold text-[#222222] underline hover:text-black focus:outline-none focus:ring-2 focus:ring-black rounded py-1"
        aria-expanded={isExpanded}
      >
        <span>{isExpanded ? "Show less" : "Show more"}</span>
        <ChevronRight
          className={cn(
            "w-4 h-4 transition-transform duration-200",
            isExpanded ? "-rotate-90" : "rotate-0"
          )}
        />
      </button>
    </div>
  );
}
