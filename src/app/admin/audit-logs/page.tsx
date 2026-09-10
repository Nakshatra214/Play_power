import { Suspense } from 'react';
import AdminAuditLogsClient from './AdminAuditLogsClient';
import { getAuditLogs } from '@/lib/data/audit';

export const metadata = {
  title: 'Audit Logs | Admin | StayHub',
  description: 'Immutable security and administrative audit logs',
};

export default async function AdminAuditLogsPage() {
  const initialData = await getAuditLogs({ page: 1, limit: 25 });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Audit Logs</h1>
        <p className="text-sm text-gray-500 mt-1">
          Immutable, server-recorded ledger of all administrative and security actions.
        </p>
      </div>

      <Suspense fallback={<div className="p-8 text-center text-gray-500">Loading audit logs...</div>}>
        <AdminAuditLogsClient
          initialLogs={initialData.logs}
          initialTotal={initialData.total}
          initialTotalPages={initialData.totalPages}
        />
      </Suspense>
    </div>
  );
}
