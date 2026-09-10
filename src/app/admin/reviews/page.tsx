import { listAdminReviews } from "@/lib/data/admin";
import { AdminReviewsClient } from "./AdminReviewsClient";

export const dynamic = "force-dynamic";

export default async function AdminReviewsPage() {
  const data = await listAdminReviews({ page: 1, limit: 20 });

  return <AdminReviewsClient initialData={data} />;
}
