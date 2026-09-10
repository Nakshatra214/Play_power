import { getAdminMetrics } from "@/lib/data/admin";
import { AdminDashboardClient } from "./AdminDashboardClient";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const metrics = await getAdminMetrics();

  return <AdminDashboardClient initialMetrics={metrics} />;
}
