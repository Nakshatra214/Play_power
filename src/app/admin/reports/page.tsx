import { getAdminReports } from "@/lib/data/reports";
import { AdminReportsClient } from "./AdminReportsClient";

export const dynamic = "force-dynamic";

export default async function AdminReportsPage() {
  const data = await getAdminReports({ page: 1, limit: 20 });

  return <AdminReportsClient initialData={data} />;
}
