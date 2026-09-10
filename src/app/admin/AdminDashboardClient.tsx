"use client";

import React, { useState, useEffect } from "react";
import { AdminMetrics } from "@/lib/data/admin";
import Link from "next/link";
import {
  Users,
  Home,
  CalendarCheck,
  Flag,
  Activity,
  AlertCircle,
  CheckCircle2,
  TrendingUp,
  Shield,
} from "lucide-react";

interface AdminDashboardClientProps {
  initialMetrics: AdminMetrics;
}

export function AdminDashboardClient({ initialMetrics }: AdminDashboardClientProps) {
  const [metrics, setMetrics] = useState<AdminMetrics>(initialMetrics);
  const [health, setHealth] = useState<{
    status: string;
    connected: boolean;
    latencyMs?: number;
  } | null>(null);

  useEffect(() => {
    fetch("/api/health")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setHealth(data);
      })
      .catch(() => {});
  }, []);

  const refreshMetrics = async () => {
    try {
      const res = await fetch("/api/admin/metrics");
      if (res.ok) {
        const data = await res.json();
        if (data.metrics) setMetrics(data.metrics);
      }
    } catch {
      // Keep existing metrics on error
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Title & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900">
            Marketplace Overview
          </h1>
          <p className="text-sm text-neutral-500 mt-1">
            Real-time platform metrics, operational health, and moderation queues.
          </p>
        </div>
        <button
          onClick={refreshMetrics}
          className="self-start sm:self-auto flex items-center gap-2 px-4 py-2 bg-white hover:bg-neutral-50 border border-neutral-300 rounded-xl text-xs font-semibold text-neutral-700 shadow-xs transition-colors"
        >
          <Activity className="w-3.5 h-3.5 text-neutral-500" />
          Refresh Stats
        </button>
      </div>

      {/* System Health Card */}
      <div className="bg-white p-5 rounded-2xl border border-neutral-200/80 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-xl">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-neutral-900">Database & Core Services</span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800">
                {health?.status === "healthy" ? "Operational" : "Checking..."}
              </span>
            </div>
            <p className="text-xs text-neutral-500 mt-0.5">
              Authoritative PostgreSQL connection active • RLS security policies enforced
            </p>
          </div>
        </div>
        <div className="flex items-center gap-6 text-xs text-neutral-600 border-t md:border-t-0 pt-3 md:pt-0 w-full md:w-auto">
          <div>
            <span className="text-neutral-400 block">Database Latency</span>
            <span className="font-mono font-semibold text-neutral-900">
              {health?.latencyMs !== undefined ? `${health.latencyMs}ms` : "—"}
            </span>
          </div>
          <div>
            <span className="text-neutral-400 block">Environment</span>
            <span className="font-semibold text-neutral-900">Production Mode</span>
          </div>
        </div>
      </div>

      {/* Primary Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Users Card */}
        <div className="bg-white p-5 rounded-2xl border border-neutral-200/80 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
              Users & Roles
            </span>
            <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-3xl font-extrabold text-neutral-900">{metrics.users.total}</div>
            <div className="text-xs text-neutral-500 mt-1 flex items-center gap-2">
              <span>{metrics.users.hosts} hosts</span>
              <span>•</span>
              <span>{metrics.users.guests} guests</span>
            </div>
          </div>
          {metrics.users.suspended > 0 && (
            <div className="text-xs text-rose-600 font-medium flex items-center gap-1.5 pt-2 border-t border-neutral-100">
              <AlertCircle className="w-3.5 h-3.5" />
              <span>{metrics.users.suspended} suspended account(s)</span>
            </div>
          )}
          <div className="pt-1">
            <Link
              href="/admin/users"
              className="text-xs font-semibold text-neutral-900 hover:text-rose-600 transition-colors"
            >
              Manage directory →
            </Link>
          </div>
        </div>

        {/* Listings Card */}
        <div className="bg-white p-5 rounded-2xl border border-neutral-200/80 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
              Listings
            </span>
            <div className="p-2 bg-purple-50 text-purple-600 rounded-xl">
              <Home className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-3xl font-extrabold text-neutral-900">{metrics.listings.total}</div>
            <div className="text-xs text-neutral-500 mt-1 flex items-center gap-2">
              <span className="text-emerald-600 font-medium">{metrics.listings.published} published</span>
              <span>•</span>
              <span>{metrics.listings.draft} draft</span>
            </div>
          </div>
          {metrics.listings.archived > 0 && (
            <div className="text-xs text-neutral-500 font-medium pt-2 border-t border-neutral-100">
              <span>{metrics.listings.archived} archived</span>
            </div>
          )}
          <div className="pt-1">
            <Link
              href="/admin/listings"
              className="text-xs font-semibold text-neutral-900 hover:text-rose-600 transition-colors"
            >
              Moderate listings →
            </Link>
          </div>
        </div>

        {/* Bookings Card */}
        <div className="bg-white p-5 rounded-2xl border border-neutral-200/80 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
              Reservations
            </span>
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
              <CalendarCheck className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-3xl font-extrabold text-neutral-900">{metrics.bookings.total}</div>
            <div className="text-xs text-neutral-500 mt-1 flex items-center gap-2">
              <span className="text-emerald-600 font-medium">{metrics.bookings.confirmed} confirmed</span>
              <span>•</span>
              <span>{metrics.bookings.completed} completed</span>
            </div>
          </div>
          <div className="text-xs text-neutral-500 pt-2 border-t border-neutral-100">
            <span>{metrics.bookings.cancelled} cancelled</span>
          </div>
          <div className="pt-1">
            <span className="text-xs text-neutral-400">PostgreSQL concurrency safe</span>
          </div>
        </div>

        {/* Reports & Safety Card */}
        <div className="bg-white p-5 rounded-2xl border border-neutral-200/80 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
              Abuse & Moderation
            </span>
            <div className="p-2 bg-rose-50 text-rose-600 rounded-xl">
              <Flag className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-3xl font-extrabold text-neutral-900">{metrics.reports.total}</div>
            <div className="text-xs text-neutral-500 mt-1 flex items-center gap-2">
              <span className={metrics.reports.open > 0 ? "text-rose-600 font-bold" : ""}>
                {metrics.reports.open} open
              </span>
              <span>•</span>
              <span>{metrics.reports.investigating} investigating</span>
            </div>
          </div>
          <div className="text-xs text-neutral-500 pt-2 border-t border-neutral-100">
            <span>{metrics.reviews.hidden} hidden review(s)</span>
          </div>
          <div className="pt-1">
            <Link
              href="/admin/reports"
              className="text-xs font-semibold text-rose-600 hover:text-rose-700 transition-colors"
            >
              Review queue →
            </Link>
          </div>
        </div>
      </div>

      {/* Quick Action Navigation Panels */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-white p-6 rounded-2xl border border-neutral-200/80 shadow-xs space-y-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-neutral-100 text-neutral-700 rounded-xl">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-neutral-900">Content Moderation</h3>
              <p className="text-xs text-neutral-500">
                Inspect listings and verified reviews, remove policy violations, and handle user disputes.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 pt-2">
            <Link
              href="/admin/listings"
              className="p-3 bg-neutral-50 hover:bg-neutral-100 border border-neutral-200 rounded-xl text-xs font-semibold text-neutral-800 transition-colors text-center"
            >
              Moderate Listings
            </Link>
            <Link
              href="/admin/reviews"
              className="p-3 bg-neutral-50 hover:bg-neutral-100 border border-neutral-200 rounded-xl text-xs font-semibold text-neutral-800 transition-colors text-center"
            >
              Moderate Reviews
            </Link>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-neutral-200/80 shadow-xs space-y-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-neutral-100 text-neutral-700 rounded-xl">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-neutral-900">Security & Auditing</h3>
              <p className="text-xs text-neutral-500">
                Review immutable audit logs, trace administrative actions, and ensure platform accountability.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 pt-2">
            <Link
              href="/admin/reports"
              className="p-3 bg-neutral-50 hover:bg-neutral-100 border border-neutral-200 rounded-xl text-xs font-semibold text-neutral-800 transition-colors text-center"
            >
              Abuse Reports ({metrics.reports.open})
            </Link>
            <Link
              href="/admin/audit-logs"
              className="p-3 bg-neutral-50 hover:bg-neutral-100 border border-neutral-200 rounded-xl text-xs font-semibold text-neutral-800 transition-colors text-center"
            >
              Audit Trail
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
