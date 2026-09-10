"use client";

import React, { useState } from "react";
import { AdminUserItem } from "@/lib/data/admin";
import {
  Users,
  Search,
  Shield,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Loader2,
  ChevronLeft,
  ChevronRight,
  UserCheck,
  UserX,
} from "lucide-react";

interface AdminUsersClientProps {
  initialData: {
    users: AdminUserItem[];
    total: number;
    page: number;
    totalPages: number;
  };
}

export function AdminUsersClient({ initialData }: AdminUsersClientProps) {
  const [users, setUsers] = useState<AdminUserItem[]>(initialData.users);
  const [total, setTotal] = useState(initialData.total);
  const [page, setPage] = useState(initialData.page);
  const [totalPages, setTotalPages] = useState(initialData.totalPages);

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Suspension modal state
  const [selectedUser, setSelectedUser] = useState<AdminUserItem | null>(null);
  const [suspensionReason, setSuspensionReason] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);

  const loadUsers = async (targetPage: number) => {
    setIsLoading(true);
    setActionError(null);
    try {
      const params = new URLSearchParams({ page: targetPage.toString(), limit: "20" });
      if (search.trim()) params.set("search", search.trim());
      if (roleFilter) params.set("role", roleFilter);
      if (statusFilter === "suspended") params.set("isSuspended", "true");
      if (statusFilter === "active") params.set("isSuspended", "false");

      const res = await fetch(`/api/admin/users?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setUsers(data.users);
        setTotal(data.total);
        setPage(data.page);
        setTotalPages(data.totalPages);
      }
    } catch {
      setActionError("Failed to load user directory.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadUsers(1);
  };

  const handleRoleChange = async (userId: string, newRole: "guest" | "host" | "admin") => {
    try {
      const res = await fetch(`/api/admin/users/${userId}/role`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: newRole }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || "Failed to update role");

      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, role: newRole } : u)));
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Role update failed");
    }
  };

  const handleToggleSuspension = async () => {
    if (!selectedUser) return;
    setIsUpdating(true);
    setActionError(null);

    const targetSuspended = !selectedUser.isSuspended;

    try {
      const res = await fetch(`/api/admin/users/${selectedUser.id}/suspend`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          suspended: targetSuspended,
          reason: suspensionReason.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || "Failed to update suspension status");

      setUsers((prev) =>
        prev.map((u) =>
          u.id === selectedUser.id
            ? {
                ...u,
                isSuspended: targetSuspended,
                suspendedAt: targetSuspended ? new Date().toISOString() : null,
                suspensionReason: targetSuspended ? suspensionReason.trim() : null,
              }
            : u
        )
      );

      setSelectedUser(null);
      setSuspensionReason("");
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Suspension update failed");
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 flex items-center gap-2.5">
            <Users className="w-6 h-6 text-neutral-700" />
            User Directory ({total})
          </h1>
          <p className="text-xs text-neutral-500 mt-1">
            Search users, inspect roles, verify host permissions, and enforce suspensions.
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
      <form onSubmit={handleSearchSubmit} className="flex flex-wrap gap-3 bg-white p-4 rounded-2xl border border-neutral-200 shadow-xs">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
          <input
            type="text"
            placeholder="Search by full name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 bg-neutral-50 border border-neutral-300 rounded-xl text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-black transition-all"
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="px-3 py-2 bg-neutral-50 border border-neutral-300 rounded-xl text-xs text-neutral-700 focus:outline-none"
        >
          <option value="">All Roles</option>
          <option value="guest">Guest</option>
          <option value="host">Host</option>
          <option value="admin">Admin</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 bg-neutral-50 border border-neutral-300 rounded-xl text-xs text-neutral-700 focus:outline-none"
        >
          <option value="">All Statuses</option>
          <option value="active">Active Only</option>
          <option value="suspended">Suspended Only</option>
        </select>

        <button
          type="submit"
          disabled={isLoading}
          className="px-4 py-2 bg-neutral-900 hover:bg-neutral-800 text-white rounded-xl text-xs font-semibold transition-colors disabled:opacity-50"
        >
          {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Filter"}
        </button>
      </form>

      {/* Users Table */}
      <div className="bg-white rounded-2xl border border-neutral-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-neutral-600">
            <thead className="bg-neutral-50 text-neutral-700 border-b border-neutral-200 uppercase font-semibold tracking-wider text-[10px]">
              <tr>
                <th className="px-5 py-3.5">User</th>
                <th className="px-5 py-3.5">Role</th>
                <th className="px-5 py-3.5">Account Status</th>
                <th className="px-5 py-3.5">Joined</th>
                <th className="px-5 py-3.5 text-right">Moderation Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {users.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-neutral-400">
                    No users matching criteria.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id} className="hover:bg-neutral-50/60 transition-colors">
                    <td className="px-5 py-3.5 font-medium text-neutral-900">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-neutral-200 flex items-center justify-center font-bold text-neutral-600 text-xs overflow-hidden">
                          {u.avatarUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={u.avatarUrl} alt={u.fullName} className="w-full h-full object-cover" />
                          ) : (
                            u.fullName.charAt(0).toUpperCase()
                          )}
                        </div>
                        <div>
                          <div className="font-semibold text-neutral-900">{u.fullName}</div>
                          <div className="text-[10px] text-neutral-400 font-mono truncate max-w-[140px]">
                            {u.id}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-3.5">
                      <select
                        value={u.role}
                        onChange={(e) => handleRoleChange(u.id, e.target.value as "guest" | "host" | "admin")}
                        className="text-xs bg-neutral-100 border border-neutral-300 rounded-lg px-2 py-1 font-semibold text-neutral-800 focus:outline-none focus:ring-1 focus:ring-black"
                      >
                        <option value="guest">Guest</option>
                        <option value="host">Host</option>
                        <option value="admin">Admin</option>
                      </select>
                    </td>

                    <td className="px-5 py-3.5">
                      {u.isSuspended ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">
                          <XCircle className="w-3 h-3" />
                          Suspended
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                          <CheckCircle2 className="w-3 h-3" />
                          Active
                        </span>
                      )}
                    </td>

                    <td className="px-5 py-3.5 text-neutral-500">
                      {new Date(u.createdAt).toLocaleDateString()}
                    </td>

                    <td className="px-5 py-3.5 text-right">
                      {u.role === "admin" ? (
                        <span className="text-[10px] text-neutral-400 italic">Protected</span>
                      ) : (
                        <button
                          onClick={() => {
                            setSelectedUser(u);
                            setSuspensionReason(u.suspensionReason || "");
                          }}
                          className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                            u.isSuspended
                              ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                              : "bg-rose-50 text-rose-700 hover:bg-rose-100"
                          }`}
                        >
                          {u.isSuspended ? (
                            <>
                              <UserCheck className="w-3 h-3" />
                              Restore
                            </>
                          ) : (
                            <>
                              <UserX className="w-3 h-3" />
                              Suspend
                            </>
                          )}
                        </button>
                      )}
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
            Page {page} of {totalPages} ({total} total users)
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => loadUsers(page - 1)}
              disabled={page <= 1 || isLoading}
              className="p-1.5 rounded-lg border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100 disabled:opacity-40 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => loadUsers(page + 1)}
              disabled={page >= totalPages || isLoading}
              className="p-1.5 rounded-lg border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100 disabled:opacity-40 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Suspension Confirmation Modal */}
      {selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white max-w-md w-full rounded-2xl p-6 border border-neutral-200 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className={`p-2.5 rounded-xl ${selectedUser.isSuspended ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600"}`}>
                <Shield className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-neutral-900">
                  {selectedUser.isSuspended ? "Restore Account" : "Suspend Account"}
                </h3>
                <p className="text-xs text-neutral-500">{selectedUser.fullName}</p>
              </div>
            </div>

            <p className="text-xs text-neutral-600">
              {selectedUser.isSuspended
                ? "Restoring this user will allow them to resume booking, listing, and messaging activities."
                : "Suspended users are blocked from creating bookings, processing payments, and posting content. Historical records are preserved."}
            </p>

            {!selectedUser.isSuspended && (
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Reason for Suspension
                </label>
                <textarea
                  rows={2}
                  value={suspensionReason}
                  onChange={(e) => setSuspensionReason(e.target.value)}
                  placeholder="E.g., Fraudulent activity, policy violation..."
                  className="w-full p-2.5 bg-neutral-50 border border-neutral-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-black resize-none"
                />
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                disabled={isUpdating}
                className="px-4 py-2 text-xs font-semibold text-neutral-600 hover:bg-neutral-100 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleToggleSuspension}
                disabled={isUpdating}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white transition-colors disabled:opacity-50 ${
                  selectedUser.isSuspended ? "bg-emerald-600 hover:bg-emerald-700" : "bg-rose-600 hover:bg-rose-700"
                }`}
              >
                {isUpdating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Confirm {selectedUser.isSuspended ? "Restoration" : "Suspension"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
