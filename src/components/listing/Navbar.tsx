"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Globe, Menu, User, Search } from "lucide-react";
import { NotificationBell } from "@/components/notifications/NotificationBell";

interface ProfileState {
  id: string;
  fullName: string;
  role: string;
}

export function Navbar() {
  const router = useRouter();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userProfile, setUserProfile] = useState<ProfileState | null>(null);

  useEffect(() => {
    let isMounted = true;
    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (isMounted && data?.authenticated) {
          setIsAuthenticated(true);
          setUserProfile(data.profile);
        }
      })
      .catch(() => {
        // Silently ignore on unauthenticated / offline
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setIsAuthenticated(false);
      setUserProfile(null);
      setIsMenuOpen(false);
      router.refresh();
    } catch (err) {
      console.error("Logout error:", err);
    }
  };
  return (
    <header className="sticky top-0 z-30 w-full bg-white border-b border-[#EBEBEB] select-none">
      <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-1.5 focus:outline-none focus:ring-2 focus:ring-black rounded p-1">
          <svg
            className="w-8 h-8 text-[#FF385C]"
            viewBox="0 0 32 32"
            fill="currentColor"
            xmlns="http://www.w3.org/2000/svg"
            aria-label="Airbnb logo"
          >
            <path d="M16 1c2.008 0 3.463.963 4.751 3.269l.533 1.025c1.954 3.83 6.114 12.54 7.1 14.836l.145.353c.667 1.591.91 2.472.96 3.396l.011.315c0 4.54-3.55 8.212-8.083 8.212-3.13 0-5.46-1.547-7.417-4.148-1.957 2.601-4.287 4.148-7.417 4.148-4.533 0-8.083-3.673-8.083-8.212 0-1.127.288-2.25.971-3.711l.145-.353c.986-2.296 5.146-11.006 7.1-14.836l.533-1.025C8.537 1.963 9.992 1 12 1h4zm0 2c-1.391 0-2.39.691-3.488 2.671l-.544 1.047c-1.936 3.794-6.076 12.464-7.051 14.739l-.145.353c-.58 1.24-.805 2.112-.805 2.984 0 3.46 2.677 6.212 6.083 6.212 2.775 0 4.887-1.583 6.643-4.208l.307-.468.307.468c1.756 2.625 3.868 4.208 6.643 4.208 3.406 0 6.083-2.752 6.083-6.212 0-.872-.225-1.744-.805-2.984l-.145-.353c-.975-2.275-5.115-10.945-7.051-14.739l-.544-1.047C18.39 3.691 17.391 3 16 3zm0 13c2.209 0 4 1.791 4 4 0 1.9-1.325 3.49-3.11 3.905l-.29.045-.29-.045C13.325 23.49 12 21.9 12 20c0-2.209 1.791-4 4-4zm0 2c-1.105 0-2 .895-2 2 0 1.025.77 1.87 1.765 1.982l.235.018.235-.018C17.23 21.87 18 21.025 18 20c0-1.105-.895-2-2-2z" />
          </svg>
          <span className="text-xl font-bold tracking-tight text-[#FF385C] hidden sm:inline">
            airbnb
          </span>
        </Link>

        {/* Compact Search Bar (Desktop / Tablet) */}
        <Link
          href="/search"
          className="hidden md:flex items-center border border-[#DDDDDD] rounded-full py-2 px-4 shadow-sm hover:shadow-md transition-shadow cursor-pointer divide-x divide-gray-200 text-sm font-semibold text-[#222222] focus:outline-none focus:ring-2 focus:ring-black"
          aria-label="Search stays"
        >
          <span className="px-3 hover:text-black">Anywhere</span>
          <span className="px-3 hover:text-black">Any week</span>
          <div className="pl-3 flex items-center gap-3 font-normal text-[#717171]">
            <span>Add guests</span>
            <div className="w-8 h-8 rounded-full bg-[#FF385C] text-white flex items-center justify-center shadow-sm">
              <Search className="w-3.5 h-3.5 stroke-[2.5]" />
            </div>
          </div>
        </Link>

        {/* Mobile Search Button */}
        <Link
          href="/search"
          className="md:hidden flex items-center gap-2 border border-gray-300 rounded-full py-1.5 px-3 text-xs font-semibold text-[#222222] focus:outline-none"
          aria-label="Search stays"
        >
          <Search className="w-3.5 h-3.5 text-[#FF385C]" />
          <span>Search</span>
        </Link>

        {/* User profile controls */}
        <div className="flex items-center gap-2 relative">
          <Link
            href={
              isAuthenticated && (userProfile?.role === "host" || userProfile?.role === "admin")
                ? "/host"
                : "/become-host"
            }
            className="text-sm font-semibold text-[#222222] px-3.5 py-2 rounded-full hover:bg-gray-100 transition-colors hidden md:inline-block"
          >
            {isAuthenticated && (userProfile?.role === "host" || userProfile?.role === "admin")
              ? "Switch to hosting"
              : "Airbnb your home"}
          </Link>

          {isAuthenticated && <NotificationBell />}

          <button
            className="p-2.5 rounded-full hover:bg-gray-100 transition-colors text-[#222222] focus:outline-none"
            aria-label="Language and currency"
          >
            <Globe className="w-4 h-4" />
          </button>

          <div className="relative">
            <button
              onClick={() => setIsMenuOpen((prev) => !prev)}
              className="flex items-center gap-3 p-1.5 pl-3 border border-gray-300 rounded-full hover:shadow-md transition-shadow cursor-pointer"
              aria-label="User menu"
              aria-expanded={isMenuOpen}
            >
              <Menu className="w-4 h-4 text-[#222222] stroke-[2]" />
              <div className="w-8 h-8 rounded-full bg-[#717171] text-white flex items-center justify-center text-xs font-semibold overflow-hidden">
                {userProfile?.fullName ? (
                  <span>{userProfile.fullName.charAt(0).toUpperCase()}</span>
                ) : (
                  <User className="w-5 h-5 fill-current" />
                )}
              </div>
            </button>

            {/* Dropdown Menu */}
            {isMenuOpen && (
              <div
                className="absolute right-0 mt-2 w-60 bg-white border border-[#EBEBEB] rounded-2xl shadow-xl py-2 z-50 animate-fade-in text-sm"
                role="menu"
              >
                {isAuthenticated ? (
                  <>
                    <div className="px-4 py-2.5 border-b border-[#EBEBEB]">
                      <p className="font-semibold text-[#222222] truncate">{userProfile?.fullName || "Welcome"}</p>
                      <p className="text-xs text-gray-500 capitalize">{userProfile?.role || "Guest"}</p>
                    </div>
                    <Link
                      href="/trips"
                      onClick={() => setIsMenuOpen(false)}
                      className="block px-4 py-2.5 hover:bg-gray-50 font-semibold text-[#222222] transition-colors"
                      role="menuitem"
                    >
                      Trips
                    </Link>
                    <Link
                      href="/wishlist"
                      onClick={() => setIsMenuOpen(false)}
                      className="block px-4 py-2.5 hover:bg-gray-50 font-semibold text-[#222222] transition-colors"
                      role="menuitem"
                    >
                      Wishlists
                    </Link>
                    <Link
                      href="/messages"
                      onClick={() => setIsMenuOpen(false)}
                      className="block px-4 py-2.5 hover:bg-gray-50 font-semibold text-[#222222] transition-colors"
                      role="menuitem"
                    >
                      Messages
                    </Link>
                    <Link
                      href="/profile"
                      onClick={() => setIsMenuOpen(false)}
                      className="block px-4 py-2.5 hover:bg-gray-50 text-gray-700 transition-colors"
                      role="menuitem"
                    >
                      Account Profile
                    </Link>
                    {userProfile?.role === "host" || userProfile?.role === "admin" ? (
                      <>
                        <Link
                          href="/host"
                          onClick={() => setIsMenuOpen(false)}
                          className="block px-4 py-2.5 hover:bg-gray-50 text-gray-700 transition-colors"
                          role="menuitem"
                        >
                          Host Dashboard
                        </Link>
                        <Link
                          href="/host/reservations"
                          onClick={() => setIsMenuOpen(false)}
                          className="block px-4 py-2.5 hover:bg-gray-50 text-gray-700 transition-colors"
                          role="menuitem"
                        >
                          Host Reservations
                        </Link>
                        <Link
                          href="/host/listings/new"
                          onClick={() => setIsMenuOpen(false)}
                          className="block px-4 py-2.5 hover:bg-gray-50 text-gray-700 transition-colors"
                          role="menuitem"
                        >
                          Create a new listing
                        </Link>
                      </>
                    ) : (
                      <Link
                        href="/become-host"
                        onClick={() => setIsMenuOpen(false)}
                        className="block px-4 py-2.5 hover:bg-gray-50 font-semibold text-[#222222] transition-colors"
                        role="menuitem"
                      >
                        Airbnb your home
                      </Link>
                    )}
                    <div className="border-t border-[#EBEBEB] my-1"></div>
                    <button
                      onClick={handleLogout}
                      className="w-full text-left px-4 py-2.5 hover:bg-gray-50 font-medium text-red-600 transition-colors cursor-pointer"
                      role="menuitem"
                    >
                      Log out
                    </button>
                  </>
                ) : (
                  <>
                    <Link
                      href="/login"
                      onClick={() => setIsMenuOpen(false)}
                      className="block px-4 py-2.5 hover:bg-gray-50 font-semibold text-[#222222] transition-colors"
                      role="menuitem"
                    >
                      Log in
                    </Link>
                    <Link
                      href="/signup"
                      onClick={() => setIsMenuOpen(false)}
                      className="block px-4 py-2.5 hover:bg-gray-50 text-gray-700 transition-colors"
                      role="menuitem"
                    >
                      Sign up
                    </Link>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
