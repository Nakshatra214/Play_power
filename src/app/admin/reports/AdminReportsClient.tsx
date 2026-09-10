"use client";

import React, { useState } from "react";
import { ReportItem, ReportStatus } from "@/lib/data/reports";
import {
  Flag,
  AlertTriangle,
  Loader2,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Clock,
  XCircle,
} from "lucide-react";

interface AdminReportsClientProps {
  initialData: {
    reports: ReportItem[];
    total: number;
    page: number;
    totalPages: number;
  };
}

export function AdminReportsClient({ initialData }: AdminReportsClientProps) {
  const [reports, setReports] = useState<ReportItem[]>(initialData.reports);
  const [total, setTotal] = useState(initialData.total);
  const [page, setPage] = useState(initialData.page);
  const [totalPages, setTotalPages] = useState(initialData.totalPages);

  const [statusFilter, setStatusFilter] = useState<string>("");
  const [targetFilter, setTargetFilter] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Resolution modal state
  const [selectedReport, setSelectedReport] = useState<ReportItem | null>(null);
  const [newStatus, setNewStatus] = useState<ReportStatus>("resolved");
  const [resolutionNotes, setResolutionNotes] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);

  const loadReports = async (targetPage: number) => {
    setIsLoading(true);
    setActionError(null);
    try {
      const params = new URLSearchParams({ page: targetPage.toString(), limit: "20" });
      if (statusFilter) params.set("status", statusFilter);
      if (targetFilter) params.set("targetType", targetFilter);

      const res = await fetch(`/api/admin/reports?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setReports(data.reports);
        setTotal(data.total);
        setPage(data.page);
        setTotalPages(data.totalPages);
      }
    } catch {
      setActionError("Failed to load reports.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdateReport = async () => {
    if (!selectedReport) return;
    setIsUpdating(true);
    setActionError(null);

    try {
      const res = await fetch(`/api/admin/reports/${selectedReport.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: newStatus,
          resolutionNotes: resolutionNotes.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || "Failed to update report status");

      setReports((prev: ReportItem[]) =>
        prev.map((r: ReportItem) =>
          r.id === selectedReport.id
            ? {
                ...r,
                status: newStatus,
                resolutionNotes: resolutionNotes.trim() || null,
                resolvedAt: newStatus === "resolved" || newStatus === "dismissed" ? new Date().toISOString() : null,
              }
            : r
        )
      );

      setSelectedReport(null);
      setResolutionNotes("");
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Report update failed");
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 flex items-center gap-2.5">
            <Flag className="w-6 h-6 text-neutral-700" />
            Abuse & Policy Reports ({total})
          </h1>
          <p className="text-xs text-neutral-500 mt-1">
            Investigate community flags, review violating content, and record audit resolutions.
          </p>
        </div>
      </div>

      {actionError && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap gap-3 bg-white p-4 rounded-2xl border border-neutral-200 shadow-xs">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 bg-neutral-50 border border-neutral-300 rounded-xl text-xs text-neutral-700 focus:outline-none"
        >
          <option value="">All Statuses</option>
          <option value="open">Open</option>
          <option value="investigating">Investigating</option>
          <option value="resolved">Resolved</option>
          <option value="dismissed">Dismissed</option>
        </select>

        <select
          value={targetFilter}
          onChange={(e) => setTargetFilter(e.target.value)}
          className="px-3 py-2 bg-neutral-50 border border-neutral-300 rounded-xl text-xs text-neutral-700 focus:outline-none"
        >
          <option value="">All Target Types</option>
          <option value="listing">Listing</option>
          <option value="review">Review</option>
          <option value="user">User</option>
          <option value="message">Message</option>
        </select>

        <button
          onClick={() => loadReports(1)}
          disabled={isLoading}
          className="px-4 py-2 bg-neutral-900 hover:bg-neutral-800 text-white rounded-xl text-xs font-semibold transition-colors disabled:opacity-50"
        >
          {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Apply Filter"}
        </button>
      </div>

      {/* Reports Table */}
      <div className="bg-white rounded-2xl border border-neutral-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-neutral-600">
            <thead className="bg-neutral-50 text-neutral-700 border-b border-neutral-200 uppercase font-semibold tracking-wider text-[10px]">
              <tr>
                <th className="px-5 py-3.5">Target</th>
                <th className="px-5 py-3.5">Reason & Details</th>
                <th className="px-5 py-3.5">Reporter</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {reports.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-neutral-400">
                    No abuse reports found.
                  </td>
                </tr>
              ) : (
                reports.map((r: ReportItem) => (
                  <tr key={r.id} className="hover:bg-neutral-50/60 transition-colors">
                    <td className="px-5 py-3.5">
                      <span className="inline-flex px-2 py-0.5 rounded-md text-[10px] uppercase font-bold tracking-wider bg-neutral-100 text-neutral-700 border border-neutral-200 mb-1">
                        {r.targetType}
                      </span>
                      <div className="text-[10px] text-neutral-400 font-mono">
                        {r.targetId.slice(0, 8)}...
                      </div>
                    </td>

                    <td className="px-5 py-3.5 max-w-[320px]">
                      <div className="font-semibold text-neutral-900">{r.reason}</div>
                      {r.description && (
                        <p className="text-neutral-600 text-xs mt-0.5 line-clamp-2">
                          {r.description}
                        </p>
                      )}
                    </td>

                    <td className="px-5 py-3.5 font-medium text-neutral-800">
                      <div>{r.reporterName}</div>
                      <div className="text-[10px] text-neutral-400 font-mono">
                        {r.reporterId.slice(0, 8)}...
                      </div>
                    </td>

                    <td className="px-5 py-3.5">
                      {r.status === "open" && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">
                          <AlertTriangle className="w-3 h-3" />
                          Open
                        </span>
                      )}
                      {r.status === "investigating" && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                          <Clock className="w-3 h-3" />
                          Investigating
                        </span>
                      )}
                      {r.status === "resolved" && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                          <CheckCircle2 className="w-3 h-3" />
                          Resolved
                        </span>
                      )}
                      {r.status === "dismissed" && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-neutral-100 text-neutral-700">
                          <XCircle className="w-3 h-3" />
                          Dismissed
                        </span>
                      )}
                    </td>

                    <td className="px-5 py-3.5 text-right">
                      <button
                        onClick={() => {
                          setSelectedReport(r);
                          setNewStatus(r.status === "open" ? "investigating" : r.status);
                          setResolutionNotes(r.resolutionNotes || "");
                        }}
                        className="px-3 py-1 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 font-semibold rounded-lg text-xs transition-colors"
                      >
                        Moderate
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="flex items-center justify-between px-5 py-3 bg-neutral-50 border-t border-neutral-200 text-xs">
          <span className="text-neutral-500">
            Page {page} of {totalPages} ({total} total reports)
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => loadReports(page - 1)}
              disabled={page <= 1 || isLoading}
              className="p-1.5 rounded-lg border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100 disabled:opacity-40 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => loadReports(page + 1)}
              disabled={page >= totalPages || isLoading}
              className="p-1.5 rounded-lg border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100 disabled:opacity-40 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Resolution Modal */}
      {selectedReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white max-w-md w-full rounded-2xl p-6 border border-neutral-200 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-rose-50 text-rose-600 rounded-xl">
                <Flag className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-neutral-900">
                  Update Report Status
                </h3>
                <p className="text-xs text-neutral-500">
                  Target: {selectedReport.targetType.toUpperCase()} ({selectedReport.targetId.slice(0, 8)}...)
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Moderation Status
              </label>
              <select
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value as ReportStatus)}
                className="w-full p-2.5 bg-neutral-50 border border-neutral-300 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-black"
              >
                <option value="open">Open</option>
                <option value="investigating">Investigating</option>
                <option value="resolved">Resolved (Action Taken)</option>
                <option value="dismissed">Dismissed (No Violation)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Resolution Notes
              </label>
              <textarea
                rows={3}
                value={resolutionNotes}
                onChange={(e) => setResolutionNotes(e.target.value)}
                placeholder="Document actions taken or rationale..."
                className="w-full p-2.5 bg-neutral-50 border border-neutral-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-black resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setSelectedReport(null)}
                disabled={isUpdating}
                className="px-4 py-2 text-xs font-semibold text-neutral-600 hover:bg-neutral-100 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleUpdateReport}
                disabled={isUpdating}
                className="flex items-center gap-2 px-4 py-2 bg-neutral-900 hover:bg-neutral-800 text-white rounded-xl text-xs font-bold transition-colors disabled:opacity-50"
              >
                {isUpdating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Save Resolution
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
