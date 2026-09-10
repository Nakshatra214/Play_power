import { listAdminListings } from "@/lib/data/admin";
import { AdminListingsClient } from "./AdminListingsClient";

export const dynamic = "force-dynamic";

export default async function AdminListingsPage() {
  const data = await listAdminListings({ page: 1, limit: 20 });

  return <AdminListingsClient initialData={data} />;
}
