"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, ArrowLeft } from "lucide-react";

interface HostNavbarProps {
  currentPath?: string;
  userName?: string;
}

export function HostNavbar({ currentPath, userName }: HostNavbarProps) {
  const router = useRouter();

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/");
      router.refresh();
    } catch (err: unknown) {
      console.error("Logout error:", err);
    }
  };

  return (
    <header className="sticky top-0 z-30 w-full bg-white border-b border-[#EBEBEB] select-none">
      <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
        {/* Logo & Badge */}
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="flex items-center gap-1.5 focus:outline-none focus:ring-2 focus:ring-black rounded p-1"
            aria-label="Back to home"
          >
            <svg
              className="w-8 h-8 text-[#FF385C]"
              viewBox="0 0 32 32"
              fill="currentColor"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path d="M16 1c2.008 0 3.463.963 4.751 3.269l.533 1.025c1.954 3.83 6.114 12.54 7.1 14.836l.145.353c.667 1.591.91 2.472.96 3.396l.011.315c0 4.54-3.55 8.212-8.083 8.212-3.13 0-5.46-1.547-7.417-4.148-1.957 2.601-4.287 4.148-7.417 4.148-4.533 0-8.083-3.673-8.083-8.212 0-1.127.288-2.25.971-3.711l.145-.353c.986-2.296 5.146-11.006 7.1-14.836l.533-1.025C8.537 1.963 9.992 1 12 1h4zm0 2c-1.391 0-2.39.691-3.488 2.671l-.544 1.047c-1.936 3.794-6.076 12.464-7.051 14.739l-.145.353c-.58 1.24-.805 2.112-.805 2.984 0 3.46 2.677 6.212 6.083 6.212 2.775 0 4.887-1.583 6.643-4.208l.307-.468.307.468c1.756 2.625 3.868 4.208 6.643 4.208 3.406 0 6.083-2.752 6.083-6.212 0-.872-.225-1.744-.805-2.984l-.145-.353c-.975-2.275-5.115-10.945-7.051-14.739l-.544-1.047C18.39 3.691 17.391 3 16 3zm0 13c2.209 0 4 1.791 4 4 0 1.9-1.325 3.49-3.11 3.905l-.29.045-.29-.045C13.325 23.49 12 21.9 12 20c0-2.209 1.791-4 4-4zm0 2c-1.105 0-2 .895-2 2 0 1.025.77 1.87 1.765 1.982l.235.018.235-.018C17.23 21.87 18 21.025 18 20c0-1.105-.895-2-2-2z" />
            </svg>
            <span className="text-xl font-bold tracking-tight text-[#FF385C] hidden sm:inline">
              airbnb
            </span>
          </Link>
          <span className="text-xs font-semibold uppercase tracking-wider bg-gray-100 text-gray-700 px-2 py-0.5 rounded-full border border-gray-200">
            Host
          </span>
          {userName && (
            <span className="text-xs text-gray-500 hidden lg:inline font-medium">
              {userName}
            </span>
          )}
        </div>

        {/* Center navigation links */}
        <nav className="hidden md:flex items-center gap-6">
          <Link
            href="/host"
            className={`text-sm font-semibold transition-colors ${
              currentPath === "/host"
                ? "text-black border-b-2 border-black pb-1"
                : "text-gray-600 hover:text-black"
            }`}
          >
            My Listings
          </Link>
          <Link
            href="/host/reservations"
            className={`text-sm font-semibold transition-colors ${
              currentPath === "/host/reservations"
                ? "text-black border-b-2 border-black pb-1"
                : "text-gray-600 hover:text-black"
            }`}
          >
            Reservations
          </Link>
          <Link
            href="/host/listings/new"
            className={`text-sm font-semibold transition-colors ${
              currentPath === "/host/listings/new"
                ? "text-black border-b-2 border-black pb-1"
                : "text-gray-600 hover:text-black"
            }`}
          >
            Create Listing
          </Link>
        </nav>

        {/* Right action controls */}
        <div className="flex items-center gap-3">
          <Link
            href="/host/listings/new"
            className="flex items-center gap-2 bg-[#FF385C] text-white text-sm font-semibold px-4 py-2 rounded-full hover:bg-[#E00B41] transition-colors shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Create Listing</span>
          </Link>

          <Link
            href="/"
            className="text-xs sm:text-sm font-medium text-gray-700 hover:text-black px-3 py-2 rounded-full hover:bg-gray-100 transition-colors flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Switch to travelling</span>
          </Link>

          <button
            onClick={handleLogout}
            className="text-xs font-semibold text-red-600 hover:text-red-700 px-3 py-2 rounded-full hover:bg-red-50 transition-colors"
          >
            Log out
          </button>
        </div>
      </div>
    </header>
  );
}
