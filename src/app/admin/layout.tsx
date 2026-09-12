import { redirect } from "next/navigation";
import { getCurrentUser, getCurrentProfile } from "@/lib/auth/server";
import Link from "next/link";
import {
  ShieldAlert,
  Users,
  Home,
  Star,
  Flag,
  FileText,
  Activity,
  ArrowLeft,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?returnUrl=/admin");
  }

  const profile = await getCurrentProfile(user.id);
  if (!profile || profile.role !== "admin") {
    redirect("/?error=unauthorized_admin");
  }

  return (
    <div className="min-h-screen bg-neutral-100 flex flex-col font-sans">
      {/* Top Navbar */}
      <header className="bg-neutral-900 text-white border-b border-neutral-800 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="flex items-center gap-1.5 text-xs text-neutral-400 hover:text-white transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Marketplace</span>
            </Link>
            <div className="h-4 w-px bg-neutral-700" />
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-rose-500" />
              <span className="font-bold tracking-tight text-white">Admin Central</span>
              <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 bg-rose-500/20 text-rose-400 rounded-full border border-rose-500/30">
                Staff Only
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 text-sm">
            <span className="text-neutral-400 hidden sm:inline">Signed in as</span>
            <span className="font-medium text-white">{profile.fullName}</span>
            <span className="text-xs bg-neutral-800 px-2.5 py-1 rounded-md text-neutral-300 font-mono">
              admin
            </span>
          </div>
        </div>

        {/* Secondary Navigation Bar */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex overflow-x-auto gap-1 border-t border-neutral-800/80 text-sm">
          <Link
            href="/admin"
            className="flex items-center gap-2 py-3 px-3.5 text-neutral-300 hover:text-white border-b-2 border-transparent hover:border-white font-medium transition-colors whitespace-nowrap"
          >
            <Activity className="w-4 h-4" />
            Overview
          </Link>
          <Link
            href="/admin/users"
            className="flex items-center gap-2 py-3 px-3.5 text-neutral-300 hover:text-white border-b-2 border-transparent hover:border-white font-medium transition-colors whitespace-nowrap"
          >
            <Users className="w-4 h-4" />
            Users
          </Link>
          <Link
            href="/admin/listings"
            className="flex items-center gap-2 py-3 px-3.5 text-neutral-300 hover:text-white border-b-2 border-transparent hover:border-white font-medium transition-colors whitespace-nowrap"
          >
            <Home className="w-4 h-4" />
            Listings
          </Link>
          <Link
            href="/admin/reviews"
            className="flex items-center gap-2 py-3 px-3.5 text-neutral-300 hover:text-white border-b-2 border-transparent hover:border-white font-medium transition-colors whitespace-nowrap"
          >
            <Star className="w-4 h-4" />
            Reviews
          </Link>
          <Link
            href="/admin/reports"
            className="flex items-center gap-2 py-3 px-3.5 text-neutral-300 hover:text-white border-b-2 border-transparent hover:border-white font-medium transition-colors whitespace-nowrap"
          >
            <Flag className="w-4 h-4" />
            Reports
          </Link>
          <Link
            href="/admin/audit-logs"
            className="flex items-center gap-2 py-3 px-3.5 text-neutral-300 hover:text-white border-b-2 border-transparent hover:border-white font-medium transition-colors whitespace-nowrap"
          >
            <FileText className="w-4 h-4" />
            Audit Logs
          </Link>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        {children}
      </main>
    </div>
  );
}
