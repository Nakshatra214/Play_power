'use client';

import { useState } from 'react';
import {
  FileText,
  Search,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  RefreshCw,
  Code,
} from 'lucide-react';
import { AuditLogItem } from '@/lib/data/audit';

interface AdminAuditLogsClientProps {
  initialLogs: AuditLogItem[];
  initialTotal: number;
  initialTotalPages: number;
}

export default function AdminAuditLogsClient({
  initialLogs,
  initialTotal,
  initialTotalPages,
}: AdminAuditLogsClientProps) {
  const [logs, setLogs] = useState<AuditLogItem[]>(initialLogs);
  const [total, setTotal] = useState(initialTotal);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(initialTotalPages);
  const [limit] = useState(25);
  const [entityTypeFilter, setEntityTypeFilter] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  const fetchLogs = async (
    targetPage = page,
    targetAction = actionFilter,
    targetEntity = entityTypeFilter
  ) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: targetPage.toString(),
        limit: limit.toString(),
      });
      if (targetEntity) params.set('tableName', targetEntity);
      if (targetAction) params.set('action', targetAction);

      const res = await fetch(`/api/admin/audit-logs?${params.toString()}`);
      if (!res.ok) {
        throw new Error(`Failed to fetch audit logs (${res.status})`);
      }
      const data = await res.json();
      setLogs(data.logs || []);
      setTotal(data.total || 0);
      setPage(data.page || targetPage);
      setTotalPages(data.totalPages || 1);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load audit logs');
    } finally {
      setLoading(false);
    }
  };

  const handleFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchLogs(1, actionFilter, entityTypeFilter);
  };

  const getActionBadgeColor = (action: string) => {
    if (action.includes('SUSPEND') || action.includes('ARCHIVE') || action.includes('HIDDEN')) {
      return 'bg-red-50 text-red-700 border-red-200';
    }
    if (action.includes('RESTORE') || action.includes('PUBLISH') || action.includes('RESOLVE')) {
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    }
    if (action.includes('UPDATE') || action.includes('INVESTIGATE') || action.includes('ROLE')) {
      return 'bg-blue-50 text-blue-700 border-blue-200';
    }
    return 'bg-gray-100 text-gray-700 border-gray-200';
  };

  return (
    <div className="space-y-4">
      {/* Filter Bar */}
      <form
        onSubmit={handleFilterSubmit}
        className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-col md:flex-row gap-3 items-center justify-between"
      >
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <div className="relative min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Filter by action..."
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>

          <select
            value={entityTypeFilter}
            onChange={(e) => {
              setEntityTypeFilter(e.target.value);
              fetchLogs(1, actionFilter, e.target.value);
            }}
            className="text-sm border border-gray-300 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-rose-500 bg-white"
          >
            <option value="">All Tables</option>
            <option value="profiles">Profiles (Users)</option>
            <option value="listings">Listings</option>
            <option value="reviews">Reviews</option>
            <option value="reports">Reports</option>
            <option value="bookings">Bookings</option>
          </select>

          <button
            type="submit"
            className="px-3 py-1.5 text-xs font-semibold bg-gray-900 text-white rounded-lg hover:bg-gray-800"
          >
            Filter
          </button>
        </div>

        <button
          type="button"
          onClick={() => fetchLogs(page, actionFilter, entityTypeFilter)}
          className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-600 hover:text-gray-900 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </form>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-center gap-3 text-red-700 text-sm">
          <AlertTriangle className="w-5 h-5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Logs Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-gray-50/80 border-b border-gray-200 text-xs font-semibold text-gray-600 uppercase tracking-wider">
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Table / Record ID</th>
                <th className="py-3 px-4">Actor</th>
                <th className="py-3 px-4">Metadata</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-gray-400">
                    Updating audit trail...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-gray-400">
                    <FileText className="w-8 h-8 mx-auto mb-2 text-gray-300" />
                    No audit records found matching criteria
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="py-3 px-4 whitespace-nowrap text-xs text-gray-500 font-mono">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold border ${getActionBadgeColor(
                          log.action
                        )}`}
                      >
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="text-xs">
                        <span className="font-medium text-gray-800 capitalize">
                          {log.tableName}
                        </span>
                        {log.recordId && (
                          <span className="text-gray-400 block font-mono truncate max-w-[120px]">
                            {log.recordId}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-xs text-gray-600">
                      <div>
                        <span className="font-medium text-gray-900">{log.actorName}</span>
                        {log.actorRole && (
                          <span className="text-gray-400 block text-[11px]">({log.actorRole})</span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      {(log.newData && Object.keys(log.newData).length > 0) ||
                      (log.oldData && Object.keys(log.oldData).length > 0) ? (
                        <div>
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedLogId(expandedLogId === log.id ? null : log.id)
                            }
                            className="inline-flex items-center gap-1 text-rose-600 hover:text-rose-700 font-medium"
                          >
                            <Code className="w-3.5 h-3.5" />
                            {expandedLogId === log.id ? 'Hide Details' : 'View Changes'}
                          </button>
                          {expandedLogId === log.id && (
                            <div className="mt-2 space-y-2 max-w-md">
                              {log.oldData && (
                                <pre className="p-2 bg-gray-100 text-gray-800 rounded text-[10px] font-mono overflow-x-auto">
                                  <span className="font-semibold text-gray-500 block mb-1">Old:</span>
                                  {JSON.stringify(log.oldData, null, 2)}
                                </pre>
                              )}
                              {log.newData && (
                                <pre className="p-2 bg-gray-900 text-gray-100 rounded text-[10px] font-mono overflow-x-auto">
                                  <span className="font-semibold text-rose-300 block mb-1">New:</span>
                                  {JSON.stringify(log.newData, null, 2)}
                                </pre>
                              )}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-gray-400 italic">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-4 py-3 border-t border-gray-200 flex items-center justify-between bg-gray-50/50 text-xs text-gray-600">
          <div>
            Showing <span className="font-semibold">{logs.length}</span> of{' '}
            <span className="font-semibold">{total}</span> total entries
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const prev = Math.max(1, page - 1);
                fetchLogs(prev, actionFilter, entityTypeFilter);
              }}
              disabled={page <= 1 || loading}
              className="p-1 rounded border border-gray-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-white"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span>
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              onClick={() => {
                const next = Math.min(totalPages, page + 1);
                fetchLogs(next, actionFilter, entityTypeFilter);
              }}
              disabled={page >= totalPages || loading}
              className="p-1 rounded border border-gray-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-white"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
