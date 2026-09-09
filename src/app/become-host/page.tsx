"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Navbar } from "@/components/listing/Navbar";
import { Shield, Home, Sparkles, CheckCircle, Loader2, ArrowRight } from "lucide-react";

export default function BecomeHostPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [isAlreadyHost, setIsAlreadyHost] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.authenticated) {
          setIsAuthenticated(true);
          if (data.profile?.role === "host" || data.profile?.role === "admin") {
            setIsAlreadyHost(true);
          }
        } else {
          setIsAuthenticated(false);
        }
      })
      .catch(() => {
        setIsAuthenticated(false);
      });
  }, []);

  const handleBecomeHost = async () => {
    setErrorMsg(null);

    if (!isAuthenticated) {
      router.push("/login?redirect=/become-host");
      return;
    }

    if (isAlreadyHost) {
      router.push("/host");
      return;
    }

    setIsLoading(true);

    try {
      const res = await fetch("/api/host/onboard", {
        method: "POST",
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message || "Failed to onboard as host");
      }

      // Successfully transitioned guest -> host
      router.push("/host");
      router.refresh();
    } catch (err: unknown) {
      console.error("Become host error:", err);
      setErrorMsg(err instanceof Error ? err.message : "An unexpected error occurred. Please try again.");
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white flex flex-col justify-between">
      <Navbar />

      <main className="max-w-6xl mx-auto px-6 py-12 flex-1 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          {/* Left Column: Heading & Value Proposition */}
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-red-50 text-[#FF385C] text-sm font-semibold">
              <Sparkles className="w-4 h-4" />
              <span>Airbnb Setup</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-[#222222] tracking-tight leading-tight">
              Airbnb it easily with Airbnb Setup
            </h1>

            <p className="text-lg sm:text-xl text-gray-600 leading-relaxed">
              Earn money sharing your extra space. Join millions of hosts sharing their unique accommodations around the world.
            </p>

            {errorMsg && (
              <div className="p-4 bg-red-50 text-red-700 rounded-xl border border-red-200 text-sm font-medium">
                {errorMsg}
              </div>
            )}

            <div className="pt-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
              <button
                onClick={handleBecomeHost}
                disabled={isLoading}
                className="inline-flex items-center justify-center gap-2 bg-[#FF385C] hover:bg-[#E00B41] text-white font-semibold text-lg px-8 py-4 rounded-xl shadow-lg transition-all transform active:scale-98 disabled:opacity-50 cursor-pointer"
                id="become-host-btn"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Enabling hosting...</span>
                  </>
                ) : isAlreadyHost ? (
                  <>
                    <span>Go to Host Dashboard</span>
                    <ArrowRight className="w-5 h-5" />
                  </>
                ) : (
                  <>
                    <span>Become a Host</span>
                    <ArrowRight className="w-5 h-5" />
                  </>
                )}
              </button>

              {!isAuthenticated && (
                <Link
                  href="/login?redirect=/become-host"
                  className="inline-flex items-center justify-center text-gray-700 font-semibold text-base px-6 py-4 rounded-xl border border-gray-300 hover:bg-gray-50 transition-colors"
                >
                  Already have an account? Log in
                </Link>
              )}
            </div>
          </div>

          {/* Right Column: Key Benefits Cards */}
          <div className="space-y-4">
            <div className="p-6 rounded-2xl border border-gray-200 bg-gray-50/50 hover:bg-gray-50 transition-colors flex gap-4">
              <div className="w-12 h-12 rounded-xl bg-white shadow-sm border border-gray-100 flex items-center justify-center text-[#FF385C] shrink-0">
                <Home className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-[#222222]">One-to-one guidance from a Superhost</h3>
                <p className="text-sm text-gray-600 mt-1">
                  We’ll match you with a Superhost in your area, who will guide you from your first question to your first guest.
                </p>
              </div>
            </div>

            <div className="p-6 rounded-2xl border border-gray-200 bg-gray-50/50 hover:bg-gray-50 transition-colors flex gap-4">
              <div className="w-12 h-12 rounded-xl bg-white shadow-sm border border-gray-100 flex items-center justify-center text-[#FF385C] shrink-0">
                <CheckCircle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-[#222222]">An experienced guest for your first booking</h3>
                <p className="text-sm text-gray-600 mt-1">
                  You can choose to welcome an experienced guest who has at least three stays and a good track record on Airbnb.
                </p>
              </div>
            </div>

            <div className="p-6 rounded-2xl border border-gray-200 bg-gray-50/50 hover:bg-gray-50 transition-colors flex gap-4">
              <div className="w-12 h-12 rounded-xl bg-white shadow-sm border border-gray-100 flex items-center justify-center text-[#FF385C] shrink-0">
                <Shield className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-[#222222]">Specialized support from Airbnb</h3>
                <p className="text-sm text-gray-600 mt-1">
                  New hosts get one-tap access to specially trained Community Support agents who can help with everything.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-gray-200 py-6 bg-gray-50 text-center text-xs text-gray-500">
        <p>© 2026 Airbnb, Inc. All rights reserved. Stage 3 Host Foundation.</p>
      </footer>
    </div>
  );
}
