import { Globe, DollarSign } from "lucide-react";

export function ListingFooter() {
  return (
    <footer className="w-full bg-[#F7F7F7] border-t border-[#DDDDDD] mt-16 py-8 text-sm text-[#717171]">
      <div className="max-w-7xl mx-auto px-6">
        {/* Top footer links grid */}
        <div className="grid grid-cols-3 gap-8 pb-8 border-b border-[#EBEBEB]">
          <div>
            <h5 className="font-semibold text-xs uppercase tracking-wider text-[#222222] mb-3">Support</h5>
            <ul className="space-y-2 text-sm">
              <li><a href="#" className="hover:underline">Help Center</a></li>
              <li><a href="#" className="hover:underline">AirCover</a></li>
              <li><a href="#" className="hover:underline">Anti-discrimination</a></li>
              <li><a href="#" className="hover:underline">Disability support</a></li>
              <li><a href="#" className="hover:underline">Cancellation options</a></li>
            </ul>
          </div>

          <div>
            <h5 className="font-semibold text-xs uppercase tracking-wider text-[#222222] mb-3">Hosting</h5>
            <ul className="space-y-2 text-sm">
              <li><a href="#" className="hover:underline">Airbnb your home</a></li>
              <li><a href="#" className="hover:underline">AirCover for Hosts</a></li>
              <li><a href="#" className="hover:underline">Hosting resources</a></li>
              <li><a href="#" className="hover:underline">Community forum</a></li>
              <li><a href="#" className="hover:underline">Hosting responsibly</a></li>
            </ul>
          </div>

          <div>
            <h5 className="font-semibold text-xs uppercase tracking-wider text-[#222222] mb-3">Airbnb</h5>
            <ul className="space-y-2 text-sm">
              <li><a href="#" className="hover:underline">Newsroom</a></li>
              <li><a href="#" className="hover:underline">New features</a></li>
              <li><a href="#" className="hover:underline">Careers</a></li>
              <li><a href="#" className="hover:underline">Investors</a></li>
              <li><a href="#" className="hover:underline">Gift cards</a></li>
            </ul>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="pt-6 flex flex-col md:flex-row items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2 flex-wrap">
            <span>&copy; 2026 Airbnb, Inc. · Playpower Labs Assignment</span>
            <span>·</span>
            <a href="#" className="hover:underline">Privacy</a>
            <span>·</span>
            <a href="#" className="hover:underline">Terms</a>
            <span>·</span>
            <a href="#" className="hover:underline">Sitemap</a>
            <span>·</span>
            <a href="#" className="hover:underline">Company details</a>
          </div>

          <div className="flex items-center gap-6 font-semibold text-[#222222]">
            <button className="flex items-center gap-1.5 hover:underline">
              <Globe className="w-4 h-4" />
              <span>English (US)</span>
            </button>
            <button className="flex items-center gap-1 hover:underline">
              <DollarSign className="w-3.5 h-3.5" />
              <span>USD</span>
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
