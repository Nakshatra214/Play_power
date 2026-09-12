import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/server";
import { getUserConversations } from "@/lib/data/messaging";
import { MessagesClient } from "./MessagesClient";

export const metadata = {
  title: "Messages — Airbnb",
  description: "Chat with hosts and guests regarding rental reservations.",
};

export const dynamic = "force-dynamic";

export default async function MessagesPage(props: {
  searchParams: Promise<{ conversationId?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?returnUrl=/messages");
  }

  const { conversationId } = await props.searchParams;
  const conversations = await getUserConversations(user.id);

  return (
    <MessagesClient
      initialConversations={conversations}
      currentUserId={user.id}
      initialConversationId={conversationId}
    />
  );
}
