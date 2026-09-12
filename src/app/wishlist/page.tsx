import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/server";
import { getUserWishlist } from "@/lib/data/wishlist";
import { WishlistClient } from "./WishlistClient";

export const metadata = {
  title: "Wishlists — Airbnb",
  description: "View and manage your saved rental properties.",
};

export const dynamic = "force-dynamic";

export default async function WishlistPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?returnUrl=/wishlist");
  }

  const items = await getUserWishlist(user.id);
  return <WishlistClient initialItems={items} />;
}
