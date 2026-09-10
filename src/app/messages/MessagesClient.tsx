"use client";

import { useState, useEffect, useRef, useTransition } from "react";
import Link from "next/link";
import { Navbar } from "@/components/listing/Navbar";
import { ConversationSummary, MessageItem } from "@/lib/data/messaging";
import { Send, MessageSquare, Loader2, User, ChevronLeft } from "lucide-react";

interface MessagesClientProps {
  initialConversations: ConversationSummary[];
  currentUserId: string;
  initialConversationId?: string;
}

export function MessagesClient({
  initialConversations,
  currentUserId,
  initialConversationId,
}: MessagesClientProps) {
  const [conversations, setConversations] = useState<ConversationSummary[]>(initialConversations);
  const [activeConvId, setActiveConvId] = useState<string | null>(
    initialConversationId || (initialConversations.length > 0 ? initialConversations[0].id : null)
  );

  const [activeConversation, setActiveConversation] = useState<ConversationSummary | null>(null);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [newMessageText, setNewMessageText] = useState("");
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [isSending, setIsSending] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [, startTransition] = useTransition();

  // Scroll to bottom of message thread
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  // Load active conversation details and messages
  useEffect(() => {
    let isMounted = true;
    if (activeConvId) {
      startTransition(() => {
        setIsLoadingMessages(true);
      });
      fetch(`/api/conversations/${activeConvId}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (isMounted && data) {
            setActiveConversation(data.conversation);
            setMessages(data.messages || []);

            // Mark as read
            fetch(`/api/conversations/${activeConvId}/read`, { method: "POST" }).catch(() => {});

            // Update unread count in conversations list
            setConversations((prev) =>
              prev.map((c) => (c.id === activeConvId ? { ...c, unreadCount: 0 } : c))
            );
          }
        })
        .catch(() => {})
        .finally(() => {
          if (isMounted) setIsLoadingMessages(false);
        });
    }
    return () => {
      isMounted = false;
    };
  }, [activeConvId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Periodic poll for new messages in the active conversation
  useEffect(() => {
    if (!activeConvId) return;

    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/conversations/${activeConvId}`);
        if (res.ok) {
          const data = await res.json();
          if (data.messages && data.messages.length !== messages.length) {
            startTransition(() => {
              setMessages(data.messages);
            });
            fetch(`/api/conversations/${activeConvId}/read`, { method: "POST" }).catch(() => {});
          }
        }
      } catch {
        // Ignore background polling errors
      }
    }, 8000);

    return () => clearInterval(interval);
  }, [activeConvId, messages.length]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConvId || !newMessageText.trim() || isSending) return;

    const bodyToSend = newMessageText.trim();
    setNewMessageText("");
    setIsSending(true);

    try {
      const res = await fetch(`/api/conversations/${activeConvId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: bodyToSend }),
      });

      if (res.ok) {
        const data = await res.json();
        setMessages((prev) => [...prev, data.message]);

        // Update last message in sidebar
        setConversations((prev) =>
          prev.map((c) =>
            c.id === activeConvId
              ? {
                  ...c,
                  lastMessage: {
                    body: bodyToSend,
                    senderId: currentUserId,
                    createdAt: new Date().toISOString(),
                  },
                  updatedAt: new Date().toISOString(),
                }
              : c
          )
        );
      } else {
        setNewMessageText(bodyToSend);
      }
    } catch (err) {
      console.error("Error sending message:", err);
      setNewMessageText(bodyToSend);
    } finally {
      setIsSending(false);
    }
  };

  const formatMessageTime = (isoString: string) => {
    try {
      return new Date(isoString).toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
      });
    } catch {
      return "";
    }
  };

  const formatSidebarTime = (isoString: string) => {
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    } catch {
      return "";
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans">
      <Navbar />

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 flex-1 flex flex-col">
        <h1 className="text-2xl font-extrabold text-gray-900 mb-6">Messages</h1>

        {conversations.length === 0 ? (
          /* Empty State */
          <div className="bg-white border border-gray-200 rounded-2xl p-16 text-center max-w-lg mx-auto my-auto shadow-sm">
            <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-4">
              <MessageSquare className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">No messages yet</h2>
            <p className="text-sm text-gray-500 mb-6">
              When you contact hosts with questions about a stay or receive reservation updates, your messages will appear here.
            </p>
            <Link
              href="/search"
              className="inline-block px-6 py-2.5 bg-black hover:bg-gray-800 text-white font-semibold text-xs rounded-xl transition-colors"
            >
              Explore properties
            </Link>
          </div>
        ) : (
          /* Split View Inbox */
          <div className="bg-white border border-gray-200 rounded-2xl shadow-sm flex-1 grid grid-cols-1 md:grid-cols-3 overflow-hidden min-h-[600px]">
            {/* Conversations List (Left Pane) */}
            <div
              className={`border-r border-gray-200 flex flex-col ${
                activeConvId ? "hidden md:flex" : "flex"
              }`}
            >
              <div className="p-4 border-b border-gray-100 bg-gray-50/50">
                <h2 className="font-bold text-gray-700 text-xs uppercase tracking-wider">
                  Conversations ({conversations.length})
                </h2>
              </div>

              <div className="overflow-y-auto divide-y divide-gray-100 flex-1">
                {conversations.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setActiveConvId(c.id)}
                    className={`w-full p-4 text-left flex items-start gap-3 hover:bg-gray-50 transition-colors cursor-pointer ${
                      activeConvId === c.id ? "bg-rose-50/30 border-l-4 border-rose-500" : ""
                    }`}
                  >
                    {/* Participant Avatar */}
                    <div className="relative flex-shrink-0">
                      <div className="w-12 h-12 rounded-full overflow-hidden bg-gray-200 border border-gray-100 flex items-center justify-center">
                        {c.otherParticipant.avatarUrl ? (
                          <img
                            src={c.otherParticipant.avatarUrl}
                            alt={c.otherParticipant.fullName}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <User className="w-6 h-6 text-gray-500" />
                        )}
                      </div>
                      {c.unreadCount > 0 && (
                        <span className="absolute -top-1 -right-1 w-4 h-4 bg-rose-500 text-white rounded-full text-[10px] font-bold flex items-center justify-center border-2 border-white">
                          {c.unreadCount}
                        </span>
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <h3 className="font-bold text-gray-900 text-sm truncate">
                          {c.otherParticipant.fullName}
                        </h3>
                        {c.lastMessage && (
                          <span className="text-[11px] text-gray-400">
                            {formatSidebarTime(c.lastMessage.createdAt)}
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-gray-500 font-medium truncate mb-1">
                        {c.listingTitle}
                      </p>

                      <p className="text-xs text-gray-600 line-clamp-1">
                        {c.lastMessage ? c.lastMessage.body : "No messages yet."}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Active Thread (Right Pane) */}
            <div
              className={`md:col-span-2 flex flex-col h-full ${
                !activeConvId ? "hidden md:flex" : "flex"
              }`}
            >
              {activeConversation ? (
                <>
                  {/* Thread Header */}
                  <div className="p-4 border-b border-gray-200 flex items-center justify-between bg-white">
                    <div className="flex items-center gap-3">
                      {/* Mobile back button */}
                      <button
                        type="button"
                        onClick={() => setActiveConvId(null)}
                        className="md:hidden p-1.5 rounded-lg text-gray-600 hover:bg-gray-100"
                        aria-label="Back to conversations"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>

                      <div className="w-10 h-10 rounded-full overflow-hidden bg-gray-200 flex-shrink-0">
                        {activeConversation.otherParticipant.avatarUrl ? (
                          <img
                            src={activeConversation.otherParticipant.avatarUrl}
                            alt={activeConversation.otherParticipant.fullName}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center font-bold text-gray-600 text-sm">
                            {activeConversation.otherParticipant.fullName.charAt(0).toUpperCase()}
                          </div>
                        )}
                      </div>

                      <div>
                        <h2 className="font-bold text-gray-900 text-sm leading-4">
                          {activeConversation.otherParticipant.fullName}
                        </h2>
                        <span className="text-xs text-gray-500 capitalize">
                          {activeConversation.otherParticipant.role}
                        </span>
                      </div>
                    </div>

                    {/* Listing context link */}
                    <Link
                      href={`/listing/${activeConversation.listingId}`}
                      className="flex items-center gap-2 p-1.5 pr-3 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-xl transition-colors text-xs font-semibold text-gray-800"
                    >
                      <img
                        src={activeConversation.listingPhotoUrl}
                        alt={activeConversation.listingTitle}
                        className="w-8 h-8 rounded-lg object-cover"
                      />
                      <span className="truncate max-w-[140px] sm:max-w-[200px]">
                        {activeConversation.listingTitle}
                      </span>
                    </Link>
                  </div>

                  {/* Messages Bubble Area */}
                  <div className="flex-1 p-6 overflow-y-auto space-y-4 bg-gray-50/30">
                    {isLoadingMessages ? (
                      <div className="flex items-center justify-center h-full">
                        <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
                      </div>
                    ) : messages.length === 0 ? (
                      <div className="text-center py-20 text-xs text-gray-400">
                        Start your conversation with {activeConversation.otherParticipant.fullName}.
                      </div>
                    ) : (
                      messages.map((m) => {
                        const isMine = m.senderId === currentUserId;
                        return (
                          <div
                            key={m.id}
                            className={`flex flex-col ${isMine ? "items-end" : "items-start"}`}
                          >
                            <div
                              className={`max-w-[80%] sm:max-w-[70%] p-3.5 rounded-2xl text-sm leading-relaxed ${
                                isMine
                                  ? "bg-black text-white rounded-br-xs shadow-xs"
                                  : "bg-white text-gray-900 border border-gray-200 rounded-bl-xs shadow-xs"
                              }`}
                            >
                              <p className="whitespace-pre-wrap break-words">{m.body}</p>
                            </div>
                            <span className="text-[10px] text-gray-400 mt-1 px-1">
                              {formatMessageTime(m.createdAt)}
                            </span>
                          </div>
                        );
                      })
                    )}
                    <div ref={messagesEndRef} />
                  </div>

                  {/* Message Input Bar */}
                  <form
                    onSubmit={handleSendMessage}
                    className="p-4 border-t border-gray-200 bg-white flex items-center gap-3"
                  >
                    <input
                      type="text"
                      value={newMessageText}
                      onChange={(e) => setNewMessageText(e.target.value)}
                      placeholder={`Message ${activeConversation.otherParticipant.fullName}...`}
                      className="flex-1 px-4 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-black text-sm text-gray-900"
                    />
                    <button
                      type="submit"
                      disabled={isSending || !newMessageText.trim()}
                      className="p-2.5 bg-black hover:bg-gray-800 disabled:bg-gray-300 text-white rounded-xl transition-colors cursor-pointer disabled:cursor-not-allowed flex-shrink-0"
                      aria-label="Send message"
                    >
                      {isSending ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                    </button>
                  </form>
                </>
              ) : (
                <div className="flex-1 flex items-center justify-center text-sm text-gray-400">
                  Select a conversation to start messaging.
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
