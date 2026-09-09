import { Laptop, KeyRound, CalendarCheck } from "lucide-react";

export function HighlightsRow() {
  const highlights = [
    {
      icon: Laptop,
      title: "Dedicated workspace",
      description: "A private studio office with 1Gbps fiber internet, ergonomic chair, and 4K display.",
    },
    {
      icon: KeyRound,
      title: "Self check-in",
      description: "Check yourself in smoothly with the smart keypad lock.",
    },
    {
      icon: CalendarCheck,
      title: "Free cancellation for 48 hours",
      description: "Get a full refund if your travel plans change up to 48 hours before check-in.",
    },
  ];

  return (
    <div className="py-6 border-b border-[#EBEBEB] space-y-6">
      {highlights.map((item, index) => {
        const Icon = item.icon;
        return (
          <div key={index} className="flex items-start gap-4">
            <Icon className="w-6 h-6 text-[#222222] shrink-0 mt-0.5 stroke-[1.75]" />
            <div>
              <h4 className="text-base font-semibold text-[#222222] leading-5">
                {item.title}
              </h4>
              <p className="text-sm text-[#717171] mt-1 leading-normal">
                {item.description}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
