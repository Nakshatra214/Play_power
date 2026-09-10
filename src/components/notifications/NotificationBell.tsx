"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  Calendar,
  CreditCard,
  MessageSquare,
  Star,
  Home,
  CheckCheck,
} from "lucide-react";
import { NotificationItem } from "@/lib/data/notifications";

import Link from "next/link";

export function NotificationBell() {
  const router = useRouter();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let isMounted = true;

    const loadNotifications = async () => {
      try {
        const res = await fetch("/api/notifications");
        if (res.ok && isMounted) {
          const data = await res.json();
          setNotifications(data.notifications || []);
          setUnreadCount(data.unreadCount || 0);
        }
      } catch {
        // Ignore network errors on background poll
      }
    };

    loadNotifications();

    // Polling fallback every 30 seconds
    const interval = setInterval(loadNotifications, 30_000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
    }
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, [isOpen]);

  const handleNotificationClick = async (n: NotificationItem) => {
    if (!n.isRead) {
      // Mark as read in UI immediately
      setNotifications((prev) =>
        prev.map((item) => (item.id === n.id ? { ...item, isRead: true } : item))
      );
      setUnreadCount((c) => Math.max(0, c - 1));

      // Call API
      fetch(`/api/notifications/${n.id}/read`, { method: "PATCH" }).catch(() => {});
    }

    setIsOpen(false);

    const bookingId = (n.metadata?.bookingId || n.metadata?.booking_id) as string | undefined;
    const conversationId = (n.metadata?.conversationId || n.metadata?.conversation_id) as string | undefined;
    const targetHref =
      n.href ||
      (bookingId ? `/trips/${bookingId}` : undefined) ||
      (conversationId ? `/messages?conversationId=${conversationId}` : undefined) ||
      (n.type.includes("booking") ? "/trips" : undefined) ||
      (n.type === "new_message" ? "/messages" : undefined);

    if (targetHref) {
      router.push(targetHref);
    }
  };

  const handleMarkAllRead = async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/notifications/read-all", { method: "POST" });
      if (res.ok) {
        setNotifications((prev) => prev.map((item) => ({ ...item, isRead: true })));
        setUnreadCount(0);
      }
    } catch (err) {
      console.error("Error marking all read:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const getIconForType = (type: string) => {
    switch (type) {
      case "booking_confirmed":
      case "booking_created":
      case "booking_cancelled":
        return <Calendar className="w-4 h-4 text-rose-500" />;
      case "payment_succeeded":
      case "payment_failed":
        return <CreditCard className="w-4 h-4 text-emerald-500" />;
      case "new_message":
        return <MessageSquare className="w-4 h-4 text-blue-500" />;
      case "new_review":
        return <Star className="w-4 h-4 text-amber-500" />;
      default:
        return <Home className="w-4 h-4 text-gray-500" />;
    }
  };

  const formatTime = (isoString: string) => {
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    } catch {
      return "";
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Notifications"
        className="p-2.5 rounded-full hover:bg-gray-100 transition-colors text-[#222222] relative focus:outline-none cursor-pointer"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 w-4 h-4 bg-[#FF385C] text-white text-[10px] font-bold rounded-full flex items-center justify-center border-2 border-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {/* Notifications Dropdown */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-gray-200 rounded-2xl shadow-2xl py-3 z-50 animate-fade-in text-sm font-sans">
          {/* Header */}
          <div className="px-4 pb-2 border-b border-gray-100 flex items-center justify-between">
            <h4 className="font-bold text-gray-900 text-sm">Notifications</h4>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                disabled={isLoading}
                className="text-xs font-semibold text-rose-600 hover:text-rose-700 flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Mark all read</span>
              </button>
            )}
          </div>

          {/* List */}
          <div className="max-h-80 overflow-y-auto divide-y divide-gray-50">
            {notifications.length === 0 ? (
              <div className="py-8 text-center text-xs text-gray-400">
                No notifications right now.
              </div>
            ) : (
              notifications.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => handleNotificationClick(n)}
                  className={`w-full text-left p-3.5 hover:bg-gray-50 transition-colors flex items-start gap-3 cursor-pointer ${
                    !n.isRead ? "bg-rose-50/40" : ""
                  }`}
                >
                  <div className="p-2 bg-white rounded-xl border border-gray-100 shadow-xs flex-shrink-0 mt-0.5">
                    {getIconForType(n.type)}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1 mb-0.5">
                      <p className="font-semibold text-gray-900 text-xs truncate">
                        {n.title}
                      </p>
                      <span className="text-[10px] text-gray-400 flex-shrink-0">
                        {formatTime(n.createdAt)}
                      </span>
                    </div>

                    {n.body && (
                      <p className="text-xs text-gray-600 line-clamp-2 leading-relaxed">
                        {n.body}
                      </p>
                    )}
                  </div>

                  {!n.isRead && (
                    <span className="w-2 h-2 rounded-full bg-rose-500 flex-shrink-0 mt-1.5" />
                  )}
                </button>
              ))
            )}
          </div>

          {/* Dropdown Footer Quick Links */}
          <div className="px-4 py-2.5 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500 bg-gray-50/50 rounded-b-2xl">
            <Link
              href="/trips"
              onClick={() => setIsOpen(false)}
              className="font-medium text-gray-700 hover:text-rose-600 transition-colors"
            >
              View all trips
            </Link>
            <Link
              href="/messages"
              onClick={() => setIsOpen(false)}
              className="font-medium text-gray-700 hover:text-rose-600 transition-colors"
            >
              Go to messages
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
