import { listAdminUsers } from "@/lib/data/admin";
import { AdminUsersClient } from "./AdminUsersClient";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const data = await listAdminUsers({ page: 1, limit: 20 });

  return <AdminUsersClient initialData={data} />;
}
