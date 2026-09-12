import { redirect } from "next/navigation";
import { getCurrentUser, getCurrentProfile } from "@/lib/auth/server";
import { ProfileClient } from "./ProfileClient";

export const metadata = {
  title: "Your Profile — Airbnb",
  description: "Manage your personal profile and account settings.",
};

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?returnUrl=/profile");
  }

  const profile = await getCurrentProfile(user.id);
  if (!profile) {
    redirect("/login?returnUrl=/profile");
  }

  return <ProfileClient initialProfile={profile} />;
}
